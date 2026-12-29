package devbridge

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"

	mygotsx "mygotsx"
	"mygotsx/protocol"
)

// Loader reads a compiled module artifact for an event outfile.
type Loader func(path string) (mygotsx.ModuleSource, error)

// Result is the outcome of applying one build event on a host.
type Result struct {
	Event      Event
	Attempt    uint64
	Generation uint64
	// Reloaded reports whether an ok event reached Instance.Reload. Failed
	// build events never reload the running UI.
	Reloaded bool
	// Err is nil on success, the build failure (structured CompileError) for
	// OK=false events, or the error from loading/reloading the artifact.
	Err error
}

// Host adapts Dev Bridge build events to a mygo-tsx Instance. It distinguishes
// successful artifacts from failed build notifications: OK=false events skip
// Reload, keep the last good UI/Session, produce a structured CompileError and
// increment the attempt counter. Apply is safe for concurrent calls (calls to
// Instance.Reload are serialized there as well).
type Host struct {
	// Instance is the target UI instance. Required for ok events.
	Instance *mygotsx.Instance
	// LoadSource overrides how ev.Outfile becomes a ModuleSource. Nil uses
	// mygotsx.FromFile.
	LoadSource Loader
	// ReloadTimeout, when > 0, bounds one reload with a derived context
	// deadline (the caller's earlier deadline still wins).
	ReloadTimeout time.Duration
	// OnResult, when set, is called after each Apply with the outcome. It must
	// not call Apply re-entrantly on the same Host.
	OnResult func(Result)

	mu         sync.Mutex
	attempts   uint64
	lastResult Result
	lastGood   uint64
	lastFailed uint64
}

// Apply processes one build event. For OK=true it loads ev.Outfile and calls
// Instance.Reload; for OK=false it returns a structured CompileError without
// touching the Instance.
func (h *Host) Apply(ctx context.Context, ev Event) Result {
	if ctx == nil {
		ctx = context.Background()
	}
	res := h.apply(ctx, ev)
	if h.OnResult != nil {
		h.OnResult(res)
	}
	return res
}

func (h *Host) apply(ctx context.Context, ev Event) Result {
	if err := ev.Validate(); err != nil {
		return Result{Event: ev, Attempt: h.nextAttempt(), Err: err}
	}
	attempt := h.nextAttempt()
	if !ev.OK {
		file := ev.Entry
		if file == "" {
			file = ev.Outfile
		}
		msg := "devbridge: build failed"
		if ev.Error != "" {
			msg += ": " + ev.Error
		}
		err := &protocol.CompileError{File: file, Message: msg}
		res := Result{Event: ev, Attempt: attempt, Generation: ev.Generation, Reloaded: false, Err: err}
		h.store(res, false)
		return res
	}
	if h.Instance == nil {
		err := errors.New("devbridge: host has no Instance")
		res := Result{Event: ev, Attempt: attempt, Generation: ev.Generation, Err: err}
		h.store(res, false)
		return res
	}
	load := h.LoadSource
	if load == nil {
		load = mygotsx.FromFile
	}
	src, err := load(ev.Outfile)
	if err != nil {
		res := Result{Event: ev, Attempt: attempt, Generation: ev.Generation, Err: err}
		h.store(res, false)
		return res
	}
	rctx := ctx
	if h.ReloadTimeout > 0 {
		var cancel context.CancelFunc
		rctx, cancel = context.WithTimeout(ctx, h.ReloadTimeout)
		defer cancel()
	}
	err = h.Instance.Reload(rctx, src)
	res := Result{Event: ev, Attempt: attempt, Generation: ev.Generation, Reloaded: true, Err: err}
	h.store(res, err == nil)
	return res
}

func (h *Host) nextAttempt() uint64 {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.attempts++
	return h.attempts
}

func (h *Host) store(res Result, good bool) {
	h.mu.Lock()
	h.lastResult = res
	if good {
		h.lastGood = res.Generation
	} else if !res.Event.OK {
		h.lastFailed = res.Generation
	}
	h.mu.Unlock()
}

// LastResult returns the most recent Apply result.
func (h *Host) LastResult() Result {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.lastResult
}

// Attempts returns how many events Apply has processed.
func (h *Host) Attempts() uint64 {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.attempts
}

// LastGoodGeneration returns the generation of the last successful reload.
func (h *Host) LastGoodGeneration() uint64 {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.lastGood
}

// LastFailedGeneration returns the generation reported by the last failed
// build event (CLI dev keeps the last successful generation on failure).
func (h *Host) LastFailedGeneration() uint64 {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.lastFailed
}

// FileWatcher polls a JSON manifest/event file and emits validated events when
// its bytes change. It supports both mygo-tsx dev manifests and custom
// builders writing the same schema. Malformed/partially written files are
// skipped until a valid event appears.
type FileWatcher struct {
	// Path is the manifest file to poll.
	Path string
	// Interval is the polling interval; <= 0 uses 50ms.
	Interval time.Duration
	// OnEvent receives each new validated event synchronously.
	OnEvent func(Event)
}

// Run polls until ctx is canceled. The first scan happens immediately so a
// manifest written before Run starts is not missed. Run returns nil on context
// cancellation and a non-nil error when Path is empty or OnEvent is nil.
func (w *FileWatcher) Run(ctx context.Context) error {
	if w == nil || w.Path == "" {
		return errors.New("devbridge: watcher path is empty")
	}
	if w.OnEvent == nil {
		return errors.New("devbridge: watcher OnEvent is nil")
	}
	if ctx == nil {
		ctx = context.Background()
	}
	interval := w.Interval
	if interval <= 0 {
		interval = 50 * time.Millisecond
	}
	var last []byte
	scan := func() {
		data, err := readFile(w.Path)
		if err != nil {
			return
		}
		if string(data) == string(last) {
			return
		}
		ev, err := Decode(data)
		if err != nil {
			return // partially written or invalid JSON; retry next tick
		}
		last = append(last[:0], data...)
		w.OnEvent(ev)
	}
	scan()
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return nil
		case <-ticker.C:
			scan()
		}
	}
}

// WatchBus connects a FileWatcher to a Bus (RunWatcher helper) so file-based
// builders and in-process builders share the same subscriber path.
func WatchFileToBus(ctx context.Context, path string, interval time.Duration, bus *Bus) error {
	if bus == nil {
		return errors.New("devbridge: nil bus")
	}
	w := &FileWatcher{
		Path:     path,
		Interval: interval,
		OnEvent:  func(ev Event) { _ = bus.Publish(ev) },
	}
	return w.Run(ctx)
}

// FormatResult is a small helper for host logs: it distinguishes ok/failed
// build notifications from Reload failures.
func FormatResult(res Result) string {
	switch {
	case !res.Event.OK:
		return fmt.Sprintf("build generation=%d attempt=%d ok=false: %v", res.Event.Generation, res.Attempt, res.Err)
	case res.Err != nil:
		return fmt.Sprintf("reload generation=%d attempt=%d ok=true reloadErr=%v", res.Event.Generation, res.Attempt, res.Err)
	default:
		return fmt.Sprintf("reload generation=%d attempt=%d ok=true", res.Event.Generation, res.Attempt)
	}
}
