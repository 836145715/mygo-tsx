// Package devbridge defines a builder-agnostic development-time contract for
// mygo-tsx UI hot reload: build result events, subscription/channel
// notification, manifest/file watching and a host adapter that turns events
// into Instance.Reload or same-Session Instance.HotUpdate calls.
//
// The package does not depend on any specific builder or CLI. @mygo-tsx/cli
// dev is the first integrator (it writes manifest.json and runs callbacks), but
// custom build scripts, editors or dev servers can publish the same Event
// shape directly through a Bus, write the same manifest JSON read by
// FileWatcher, or call Host.Apply themselves. Build failures are delivered as
// events with OK=false and are never passed to Instance.Reload/HotUpdate; they
// leave the running Session/UI intact and are surfaced as structured
// CompileError results for host diagnostics.
//
// Schema v2 extends schema v1 with optional HMR fields (mode, updateFile,
// updateManifest, hmrGeneration, sourceMaps). Schema 0/1 manifests remain
// accepted and use the legacy Reload path.
package devbridge

import (
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"
)

// SchemaVersion is the current Dev Bridge event/manifest schema version.
const SchemaVersion = 2

// SourceMapRef is one source-map notification carried by a schema v2 event.
// The HMR update script already embeds module source maps for DevMode runtime
// mapping; MapFile is an optional sidecar file written by the CLI for external
// tooling.
type SourceMapRef struct {
	Module  string `json:"module"`
	Source  string `json:"source,omitempty"`
	MapFile string `json:"mapFile,omitempty"`
}

// Event is the neutral build-result notification shared by builders, dev
// servers and hosts. JSON field names are compatible with mygo-tsx dev's
// manifest.json so old manifests (without "schema") can still be decoded.
type Event struct {
	// Schema is the event schema version (SchemaVersion for schema v2 tools;
	// 0/1 are accepted as legacy Reload manifests).
	Schema     int       `json:"schema,omitempty"`
	Generation uint64    `json:"generation"`
	OK         bool      `json:"ok"`
	Outfile    string    `json:"outfile,omitempty"`
	Entry      string    `json:"entry,omitempty"`
	ModuleID   string    `json:"moduleId,omitempty"`
	BuiltAt    time.Time `json:"builtAt,omitzero"`
	Error      string    `json:"error,omitempty"`

	// Mode identifies the build workflow for schema v2: "reload" (legacy
	// whole-Session Reload; also the zero/empty default) or "hmr" (artifact is
	// an HMR bootstrap; update events also carry UpdateFile/UpdateManifest).
	Mode string `json:"mode,omitempty"`
	// HMRGeneration is the monotonic same-Session HotUpdate generation for an
	// HMR update event (the initial bootstrap event has 0).
	HMRGeneration uint64 `json:"hmrGeneration,omitempty"`
	// UpdateFile is the path to a classic-script HMR update payload for
	// Instance.HotUpdate. Empty means the event is a full Reload of Outfile.
	UpdateFile string `json:"updateFile,omitempty"`
	// UpdateManifest is the JSON HMRManifest accompanying UpdateFile (embedded
	// object, not a file path).
	UpdateManifest json.RawMessage `json:"updateManifest,omitempty"`
	// SourceMaps notifies which source maps were regenerated (module/source/
	// optional sidecar mapFile path). Informational for hosts/tooling.
	SourceMaps []SourceMapRef `json:"sourceMaps,omitempty"`
}

func (e Event) hasHMRFields() bool {
	return e.Mode == "hmr" || e.Mode == "reload" || e.HMRGeneration != 0 ||
		e.UpdateFile != "" || len(e.UpdateManifest) > 0 || len(e.SourceMaps) > 0
}

// Validate checks event invariants. Successful events require an outfile;
// failed events require an error message. A zero Schema is treated as legacy
// and accepted; schema v1 is legacy Reload and schema v2 is current. HMR
// fields require schema v2. HMR update events require both UpdateFile and a
// valid JSON UpdateManifest.
func (e Event) Validate() error {
	if e.Schema != 0 && e.Schema != 1 && e.Schema != SchemaVersion {
		return fmt.Errorf("devbridge: unsupported schema %d (want 0, 1 or %d)", e.Schema, SchemaVersion)
	}
	if e.hasHMRFields() && e.Schema != SchemaVersion {
		return fmt.Errorf("devbridge: HMR fields require schema %d (got %d)", SchemaVersion, e.Schema)
	}
	if e.Mode != "" && e.Mode != "reload" && e.Mode != "hmr" {
		return fmt.Errorf("devbridge: unsupported mode %q (want reload or hmr)", e.Mode)
	}
	if e.Generation == 0 {
		// Generation 0 is valid for a failed build before the first success,
		// but successful builds are monotonic starting at 1.
		if e.OK {
			return errors.New("devbridge: ok event requires generation >= 1")
		}
	}
	if e.OK {
		if strings.TrimSpace(e.Outfile) == "" {
			return errors.New("devbridge: ok event requires outfile")
		}
	} else if strings.TrimSpace(e.Error) == "" {
		return errors.New("devbridge: failed event requires error")
	}
	if (e.UpdateFile == "") != (len(e.UpdateManifest) == 0) {
		return errors.New("devbridge: hmr update event requires updateFile and updateManifest together")
	}
	if len(e.UpdateManifest) > 0 {
		if !json.Valid(e.UpdateManifest) {
			return errors.New("devbridge: updateManifest must be valid JSON")
		}
		var man struct {
			HMRSchema  int    `json:"hmrSchema"`
			Generation uint64 `json:"generation"`
			Entry      string `json:"entry"`
		}
		if err := json.Unmarshal(e.UpdateManifest, &man); err != nil {
			return fmt.Errorf("devbridge: decode updateManifest: %w", err)
		}
		if man.HMRSchema != 0 && man.HMRSchema != 1 {
			return fmt.Errorf("devbridge: unsupported updateManifest hmrSchema %d", man.HMRSchema)
		}
	}
	for i, sm := range e.SourceMaps {
		if strings.TrimSpace(sm.Module) == "" {
			return fmt.Errorf("devbridge: sourceMaps[%d] requires module", i)
		}
	}
	return nil
}

// Decode parses a manifest/event JSON document and validates it.
func Decode(data []byte) (Event, error) {
	var ev Event
	if err := json.Unmarshal(data, &ev); err != nil {
		return Event{}, fmt.Errorf("devbridge: decode event: %w", err)
	}
	if err := ev.Validate(); err != nil {
		return Event{}, err
	}
	return ev, nil
}

// Encode validates ev and returns indented JSON suitable for manifest files.
// Schema is set to SchemaVersion when zero.
func Encode(ev Event) ([]byte, error) {
	if ev.Schema == 0 {
		ev.Schema = SchemaVersion
	}
	if err := ev.Validate(); err != nil {
		return nil, err
	}
	data, err := json.MarshalIndent(ev, "", "  ")
	if err != nil {
		return nil, err
	}
	return append(data, '\n'), nil
}

// WriteManifest atomically writes ev as JSON to path (best-effort rename with
// direct-write fallback on platforms where rename-over-existing fails).
func WriteManifest(path string, ev Event) error {
	data, err := Encode(ev)
	if err != nil {
		return err
	}
	if path == "" {
		return errors.New("devbridge: empty manifest path")
	}
	return writeFileAtomic(path, data)
}
