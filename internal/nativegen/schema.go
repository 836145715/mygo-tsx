// Package nativegen loads the single-source native prop/event/ARIA schemas
// under schema/native/*.json and generates the Go adapter tables, TypeScript
// declarations and table-driven tests from them.
//
// Regenerate from the repository root with:
//
//	go run ./cmd/nativegen
//	go run ./cmd/nativegen -check
package nativegen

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
	// SchemaDirRel is the native schema directory relative to the repo root.
	SchemaDirRel = "schema/native"
	// PropsSchemaRel, EventsSchemaRel and AriaSchemaRel are the three
	// single-source native schema documents.
	PropsSchemaRel  = "schema/native/props.json"
	EventsSchemaRel = "schema/native/events.json"
	AriaSchemaRel   = "schema/native/aria.json"

	// Generated outputs in deterministic order.
	PropsGoRel    = "adapter/mygo/props_generated.go"
	EventsGoRel   = "adapter/mygo/events_generated.go"
	AriaGoRel     = "adapter/mygo/aria_generated.go"
	EventsTSRel   = "packages/core/src/events.generated.d.ts"
	AriaTSRel     = "packages/core/src/aria.generated.d.ts"
	PropsTSRel    = "packages/core/src/props.generated.d.ts"
	PropsTestRel  = "adapter/mygo/props_generated_test.go"
	EventsTestRel = "adapter/mygo/events_generated_test.go"
	AriaTestRel   = "adapter/mygo/aria_generated_test.go"

	// IndexWiringImportCommon/Events and IndexWiringExport are the minimal
	// hand-written index.d.ts wiring checked by CheckAll.
	IndexDTSRel = "packages/core/index.d.ts"
)

// PropsSchema is schema/native/props.json.
type PropsSchema struct {
	Version     int            `json:"version"`
	Description string         `json:"description"`
	Common      []string       `json:"common"`
	Controlled  []string       `json:"controlled"`
	CommonTS    []string       `json:"commonTs"`
	Props       []PropDef      `json:"props"`
	Components  []ComponentDef `json:"components"`
	Handwritten []string       `json:"handwritten"`
}

// ComponentDef is one built-in host component and its extra allowed props on
// top of the shared common list.
type ComponentDef struct {
	Name  string   `json:"name"`
	Extra []string `json:"extra"`
}

// PropDef describes one prop in schema/native/props.json or aria.json.
type PropDef struct {
	Name                     string          `json:"name"`
	TS                       string          `json:"ts"`
	Doc                      string          `json:"doc"`
	Kind                     string          `json:"kind"`
	Handler                  string          `json:"handler"`
	Encoder                  string          `json:"encoder"`
	Binding                  string          `json:"binding"`
	MyGoAPI                  string          `json:"mygoAPI"`
	Validation               string          `json:"validation"`
	Valid                    any             `json:"valid"`
	Invalid                  any             `json:"invalid"`
	ValidByComponent         map[string]any  `json:"validByComponent"`
	InvalidByComponent       map[string]any  `json:"invalidByComponent"`
	ValidRejectedByComponent map[string]bool `json:"validRejectedByComponent"`
	InvalidAccepted          bool            `json:"invalidAccepted"`
	Go                       *bool           `json:"go"`
}

// GoAllowed reports whether the prop participates in the Go adapter
// allowedProps surface and sample tests. Defaults to true.
func (p PropDef) GoAllowed() bool {
	return p.Go == nil || *p.Go
}

// AriaSchema is schema/native/aria.json.
type AriaSchema struct {
	Version      int              `json:"version"`
	Description  string           `json:"description"`
	Notes        []string         `json:"notes"`
	Orientations []OrientationDef `json:"orientations"`
	Roles        []RoleDef        `json:"roles"`
	Props        []PropDef        `json:"props"`
}

// OrientationDef maps a validated orientation name to its MyGo ui.Orientation.
type OrientationDef struct {
	Name string `json:"name"`
	Go   string `json:"go"`
}

// RoleDef groups one MyGo AccessRole with all accepted role aliases.
type RoleDef struct {
	Names []string `json:"names"`
	Go    string   `json:"go"`
}

// EventsSchema is schema/native/events.json.
type EventsSchema struct {
	Version        int                `json:"version"`
	Description    string             `json:"description"`
	Events         []EventDef         `json:"events"`
	ClientHandlers []ClientHandlerDef `json:"clientHandlers"`
}

// EventDef describes one native node event or host subscription callback.
type EventDef struct {
	Name          string `json:"name"`
	Prop          string `json:"prop"`
	Transport     string `json:"transport"`
	PayloadType   string `json:"payloadType"`
	Consumption   string `json:"consumption"`
	FrameSync     bool   `json:"frameSync"`
	Binding       string `json:"binding"`
	Handwritten   string `json:"handwritten"`
	InCommonProps bool   `json:"inCommonProps"`
	TS            string `json:"ts"`
	Doc           string `json:"doc"`
	Description   string `json:"description"`
	PayloadSample any    `json:"payloadSample"`
}

// ClientHandlerDef documents client-composed handler props that never reach
// OpAddEvent (or are unsupported).
type ClientHandlerDef struct {
	Prop        string `json:"prop"`
	Component   string `json:"component"`
	Consumption string `json:"consumption"`
	Behavior    string `json:"behavior"`
}

// Bundle holds all validated schema documents plus derived lookups.
type Bundle struct {
	Props  *PropsSchema
	Events *EventsSchema
	Aria   *AriaSchema

	// Catalogs merges props.json and aria.json prop definitions by name.
	PropsByName map[string]PropDef
	// Allowed is the generated allowedProps per component (common + extras).
	Allowed map[string]map[string]bool
	// CommonByName is common prop metadata resolved from either catalog.
	CommonByName map[string]PropDef
}

var (
	validIdentRE  = regexp.MustCompile(`^[A-Za-z_$][A-Za-z0-9_$]*$`)
	validGoRoleRE = regexp.MustCompile(`^ui\.Role[A-Za-z0-9_]+$`)
	validKind     = map[string]bool{
		"directProp":    true,
		"elementMethod": true,
		"dynamicSignal": true,
		"customHandler": true,
	}
	validTransport = map[string]bool{
		"addEvent":                 true,
		"subscribeWindowSize":      true,
		"hostSubscribeWindowState": true,
		"hostSubscribeFileDrop":    true,
	}
	validConsumption = map[string]bool{
		"async":            true,
		"syncResult":       true,
		"controlledResync": true,
		"callback":         true,
		"none":             true,
	}
	validEncoder = map[string]bool{
		"primitive":              true,
		"stateRole":              true,
		"stateBool":              true,
		"statePresence":          true,
		"stateOrientation":       true,
		"semanticString":         true,
		"semanticBool":           true,
		"semanticRange":          true,
		"semanticPositiveNumber": true,
		"semanticNodeRefSingle":  true,
		"semanticNodeRefList":    true,
	}
)

// FindRoot walks up from start looking for go.mod plus schema/native.
func FindRoot(start string) (string, error) {
	dir, err := filepath.Abs(start)
	if err != nil {
		return "", fmt.Errorf("nativegen: resolve start directory: %w", err)
	}
	if st, err := os.Stat(dir); err == nil && !st.IsDir() {
		dir = filepath.Dir(dir)
	}
	for {
		if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
			if st, err := os.Stat(filepath.Join(dir, filepath.FromSlash(SchemaDirRel))); err == nil && st.IsDir() {
				return dir, nil
			}
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return "", fmt.Errorf("nativegen: repository root not found from %q (need go.mod and %s)", start, SchemaDirRel)
		}
		dir = parent
	}
}

// Load reads and validates the three native schemas under root.
func Load(root string) (*Bundle, error) {
	props, err := readJSON[PropsSchema](root, PropsSchemaRel)
	if err != nil {
		return nil, err
	}
	events, err := readJSON[EventsSchema](root, EventsSchemaRel)
	if err != nil {
		return nil, err
	}
	aria, err := readJSON[AriaSchema](root, AriaSchemaRel)
	if err != nil {
		return nil, err
	}
	return BuildBundle(props, events, aria)
}

func readJSON[T any](root, rel string) (*T, error) {
	path := filepath.Join(root, filepath.FromSlash(rel))
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("nativegen: read %s: %w", rel, err)
	}
	var value T
	dec := json.NewDecoder(strings.NewReader(string(data)))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&value); err != nil {
		return nil, fmt.Errorf("nativegen: parse %s: %w", rel, err)
	}
	return &value, nil
}

// BuildBundle validates all three schemas and builds lookup tables.
func BuildBundle(props *PropsSchema, events *EventsSchema, aria *AriaSchema) (*Bundle, error) {
	b := &Bundle{
		Props:        props,
		Events:       events,
		Aria:         aria,
		PropsByName:  map[string]PropDef{},
		Allowed:      map[string]map[string]bool{},
		CommonByName: map[string]PropDef{},
	}
	if err := validateProps(props); err != nil {
		return nil, err
	}
	if err := validateAria(aria); err != nil {
		return nil, err
	}
	if err := validateEvents(events); err != nil {
		return nil, err
	}
	for _, p := range props.Props {
		b.PropsByName[p.Name] = p
	}
	for _, p := range aria.Props {
		if _, dup := b.PropsByName[p.Name]; dup {
			return nil, fmt.Errorf("nativegen: prop %q is declared in both props.json and aria.json", p.Name)
		}
		b.PropsByName[p.Name] = p
	}
	components := map[string]bool{}
	for _, c := range props.Components {
		components[c.Name] = true
	}
	for _, name := range props.Common {
		p, ok := b.PropsByName[name]
		if !ok {
			return nil, fmt.Errorf("nativegen: props.json common prop %q is missing from props/aria catalogs", name)
		}
		b.CommonByName[name] = p
	}
	for _, c := range props.Components {
		allowed := map[string]bool{}
		for _, name := range props.Common {
			allowed[name] = true
		}
		for _, name := range c.Extra {
			if _, ok := b.PropsByName[name]; !ok {
				return nil, fmt.Errorf("nativegen: component %s extra prop %q is missing from props/aria catalogs", c.Name, name)
			}
			allowed[name] = true
		}
		b.Allowed[c.Name] = allowed
	}
	// Component overrides may only name components that accept the prop.
	for _, p := range b.allProps() {
		for comp := range p.ValidByComponent {
			if err := checkOverrideComponent("validByComponent", p.Name, comp, components, b.Allowed, true); err != nil {
				return nil, err
			}
		}
		for comp := range p.InvalidByComponent {
			if err := checkOverrideComponent("invalidByComponent", p.Name, comp, components, b.Allowed, true); err != nil {
				return nil, err
			}
		}
		for comp := range p.ValidRejectedByComponent {
			if err := checkOverrideComponent("validRejectedByComponent", p.Name, comp, components, b.Allowed, true); err != nil {
				return nil, err
			}
		}
	}
	for _, name := range props.CommonTS {
		if _, ok := b.PropsByName[name]; !ok {
			return nil, fmt.Errorf("nativegen: commonTs prop %q is missing from props catalog", name)
		}
	}
	return b, nil
}

func (b *Bundle) allProps() []PropDef {
	out := make([]PropDef, 0, len(b.Props.Props)+len(b.Aria.Props))
	out = append(out, b.Props.Props...)
	out = append(out, b.Aria.Props...)
	return out
}

func checkOverrideComponent(field, prop, comp string, components map[string]bool, allowed map[string]map[string]bool, mustAllow bool) error {
	if !components[comp] {
		return fmt.Errorf("nativegen: prop %q %s names unknown component %q", prop, field, comp)
	}
	if mustAllow && (allowed[comp] == nil || !allowed[comp][prop]) {
		return fmt.Errorf("nativegen: prop %q %s names component %s that does not accept the prop", prop, field, comp)
	}
	return nil
}

func validateProps(s *PropsSchema) error {
	if s.Version != 1 {
		return fmt.Errorf("nativegen: %s: unsupported version %d (want 1)", PropsSchemaRel, s.Version)
	}
	if strings.TrimSpace(s.Description) == "" {
		return fmt.Errorf("nativegen: %s: empty description", PropsSchemaRel)
	}
	seen := map[string]bool{}
	for i, p := range s.Props {
		if err := validateProp(PropsSchemaRel, fmt.Sprintf("props[%d]", i), p, false); err != nil {
			return err
		}
		if seen[p.Name] {
			return fmt.Errorf("nativegen: %s: duplicate prop %q", PropsSchemaRel, p.Name)
		}
		seen[p.Name] = true
	}
	seen = map[string]bool{}
	for i, name := range s.Common {
		if strings.TrimSpace(name) == "" {
			return fmt.Errorf("nativegen: %s: common[%d] empty", PropsSchemaRel, i)
		}
		if seen[name] {
			return fmt.Errorf("nativegen: %s: duplicate common prop %q", PropsSchemaRel, name)
		}
		seen[name] = true
	}
	if len(s.Common) == 0 {
		return fmt.Errorf("nativegen: %s: common prop list is empty", PropsSchemaRel)
	}
	compSeen := map[string]bool{}
	for i, c := range s.Components {
		if !validIdentRE.MatchString(c.Name) {
			return fmt.Errorf("nativegen: %s: components[%d]: invalid name %q", PropsSchemaRel, i, c.Name)
		}
		if compSeen[c.Name] {
			return fmt.Errorf("nativegen: %s: duplicate component %q", PropsSchemaRel, c.Name)
		}
		compSeen[c.Name] = true
		extraSeen := map[string]bool{}
		for j, name := range c.Extra {
			if name == "" {
				return fmt.Errorf("nativegen: %s: component %s extra[%d] empty name", PropsSchemaRel, c.Name, j)
			}
			if extraSeen[name] {
				return fmt.Errorf("nativegen: %s: component %s duplicate extra prop %q", PropsSchemaRel, c.Name, name)
			}
			extraSeen[name] = true
		}
	}
	if len(s.Components) == 0 {
		return fmt.Errorf("nativegen: %s: component list is empty", PropsSchemaRel)
	}
	seen = map[string]bool{}
	for _, name := range s.Controlled {
		if seen[name] {
			return fmt.Errorf("nativegen: %s: duplicate controlled prop %q", PropsSchemaRel, name)
		}
		seen[name] = true
	}
	return nil
}

func validateProp(file, where string, p PropDef, requireEncoder bool) error {
	if !validIdentRE.MatchString(p.Name) && p.Name != "" {
		return fmt.Errorf("nativegen: %s: %s: invalid name %q", file, where, p.Name)
	}
	if p.Name == "" {
		return fmt.Errorf("nativegen: %s: %s: empty name", file, where)
	}
	if !validKind[p.Kind] {
		return fmt.Errorf("nativegen: %s: prop %q: unknown kind %q", file, p.Name, p.Kind)
	}
	for label, value := range map[string]string{
		"ts":         p.TS,
		"handler":    p.Handler,
		"binding":    p.Binding,
		"mygoAPI":    p.MyGoAPI,
		"validation": p.Validation,
	} {
		if strings.TrimSpace(value) == "" {
			return fmt.Errorf("nativegen: %s: prop %q: empty %s", file, p.Name, label)
		}
	}
	if requireEncoder {
		if !validEncoder[p.Encoder] {
			return fmt.Errorf("nativegen: %s: prop %q: unknown encoder %q", file, p.Name, p.Encoder)
		}
	}
	if p.GoAllowed() {
		if p.Valid == nil {
			return fmt.Errorf("nativegen: %s: prop %q: missing valid sample", file, p.Name)
		}
		if p.Invalid == nil {
			return fmt.Errorf("nativegen: %s: prop %q: missing invalid sample", file, p.Name)
		}
	} else if len(p.ValidByComponent) > 0 || len(p.InvalidByComponent) > 0 || len(p.ValidRejectedByComponent) > 0 {
		return fmt.Errorf("nativegen: %s: prop %q: go=false prop cannot carry component sample maps", file, p.Name)
	}
	return nil
}

func validateAria(s *AriaSchema) error {
	if s.Version != 1 {
		return fmt.Errorf("nativegen: %s: unsupported version %d (want 1)", AriaSchemaRel, s.Version)
	}
	if strings.TrimSpace(s.Description) == "" {
		return fmt.Errorf("nativegen: %s: empty description", AriaSchemaRel)
	}
	orientationSeen := map[string]bool{}
	for i, o := range s.Orientations {
		if o.Name == "" || o.Go == "" {
			return fmt.Errorf("nativegen: %s: orientations[%d] has empty name/go", AriaSchemaRel, i)
		}
		if orientationSeen[o.Name] {
			return fmt.Errorf("nativegen: %s: duplicate orientation %q", AriaSchemaRel, o.Name)
		}
		orientationSeen[o.Name] = true
	}
	roleSeen := map[string]bool{}
	for i, r := range s.Roles {
		if len(r.Names) == 0 {
			return fmt.Errorf("nativegen: %s: roles[%d] has no names", AriaSchemaRel, i)
		}
		if !validGoRoleRE.MatchString(r.Go) {
			return fmt.Errorf("nativegen: %s: roles[%d]: invalid go role %q", AriaSchemaRel, i, r.Go)
		}
		for _, name := range r.Names {
			normalized := strings.ToLower(strings.TrimSpace(name))
			if normalized == "" || normalized != name {
				return fmt.Errorf("nativegen: %s: role alias %q must be non-empty lowercase without surrounding spaces", AriaSchemaRel, name)
			}
			if roleSeen[name] {
				return fmt.Errorf("nativegen: %s: duplicate role alias %q", AriaSchemaRel, name)
			}
			roleSeen[name] = true
		}
	}
	seen := map[string]bool{}
	for i, p := range s.Props {
		if p.Name == "" {
			return fmt.Errorf("nativegen: %s: props[%d]: empty name", AriaSchemaRel, i)
		}
		if seen[p.Name] {
			return fmt.Errorf("nativegen: %s: duplicate prop %q", AriaSchemaRel, p.Name)
		}
		seen[p.Name] = true
		if err := validateProp(AriaSchemaRel, fmt.Sprintf("props[%d]", i), p, true); err != nil {
			return err
		}
	}
	return nil
}

func validateEvents(s *EventsSchema) error {
	if s.Version != 1 {
		return fmt.Errorf("nativegen: %s: unsupported version %d (want 1)", EventsSchemaRel, s.Version)
	}
	if strings.TrimSpace(s.Description) == "" {
		return fmt.Errorf("nativegen: %s: empty description", EventsSchemaRel)
	}
	seen := map[string]bool{}
	for i, e := range s.Events {
		if strings.TrimSpace(e.Name) == "" {
			return fmt.Errorf("nativegen: %s: events[%d]: empty name", EventsSchemaRel, i)
		}
		if seen[e.Name] {
			return fmt.Errorf("nativegen: %s: duplicate event %q", EventsSchemaRel, e.Name)
		}
		seen[e.Name] = true
		if !validTransport[e.Transport] {
			return fmt.Errorf("nativegen: %s: event %q: unknown transport %q", EventsSchemaRel, e.Name, e.Transport)
		}
		if !validConsumption[e.Consumption] {
			return fmt.Errorf("nativegen: %s: event %q: unknown consumption %q", EventsSchemaRel, e.Name, e.Consumption)
		}
		if e.FrameSync {
			if e.Transport != "addEvent" {
				return fmt.Errorf("nativegen: %s: event %q: frameSync requires transport addEvent", EventsSchemaRel, e.Name)
			}
			if e.Consumption == "syncResult" {
				return fmt.Errorf("nativegen: %s: event %q: frameSync conflicts with syncResult consumption", EventsSchemaRel, e.Name)
			}
		}
		for label, value := range map[string]string{
			"prop":        e.Prop,
			"payloadType": e.PayloadType,
			"binding":     e.Binding,
			"handwritten": e.Handwritten,
			"description": e.Description,
		} {
			if strings.TrimSpace(value) == "" {
				return fmt.Errorf("nativegen: %s: event %q: empty %s", EventsSchemaRel, e.Name, label)
			}
		}
		if e.PayloadSample == nil {
			return fmt.Errorf("nativegen: %s: event %q: missing payloadSample", EventsSchemaRel, e.Name)
		}
		if e.Transport == "addEvent" {
			expected := "on" + strings.ToUpper(e.Name[:1]) + e.Name[1:]
			if strings.ToLower(e.Prop) != strings.ToLower(expected) {
				return fmt.Errorf("nativegen: %s: event %q prop %q does not follow JS on* lowercased event mapping (want %q)", EventsSchemaRel, e.Name, e.Prop, expected)
			}
			if strings.TrimSpace(e.TS) == "" {
				return fmt.Errorf("nativegen: %s: event %q: missing ts signature", EventsSchemaRel, e.Name)
			}
			sample, ok := e.PayloadSample.(map[string]any)
			if !ok {
				return fmt.Errorf("nativegen: %s: event %q: payloadSample must be an object", EventsSchemaRel, e.Name)
			}
			if typ, ok := sample["type"].(string); !ok || typ == "" {
				return fmt.Errorf("nativegen: %s: event %q: payloadSample.type must be a non-empty string", EventsSchemaRel, e.Name)
			}
			if _, hasTarget := sample["target"]; !hasTarget {
				return fmt.Errorf("nativegen: %s: event %q: payloadSample missing target", EventsSchemaRel, e.Name)
			}
		}
		if e.InCommonProps {
			if e.Transport != "addEvent" {
				return fmt.Errorf("nativegen: %s: event %q: inCommonProps requires transport addEvent", EventsSchemaRel, e.Name)
			}
			if strings.TrimSpace(e.TS) == "" {
				return fmt.Errorf("nativegen: %s: event %q: inCommonProps requires ts", EventsSchemaRel, e.Name)
			}
		}
	}
	clientSeen := map[string]bool{}
	for i, c := range s.ClientHandlers {
		if strings.TrimSpace(c.Prop) == "" || strings.TrimSpace(c.Component) == "" || strings.TrimSpace(c.Behavior) == "" {
			return fmt.Errorf("nativegen: %s: clientHandlers[%d] has empty fields", EventsSchemaRel, i)
		}
		if !validConsumption[c.Consumption] {
			return fmt.Errorf("nativegen: %s: clientHandlers[%d]: unknown consumption %q", EventsSchemaRel, i, c.Consumption)
		}
		if clientSeen[c.Prop] {
			return fmt.Errorf("nativegen: %s: duplicate clientHandler %q", EventsSchemaRel, c.Prop)
		}
		clientSeen[c.Prop] = true
	}
	return nil
}

// SortedComponentNames returns component names in schema order.
func (b *Bundle) ComponentNames() []string {
	out := make([]string, 0, len(b.Props.Components))
	for _, c := range b.Props.Components {
		out = append(out, c.Name)
	}
	return out
}

// ComponentAllowedList returns the sorted allowed prop keys for a component.
func (b *Bundle) ComponentAllowedList(name string) []string {
	set := b.Allowed[name]
	out := make([]string, 0, len(set))
	for k := range set {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

// ComponentPropOrder returns allowed props in component order: common order
// then extras order (deduplicated), matching schema declaration order.
func (b *Bundle) ComponentPropOrder(c ComponentDef) []string {
	out := make([]string, 0, len(b.Props.Common)+len(c.Extra))
	seen := map[string]bool{}
	for _, p := range b.Props.Common {
		if !seen[p] {
			seen[p] = true
			out = append(out, p)
		}
	}
	for _, p := range c.Extra {
		if !seen[p] {
			seen[p] = true
			out = append(out, p)
		}
	}
	return out
}

// ResolveSamples returns the valid/invalid JSON samples for one component/prop.
func (b *Bundle) ResolveSamples(comp string, p PropDef) (valid, invalid any, validReject, invalidAccepted bool) {
	valid, invalid = p.Valid, p.Invalid
	if v, ok := p.ValidByComponent[comp]; ok {
		valid = v
	}
	if v, ok := p.InvalidByComponent[comp]; ok {
		invalid = v
	}
	return valid, invalid, p.ValidRejectedByComponent[comp], p.InvalidAccepted
}

// CompactJSON marshals a schema value as compact JSON for generated tests.
func CompactJSON(v any) string {
	data, err := json.Marshal(v)
	if err != nil {
		panic(err)
	}
	return string(data)
}
