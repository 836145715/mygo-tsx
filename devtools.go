package mygotsx

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"mygotsx/protocol"
)

// ErrDevToolsDisabled is returned by DevToolsSnapshot/DevToolsJSON when DevTools
// are not enabled (default) or when the engine is not in DevMode (Release).
var ErrDevToolsDisabled = errors.New("mygotsx: dev tools are disabled")

// DevToolsModule summarizes one HMR module-registry entry.
type DevToolsModule struct {
	Hash        string            `json:"hash"`
	InitHash    string            `json:"initHash"`
	Evals       int               `json:"evals"`
	Deps        []string          `json:"deps,omitempty"`
	Components  map[string]string `json:"components,omitempty"`
	Exports     []string          `json:"exports,omitempty"`
	SelfAccept  bool              `json:"selfAccept,omitempty"`
	AcceptSpecs []string          `json:"acceptSpecs,omitempty"`
}

// DevToolsComponent summarizes one mounted HMR component proxy instance.
type DevToolsComponent struct {
	ProxyID   string         `json:"proxyId"`
	Signature string         `json:"signature"`
	Renders   int            `json:"renders"`
	Failed    bool           `json:"failed"`
	HostID    uint32         `json:"hostId,omitempty"`
	Props     map[string]any `json:"props,omitempty"`
}

// DevToolsHMRUpdate is one HMR update history entry (success or rollback).
type DevToolsHMRUpdate struct {
	Generation     uint64   `json:"generation"`
	OK             bool     `json:"ok"`
	RolledBack     bool     `json:"rolledBack"`
	Updated        []string `json:"updated,omitempty"`
	Added          []string `json:"added,omitempty"`
	Removed        []string `json:"removed,omitempty"`
	Reevaluated    []string `json:"reevaluated,omitempty"`
	Accepted       []string `json:"accepted,omitempty"`
	Styles         []string `json:"styles,omitempty"`
	Rerendered     int      `json:"rerendered"`
	Preserved      int      `json:"preserved"`
	RenderFailures int      `json:"renderFailures"`
}

// DevToolsHMR is the HMR module graph/update snapshot reported by the kernel.
type DevToolsHMR struct {
	Generation           uint64                    `json:"generation"`
	Updates              uint64                    `json:"updates"`
	Rollbacks            uint64                    `json:"rollbacks"`
	DisposeErrors        int                       `json:"disposeErrors"`
	AcceptErrors         int                       `json:"acceptErrors"`
	LastChangedInstances int                       `json:"lastChangedInstances"`
	LastReevaluated      int                       `json:"lastReevaluated"`
	LastAccepted         int                       `json:"lastAccepted"`
	LastAppliedStyles    int                       `json:"lastAppliedStyles"`
	FailedInstances      int                       `json:"failedInstances"`
	StateCells           int                       `json:"stateCells"`
	Modules              map[string]DevToolsModule `json:"modules"`
	Renders              map[string]int            `json:"renders"`
	Instances            []DevToolsComponent       `json:"instances"`
	History              []DevToolsHMRUpdate       `json:"history"`
	Styles               map[string]any            `json:"styles,omitempty"`
	Stores               any                       `json:"stores,omitempty"`
	LastResult           any                       `json:"lastResult,omitempty"`
}

// DevToolsReactive summarizes lightweight core signal/effect/owner counters
// (counts only; no object references are retained).
type DevToolsReactive struct {
	Enabled            bool `json:"enabled"`
	SignalsCreated     int  `json:"signalsCreated"`
	EffectsCreated     int  `json:"effectsCreated"`
	ActiveEffects      int  `json:"activeEffects"`
	OwnersCreated      int  `json:"ownersCreated"`
	ActiveOwners       int  `json:"activeOwners"`
	CleanupsRegistered int  `json:"cleanupsRegistered"`
	ActiveCleanups     int  `json:"activeCleanups"`
}

// DevToolsError is the current structured error summary in a snapshot.
type DevToolsError struct {
	Code     string                   `json:"code,omitempty"`
	Message  string                   `json:"message"`
	Phase    string                   `json:"phase,omitempty"`
	Location *protocol.SourceLocation `json:"location,omitempty"`
}

// DevToolsHistoryEvent records Reload, HotUpdate and error history entries while
// DevTools are enabled.
type DevToolsHistoryEvent struct {
	Kind       string                   `json:"kind"`
	Generation uint64                   `json:"generation,omitempty"`
	Stage      string                   `json:"stage,omitempty"`
	OK         bool                     `json:"ok"`
	Code       string                   `json:"code,omitempty"`
	Message    string                   `json:"message,omitempty"`
	Location   *protocol.SourceLocation `json:"location,omitempty"`
}

// DevToolsSnapshot is the opt-in development diagnostics snapshot: HMR module
// graph/components/history, lightweight reactive counters, node/resource stats
// (Stats/Reload/HotUpdate) and the current error/history timeline. It is only
// available in DevMode after EnableDevTools; Release sessions always return
// ErrDevToolsDisabled.
type DevToolsSnapshot struct {
	Enabled    bool                   `json:"enabled"`
	DevMode    bool                   `json:"devMode"`
	Stats      InstanceStats          `json:"stats"`
	Reload     ReloadStatus           `json:"reload"`
	HotUpdate  HotUpdateStatus        `json:"hotUpdate"`
	HMR        *DevToolsHMR           `json:"hmr,omitempty"`
	Components []DevToolsComponent    `json:"components,omitempty"`
	Reactive   DevToolsReactive       `json:"reactive"`
	Error      *DevToolsError         `json:"error,omitempty"`
	History    []DevToolsHistoryEvent `json:"history,omitempty"`
}

// EnableDevTools opt-ins to the development diagnostics snapshot API. It only
// succeeds in EngineOptions.DevMode; Release engines and closed instances
// return false and never collect or expose DevTools data.
func (ins *Instance) EnableDevTools() bool {
	if ins.closed.Load() || ins.engine == nil || !ins.engine.opts.DevMode {
		return false
	}
	ins.devToolsMu.Lock()
	ins.devToolsEnabled = true
	ins.devToolsMu.Unlock()
	return true
}

// DisableDevTools turns off DevTools queries and stops recording new history
// events. Existing history is kept until the instance closes.
func (ins *Instance) DisableDevTools() {
	ins.devToolsMu.Lock()
	ins.devToolsEnabled = false
	ins.devToolsMu.Unlock()
}

// DevToolsEnabled reports whether DevTools is currently enabled (always false
// in Release or after Close).
func (ins *Instance) DevToolsEnabled() bool {
	if ins.closed.Load() || ins.engine == nil || !ins.engine.opts.DevMode {
		return false
	}
	ins.devToolsMu.Lock()
	defer ins.devToolsMu.Unlock()
	return ins.devToolsEnabled
}

func (ins *Instance) devToolsIsEnabled() bool {
	if ins.closed.Load() || ins.engine == nil || !ins.engine.opts.DevMode {
		return false
	}
	ins.devToolsMu.Lock()
	defer ins.devToolsMu.Unlock()
	return ins.devToolsEnabled
}

func (ins *Instance) recordDevToolsEvent(ev DevToolsHistoryEvent) {
	if ins.closed.Load() || ins.engine == nil || !ins.engine.opts.DevMode {
		return
	}
	ins.devToolsMu.Lock()
	defer ins.devToolsMu.Unlock()
	if !ins.devToolsEnabled {
		return
	}
	ins.devToolsHistory = append(ins.devToolsHistory, ev)
	if len(ins.devToolsHistory) > 50 {
		ins.devToolsHistory = append([]DevToolsHistoryEvent(nil), ins.devToolsHistory[len(ins.devToolsHistory)-50:]...)
	}
}

func devToolsErrorSummary(err error) *DevToolsError {
	if err == nil {
		return nil
	}
	out := &DevToolsError{
		Code:     protocol.CodeOf(err),
		Message:  err.Error(),
		Location: errorSourceLocation(err),
	}
	var rte *protocol.RuntimeError
	if errors.As(err, &rte) {
		out.Phase = rte.Phase
	}
	return out
}

// DevToolsSnapshot returns a point-in-time development diagnostics snapshot.
// Calls are serialized with the Session's script loop via Script.Call (skipped
// when called from a JS callback); Stats/Reload/HotUpdate summaries remain
// available even if the artifact predates the snapshot export. It returns
// ErrDevToolsDisabled unless EnableDevTools succeeded in DevMode.
func (ins *Instance) DevToolsSnapshot() (DevToolsSnapshot, error) {
	if ins.closed.Load() {
		return DevToolsSnapshot{}, protocol.ErrClosed
	}
	if !ins.devToolsIsEnabled() {
		return DevToolsSnapshot{}, ErrDevToolsDisabled
	}
	snap := DevToolsSnapshot{
		Enabled:   true,
		DevMode:   ins.engine != nil && ins.engine.opts.DevMode,
		Stats:     ins.Stats(),
		Reload:    ins.ReloadStatus(),
		HotUpdate: ins.HotUpdateStatus(),
	}
	ins.devToolsMu.Lock()
	snap.History = append([]DevToolsHistoryEvent(nil), ins.devToolsHistory...)
	ins.devToolsMu.Unlock()
	snap.Error = devToolsErrorSummary(ins.Err())

	sess := ins.active.Load()
	if sess != nil {
		script := sess.Script()
		if script != nil && !script.InLoop() {
			if failed := script.Failed(); failed != nil {
				return snap, fmt.Errorf("devtools snapshot: script failed: %w", failed)
			}
			if script.HasExport("__mygo_devtools_snapshot") {
				// Do not use a short context timeout here: Script.Call interrupts the
				// event loop on context expiry, which would poison a healthy Session.
				raw, err := script.Call(context.Background(), "__mygo_devtools_snapshot")
				if err != nil {
					return snap, fmt.Errorf("devtools snapshot: %w", err)
				}
				text, ok := raw.(string)
				if !ok || text == "" {
					return snap, fmt.Errorf("devtools snapshot: expected non-empty JSON string, got %T", raw)
				}
				var jsSnap struct {
					Core *DevToolsReactive `json:"core"`
					HMR  *DevToolsHMR      `json:"hmr"`
				}
				if err := json.Unmarshal([]byte(text), &jsSnap); err != nil {
					return snap, fmt.Errorf("devtools snapshot: invalid JSON: %w", err)
				}
				if jsSnap.Core != nil {
					snap.Reactive = *jsSnap.Core
				}
				if jsSnap.HMR != nil {
					snap.HMR = jsSnap.HMR
					snap.Components = jsSnap.HMR.Instances
				}
			}
		}
	}
	return snap, nil
}

// DevToolsJSON returns the DevTools snapshot as indented JSON.
func (ins *Instance) DevToolsJSON() ([]byte, error) {
	snap, err := ins.DevToolsSnapshot()
	if err != nil {
		return nil, err
	}
	return json.MarshalIndent(snap, "", "  ")
}
