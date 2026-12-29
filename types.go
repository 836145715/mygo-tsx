package mygotsx

import (
	"sync"
	"sync/atomic"

	"mygotsx/adapter/mygo"
	"mygotsx/protocol"
	"mygotsx/reconciler"
)

// ReloadStatus is a point-in-time snapshot of an Instance's reload history.
// Generation starts at 1 for the initial Load and increments after each
// successful Reload; Attempts counts every Reload call that started while the
// instance was open (including validation/compile failures and cancellations).
type ReloadStatus struct {
	Generation            uint64
	Attempts              uint64
	Successes             uint64
	Failures              uint64
	Rollbacks             uint64
	LastSuccessAttempt    uint64
	LastSuccessGeneration uint64
	LastFailureAttempt    uint64
	LastFailureStage      string
	LastOK                bool
}

// HotUpdateStatus is a point-in-time snapshot of an Instance's same-Session
// HMR update history. Generation starts at 0 (initial Load) and becomes the
// generation of the last successful HotUpdate. Attempts counts every hot
// update attempt while the instance was open; Rollbacks counts failed
// script-evaluation transactions that rolled back in the JS registry;
// CompileFailures counts compile/source/capability failures before script
// execution.
type HotUpdateStatus struct {
	Generation               uint64
	Attempts                 uint64
	Successes                uint64
	Failures                 uint64
	Rollbacks                uint64
	CompileFailures          uint64
	LastUpdatedModules       []string
	LastRemovedModules       []string
	LastRerenderedComponents int
	LastPreservedInstances   int
	LastRenderFailures       int
	LastFailureStage         string
	LastOK                   bool
}

// HotUpdate is one same-Session hot module replacement payload. Generation is
// the monotonic HMR generation and must equal the next generation after the
// last successful update (generation jump/skip is rejected); it must also match
// the Generation and BaseGeneration/PrevHashes baseline in Manifest and the
// generation returned by the kernel script. Entry is the entry module ID (may
// be left empty when Manifest carries it), Manifest is the JSON HMRManifest
// metadata (optional for low-level script callers, recommended for updates),
// and Script is the classic-script payload produced by BuildHMRUpdate /
// `mygo-tsx build --hmr` dev updates. HotUpdate is opt-in: it requires an
// artifact built in HMR format; legacy ESM artifacts fail with stage
// "capability" and continue to use Instance.Reload.
type HotUpdate struct {
	Generation uint64
	Entry      string
	Manifest   []byte
	Script     []byte
}

// HotUpdateResult is the outcome of one successful Instance.HotUpdate /
// Session.ApplyHotUpdate transaction.
type HotUpdateResult = reconciler.HotUpdateResult

// DevStateSnapshot is an explicit, coarse-grained developer state snapshot
// used to restore declared state after a development Reload. Host holds
// host-declared JSON-shaped state; JS holds the value returned by the
// module's explicit dev state snapshot hook (defineDevState). This is NOT
// module-level HMR or automatic signal/store preservation.
type DevStateSnapshot struct {
	Host map[string]any `json:"host,omitempty"`
	JS   any            `json:"js,omitempty"`
	// Generation records the successful session generation the snapshot was
	// exported from.
	Generation uint64 `json:"generation,omitempty"`
}

// DevStateHooks are optional host callbacks for explicit state
// snapshot/injection. ExportHost runs before a Reload swap and returns the
// host state to keep; ImportHost runs before the new Session mounts (and on
// manual RestoreDevState) to apply the snapshot. Both are called on the
// goroutine invoking Reload/Export/Restore, not on the JS loop; hooks must be
// safe for that use and must not call Instance.Reload/Close re-entrantly.
type DevStateHooks struct {
	ExportHost func() (map[string]any, error)
	ImportHost func(state map[string]any) error
}

// Instance is one loaded module mounted into a UI area. It owns an isolated
// Session (handles, event loop, memory limit).
type Instance struct {
	engine  *Engine
	id      string
	adapter *mygo.Adapter

	lifecycle  *ctxLock
	session    *reconciler.Session
	active     atomic.Pointer[reconciler.Session]
	lastOpts   MountOptions
	lastSrc    ModuleSource
	hasLastSrc bool
	cleanups   []func()

	closed atomic.Bool
	errMu  sync.Mutex
	err    error

	reloadMu     sync.Mutex
	reloadStatus ReloadStatus

	hotUpdateMu     sync.Mutex
	hotUpdateStatus HotUpdateStatus
	hmrEnabled      bool
	meta            protocol.Meta

	devStateMu      sync.Mutex
	devStateEnabled bool
	devStateHooks   DevStateHooks

	devToolsMu      sync.Mutex
	devToolsEnabled bool
	devToolsHistory []DevToolsHistoryEvent

	store *InstanceStore
}

// hostSession is the per-Session HostSession implementation running cleanup
// hooks registered by host module/service factories.
type hostSession struct {
	id  string
	mu  sync.Mutex
	fns []func()
}

// InstanceStats is a point-in-time snapshot of an Instance's active Session
// for host diagnostics and tests. All counts are zero after Close.
type InstanceStats struct {
	// Nodes, Styles and Callbacks are the current Session handle-table sizes.
	Nodes     int
	Styles    int
	Callbacks int
	// PendingOps is the number of buffered-but-uncommitted bridge ops.
	PendingOps int
	// DroppedOps counts bridge ops/events discarded after close or failure.
	DroppedOps uint64
	// Batches counts committed batches applied or queued by the Session.
	Batches uint64
	// AppliedOps counts bridge ops applied on the UI thread.
	AppliedOps uint64
	// Builds, Cleanups and Reloads are adapter counters for node builds,
	// OnCleanup callbacks and reload root replacements.
	Builds   uint64
	Cleanups uint64
	Reloads  uint64
	// CanvasDraws counts offscreen Canvas redraws; LiveCanvases is the number
	// of offscreen Canvas resources retained by live node records.
	CanvasDraws  uint64
	LiveCanvases int
	// LiveShaders is the number of ShaderBox node records retaining a compiled
	// shader reference (zero after unmount/Close/Reload rollback cleanup).
	LiveShaders int

	// Generation is the current successful session generation (1 after the
	// initial Load, incremented by each successful Reload). ReloadAttempts,
	// ReloadSuccesses, ReloadFailures and ReloadRollbacks are instance-level
	// reload counters, reported only while the instance is open.
	Generation      uint64
	ReloadAttempts  uint64
	ReloadSuccesses uint64
	ReloadFailures  uint64
	ReloadRollbacks uint64

	// HMRGeneration, HotUpdateAttempts, HotUpdateSuccesses, HotUpdateFailures
	// and HotUpdateRollbacks are same-Session HMR counters. HMRGeneration is 0
	// until the first successful HotUpdate and otherwise matches the kernel's
	// update generation.
	HMRGeneration      uint64
	HotUpdateAttempts  uint64
	HotUpdateSuccesses uint64
	HotUpdateFailures  uint64
	HotUpdateRollbacks uint64
}

// InstanceDiagnostics is a public point-in-time snapshot for host logging and
// AI repair loops. Error remains the original structured error (use
// protocol.CodeOf to classify). Reload carries the cumulative reload history
// (success/failure/rollback counts, generation and last failure stage).
type InstanceDiagnostics struct {
	ID        string
	State     string // "active", "error", "closed" or "idle"
	ErrCode   string
	Error     error
	Stats     InstanceStats
	Reload    ReloadStatus
	HotUpdate HotUpdateStatus
	// Location is the unified source location for the current error: compile
	// location for CompileError or runtime-mapped TSX location for
	// RuntimeError (DevMode HMR source maps only; nil when unavailable).
	Location *protocol.SourceLocation
}
