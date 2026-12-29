package devbridge

import (
	"context"
	"errors"
	"fmt"
	"os"
	"sync"
	"time"

	mygotsx "mygotsx"
	"mygotsx/protocol"
)

// Loader reads a compiled module artifact for an event outfile.
type Loader func(path string) (mygotsx.ModuleSource, error)

// ScriptLoader reads a classic-script HMR update payload for an event
// UpdateFile. Nil uses os.ReadFile.
type ScriptLoader func(path string) ([]byte, error)

// Result is the outcome of applying one build event on a host.
type Result struct {
	Event      Event
	Attempt    uint64
	Generation uint64
	// Reloaded reports whether the event called Instance.Reload (legacy,
	// initial HMR bootstrap, or HotUpdate fallback).
	Reloaded bool
	// HotUpdated reports whether the event succeeded through Instance.HotUpdate.
	HotUpdated bool
	// Fallback reports that HotUpdate was attempted and failed, and the host
	// then tried Instance.Reload with Event.Outfile.
	Fallback bool
	// HotUpdateErr preserves the original HotUpdate/load failure when Fallback
	// ran; Err is the final outcome error (nil if fallback Reload succeeded).
	HotUpdateErr error
	// HotUpdateResult carries the successful or attempted HotUpdate result.
	HotUpdateResult mygotsx.HotUpdateResult
	// Err is nil on success, the build failure (structured CompileError) for
	// OK=false events, or the error from loading/updating/reloading the artifact.
	Err error
}

// ErrStaleEvent reports a successful build event whose generation is not newer
// than the last successfully applied generation. Stale/duplicate events (for
// example a replayed manifest after a FileWatcher reconnect) are skipped
// without touching the Instance so they cannot overwrite newer UI or regress
// LastGoodGeneration.
var ErrStaleEvent = errors.New("devbridge: stale event")

// Host adapts Dev Bridge build events to a mygo-tsx Instance. It distinguishes
// successful artifacts from failed build notifications: OK=false events skip
// Reload/HotUpdate, keep the last good UI/Session, produce a structured
// CompileError and increment the attempt counter. For HMR update events
// (Mode "hmr" with UpdateFile set) Apply prefers Instance.HotUpdate and falls
// back to Instance.Reload(Event.Outfile) on failure or unsupported artifacts;
// events without UpdateFile (Reload builds and the initial HMR bootstrap) use
// Instance.Reload.
//
// Apply calls are serialized and successful events are filtered by monotonic
// Generation, so concurrent or out-of-order deliveries cannot let an older
// event (or its fallback Reload) overwrite newer UI; LastGoodGeneration never
// regresses.
type Host struct {
	// Instance is the target UI instance. Required for ok events.
	Instance *mygotsx.Instance
	// LoadSource overrides how ev.Outfile becomes a ModuleSource. Nil uses
	// mygotsx.FromFile.
	LoadSource Loader
	// LoadScript overrides how ev.UpdateFile is read. Nil uses os.ReadFile.
	LoadScript ScriptLoader
	// ReloadTimeout, when > 0, bounds one Apply's update/reload work with a
	// derived context deadline (the caller's earlier deadline still wins).
	ReloadTimeout time.Duration
	// OnResult, when set, is called after each Apply with the outcome. It must
	// not call Apply re-entrantly on the same Host.
	OnResult func(Result)

	applyMu sync.Mutex

	mu         sync.Mutex
	attempts   uint64
	lastResult Result
	lastGood   uint64
	lastFailed uint64
}

// Apply processes one build event. For OK=true it loads ev.Outfile and calls
// Instance.Reload (or, for HMR update events with UpdateFile, prefers
// Instance.HotUpdate and falls back to Reload); for OK=false it returns a
// structured CompileError without touching the Instance.
func (h *Host) Apply(ctx context.Context, ev Event) Result {
	if ctx == nil {
		ctx = context.Background()
	}
	// Serialize the full validate/apply/store sequence so concurrent events
	// cannot interleave Instance.HotUpdate/Reload calls or counter updates.
	h.applyMu.Lock()
	res := h.apply(ctx, ev)
	h.applyMu.Unlock()
	if h.OnResult != nil {
		h.OnResult(res)
	}
	return res
}

func (h *Host) apply(ctx context.Context, ev Event) Result {
	if err := ev.Validate(); err != nil {
		return Result{Event: ev, Attempt: h.nextAttempt(), Err: err}
	}
	if ev.OK {
		h.mu.Lock()
		lastGood := h.lastGood
		h.mu.Unlock()
		if lastGood > 0 && ev.Generation <= lastGood {
			res := Result{
				Event:      ev,
				Attempt:    h.nextAttempt(),
				Generation: ev.Generation,
				Err:        fmt.Errorf("%w: generation %d is not newer than last applied generation %d", ErrStaleEvent, ev.Generation, lastGood),
			}
			h.store(res, false)
			return res
		}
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
	rctx := ctx
	if h.ReloadTimeout > 0 {
		var cancel context.CancelFunc
		rctx, cancel = context.WithTimeout(ctx, h.ReloadTimeout)
		defer cancel()
	}
	if ev.UpdateFile != "" {
		return h.applyHotUpdate(rctx, ev, attempt)
	}
	return h.applyReload(rctx, ev, attempt, false, nil, mygotsx.HotUpdateResult{})
}

func (h *Host) applyHotUpdate(ctx context.Context, ev Event, attempt uint64) Result {
	loadScript := h.LoadScript
	if loadScript == nil {
		loadScript = os.ReadFile
	}
	script, err := loadScript(ev.UpdateFile)
	var huErr error
	var huRes mygotsx.HotUpdateResult
	if err != nil {
		huErr = fmt.Errorf("devbridge: load update payload %q: %w", ev.UpdateFile, err)
	} else {
		huRes, huErr = h.Instance.HotUpdate(ctx, mygotsx.HotUpdate{
			Generation: ev.HMRGeneration,
			Entry:      ev.Entry,
			Manifest:   append([]byte(nil), ev.UpdateManifest...),
			Script:     script,
		})
	}
	if huErr == nil {
		res := Result{
			Event:           ev,
			Attempt:         attempt,
			Generation:      ev.Generation,
			HotUpdated:      true,
			HotUpdateResult: huRes,
		}
		h.store(res, true)
		return res
	}
	// Fall back to a full Reload when the update fails or the loaded artifact
	// does not support HMR. Cancellation/closed sessions do not retry.
	if ctx.Err() != nil || errors.Is(huErr, protocol.ErrClosed) {
		res := Result{
			Event:           ev,
			Attempt:         attempt,
			Generation:      ev.Generation,
			HotUpdateErr:    huErr,
			HotUpdateResult: huRes,
			Err:             huErr,
		}
		h.store(res, false)
		return res
	}
	return h.applyReload(ctx, ev, attempt, true, huErr, huRes)
}

func (h *Host) applyReload(ctx context.Context, ev Event, attempt uint64, fallback bool, huErr error, huRes mygotsx.HotUpdateResult) Result {
	load := h.LoadSource
	if load == nil {
		load = mygotsx.FromFile
	}
	src, err := load(ev.Outfile)
	if err != nil {
		res := Result{
			Event:           ev,
			Attempt:         attempt,
			Generation:      ev.Generation,
			Fallback:        fallback,
			HotUpdateErr:    huErr,
			HotUpdateResult: huRes,
			Err:             err,
		}
		h.store(res, false)
		return res
	}
	err = h.Instance.Reload(ctx, src)
	res := Result{
		Event:           ev,
		Attempt:         attempt,
		Generation:      ev.Generation,
		Reloaded:        true,
		Fallback:        fallback,
		HotUpdateErr:    huErr,
		HotUpdateResult: huRes,
		Err:             err,
	}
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
		if res.Generation > h.lastGood {
			h.lastGood = res.Generation
		}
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

// LastGoodGeneration returns the generation of the last successful update or
// reload.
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
// skipped until a valid event appears; if the manifest disappears and later
// reappears (for example a dev server restart) watching continues and new
// events are emitted.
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
			// A vanished manifest is a dev-server connection drop: keep watching
			// and re-emit the next valid manifest even if its bytes match the
			// pre-drop manifest.
			if os.IsNotExist(err) {
				last = nil
			}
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

// WatchFileToBus connects a FileWatcher to a Bus (RunWatcher helper) so file-based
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
// build notifications from HotUpdate/Reload outcomes and fallbacks. Any
// Result with a non-nil Err is always rendered with ok=false.
func FormatResult(res Result) string {
	switch {
	case !res.Event.OK:
		return fmt.Sprintf("build generation=%d attempt=%d ok=false: %v", res.Event.Generation, res.Attempt, res.Err)
	case res.Err != nil && res.Fallback:
		return fmt.Sprintf("reload fallback generation=%d attempt=%d ok=false reloadErr=%v hotUpdateErr=%v", res.Event.Generation, res.Attempt, res.Err, res.HotUpdateErr)
	case res.Err != nil && res.HotUpdated:
		return fmt.Sprintf("hot-update generation=%d attempt=%d ok=false hotUpdateErr=%v", res.Event.Generation, res.Attempt, res.Err)
	case res.Err != nil && errors.Is(res.Err, ErrStaleEvent):
		return fmt.Sprintf("stale generation=%d attempt=%d ok=false: %v", res.Event.Generation, res.Attempt, res.Err)
	case res.Err != nil:
		return fmt.Sprintf("reload generation=%d attempt=%d ok=false reloadErr=%v", res.Event.Generation, res.Attempt, res.Err)
	case res.HotUpdated:
		return fmt.Sprintf("hot-update generation=%d attempt=%d ok=true", res.Event.Generation, res.Attempt)
	case res.Fallback:
		return fmt.Sprintf("reload fallback generation=%d attempt=%d ok=true hotUpdateErr=%v", res.Event.Generation, res.Attempt, res.HotUpdateErr)
	default:
		return fmt.Sprintf("reload generation=%d attempt=%d ok=true", res.Event.Generation, res.Attempt)
	}
}
