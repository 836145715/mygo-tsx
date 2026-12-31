package nativegen

import (
	"bytes"
	"fmt"
	"strconv"
	"strings"
)

// RenderPropsTest renders adapter/mygo/props_generated_test.go: valid/invalid
// samples for every schema component/prop pair, unknown/disallowed rejection
// tests and generated table consistency checks.
func RenderPropsTest(b *Bundle) ([]byte, error) {
	var out bytes.Buffer
	out.WriteString(goHeader(PropsSchemaRel + " and " + AriaSchemaRel))
	out.WriteString("package mygo\n\n")
	out.WriteString("import (\n")
	out.WriteString("\t\"encoding/json\"\n")
	out.WriteString("\t\"reflect\"\n")
	out.WriteString("\t\"testing\"\n")
	out.WriteString(")\n\n")
	out.WriteString("func nativePropSample(t *testing.T, raw string) any {\n")
	out.WriteString("\tt.Helper()\n")
	out.WriteString("\tvar v any\n")
	out.WriteString("\tif err := json.Unmarshal([]byte(raw), &v); err != nil {\n")
	out.WriteString("\t\tt.Fatalf(\"decode schema sample %s: %v\", raw, err)\n")
	out.WriteString("\t}\n")
	out.WriteString("\treturn v\n")
	out.WriteString("}\n\n")
	out.WriteString("type nativePropCase struct {\n")
	out.WriteString("\tcomponent        string\n")
	out.WriteString("\tprop             string\n")
	out.WriteString("\tvalidJSON        string\n")
	out.WriteString("\tinvalidJSON      string\n")
	out.WriteString("\tvalidExpectError bool\n")
	out.WriteString("\tinvalidAccepted  bool\n")
	out.WriteString("}\n\n")
	out.WriteString("var nativePropCases = []nativePropCase{\n")
	for _, c := range b.Props.Components {
		for _, propName := range b.ComponentPropOrder(c) {
			p := b.PropsByName[propName]
			if !p.GoAllowed() {
				continue
			}
			valid, invalid, validReject, invalidAccepted := b.ResolveSamples(c.Name, p)
			fmt.Fprintf(&out, "\t{component: %s, prop: %s, validJSON: %s, invalidJSON: %s",
				strconv.Quote(c.Name), strconv.Quote(propName),
				strconv.Quote(CompactJSON(valid)), strconv.Quote(CompactJSON(invalid)))
			if validReject {
				out.WriteString(", validExpectError: true")
			}
			if invalidAccepted {
				out.WriteString(", invalidAccepted: true")
			}
			out.WriteString("},\n")
		}
	}
	out.WriteString("}\n\n")
	out.WriteString(`func TestNativePropsSchemaSamples(t *testing.T) {
	for _, tc := range nativePropCases {
		t.Run(tc.component+"/"+tc.prop, func(t *testing.T) {
			a := NewAdapter(Options{DevMode: true})
			rec := newRecord(1, tc.component, 1)
			err := a.applyProp(rec, tc.prop, nativePropSample(t, tc.validJSON))
			if tc.validExpectError {
				if err == nil {
					t.Fatalf("valid sample %s unexpectedly accepted (schema marks validRejectedByComponent)", tc.validJSON)
				}
			} else if err != nil {
				t.Fatalf("valid sample %s rejected: %v", tc.validJSON, err)
			}
			if !tc.validExpectError {
				if err := a.resetProp(rec, tc.prop); err != nil {
					t.Fatalf("resetProp(%s) after valid sample: %v", tc.prop, err)
				}
			}
			rec2 := newRecord(2, tc.component, 1)
			err = a.applyProp(rec2, tc.prop, nativePropSample(t, tc.invalidJSON))
			if tc.invalidAccepted {
				if err != nil {
					t.Fatalf("permissive invalid sample %s rejected: %v", tc.invalidJSON, err)
				}
			} else if err == nil {
				t.Fatalf("invalid sample %s accepted", tc.invalidJSON)
			}
		})
	}
}

`)
	out.WriteString("func TestNativePropsUnknownPropRejected(t *testing.T) {\n")
	out.WriteString("\tcomponents := []string{\n")
	for _, name := range b.ComponentNames() {
		fmt.Fprintf(&out, "\t\t%s,\n", strconv.Quote(name))
	}
	out.WriteString("\t}\n")
	out.WriteString("\tfor _, component := range components {\n")
	out.WriteString("\t\tt.Run(component, func(t *testing.T) {\n")
	out.WriteString("\t\t\ta := NewAdapter(Options{DevMode: true})\n")
	out.WriteString("\t\t\trec := newRecord(1, component, 1)\n")
	out.WriteString("\t\t\tif err := a.applyProp(rec, \"__nativegen_unknown_prop__\", float64(1)); err == nil {\n")
	out.WriteString("\t\t\t\tt.Fatalf(\"%s accepted unknown prop\", component)\n")
	out.WriteString("\t\t\t}\n")
	out.WriteString("\t\t})\n")
	out.WriteString("\t}\n")
	out.WriteString("}\n\n")

	// Pick one known adapter prop that each component does not allow.
	orderedCatalog := make([]string, 0, len(b.PropsByName))
	for _, p := range b.Props.Props {
		if p.GoAllowed() {
			orderedCatalog = append(orderedCatalog, p.Name)
		}
	}
	for _, p := range b.Aria.Props {
		if p.GoAllowed() {
			orderedCatalog = append(orderedCatalog, p.Name)
		}
	}
	out.WriteString("type nativeDisallowedCase struct {\n\tcomponent string\n\tprop string\n\tvalueJSON string\n}\n\n")
	out.WriteString("var nativeDisallowedCases = []nativeDisallowedCase{\n")
	disallowedCount := 0
	for _, c := range b.Props.Components {
		if c.Name == "ErrorCard" {
			// ErrorCard is a special adapter component: propAllowed returns true
			// for all keys and unknown keys are rejected by applyProp instead.
			continue
		}
		allowed := b.Allowed[c.Name]
		for _, propName := range orderedCatalog {
			if allowed[propName] {
				continue
			}
			p := b.PropsByName[propName]
			sample := p.Valid
			if sample == nil {
				sample = p.Invalid
			}
			fmt.Fprintf(&out, "\t{component: %s, prop: %s, valueJSON: %s},\n",
				strconv.Quote(c.Name), strconv.Quote(propName), strconv.Quote(CompactJSON(sample)))
			disallowedCount++
			break
		}
	}
	out.WriteString("}\n\n")
	out.WriteString(`func TestNativePropsDisallowedPropRejected(t *testing.T) {
	for _, tc := range nativeDisallowedCases {
		t.Run(tc.component+"/"+tc.prop, func(t *testing.T) {
			a := NewAdapter(Options{DevMode: true})
			rec := newRecord(1, tc.component, 1)
			if a.propAllowed(rec, tc.prop) {
				t.Fatalf("%s.propAllowed(%s) = true, want false", tc.component, tc.prop)
			}
			if err := a.applyProp(rec, tc.prop, nativePropSample(t, tc.valueJSON)); err == nil {
				t.Fatalf("%s accepted disallowed prop %s", tc.component, tc.prop)
			}
		})
	}
}

`)
	_ = disallowedCount
	out.WriteString("func TestNativePropsGeneratedTables(t *testing.T) {\n")
	out.WriteString("\twantCommon := []string{\n")
	for _, name := range b.Props.Common {
		fmt.Fprintf(&out, "\t\t%s,\n", strconv.Quote(name))
	}
	out.WriteString("\t}\n")
	out.WriteString("\tif !reflect.DeepEqual(commonProps, wantCommon) {\n")
	out.WriteString("\t\tt.Fatalf(\"commonProps = %v, want %v\", commonProps, wantCommon)\n")
	out.WriteString("\t}\n")
	out.WriteString("\twantControlled := map[string]bool{\n")
	for _, name := range b.Props.Controlled {
		fmt.Fprintf(&out, "\t\t%s: true,\n", strconv.Quote(name))
	}
	out.WriteString("\t}\n")
	out.WriteString("\tif !reflect.DeepEqual(controlledProps, wantControlled) {\n")
	out.WriteString("\t\tt.Fatalf(\"controlledProps = %v, want %v\", controlledProps, wantControlled)\n")
	out.WriteString("\t}\n")
	out.WriteString("\twantAllowed := map[string][]string{\n")
	for _, c := range b.Props.Components {
		fmt.Fprintf(&out, "\t\t%s: {", strconv.Quote(c.Name))
		keys := b.ComponentAllowedList(c.Name)
		for _, k := range keys {
			fmt.Fprintf(&out, "%s, ", strconv.Quote(k))
		}
		out.WriteString("},\n")
	}
	out.WriteString("\t}\n")
	out.WriteString("\tif len(allowedProps) != len(wantAllowed) {\n")
	out.WriteString("\t\tt.Fatalf(\"allowedProps has %d components, want %d\", len(allowedProps), len(wantAllowed))\n")
	out.WriteString("\t}\n")
	out.WriteString("\tfor component, keys := range wantAllowed {\n")
	out.WriteString("\t\tgot := allowedProps[component]\n")
	out.WriteString("\t\tif len(got) != len(keys) {\n")
	out.WriteString("\t\t\tt.Fatalf(\"%s allowed prop count = %d, want %d\", component, len(got), len(keys))\n")
	out.WriteString("\t\t}\n")
	out.WriteString("\t\tfor _, key := range keys {\n")
	out.WriteString("\t\t\tif !got[key] {\n")
	out.WriteString("\t\t\t\tt.Fatalf(\"%s allowedProps missing %s\", component, key)\n")
	out.WriteString("\t\t\t}\n")
	out.WriteString("\t\t}\n")
	out.WriteString("\t}\n")
	out.WriteString("}\n")
	return out.Bytes(), nil
}

// RenderEventsTest renders adapter/mygo/events_generated_test.go: dispatch
// payload/consumption tests for every schema event plus table/constant checks.
func RenderEventsTest(b *Bundle) ([]byte, error) {
	var out bytes.Buffer
	out.WriteString(goHeader(EventsSchemaRel))
	out.WriteString("package mygo\n\n")
	out.WriteString("import (\n")
	out.WriteString("\t\"encoding/json\"\n")
	out.WriteString("\t\"reflect\"\n")
	out.WriteString("\t\"slices\"\n")
	out.WriteString("\t\"testing\"\n")
	out.WriteString(")\n\n")
	out.WriteString("func nativeEventDecodePayload(t *testing.T, raw string) map[string]any {\n")
	out.WriteString("\tt.Helper()\n")
	out.WriteString("\tvar v map[string]any\n")
	out.WriteString("\tif err := json.Unmarshal([]byte(raw), &v); err != nil {\n")
	out.WriteString("\t\tt.Fatalf(\"decode event sample %s: %v\", raw, err)\n")
	out.WriteString("\t}\n")
	out.WriteString("\treturn v\n")
	out.WriteString("}\n\n")
	out.WriteString("type nativeEventCase struct {\n")
	out.WriteString("\tname         string\n")
	out.WriteString("\tprop         string\n")
	out.WriteString("\ttransport    string\n")
	out.WriteString("\tpayloadType  string\n")
	out.WriteString("\tconsumption  string\n")
	out.WriteString("\tpayloadJSON  string\n")
	out.WriteString("\tsync         bool\n")
	out.WriteString("\tframeSync    bool\n")
	out.WriteString("}\n\n")
	out.WriteString("var nativeEventCases = []nativeEventCase{\n")
	for _, e := range b.Events.Events {
		fmt.Fprintf(&out, "\t{name: %s, prop: %s, transport: %s, payloadType: %s, consumption: %s, payloadJSON: %s",
			strconv.Quote(e.Name), strconv.Quote(e.Prop), strconv.Quote(e.Transport),
			strconv.Quote(e.PayloadType), strconv.Quote(e.Consumption),
			strconv.Quote(CompactJSON(e.PayloadSample)))
		if e.Consumption == "syncResult" {
			out.WriteString(", sync: true")
		}
		if e.FrameSync {
			out.WriteString(", frameSync: true")
		}
		out.WriteString("},\n")
	}
	out.WriteString("}\n\n")
	out.WriteString(`func TestNativeEventsSchemaDispatch(t *testing.T) {
	for _, tc := range nativeEventCases {
		if tc.transport != "addEvent" {
			continue
		}
		t.Run(tc.name, func(t *testing.T) {
			a := NewAdapter(Options{DevMode: true})
			rec := newRecord(1, "Box", a.gen.Load())
			rec.events = map[string]uint32{tc.name: 7}
			var asyncCount, resultCount, frameSyncCount int
			var gotID uint32
			var gotEvent string
			var gotPayload map[string]any
			a.onEvent = func(id uint32, event string, payload map[string]any) {
				asyncCount++
				gotID, gotEvent, gotPayload = id, event, payload
			}
			a.onEventResult = func(id uint32, event string, payload map[string]any) any {
				resultCount++
				gotID, gotEvent, gotPayload = id, event, payload
				return true
			}
			a.onEventFrameSync = func(id uint32, event string, payload map[string]any) {
				frameSyncCount++
				gotID, gotEvent, gotPayload = id, event, payload
			}
			payload := nativeEventDecodePayload(t, tc.payloadJSON)
			if tc.sync {
				if res := a.dispatchEventResult(rec, tc.name, payload); res != true {
					t.Fatalf("dispatchEventResult(%s) = %#v, want true", tc.name, res)
				}
				if resultCount != 1 || asyncCount != 0 || frameSyncCount != 0 {
					t.Fatalf("sync dispatch counts result=%d async=%d frameSync=%d, want 1/0/0", resultCount, asyncCount, frameSyncCount)
				}
			} else if tc.frameSync {
				a.dispatchEvent(rec, tc.name, payload)
				if frameSyncCount != 1 || asyncCount != 0 || resultCount != 0 {
					t.Fatalf("frameSync dispatch counts frameSync=%d async=%d result=%d, want 1/0/0", frameSyncCount, asyncCount, resultCount)
				}
			} else {
				a.dispatchEvent(rec, tc.name, payload)
				if asyncCount != 1 || resultCount != 0 || frameSyncCount != 0 {
					t.Fatalf("async dispatch counts async=%d result=%d frameSync=%d, want 1/0/0", asyncCount, resultCount, frameSyncCount)
				}
			}
			if gotID != 1 || gotEvent != tc.name || !reflect.DeepEqual(gotPayload, payload) {
				t.Fatalf("dispatch got id=%d event=%q payload=%#v, want 1/%q/%#v", gotID, gotEvent, gotPayload, tc.name, payload)
			}
		})
	}
}

func TestNativeEventsUnregisteredNotDispatched(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	rec := newRecord(1, "Box", 1)
	a.onEvent = func(uint32, string, map[string]any) {
		t.Fatal("unregistered event dispatched")
	}
	a.onEventResult = func(uint32, string, map[string]any) any {
		t.Fatal("unregistered result event dispatched")
		return true
	}
	a.dispatchEvent(rec, "click", map[string]any{"type": "click", "target": 1})
	if got := a.dispatchEventResult(rec, "keydown", map[string]any{"type": "keydown", "target": 1}); got != nil {
		t.Fatalf("unregistered dispatchEventResult = %#v, want nil", got)
	}
}

`)
	out.WriteString("func TestNativeEventsGeneratedMetadata(t *testing.T) {\n")
	out.WriteString("\tif len(nativeEventTable) != len(nativeEventCases) {\n")
	out.WriteString("\t\tt.Fatalf(\"nativeEventTable len = %d, want %d\", len(nativeEventTable), len(nativeEventCases))\n")
	out.WriteString("\t}\n")
	out.WriteString("\tfor i, tc := range nativeEventCases {\n")
	out.WriteString("\t\tgot := nativeEventTable[i]\n")
	out.WriteString("\t\tif got.Name != tc.name || got.Prop != tc.prop || got.Transport != tc.transport || got.PayloadType != tc.payloadType || got.Consumption != tc.consumption {\n")
	out.WriteString("\t\t\tt.Fatalf(\"nativeEventTable[%d] = %+v, want %+v\", i, got, tc)\n")
	out.WriteString("\t\t}\n")
	out.WriteString("\t\tif got.Sync != tc.sync || got.Sync != (tc.consumption == \"syncResult\") {\n")
	out.WriteString("\t\t\tt.Fatalf(\"nativeEventTable[%d] sync=%v, want %v\", i, got.Sync, tc.sync)\n")
	out.WriteString("\t\t}\n")
	out.WriteString("\t\tif got.FrameSync != tc.frameSync {\n")
	out.WriteString("\t\t\tt.Fatalf(\"nativeEventTable[%d] frameSync=%v, want %v\", i, got.FrameSync, tc.frameSync)\n")
	out.WriteString("\t\t}\n")
	out.WriteString("\t}\n")
	for _, e := range b.Events.Events {
		if e.Transport != "addEvent" {
			continue
		}
		fmt.Fprintf(&out, "\tif %s != %s {\n\t\tt.Fatalf(\"generated event constant %s = %%q\", %s)\n\t}\n",
			eventConstName(e.Name), strconv.Quote(e.Name), eventConstName(e.Name), eventConstName(e.Name))
	}
	wantScrolls := make([]string, 0)
	for _, e := range b.Events.Events {
		if e.PayloadType == "ScrollMetricsEvent" {
			wantScrolls = append(wantScrolls, strconv.Quote(e.Name))
		}
	}
	fmt.Fprintf(&out, "\twantScrolls := []string{%s}\n", strings.Join(wantScrolls, ", "))
	out.WriteString("\tif !slices.Equal(nativeScrollEventNames, wantScrolls) {\n")
	out.WriteString("\t\tt.Fatalf(\"nativeScrollEventNames = %v, want %v\", nativeScrollEventNames, wantScrolls)\n")
	out.WriteString("\t}\n")
	out.WriteString("}\n")
	return out.Bytes(), nil
}

// RenderAriaTest renders adapter/mygo/aria_generated_test.go: role alias
// mapping tests, per-key valid/invalid ARIA prop tests, generated table checks
// and a headless MyGo accessibility-tree forwarding test.
func RenderAriaTest(b *Bundle) ([]byte, error) {
	byName := map[string]PropDef{}
	for _, p := range b.Aria.Props {
		byName[p.Name] = p
	}
	sample := func(name string) any {
		return byName[name].Valid
	}
	var out bytes.Buffer
	out.WriteString(goHeader(AriaSchemaRel))
	out.WriteString("package mygo\n\n")
	out.WriteString("import (\n")
	out.WriteString("\t\"encoding/json\"\n")
	out.WriteString("\t\"reflect\"\n")
	out.WriteString("\t\"strings\"\n")
	out.WriteString("\t\"testing\"\n\n")
	out.WriteString("\t\"github.com/egoist/mygo/ui\"\n")
	out.WriteString(")\n\n")
	out.WriteString("func nativeAriaSample(t *testing.T, raw string) any {\n")
	out.WriteString("\tt.Helper()\n")
	out.WriteString("\tvar v any\n")
	out.WriteString("\tif err := json.Unmarshal([]byte(raw), &v); err != nil {\n")
	out.WriteString("\t\tt.Fatalf(\"decode aria sample %s: %v\", raw, err)\n")
	out.WriteString("\t}\n")
	out.WriteString("\treturn v\n")
	out.WriteString("}\n\n")
	out.WriteString("type nativeRoleCase struct {\n\talias string\n\twant  ui.AccessRole\n}\n\n")
	out.WriteString("var nativeRoleCases = []nativeRoleCase{\n")
	for _, r := range b.Aria.Roles {
		for _, name := range r.Names {
			fmt.Fprintf(&out, "\t{alias: %s, want: %s},\n", strconv.Quote(name), r.Go)
		}
	}
	out.WriteString("}\n\n")
	out.WriteString(`func TestNativeAccessRoleTable(t *testing.T) {
	for _, tc := range nativeRoleCases {
		t.Run(tc.alias, func(t *testing.T) {
			got, ok := parseAccessRole(tc.alias)
			if !ok || got != tc.want {
				t.Fatalf("parseAccessRole(%q) = (%v, %v), want (%v, true)", tc.alias, got, ok, tc.want)
			}
			normalized := "  " + strings.ToUpper(tc.alias) + "  "
			got, ok = parseAccessRole(normalized)
			if !ok || got != tc.want {
				t.Fatalf("parseAccessRole(%q) = (%v, %v), want (%v, true)", normalized, got, ok, tc.want)
			}
		})
	}
	for _, bad := range []string{"", "not-a-role"} {
		if role, ok := parseAccessRole(bad); ok {
			t.Fatalf("parseAccessRole(%q) = (%v, true), want false", bad, role)
		}
	}
}

`)
	out.WriteString("func TestNativeOrientationTable(t *testing.T) {\n")
	out.WriteString("\twant := map[string]ui.Orientation{\n")
	for _, o := range b.Aria.Orientations {
		fmt.Fprintf(&out, "\t\t%s: %s,\n", strconv.Quote(o.Name), o.Go)
	}
	out.WriteString("\t}\n")
	out.WriteString("\tif !reflect.DeepEqual(nativeOrientationByName, want) {\n")
	out.WriteString("\t\tt.Fatalf(\"nativeOrientationByName = %v, want %v\", nativeOrientationByName, want)\n")
	out.WriteString("\t}\n")
	out.WriteString("\tif o, ok := parseOrientation(\"vertical\"); !ok || o != ui.Vertical {\n")
	out.WriteString("\t\tt.Fatalf(\"parseOrientation(vertical) = (%v, %v)\", o, ok)\n")
	out.WriteString("\t}\n")
	out.WriteString("\tif _, ok := parseOrientation(\"diagonal\"); ok {\n")
	out.WriteString("\t\tt.Fatal(\"parseOrientation(diagonal) accepted\")\n")
	out.WriteString("\t}\n")
	out.WriteString("}\n\n")

	out.WriteString("type nativeAriaCase struct {\n\tprop string\n\tvalidJSON string\n\tinvalidJSON string\n\tinvalidAccepted bool\n}\n\n")
	out.WriteString("var nativeAriaCases = []nativeAriaCase{\n")
	for _, p := range b.Aria.Props {
		if !p.GoAllowed() {
			continue
		}
		valid, invalid, _, invalidAccepted := b.ResolveSamples("Box", p)
		fmt.Fprintf(&out, "\t{prop: %s, validJSON: %s, invalidJSON: %s",
			strconv.Quote(p.Name), strconv.Quote(CompactJSON(valid)), strconv.Quote(CompactJSON(invalid)))
		if invalidAccepted {
			out.WriteString(", invalidAccepted: true")
		}
		out.WriteString("},\n")
	}
	out.WriteString("}\n\n")
	out.WriteString(`func TestNativeAriaPropsSchemaSamples(t *testing.T) {
	for _, tc := range nativeAriaCases {
		t.Run(tc.prop, func(t *testing.T) {
			a := NewAdapter(Options{DevMode: true})
			rec := newRecord(1, "Box", 1)
			if err := a.applyProp(rec, tc.prop, nativeAriaSample(t, tc.validJSON)); err != nil {
				t.Fatalf("valid ARIA sample %s rejected: %v", tc.validJSON, err)
			}
			if err := a.resetProp(rec, tc.prop); err != nil {
				t.Fatalf("resetProp(%s): %v", tc.prop, err)
			}
			rec2 := newRecord(2, "Box", 1)
			err := a.applyProp(rec2, tc.prop, nativeAriaSample(t, tc.invalidJSON))
			if tc.invalidAccepted {
				if err != nil {
					t.Fatalf("permissive ARIA invalid sample %s rejected: %v", tc.invalidJSON, err)
				}
			} else if err == nil {
				t.Fatalf("invalid ARIA sample %s accepted", tc.invalidJSON)
			}
		})
	}
}

`)
	out.WriteString("func TestNativeAriaGeneratedTables(t *testing.T) {\n")
	out.WriteString("\twantKinds := map[string]ariaPropKind{\n")
	kindNames := map[string]string{
		"semanticString":         "ariaKindString",
		"semanticBool":           "ariaKindBool",
		"semanticRange":          "ariaKindRange",
		"semanticPositiveNumber": "ariaKindPositiveNumber",
		"semanticNodeRefSingle":  "ariaKindNodeRefSingle",
		"semanticNodeRefList":    "ariaKindNodeRefList",
	}
	for _, p := range b.Aria.Props {
		if kn, ok := kindNames[p.Encoder]; ok {
			fmt.Fprintf(&out, "\t\t%s: %s,\n", strconv.Quote(p.Name), kn)
		}
	}
	out.WriteString("\t}\n")
	out.WriteString("\tif !reflect.DeepEqual(ariaPropKinds, wantKinds) {\n")
	out.WriteString("\t\tt.Fatalf(\"ariaPropKinds = %v, want %v\", ariaPropKinds, wantKinds)\n")
	out.WriteString("\t}\n")
	out.WriteString("\twantState := map[string]ariaStateSpec{\n")
	stateTargets := map[string]struct {
		kind   string
		target string
	}{
		"role":           {"ariaStateValueString", "ariaTargetRole"},
		"mixed":          {"ariaStateValueBool", "ariaTargetMixed"},
		"accessSelected": {"ariaStateValueBool", "ariaTargetAccessSelected"},
		"accessExpanded": {"ariaStateValueBool", "ariaTargetAccessExpanded"},
		"accessHidden":   {"ariaStateValueBool", "ariaTargetAccessHidden"},
		"focusable":      {"ariaStateValueBool", "ariaTargetFocusable"},
		"group":          {"ariaStateValueBool", "ariaTargetGroup"},
		"focusGroup":     {"ariaStateValueOrientation", "ariaTargetFocusGroup"},
		"orientation":    {"ariaStateValueOrientation", "ariaTargetOrientation"},
	}
	for _, p := range b.Aria.Props {
		if !strings.HasPrefix(p.Encoder, "state") {
			continue
		}
		spec := stateTargets[p.Name]
		fmt.Fprintf(&out, "\t\t%s: {Kind: %s, Target: %s},\n", strconv.Quote(p.Name), spec.kind, spec.target)
	}
	out.WriteString("\t}\n")
	out.WriteString("\tif !reflect.DeepEqual(ariaStateProps, wantState) {\n")
	out.WriteString("\t\tt.Fatalf(\"ariaStateProps = %v, want %v\", ariaStateProps, wantState)\n")
	out.WriteString("\t}\n")
	out.WriteString("}\n\n")

	// Headless forwarding test using schema valid samples where applicable.
	labelVal, _ := sample("label").(string)
	descVal, _ := sample("description").(string)
	errorVal, _ := sample("error").(string)
	roleVal, _ := sample("role").(string)
	valueTextVal, _ := sample("valueText").(string)
	orientationVal, _ := sample("orientation").(string)
	rangeVal := sample("range").(map[string]any)
	rangeMin := rangeVal["min"]
	rangeMax := rangeVal["max"]
	rangeNow := rangeVal["now"]
	stepVal := sample("step")
	focusableVal := sample("focusable")
	accessSelectedVal := sample("accessSelected")
	accessExpandedVal := sample("accessExpanded")
	mixedVal := sample("mixed")
	checkedVal := sample("checked")
	invalidVal := sample("invalid")
	accessHiddenVal := sample("accessHidden")
	if labelVal == "" || descVal == "" || errorVal == "" || roleVal == "" || valueTextVal == "" || orientationVal == "" {
		return nil, fmt.Errorf("nativegen: aria schema missing string sample needed for forwarding test")
	}
	forwardingTemplate := `func TestNativeAriaForwardingHeadless(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		createNodeOp(1, "Column", map[string]any{}),
		createNodeOp(2, "Text", map[string]any{"text": "NativeGen label"}),
		createNodeOp(3, "Text", map[string]any{"text": "NativeGen hint"}),
		createNodeOp(4, "Box", map[string]any{
			"role": "slider", "label": __LABEL__,
			"description": __DESC__,
			"range": map[string]any{"min": __MIN__, "max": __MAX__, "now": __NOW__},
			"valueText": __VALUE_TEXT__,
			"step": __STEP__,
			"orientation": __ORIENT__,
			"focusGroup": __ORIENT__,
			"focusable": __FOCUSABLE__,
			"group": true,
			"accessSelected": __SELECTED__,
			"accessExpanded": __EXPANDED__,
		}),
		createNodeOp(5, "Box", map[string]any{"role": "checkbox", "label": "Mixed probe", "mixed": __MIXED__}),
		createNodeOp(6, "Box", map[string]any{"role": "checkbox", "label": "Checked probe", "checked": __CHECKED__}),
		createNodeOp(7, "Box", map[string]any{"role": "textbox", "label": "Error probe", "error": __ERROR__}),
		createNodeOp(8, "Box", map[string]any{"role": "textbox", "label": "Invalid probe", "invalid": __INVALID__}),
		createNodeOp(9, "Box", map[string]any{"role": "textbox", "label": "Hidden probe", "accessHidden": __HIDDEN__}),
		createNodeOp(10, "Box", map[string]any{"role": __ROLE__, "label": "Role probe"}),
		createNodeOp(11, "Box", map[string]any{"role": "textbox", "labelledBy": float64(2)}),
		createNodeOp(12, "Box", map[string]any{"role": "textbox", "label": "Described probe", "describedBy": []any{float64(3)}}),
		insertChildOp(1, 2), insertChildOp(1, 3), insertChildOp(1, 4), insertChildOp(1, 5),
		insertChildOp(1, 6), insertChildOp(1, 7), insertChildOp(1, 8), insertChildOp(1, 9),
		insertChildOp(1, 10), insertChildOp(1, 11), insertChildOp(1, 12),
	)
	tt := ui.NewTester(func() { a.Render() }, 420, 360)
	tt.Frame()

	slider, ok := tt.AccessByRole(ui.RoleSlider, __LABEL__)
	if !ok {
		t.Fatalf("slider %q missing; access=%v", __LABEL__, tt.AccessAll())
	}
	if slider.Min != __MIN__ || slider.Max != __MAX__ || slider.Now != __NOW__ || slider.Step != __STEP__ || slider.Value != __VALUE_TEXT__ {
		t.Fatalf("slider range/value = %+v", slider)
	}
	if slider.Description != __DESC__ || !slider.Horizontal || !slider.Focusable {
		t.Fatalf("slider a11y state = %+v", slider)
	}
	if !slider.Selected || !slider.Expanded {
		t.Fatalf("slider selected/expanded state = %+v", slider)
	}
	if info, ok := tt.AccessByRole(ui.RoleCheckBox, "Mixed probe"); !ok || !info.Mixed {
		t.Fatalf("mixed probe = %+v ok=%v", info, ok)
	}
	if info, ok := tt.AccessByRole(ui.RoleCheckBox, "Checked probe"); !ok || !info.Checked {
		t.Fatalf("checked probe = %+v ok=%v", info, ok)
	}
	if info, ok := tt.AccessByRole(ui.RoleTextField, "Error probe"); !ok || !info.Invalid {
		t.Fatalf("error probe = %+v ok=%v", info, ok)
	}
	if info, ok := tt.AccessByRole(ui.RoleTextField, "Invalid probe"); !ok || !info.Invalid {
		t.Fatalf("invalid probe = %+v ok=%v", info, ok)
	}
	if _, ok := tt.AccessByRole(ui.RoleTextField, "Hidden probe"); ok {
		t.Fatal("accessHidden probe present in accessibility tree")
	}
	if _, ok := tt.AccessByRole(ui.RoleButton, "Role probe"); !ok {
		t.Fatalf("role probe missing; access=%v", tt.AccessAll())
	}
	if _, ok := tt.AccessByRole(ui.RoleTextField, "NativeGen label"); !ok {
		t.Fatalf("labelledBy probe missing; access=%v", tt.AccessAll())
	}
	desc, ok := tt.AccessByRole(ui.RoleTextField, "Described probe")
	if !ok {
		t.Fatalf("describedBy probe missing; access=%v", tt.AccessAll())
	}
	foundDesc := desc.Description == "NativeGen hint"
	for _, d := range desc.DescribedBy {
		if d == "NativeGen hint" {
			foundDesc = true
		}
	}
	if !foundDesc {
		t.Fatalf("describedBy probe lacks hint: %+v", desc)
	}
}
`
	out.WriteString(strings.NewReplacer(
		"__LABEL__", strconv.Quote(labelVal),
		"__DESC__", strconv.Quote(descVal),
		"__ERROR__", strconv.Quote(errorVal),
		"__ROLE__", strconv.Quote(roleVal),
		"__VALUE_TEXT__", strconv.Quote(valueTextVal),
		"__ORIENT__", strconv.Quote(orientationVal),
		"__MIN__", goNumber(rangeMin),
		"__MAX__", goNumber(rangeMax),
		"__NOW__", goNumber(rangeNow),
		"__STEP__", goNumber(stepVal),
		"__FOCUSABLE__", goLiteral(focusableVal),
		"__SELECTED__", goLiteral(accessSelectedVal),
		"__EXPANDED__", goLiteral(accessExpandedVal),
		"__MIXED__", goLiteral(mixedVal),
		"__CHECKED__", goLiteral(checkedVal),
		"__INVALID__", goLiteral(invalidVal),
		"__HIDDEN__", goLiteral(accessHiddenVal),
	).Replace(forwardingTemplate))
	return out.Bytes(), nil
}

func goLiteral(v any) string {
	switch x := v.(type) {
	case nil:
		return "nil"
	case bool:
		return strconv.FormatBool(x)
	case string:
		return strconv.Quote(x)
	case float64:
		return goNumber(x)
	case int:
		return strconv.Itoa(x)
	default:
		return strconv.Quote(CompactJSON(v))
	}
}

func goNumber(v any) string {
	switch x := v.(type) {
	case float64:
		return strconv.FormatFloat(x, 'g', -1, 64)
	case float32:
		return strconv.FormatFloat(float64(x), 'g', -1, 64)
	case int:
		return strconv.Itoa(x)
	case int64:
		return strconv.FormatInt(x, 10)
	default:
		return "0"
	}
}
