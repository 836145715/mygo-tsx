// Package bridgegen loads the single-source JS <-> Go bridge contract schema
// (schema/bridge.json) and generates the TypeScript declaration, the core test
// stub and the Go handler contract guard from it.
//
// Regenerate from the repository root with:
//
//	go run ./cmd/bridgegen
//	go run ./cmd/bridgegen -check
package bridgegen

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

const (
	// SchemaRelPath is the bridge contract schema, relative to the repo root.
	SchemaRelPath = "schema/bridge.json"
	// TSDeclarationRelPath is the generated ambient declaration for __mygo_bridge.
	TSDeclarationRelPath = "packages/core/src/bridge.d.ts"
	// TestStubRelPath is the generated test double for the core unit tests.
	TestStubRelPath = "packages/core/test/bridge-stub.generated.mjs"
	// GoContractRelPath is the generated Go interface/assertion contract in reconciler.
	GoContractRelPath = "reconciler/bridge_contract.generated.go"
	// GoContractTestRelPath is the generated Go method-set test in reconciler.
	GoContractTestRelPath = "reconciler/bridge_contract.generated_test.go"
	// RuntimeBridgeRelPath is the hand-written JS wrapper module the schema must match.
	RuntimeBridgeRelPath = "runtime/bridge.js"
	// GoBridgeHandlersRelPath is the hand-written Go host table the schema must match.
	GoBridgeHandlersRelPath = "reconciler/bridge.go"
)

// Schema is the parsed schema/bridge.json document.
type Schema struct {
	Version     int        `json:"version"`
	Module      string     `json:"module"`
	Description string     `json:"description"`
	Types       []TypeDef  `json:"types"`
	Methods     []Method   `json:"methods"`
	Events      []EventDef `json:"events"`
}

// TypeDef is one named TypeScript payload/option type emitted into the
// generated bridge declaration.
type TypeDef struct {
	Name        string `json:"name"`
	TS          string `json:"ts"`
	Description string `json:"description"`
}

// Param is one bridge method parameter.
type Param struct {
	Name     string `json:"name"`
	Type     string `json:"type"`
	Optional bool   `json:"optional"`
}

// Method is one callable export of the virtual bridge module.
type Method struct {
	Name                string  `json:"name"`
	GoHandler           string  `json:"goHandler"`
	Async               bool    `json:"async"`
	Category            string  `json:"category"`
	OptionalHost        string  `json:"optionalHost"`
	Capability          string  `json:"capability"`
	RequiresHostActions bool    `json:"requiresHostActions"`
	Params              []Param `json:"params"`
	Returns             string  `json:"returns"`
	Description         string  `json:"description"`
}

// EventDef documents a runtime callback payload delivered from Go to JS.
type EventDef struct {
	Name        string `json:"name"`
	Via         string `json:"via"`
	PayloadType string `json:"payloadType"`
}

var (
	validIdentRE = regexp.MustCompile(`^[A-Za-z_$][A-Za-z0-9_$]*$`)
	// bareTypeRE matches a single TypeScript type identifier reference.
	bareTypeRE = regexp.MustCompile(`^[A-Za-z_$][A-Za-z0-9_$]*$`)

	allowedOptionalHosts = map[string]bool{
		"":                true,
		"DevMode":         true,
		"StyleValidator":  true,
		"WindowSize":      true,
		"StoreHost":       true,
		"NodeActions":     true,
		"HostActions":     true,
		"AnimatedNumbers": true,
	}
	allowedCapabilities = map[string]bool{
		"":          true,
		"clipboard": true,
		"openURL":   true,
		"pickFiles": true,
		"fileDrop":  true,
		"window":    true,
	}
	builtinTypes = map[string]bool{
		"any": true, "boolean": true, "never": true, "null": true,
		"number": true, "object": true, "string": true, "undefined": true,
		"unknown": true, "void": true,
	}
)

// Load reads and validates schema/bridge.json under root.
func Load(root string) (*Schema, error) {
	path := filepath.Join(root, filepath.FromSlash(SchemaRelPath))
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("bridgegen: read %s: %w", SchemaRelPath, err)
	}
	schema, err := Parse(data)
	if err != nil {
		return nil, fmt.Errorf("bridgegen: %s: %w", SchemaRelPath, err)
	}
	return schema, nil
}

// Parse unmarshals and validates a bridge schema document.
func Parse(data []byte) (*Schema, error) {
	var schema Schema
	dec := json.NewDecoder(strings.NewReader(string(data)))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&schema); err != nil {
		return nil, fmt.Errorf("parse JSON: %w", err)
	}
	if err := schema.Validate(); err != nil {
		return nil, err
	}
	return &schema, nil
}

// Validate checks schema invariants shared by every generator.
func (s *Schema) Validate() error {
	if s.Version != 1 {
		return fmt.Errorf("unsupported schema version %d (want 1)", s.Version)
	}
	if s.Module != "__mygo_bridge" {
		return fmt.Errorf("module = %q (want __mygo_bridge)", s.Module)
	}
	if strings.TrimSpace(s.Description) == "" {
		return fmt.Errorf("description is empty")
	}

	types := make(map[string]bool, len(s.Types))
	for i, t := range s.Types {
		if !validIdentRE.MatchString(t.Name) {
			return fmt.Errorf("types[%d]: invalid type name %q", i, t.Name)
		}
		if types[t.Name] {
			return fmt.Errorf("duplicate type %q", t.Name)
		}
		if strings.TrimSpace(t.TS) == "" {
			return fmt.Errorf("type %q has empty ts definition", t.Name)
		}
		types[t.Name] = true
	}

	methods := make(map[string]bool, len(s.Methods))
	handlers := make(map[string]bool, len(s.Methods))
	asyncByName := make(map[string]bool, len(s.Methods))
	for i, m := range s.Methods {
		if !validIdentRE.MatchString(m.Name) {
			return fmt.Errorf("methods[%d]: invalid method name %q", i, m.Name)
		}
		if methods[m.Name] {
			return fmt.Errorf("duplicate method %q", m.Name)
		}
		methods[m.Name] = true
		asyncByName[m.Name] = m.Async
		if !validIdentRE.MatchString(m.GoHandler) {
			return fmt.Errorf("method %q: invalid goHandler %q", m.Name, m.GoHandler)
		}
		if handlers[m.GoHandler] {
			return fmt.Errorf("duplicate goHandler %q", m.GoHandler)
		}
		handlers[m.GoHandler] = true
		if strings.TrimSpace(m.Category) == "" {
			return fmt.Errorf("method %q: category is empty", m.Name)
		}
		if !allowedOptionalHosts[m.OptionalHost] {
			return fmt.Errorf("method %q: unknown optionalHost %q", m.Name, m.OptionalHost)
		}
		if !allowedCapabilities[m.Capability] {
			return fmt.Errorf("method %q: unknown capability %q", m.Name, m.Capability)
		}
		if m.RequiresHostActions && m.Capability == "" {
			return fmt.Errorf("method %q: requiresHostActions set without capability", m.Name)
		}
		if m.Capability != "" && m.OptionalHost != "HostActions" {
			return fmt.Errorf("method %q: capability %q requires optionalHost HostActions", m.Name, m.Capability)
		}
		if strings.TrimSpace(m.Returns) == "" {
			return fmt.Errorf("method %q: empty return type", m.Name)
		}
		promises := strings.HasPrefix(m.Returns, "Promise<")
		if m.Async != promises {
			return fmt.Errorf("method %q: async=%v but returns %q", m.Name, m.Async, m.Returns)
		}
		returnType := m.Returns
		if promises {
			inner := strings.TrimSuffix(strings.TrimPrefix(m.Returns, "Promise<"), ">")
			if strings.ContainsAny(inner, "<>") {
				return fmt.Errorf("method %q: unsupported nested promise type %q", m.Name, m.Returns)
			}
			returnType = inner
		}
		if err := checkTypeRef(returnType, types); err != nil {
			return fmt.Errorf("method %q return: %w", m.Name, err)
		}
		seenParams := map[string]bool{}
		seenOptional := false
		for j, p := range m.Params {
			if !validIdentRE.MatchString(p.Name) {
				return fmt.Errorf("method %q param[%d]: invalid name %q", m.Name, j, p.Name)
			}
			if seenParams[p.Name] {
				return fmt.Errorf("method %q: duplicate param %q", m.Name, p.Name)
			}
			seenParams[p.Name] = true
			if p.Optional {
				seenOptional = true
			} else if seenOptional {
				return fmt.Errorf("method %q: required param %q after optional param", m.Name, p.Name)
			}
			if strings.TrimSpace(p.Type) == "" {
				return fmt.Errorf("method %q param %q: empty type", m.Name, p.Name)
			}
			if err := checkTypeRef(p.Type, types); err != nil {
				return fmt.Errorf("method %q param %q: %w", m.Name, p.Name, err)
			}
		}
	}

	seenEvents := make(map[string]bool, len(s.Events))
	for i, e := range s.Events {
		if e.Name == "" {
			return fmt.Errorf("events[%d]: empty name", i)
		}
		if seenEvents[e.Name] {
			return fmt.Errorf("duplicate event %q", e.Name)
		}
		seenEvents[e.Name] = true
		if !methods[e.Via] {
			return fmt.Errorf("event %q: unknown via method %q", e.Name, e.Via)
		}
		if !types[e.PayloadType] {
			return fmt.Errorf("event %q: unknown payloadType %q", e.Name, e.PayloadType)
		}
	}
	return nil
}

func checkTypeRef(typ string, types map[string]bool) error {
	if !bareTypeRE.MatchString(typ) {
		return nil
	}
	if builtinTypes[typ] || types[typ] {
		return nil
	}
	return fmt.Errorf("unknown type reference %q", typ)
}

// SyncMethods returns methods in schema order with async == false.
func (s *Schema) SyncMethods() []Method {
	out := make([]Method, 0, len(s.Methods))
	for _, m := range s.Methods {
		if !m.Async {
			out = append(out, m)
		}
	}
	return out
}

// AsyncMethods returns methods in schema order with async == true.
func (s *Schema) AsyncMethods() []Method {
	out := make([]Method, 0, len(s.Methods))
	for _, m := range s.Methods {
		if m.Async {
			out = append(out, m)
		}
	}
	return out
}

// MethodNames returns all method names in sorted order.
func (s *Schema) MethodNames() []string {
	out := make([]string, 0, len(s.Methods))
	for _, m := range s.Methods {
		out = append(out, m.Name)
	}
	sort.Strings(out)
	return out
}

// FindRoot walks up from start looking for the repo root (go.mod plus the
// bridge schema).
func FindRoot(start string) (string, error) {
	dir, err := filepath.Abs(start)
	if err != nil {
		return "", fmt.Errorf("bridgegen: resolve start directory: %w", err)
	}
	if st, err := os.Stat(dir); err == nil && !st.IsDir() {
		dir = filepath.Dir(dir)
	}
	for {
		if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
			if _, err := os.Stat(filepath.Join(dir, filepath.FromSlash(SchemaRelPath))); err == nil {
				return dir, nil
			}
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return "", fmt.Errorf("bridgegen: repository root not found from %q (need go.mod and %s)", start, SchemaRelPath)
		}
		dir = parent
	}
}
