// Package devbridge defines a builder-agnostic development-time contract for
// mygo-tsx UI hot reload: build result events, subscription/channel
// notification, manifest/file watching and a host adapter that turns events
// into Instance.Reload calls.
//
// The package does not depend on any specific builder or CLI. @mygo-tsx/cli
// dev is the first integrator (it writes manifest.json and runs callbacks), but
// custom build scripts, editors or dev servers can publish the same Event
// shape directly through a Bus, write the same manifest JSON read by
// FileWatcher, or call Host.Apply themselves. Build failures are delivered as
// events with OK=false and are never passed to Instance.Reload; they leave the
// running Session/UI intact and are surfaced as structured CompileError
// results for host diagnostics.
package devbridge

import (
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"
)

// SchemaVersion is the current Dev Bridge event/manifest schema version.
const SchemaVersion = 1

// Event is the neutral build-result notification shared by builders, dev
// servers and hosts. JSON field names are compatible with mygo-tsx dev's
// manifest.json so old manifests (without "schema") can still be decoded.
type Event struct {
	// Schema is the event schema version (SchemaVersion when emitted by v0.4
	// tools; 0 is accepted for legacy manifests).
	Schema     int       `json:"schema,omitempty"`
	Generation uint64    `json:"generation"`
	OK         bool      `json:"ok"`
	Outfile    string    `json:"outfile,omitempty"`
	Entry      string    `json:"entry,omitempty"`
	ModuleID   string    `json:"moduleId,omitempty"`
	BuiltAt    time.Time `json:"builtAt,omitzero"`
	Error      string    `json:"error,omitempty"`
}

// Validate checks event invariants. Successful events require an outfile;
// failed events require an error message. A zero Schema is treated as legacy
// and accepted; any other unsupported schema is rejected.
func (e Event) Validate() error {
	if e.Schema != 0 && e.Schema != SchemaVersion {
		return fmt.Errorf("devbridge: unsupported schema %d (want %d)", e.Schema, SchemaVersion)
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
