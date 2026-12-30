package runtime

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"sync/atomic"
	"time"

	"github.com/MoeForge/moejs"
	"github.com/MoeForge/moejs/eventloop"

	"mygotsx/protocol"
)

// HostFunc is the Go function shape exposed to JavaScript through a virtual
// module or the built-in bridge. Arguments arrive converted from JS values to
// Go values (string, bool, int64, float64, nil, []any, map[string]any); the
// returned Go value is converted back to JS. It is the runtime package's
// moejs-free host boundary. Implementations must not panic; panics are
// recovered and converted to structured errors.
type HostFunc func(args []any) (any, error)

// AsyncHostFunc is the asynchronous counterpart of HostFunc. A JavaScript call
// returns a Promise immediately. Arguments are converted from JS on the
// event-loop goroutine (conversion failures reject the Promise). fn runs on a
// dedicated goroutine per call with ctx, which is canceled when the Script is
// closed (Application/Instance close, Reload or Session end). The returned
// value is converted on the event-loop goroutine and resolves the Promise; a
// non-nil error rejects it with the Error JavaScript would catch from a
// throwing host function. Panics are recovered and reject the Promise.
type AsyncHostFunc func(ctx context.Context, args []any) (any, error)

// HostModule declares an extra virtual JS module injected into the Resolver
// for a Session. Source must read its host functions from
// globalThis[Global] at module top level and delete that global afterwards.
// The runtime only installs Global when the linked artifact's static import
// graph references Specifier, so unimported modules never expose their table
// on globalThis; imported dependency modules evaluate before the user entry
// body, which removes the global before any user code runs. AsyncHost entries
// are exported on the same host object and return Promises.
type HostModule struct {
	Specifier string
	Global    string
	Source    []byte
	Host      map[string]HostFunc
	AsyncHost map[string]AsyncHostFunc
}

// SessionOptions configures one runtime Script session.
type SessionOptions struct {
	// MemoryLimit is the JS heap/retention limit in bytes (0 = unlimited).
	MemoryLimit int64
	// ExecTimeout bounds one synchronous task (load/mount/callback). Zero
	// defaults to 2 seconds.
	ExecTimeout time.Duration
	// DisableDynamicCode disables eval/new Function in the JS runtime.
	DisableDynamicCode bool
	// MaxDynamicSource bounds dynamic code source length (0 = moejs default
	// 1 MiB, negative = unlimited).
	MaxDynamicSource int

	// BridgeHost is the map exposed to the __mygo_bridge virtual module via
	// globalThis.__mygo_host. The bridge module captures the object and
	// deletes the global.
	BridgeHost map[string]HostFunc
	// BridgeAsyncHost exposes asynchronous (Promise-returning) bridge
	// functions on the same __mygo_host table as BridgeHost. Names must not
	// collide with BridgeHost.
	BridgeAsyncHost map[string]AsyncHostFunc
	// Modules are extra virtual host modules (Engine.RegisterModule).
	Modules []HostModule
	// OnError receives asynchronous errors (event callbacks, eventloop
	// errors). It must be safe to call from the JS goroutine.
	OnError func(error)
}

func (o *SessionOptions) normalize() {
	if o.ExecTimeout <= 0 {
		o.ExecTimeout = 2 * time.Second
	}
}

// Script owns one moejs Runtime + eventloop goroutine for one Session. All
// JS execution happens on the eventloop goroutine started by Start; calls
// from Go are marshalled onto it via Loop.RunOnLoop with a per-task timeout.
// Script never exposes moejs types to callers.
type Script struct {
	compiler *Compiler
	opts     SessionOptions
	mod      *Module

	mu         sync.Mutex
	loop       *eventloop.Loop
	rt         *moejs.Runtime
	callCancel context.CancelFunc
	failed     error

	closed  atomic.Bool
	started atomic.Bool
	loopGID atomic.Uint64
}

// NewScript creates a Script for opts. Call Start to create the runtime and
// load a module.
func NewScript(compiler *Compiler, opts SessionOptions) *Script {
	opts.normalize()
	if compiler == nil {
		compiler = NewCompiler()
	}
	return &Script{compiler: compiler, opts: opts}
}

func (s *Script) current() (*eventloop.Loop, *moejs.Runtime, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if f := s.failed; f != nil {
		return nil, nil, f
	}
	if s.loop == nil || s.rt == nil {
		return nil, nil, protocol.ErrClosed
	}
	return s.loop, s.rt, nil
}

func (s *Script) setFailed(err error) {
	if err == nil {
		return
	}
	var cancel context.CancelFunc
	s.mu.Lock()
	if s.failed == nil {
		s.failed = err
		cancel = s.callCancel
	}
	s.mu.Unlock()
	if cancel != nil {
		cancel()
	}
}

// Failed returns the sticky runtime failure (timeout, memory limit, ...), if
// any.
func (s *Script) Failed() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.failed
}

// InLoop reports whether the caller is running on this Script's event-loop
// goroutine (for example inside a JS callback).
func (s *Script) InLoop() bool {
	gid := s.loopGID.Load()
	return gid != 0 && goroutineID() == gid
}

func wrapHostFunc(opName, key string, fn HostFunc) any {
	return moejs.NativeFunc(func(r *moejs.Realm, _ moejs.Value, args []moejs.Value) (v moejs.Value, err error) {
		defer func() {
			if rec := recover(); rec != nil {
				v = moejs.Undefined()
				err = panicError(rec, opName+"."+key)
			}
		}()
		goArgs := make([]any, len(args))
		for i, a := range args {
			x, terr := r.ToGoStrict(a)
			if terr != nil {
				return moejs.Undefined(), &protocol.BridgeError{Op: key, Reason: fmt.Sprintf("invalid argument %d", i), Err: terr}
			}
			goArgs[i] = x
		}
		res, ferr := fn(goArgs)
		if ferr != nil {
			return moejs.Undefined(), ferr
		}
		if res == nil {
			return moejs.Undefined(), nil
		}
		outVal, cerr := r.FromGo(res)
		if cerr != nil {
			return moejs.Undefined(), &protocol.BridgeError{Op: key, Reason: "cannot convert result", Err: cerr}
		}
		return outVal, nil
	})
}

func wrapHostFuncs(opName string, funcs map[string]HostFunc) map[string]any {
	out := make(map[string]any, len(funcs))
	for name, fn := range funcs {
		out[name] = wrapHostFunc(opName, name, fn)
	}
	return out
}

// wrapAsyncHostFunc turns an AsyncHostFunc into a NativeFunc that returns a
// pending Promise created on the event loop. The Go function runs on its own
// goroutine and settles the Promise through eventloop.Loop.NewPromise's
// thread-safe settle function, which posts result conversion and settlement
// back to the loop goroutine. A Script close/reload cancels callCtx and
// terminates the loop; late settles after termination are no-ops.
func wrapAsyncHostFunc(opName, key string, loop *eventloop.Loop, callCtx context.Context, fn AsyncHostFunc) any {
	return moejs.NativeFunc(func(r *moejs.Realm, _ moejs.Value, args []moejs.Value) (v moejs.Value, err error) {
		defer func() {
			if rec := recover(); rec != nil {
				v = moejs.Undefined()
				err = panicError(rec, opName+"."+key)
			}
		}()
		p, settle := loop.NewPromise()
		reject := func(rerr error) {
			settle(func(*moejs.Runtime) (moejs.Value, error) {
				return moejs.Undefined(), rerr
			})
		}
		goArgs := make([]any, len(args))
		for i, a := range args {
			x, terr := r.ToGoStrict(a)
			if terr != nil {
				reject(&protocol.BridgeError{Op: key, Reason: fmt.Sprintf("invalid argument %d", i), Err: terr})
				return p, nil
			}
			goArgs[i] = x
		}
		go func() {
			defer func() {
				if rec := recover(); rec != nil {
					reject(panicError(rec, opName+"."+key))
				}
			}()
			res, ferr := fn(callCtx, goArgs)
			if ferr != nil {
				reject(ferr)
				return
			}
			if res == nil {
				settle(nil)
				return
			}
			settle(func(rt *moejs.Runtime) (moejs.Value, error) {
				outVal, cerr := rt.FromGo(res)
				if cerr != nil {
					return moejs.Undefined(), &protocol.BridgeError{Op: key, Reason: "cannot convert result", Err: cerr}
				}
				return outVal, nil
			})
		}()
		return p, nil
	})
}

func wrapModuleHostFuncs(opName string, loop *eventloop.Loop, callCtx context.Context, host map[string]HostFunc, async map[string]AsyncHostFunc) (map[string]any, error) {
	out := wrapHostFuncs(opName, host)
	for name, fn := range async {
		if _, exists := out[name]; exists {
			return nil, fmt.Errorf("host module %q: duplicate synchronous and asynchronous export %q", opName, name)
		}
		out[name] = wrapAsyncHostFunc(opName, name, loop, callCtx, fn)
	}
	return out, nil
}

// Start creates the JS runtime and event loop, loads mod and leaves the
// event loop running on its dedicated goroutine. Module top-level evaluation
// is bounded by ctx and ExecTimeout. On failure the loop is terminated and
// cleaned up before Start returns.
func (s *Script) Start(ctx context.Context, mod *Module) error {
	if mod == nil || mod.mod == nil {
		return &protocol.RuntimeError{Message: "nil module"}
	}
	if s.closed.Load() {
		return protocol.ErrClosed
	}
	if err := ctx.Err(); err != nil {
		return &protocol.TimeoutError{Stage: "load", Err: err}
	}
	if !s.started.CompareAndSwap(false, true) {
		return &protocol.RuntimeError{Message: "script already started"}
	}
	s.mod = mod

	rt := moejs.NewRuntime(moejs.Options{
		MemoryLimit:        s.opts.MemoryLimit,
		DisableDynamicCode: s.opts.DisableDynamicCode,
		MaxDynamicSource:   s.opts.MaxDynamicSource,
	})
	loop, err := eventloop.New(rt, eventloop.Options{
		OnError: func(loopErr error) {
			if loopErr == nil {
				return
			}
			mapped := MapError(loopErr, "loop", s.opts.ExecTimeout)
			s.reportAsyncError(mapped, nil)
		},
	})
	if err != nil {
		s.closed.Store(true)
		s.started.Store(false)
		return MapError(err, "load", s.opts.ExecTimeout)
	}
	callCtx, callCancel := context.WithCancel(context.Background())
	s.mu.Lock()
	s.loop = loop
	s.rt = rt
	s.callCancel = callCancel
	s.mu.Unlock()

	if err := loop.Start(); err != nil {
		s.closed.Store(true)
		s.release()
		return MapError(err, "load", s.opts.ExecTimeout)
	}

	err = s.runOnLoopSync(ctx, "load", func(rt *moejs.Runtime) error {
		s.loopGID.Store(goroutineID())
		return s.setupGlobalsAndLoad(rt, loop, callCtx)
	})
	if err != nil {
		s.closed.Store(true)
		s.release()
		return err
	}
	return nil
}

func (s *Script) setupGlobalsAndLoad(rt *moejs.Runtime, loop *eventloop.Loop, callCtx context.Context) error {
	var installed []string
	// Install only the capabilities the linked artifact actually imports;
	// unimported host modules are never exposed on globalThis. Each virtual
	// module captures and deletes its own global at top level, which runs
	// before the user entry body (module dependencies evaluate first).
	if (len(s.opts.BridgeHost) > 0 || len(s.opts.BridgeAsyncHost) > 0) && s.mod.requires("__mygo_bridge") {
		fns, err := wrapModuleHostFuncs("__mygo_bridge", loop, callCtx, s.opts.BridgeHost, s.opts.BridgeAsyncHost)
		if err != nil {
			return err
		}
		if err := rt.SetGlobal("__mygo_host", fns); err != nil {
			return err
		}
		installed = append(installed, "__mygo_host")
	}
	for _, hm := range s.opts.Modules {
		if hm.Global == "" || !s.mod.requires(hm.Specifier) {
			continue
		}
		fns, err := wrapModuleHostFuncs(hm.Specifier, loop, callCtx, hm.Host, hm.AsyncHost)
		if err != nil {
			return err
		}
		if err := rt.SetGlobal(hm.Global, fns); err != nil {
			return err
		}
		installed = append(installed, hm.Global)
	}
	if err := rt.Load(s.mod.mod); err != nil {
		return enrichExceptionStack(rt, err)
	}
	// The bridge / host virtual modules capture and delete their globals at
	// top level; defensively replace any still-installed ones with undefined
	// after Load as a second line of defence.
	for _, name := range installed {
		_ = rt.SetGlobal(name, moejs.Undefined())
	}
	return nil
}

func isFatal(err error) bool {
	code := protocol.CodeOf(err)
	return code == protocol.CodeTimeout || code == protocol.CodeMemoryLimit
}

// runOnLoopSync posts fn to the event loop goroutine and waits for it with a
// per-task timeout and context cancellation. A timeout interrupts the JS
// runtime and marks the Script failed.
func (s *Script) runOnLoopSync(ctx context.Context, stage string, fn func(*moejs.Runtime) error) error {
	if ctx == nil {
		ctx = context.Background()
	}
	if s.closed.Load() {
		return protocol.ErrClosed
	}
	if err := ctx.Err(); err != nil {
		return &protocol.TimeoutError{Stage: stage, Err: err}
	}
	loop, _, err := s.current()
	if err != nil {
		return err
	}
	timeout := s.opts.ExecTimeout
	ch := make(chan error, 1)
	posted := loop.RunOnLoop(func(rt *moejs.Runtime) {
		var callErr error
		func() {
			defer func() {
				if rec := recover(); rec != nil {
					callErr = panicError(rec, stage)
				}
			}()
			callErr = fn(rt)
		}()
		ch <- callErr
	})
	if !posted {
		if err := s.Failed(); err != nil {
			return err
		}
		return protocol.ErrClosed
	}
	var timeoutC <-chan time.Time
	if timeout > 0 {
		timer := time.NewTimer(timeout)
		defer timer.Stop()
		timeoutC = timer.C
	}
	select {
	case raw := <-ch:
		mapped := MapError(raw, stage, timeout)
		if isFatal(mapped) {
			s.setFailed(mapped)
		}
		if s.closed.Load() && raw != nil {
			// A Close raced the task; prefer ErrClosed when the task failed
			// due to termination.
			if errors.Is(mapped, protocol.ErrClosed) {
				return protocol.ErrClosed
			}
		}
		return mapped
	case <-timeoutC:
		select {
		case raw := <-ch:
			// The task finished at the same instant the timer fired.
			if raw == nil {
				return nil
			}
			mapped := MapError(raw, stage, timeout)
			if isFatal(mapped) {
				s.setFailed(mapped)
			}
			return mapped
		default:
		}
		cause := &protocol.TimeoutError{Stage: stage, Duration: timeout}
		loop.Interrupt(cause)
		select {
		case <-ch:
		case <-time.After(500 * time.Millisecond):
		}
		s.setFailed(cause)
		return cause
	case <-ctx.Done():
		select {
		case raw := <-ch:
			if raw == nil {
				return nil
			}
			mapped := MapError(raw, stage, timeout)
			if isFatal(mapped) {
				s.setFailed(mapped)
			}
			return mapped
		default:
		}
		loop.Interrupt(ctx.Err())
		select {
		case <-ch:
		case <-time.After(500 * time.Millisecond):
		}
		mapped := &protocol.TimeoutError{Stage: stage, Err: ctx.Err()}
		s.setFailed(mapped)
		return mapped
	}
}

func (s *Script) resolveHook(export string) (moejs.Hook, error) {
	if export == "" {
		return moejs.Hook{}, &protocol.RuntimeError{Message: "empty export name"}
	}
	if s.mod == nil || s.mod.mod == nil {
		return moejs.Hook{}, protocol.ErrClosed
	}
	h, err := s.mod.mod.Hook(export)
	if err != nil {
		return moejs.Hook{}, &protocol.RuntimeError{Message: fmt.Sprintf("export %q is not callable: %v", export, err), Cause: err}
	}
	return h, nil
}

// HasExport reports whether the loaded module exports a callable binding with
// this name. It is used to probe optional hooks such as development state
// export/restore without treating their absence as an error.
func (s *Script) HasExport(export string) bool {
	if s == nil || export == "" || s.closed.Load() || s.Failed() != nil {
		return false
	}
	if s.mod == nil || s.mod.mod == nil {
		return false
	}
	_, err := s.mod.mod.Hook(export)
	return err == nil
}

// RunClassicScript compiles source (a classic script, not an ES module) and
// executes it in this Script's existing runtime on the event-loop goroutine,
// returning the completion value converted to Go values. It is the controlled
// host path used by same-Runtime hot updates (Phase 5 HMR): it does NOT use
// eval/new Function and therefore works with DisableDynamicCode=true, while
// still being bounded by ctx and ExecTimeout and sharing the memory limit,
// host modules and bridge of the loaded Session.
//
// Compilation errors are returned as *protocol.CompileError (the Script stays
// usable). Script exceptions map to *protocol.RuntimeError; timeout/cancel and
// memory-limit failures are fatal and mark the Script failed, like Call.
func (s *Script) RunClassicScript(ctx context.Context, name string, source string) (any, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	if s.closed.Load() {
		return nil, protocol.ErrClosed
	}
	if f := s.Failed(); f != nil {
		return nil, f
	}
	stage := "script:" + name
	if err := ctx.Err(); err != nil {
		return nil, &protocol.TimeoutError{Stage: stage, Err: err}
	}
	compiled, cerr := moejs.CompileScriptWith(name, source, moejs.CompileOptions{Context: ctx})
	if cerr != nil {
		if ctx.Err() != nil {
			return nil, &protocol.TimeoutError{Stage: stage, Err: ctx.Err()}
		}
		if errors.Is(cerr, context.Canceled) || errors.Is(cerr, context.DeadlineExceeded) {
			return nil, &protocol.TimeoutError{Stage: stage, Err: cerr}
		}
		return nil, MapError(cerr, stage, 0)
	}
	var out any
	err := s.runOnLoopSync(ctx, stage, func(rt *moejs.Runtime) error {
		res, rerr := rt.RunScript(compiled)
		if rerr != nil {
			return enrichExceptionStack(rt, rerr)
		}
		if res.IsUndefined() {
			out = nil
			return nil
		}
		converted, terr := rt.ToGo(res)
		if terr != nil {
			return terr
		}
		out = converted
		return nil
	})
	if err != nil {
		return nil, err
	}
	return out, nil
}

// Call invokes an exported function on the event-loop goroutine and returns
// its result converted to Go values. It is bounded by ctx and ExecTimeout.
func (s *Script) Call(ctx context.Context, export string, args ...any) (any, error) {
	if s.closed.Load() {
		return nil, protocol.ErrClosed
	}
	if f := s.Failed(); f != nil {
		return nil, f
	}
	hook, err := s.resolveHook(export)
	if err != nil {
		return nil, err
	}
	var out any
	err = s.runOnLoopSync(ctx, "call:"+export, func(rt *moejs.Runtime) error {
		vals := make([]moejs.Value, len(args))
		for i, a := range args {
			v, cerr := rt.FromGo(a)
			if cerr != nil {
				return &protocol.BridgeError{Op: "call:" + export, Reason: fmt.Sprintf("invalid argument %d", i), Err: cerr}
			}
			vals[i] = v
		}
		res, cerr := rt.Call(hook, vals...)
		if cerr != nil {
			return enrichExceptionStack(rt, cerr)
		}
		if res.IsUndefined() {
			out = nil
			return nil
		}
		converted, terr := rt.ToGo(res)
		if terr != nil {
			return terr
		}
		out = converted
		return nil
	})
	if err != nil {
		return nil, err
	}
	return out, nil
}

// PostCall queues an exported function call asynchronously (UI -> JS event
// delivery). It does not block the caller; errors (including callback
// exceptions and timeouts) are delivered to onErr and SessionOptions.OnError
// on the event-loop goroutine. It returns false if the Script is closed,
// failed or terminated.
func (s *Script) PostCall(export string, args []any, onErr func(error)) bool {
	if s.closed.Load() || s.Failed() != nil {
		return false
	}
	hook, err := s.resolveHook(export)
	if err != nil {
		s.reportAsyncError(err, onErr)
		return false
	}
	loop, _, err := s.current()
	if err != nil {
		return false
	}
	stage := "event:" + export
	timeout := s.opts.ExecTimeout
	posted := loop.RunOnLoop(func(rt *moejs.Runtime) {
		var taskErr error
		func() {
			defer func() {
				if rec := recover(); rec != nil {
					taskErr = panicError(rec, stage)
				}
			}()
			var running atomic.Bool
			running.Store(true)
			var timer *time.Timer
			if timeout > 0 {
				timer = time.AfterFunc(timeout, func() {
					if running.Load() {
						loop.Interrupt(&protocol.TimeoutError{Stage: stage, Duration: timeout})
					}
				})
			}
			defer func() {
				running.Store(false)
				if timer != nil {
					timer.Stop()
				}
			}()
			vals := make([]moejs.Value, len(args))
			for i, a := range args {
				v, cerr := rt.FromGo(a)
				if cerr != nil {
					taskErr = &protocol.BridgeError{Op: stage, Reason: fmt.Sprintf("invalid argument %d", i), Err: cerr}
					return
				}
				vals[i] = v
			}
			if _, cerr := rt.Call(hook, vals...); cerr != nil {
				taskErr = cerr
				return
			}
		}()
		if taskErr == nil {
			return
		}
		mapped := MapError(taskErr, stage, timeout)
		if mapped == nil || errors.Is(mapped, protocol.ErrClosed) {
			return
		}
		if isFatal(mapped) {
			s.setFailed(mapped)
		}
		s.reportAsyncError(mapped, onErr)
	})
	return posted
}

func (s *Script) reportAsyncError(err error, extra func(error)) {
	if err == nil {
		return
	}
	if extra != nil {
		func() {
			defer func() { _ = recover() }()
			extra(err)
		}()
	}
	if s.opts.OnError != nil {
		func() {
			defer func() { _ = recover() }()
			s.opts.OnError(err)
		}()
	}
}

// ClearInterrupt clears a pending JS interrupt on the runtime. It is safe to
// call concurrently.
func (s *Script) ClearInterrupt() {
	s.mu.Lock()
	rt := s.rt
	s.mu.Unlock()
	if rt != nil {
		rt.ClearInterrupt()
	}
}

// ReleaseCallData drops references to host values held by the runtime and
// starts a new memory budget. In normal use Close calls it after terminating
// the loop.
func (s *Script) ReleaseCallData() {
	s.mu.Lock()
	rt := s.rt
	s.mu.Unlock()
	if rt != nil {
		rt.ReleaseCallData()
	}
}

func (s *Script) release() {
	s.mu.Lock()
	loop := s.loop
	rt := s.rt
	cancel := s.callCancel
	s.loop = nil
	s.rt = nil
	s.callCancel = nil
	s.mu.Unlock()
	if cancel != nil {
		cancel()
	}
	if loop != nil {
		loop.Terminate()
	}
	if rt != nil {
		rt.ClearInterrupt()
		rt.ReleaseCallData()
	}
}

// Close terminates the event loop and releases the runtime. It is idempotent.
// Calling Close from inside a JS callback (on the loop goroutine) is rejected
// with a *protocol.BridgeError instead of deadlocking.
func (s *Script) Close() error {
	if s.InLoop() {
		return &protocol.BridgeError{Op: "close", Reason: "Close must not be called from a JS callback or the event-loop goroutine"}
	}
	if !s.closed.CompareAndSwap(false, true) {
		return nil
	}
	s.release()
	return nil
}
