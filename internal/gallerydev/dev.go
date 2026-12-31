package gallerydev

import (
	"context"
	"errors"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"sync"
	"time"

	mygotsx "mygotsx"
	"mygotsx/compiler"
	"mygotsx/protocol"
)

// hmrCompileOptions keeps the Gallery's HMR bootstrap small: source names and
// line/column mappings stay, but duplicated original source text is omitted.
var hmrCompileOptions = compiler.HMRCompileOptions{OmitSourcesContent: true}

// Options configures a Gallery dev session.
type Options struct {
	// ID is the default MountOptions.ID when Mount.ID is empty.
	ID string
	// Mount configures the loaded Instance.
	Mount mygotsx.MountOptions
	// Engine configures the Engine used to load the Gallery.
	Engine mygotsx.EngineOptions
	// SourceDir optionally overrides EnvSource discovery.
	SourceDir string
	// Entry optionally overrides the default ui.tsx entry name.
	Entry string
	// Watch enables the portable polling source watcher (default false on the
	// struct; use WatchEnabled() for the environment-controlled default).
	Watch bool
	// Legacy compiles a single-file non-HMR bundle instead of the per-module
	// HMR registry. It uses far less JavaScript heap memory; source changes
	// still reload when Watch is enabled, but reset instance state.
	Legacy bool
	// WatchInterval is the source polling interval (default 150ms).
	WatchInterval time.Duration
	// Debounce is the delay after a change before recompiling (default 50ms).
	Debounce time.Duration
	// Logf receives lifecycle/update messages. Nil uses log.Printf.
	Logf func(format string, args ...any)
	// OnError receives compile/HMR/reload errors that kept the old UI. Nil logs
	// them via Logf.
	OnError func(error)
	// OnUpdate receives each successfully applied update.
	OnUpdate func(UpdateResult)
}

// UpdateResult summarizes one applied source update.
type UpdateResult struct {
	// Mode is "hmr" for an incremental Instance.HotUpdate or "reload" for a
	// full Instance.Reload fallback.
	Mode string
	// Generation is the applied HMR generation (0 for reload fallback).
	Generation uint64
	// Reason describes what triggered the update.
	Reason string
	// HotUpdated reports an incremental HMR update was applied.
	HotUpdated bool
	// Reloaded reports a full Reload was applied.
	Reloaded bool
	// Fallback reports the update fell back to Reload because HMR capability
	// was unavailable.
	Fallback bool
	// HotUpdate carries the structured Instance.HotUpdate result.
	HotUpdate mygotsx.HotUpdateResult
}

// Dev owns a loaded Gallery Instance and optional source watcher.
type Dev struct {
	opts   Options
	source SourceConfig

	engine *mygotsx.Engine
	inst   *mygotsx.Instance

	applyMu sync.Mutex

	mu            sync.Mutex
	closed        bool
	lastBuild     *compiler.HMRBuild
	hmrGeneration uint64
	legacy        bool
	lastUpdate    UpdateResult
	lastErr       error

	cancel    context.CancelFunc
	watchDone chan struct{}
	watching  bool
}

// compactHMRBuild drops the bootstrap and per-module code/source-map payloads
// after they have been loaded. HMR diffing only needs module ids, hashes,
// component boundaries, styles and dependency metadata; keeping the compiled
// JS payloads in Go memory would duplicate the JS registry for the whole
// session.
func compactHMRBuild(b *compiler.HMRBuild) {
	if b == nil {
		return
	}
	b.Bootstrap = nil
	for i := range b.Modules {
		b.Modules[i].Code = ""
		b.Modules[i].SourceMap = ""
	}
}

// OpenSource compiles the Gallery source in process (HMR format unless Legacy
// is set), loads the initial Instance and optionally starts the source watcher.
// Compilation uses the workspace mygoui-tsx PackageSource when present.
func OpenSource(ctx context.Context, opts Options) (*Dev, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	source, err := Discover(DiscoverOptions{SourceDir: opts.SourceDir, Entry: opts.Entry})
	if err != nil {
		return nil, err
	}
	var initial sourceSnapshot
	if opts.Watch {
		initial = scanSourceRoots(source.WatchDirs)
	}
	var (
		build *compiler.HMRBuild
		inst  *mygotsx.Instance
	)
	if opts.Legacy {
		code, _, cerr := compiler.TransformFS(ctx, os.DirFS(source.SourceDir), source.Entry, source.Packages...)
		if cerr != nil {
			return nil, fmt.Errorf("gallerydev: compile %s: %w", filepath.Join(source.SourceDir, filepath.FromSlash(source.Entry)), cerr)
		}
		engine := mygotsx.NewEngine(opts.Engine)
		inst, err = engine.Load(ctx, mygotsx.FromBytesNamed("ui.js", code), mountOptions(opts))
		if err != nil {
			return nil, fmt.Errorf("gallerydev: load initial UI: %w", err)
		}
		d := &Dev{
			opts:   opts,
			source: source,
			engine: engine,
			inst:   inst,
			legacy: true,
		}
		d.startWatcher(ctx, initial)
		return d, nil
	}
	build, err = compiler.TransformFSHMROptions(ctx, os.DirFS(source.SourceDir), source.Entry, hmrCompileOptions, source.Packages...)
	if err != nil {
		return nil, fmt.Errorf("gallerydev: compile %s: %w", filepath.Join(source.SourceDir, filepath.FromSlash(source.Entry)), err)
	}
	if opts.Engine.MaxMemoryBytes == 0 {
		// HMR bootstraps embed per-module source maps; the full Gallery graph
		// needs headroom above the runtime's 32 MiB default during load.
		opts.Engine.MaxMemoryBytes = 64 << 20
	}
	engine := mygotsx.NewEngine(opts.Engine)
	inst, err = engine.Load(ctx, mygotsx.FromBytesNamed("ui.js", build.Bootstrap), mountOptions(opts))
	if err != nil {
		return nil, fmt.Errorf("gallerydev: load initial UI: %w", err)
	}
	compactHMRBuild(build)
	d := &Dev{
		opts:      opts,
		source:    source,
		engine:    engine,
		inst:      inst,
		lastBuild: build,
	}
	d.startWatcher(ctx, initial)
	return d, nil
}

func (d *Dev) startWatcher(ctx context.Context, initial sourceSnapshot) {
	if !d.opts.Watch {
		return
	}
	wctx, cancel := context.WithCancel(ctx)
	d.cancel = cancel
	d.watchDone = make(chan struct{})
	d.watching = true
	go func() {
		defer close(d.watchDone)
		d.watchLoop(wctx, initial)
	}()
}

// OpenPrebuilt loads an explicit prebuilt Gallery artifact without compiling
// source and without starting a watcher.
func OpenPrebuilt(ctx context.Context, path string, opts Options) (*Dev, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	src, err := mygotsx.FromFile(path)
	if err != nil {
		return nil, fmt.Errorf("gallerydev: read prebuilt UI %q: %w", path, err)
	}
	engine := mygotsx.NewEngine(opts.Engine)
	inst, err := engine.Load(ctx, src, mountOptions(opts))
	if err != nil {
		return nil, fmt.Errorf("gallerydev: load prebuilt UI %q: %w", path, err)
	}
	return &Dev{opts: opts, engine: engine, inst: inst}, nil
}

func mountOptions(opts Options) mygotsx.MountOptions {
	mount := opts.Mount
	if mount.ID == "" && opts.ID != "" {
		mount.ID = opts.ID
	}
	return mount
}

// Instance returns the loaded Gallery Instance.
func (d *Dev) Instance() *mygotsx.Instance {
	if d == nil {
		return nil
	}
	return d.inst
}

// Source returns the resolved source configuration (zero in prebuilt mode).
func (d *Dev) Source() SourceConfig {
	if d == nil {
		return SourceConfig{}
	}
	return d.source
}

// Watching reports whether the source watcher goroutine is active.
func (d *Dev) Watching() bool {
	if d == nil {
		return false
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.watching && !d.closed
}

// LastUpdate returns the most recent successful update result.
func (d *Dev) LastUpdate() UpdateResult {
	if d == nil {
		return UpdateResult{}
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.lastUpdate
}

// LastError returns the most recent reported update/compile error, if any. It
// is cleared by a later successful update.
func (d *Dev) LastError() error {
	if d == nil {
		return nil
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.lastErr
}

// Close stops the watcher (if running) and closes the Instance. It is
// idempotent.
func (d *Dev) Close() error {
	if d == nil {
		return nil
	}
	d.mu.Lock()
	if d.closed {
		d.mu.Unlock()
		return nil
	}
	d.closed = true
	cancel := d.cancel
	done := d.watchDone
	d.mu.Unlock()
	if cancel != nil {
		cancel()
	}
	if done != nil {
		<-done
	}
	if d.inst != nil {
		return d.inst.Close()
	}
	return nil
}

func (d *Dev) logf(format string, args ...any) {
	if d.opts.Logf != nil {
		d.opts.Logf(format, args...)
		return
	}
	log.Printf(format, args...)
}

func (d *Dev) reportError(err error) {
	if err == nil {
		return
	}
	d.mu.Lock()
	d.lastErr = err
	d.mu.Unlock()
	if d.opts.OnError != nil {
		d.opts.OnError(err)
		return
	}
	d.logf("gallerydev: %v", err)
}

func (d *Dev) watchLoop(ctx context.Context, initial sourceSnapshot) {
	snapshot := initial
	if snapshot == nil {
		snapshot = scanSourceRoots(d.source.WatchDirs)
	}
	interval := d.opts.WatchInterval
	if interval <= 0 {
		interval = 150 * time.Millisecond
	}
	debounce := d.opts.Debounce
	if debounce <= 0 {
		debounce = 50 * time.Millisecond
	}
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	var timer *time.Timer
	var timerC <-chan time.Time
	stopTimer := func() {
		if timer == nil {
			return
		}
		if !timer.Stop() {
			select {
			case <-timer.C:
			default:
			}
		}
		timer = nil
		timerC = nil
	}
	defer stopTimer()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			cur := scanSourceRoots(d.source.WatchDirs)
			if sameSourceSnapshot(snapshot, cur) {
				continue
			}
			snapshot = cur
			stopTimer()
			timer = time.NewTimer(debounce)
			timerC = timer.C
		case <-timerC:
			timer = nil
			timerC = nil
			if ctx.Err() != nil {
				return
			}
			d.reload(ctx, "file change")
		}
	}
}

// Apply recompiles the current source immediately and applies the result. It
// is used by tests and hosts that want a manual reload trigger; the watcher
// calls the same path.
func (d *Dev) Apply(ctx context.Context) (UpdateResult, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	return d.reload(ctx, "manual")
}

func (d *Dev) reload(ctx context.Context, reason string) (UpdateResult, error) {
	d.applyMu.Lock()
	defer d.applyMu.Unlock()
	d.mu.Lock()
	if d.closed {
		d.mu.Unlock()
		return UpdateResult{}, protocol.ErrClosed
	}
	legacy := d.legacy
	prev := d.lastBuild
	prevGen := d.hmrGeneration
	d.mu.Unlock()

	if d.source.SourceDir == "" {
		err := errors.New("gallerydev: no source configured (prebuilt artifact mode)")
		d.reportError(err)
		return UpdateResult{}, err
	}
	if legacy || prev == nil {
		return d.reloadLegacy(ctx, reason, false, UpdateResult{})
	}
	if err := ctx.Err(); err != nil {
		d.reportError(err)
		return UpdateResult{}, err
	}
	fsys := os.DirFS(d.source.SourceDir)
	next, err := compiler.TransformFSHMROptions(ctx, fsys, d.source.Entry, hmrCompileOptions, d.source.Packages...)
	if err != nil {
		err = fmt.Errorf("gallerydev: compile %s: %w", filepath.Join(d.source.SourceDir, filepath.FromSlash(d.source.Entry)), err)
		d.reportError(err)
		return UpdateResult{}, err
	}
	nextGen := prevGen + 1
	script, manifest, err := compiler.BuildHMRUpdate(prev, next, nextGen)
	if err != nil {
		err = fmt.Errorf("gallerydev: build HMR update: %w", err)
		d.reportError(err)
		return UpdateResult{}, err
	}
	res, err := d.inst.HotUpdate(ctx, mygotsx.HotUpdate{
		Generation: nextGen,
		Entry:      next.EntryID,
		Manifest:   manifest,
		Script:     script,
	})
	if err == nil {
		compactHMRBuild(next)
		out := UpdateResult{
			Mode:       "hmr",
			Generation: nextGen,
			Reason:     reason,
			HotUpdated: true,
			HotUpdate:  res,
		}
		d.mu.Lock()
		d.lastBuild = next
		d.hmrGeneration = nextGen
		d.lastUpdate = out
		d.lastErr = nil
		d.mu.Unlock()
		d.logf("gallerydev: hot-updated generation %d (modules=%v styles=%v rerendered=%d preserved=%d, %s)",
			nextGen, res.UpdatedModules, res.UpdatedStyles, res.RerenderedComponents, res.PreservedInstances, reason)
		if d.opts.OnUpdate != nil {
			d.opts.OnUpdate(out)
		}
		return out, nil
	}
	if ctx.Err() != nil || protocol.HotUpdateStageOf(err) == protocol.HotUpdateStageClosed {
		d.reportError(err)
		return UpdateResult{}, err
	}
	if protocol.HotUpdateStageOf(err) == protocol.HotUpdateStageCapability {
		// The running Instance is not an HMR artifact (for example a legacy
		// prebuilt artifact was loaded). Fall back to a full Reload path.
		d.logf("gallerydev: HMR unavailable (%v); falling back to Reload", err)
		out, rerr := d.reloadLegacy(ctx, reason, true, UpdateResult{HotUpdate: res})
		if rerr == nil {
			d.mu.Lock()
			d.legacy = true
			d.mu.Unlock()
		}
		return out, rerr
	}
	err = fmt.Errorf("gallerydev: hot update generation %d failed: %w", nextGen, err)
	d.reportError(err)
	return UpdateResult{}, err
}

func (d *Dev) reloadLegacy(ctx context.Context, reason string, fallback bool, base UpdateResult) (UpdateResult, error) {
	if err := ctx.Err(); err != nil {
		d.reportError(err)
		return UpdateResult{}, err
	}
	code, _, err := compiler.TransformFS(ctx, os.DirFS(d.source.SourceDir), d.source.Entry, d.source.Packages...)
	if err != nil {
		err = fmt.Errorf("gallerydev: compile %s: %w", filepath.Join(d.source.SourceDir, filepath.FromSlash(d.source.Entry)), err)
		d.reportError(err)
		return UpdateResult{}, err
	}
	if err := d.inst.Reload(ctx, mygotsx.FromBytesNamed("ui.js", code)); err != nil {
		err = fmt.Errorf("gallerydev: reload UI: %w", err)
		d.reportError(err)
		return UpdateResult{}, err
	}
	out := UpdateResult{
		Mode:       "reload",
		Generation: 0,
		Reason:     reason,
		Reloaded:   true,
		Fallback:   fallback,
		HotUpdate:  base.HotUpdate,
	}
	d.mu.Lock()
	d.lastBuild = nil
	d.hmrGeneration = 0
	d.lastUpdate = out
	d.lastErr = nil
	d.mu.Unlock()
	d.logf("gallerydev: reloaded source (%s)", reason)
	if d.opts.OnUpdate != nil {
		d.opts.OnUpdate(out)
	}
	return out, nil
}
