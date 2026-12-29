package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"mygotsx/devbridge"
)

// baseEvent is the schema v1 manifest shape shared by Reload events and
// failed HMR events. Field order matches the Node CLI's JSON output.
type baseEvent struct {
	Schema          int     `json:"schema"`
	Mode            string  `json:"mode"`
	Generation      uint64  `json:"generation"`
	OK              bool    `json:"ok"`
	Outfile         string  `json:"outfile"`
	Entry           string  `json:"entry"`
	ModuleID        *string `json:"moduleId"`
	ProtocolVersion int     `json:"protocolVersion"`
	Error           string  `json:"error,omitempty"`
	BuiltAt         string  `json:"builtAt"`
}

// hmrSuccessEvent is the schema v1 manifest shape for successful HMR builds:
// the initial bootstrap event omits the update fields, later builds carry
// hmrGeneration/updateFile/updateManifest.
type hmrSuccessEvent struct {
	Schema          int                      `json:"schema"`
	Mode            string                   `json:"mode"`
	Generation      uint64                   `json:"generation"`
	OK              bool                     `json:"ok"`
	Outfile         string                   `json:"outfile"`
	Entry           string                   `json:"entry"`
	ProtocolVersion int                      `json:"protocolVersion"`
	BuiltAt         string                   `json:"builtAt"`
	HMRGeneration   uint64                   `json:"hmrGeneration,omitempty"`
	UpdateFile      string                   `json:"updateFile,omitempty"`
	UpdateManifest  json.RawMessage          `json:"updateManifest,omitempty"`
	SourceMaps      []devbridge.SourceMapRef `json:"sourceMaps"`
	ModuleID        string                   `json:"moduleId,omitempty"`
}

func builtAtNow() string {
	return time.Now().UTC().Format("2006-01-02T15:04:05.000Z")
}

func moduleIDPtr(moduleID string) *string {
	if moduleID == "" {
		return nil
	}
	id := moduleID
	return &id
}

func newBaseEvent(mode string, generation uint64, ok bool, outfile, entry, moduleID string) baseEvent {
	return baseEvent{
		Schema:          devBridgeSchema,
		Mode:            mode,
		Generation:      generation,
		OK:              ok,
		Outfile:         outfile,
		Entry:           entry,
		ModuleID:        moduleIDPtr(moduleID),
		ProtocolVersion: protocolVersion,
		BuiltAt:         builtAtNow(),
	}
}

// writeManifestEvent validates ev through devbridge (single schema v1
// contract) and atomically writes the Node-compatible manifest JSON.
func writeManifestEvent(path string, ev any, validate devbridge.Event) error {
	if path == "" {
		return nil
	}
	if validate.Schema == 0 {
		validate.Schema = devbridge.SchemaVersion
	}
	if err := validate.Validate(); err != nil {
		return fmt.Errorf("manifest event: %w", err)
	}
	data, err := json.MarshalIndent(ev, "", "  ")
	if err != nil {
		return err
	}
	data = append(data, '\n')
	return writeManifestAtomic(path, data)
}

// writeManifestAtomic writes data to path using the same temp-file + rename
// strategy as devbridge (with a direct-write fallback for Windows rename-over-
// existing failures).
func writeManifestAtomic(path string, data []byte) error {
	if dir := filepath.Dir(path); dir != "" {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return err
		}
	}
	tmp := fmt.Sprintf("%s.tmp-%d", path, os.Getpid())
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return err
	}
	if err := os.Rename(tmp, path); err != nil {
		if werr := os.WriteFile(path, data, 0o644); werr != nil {
			_ = os.Remove(tmp)
			return werr
		}
		_ = os.Remove(tmp)
	}
	return nil
}
