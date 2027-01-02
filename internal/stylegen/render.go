package stylegen

import (
	"bytes"
	"encoding/json"
	"fmt"
	"go/format"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

var tsIdentRE = regexp.MustCompile(`[A-Za-z_$][A-Za-z0-9_$]*`)

var styleHelperTypes = []string{
	"AlignValue",
	"AnimationSpec",
	"AttachSpec",
	"ColorEffectSpec",
	"ColorToken",
	"CornersValue",
	"EdgesSpec",
	"FocusRingSpec",
	"FontWeightValue",
	"GradientSpec",
	"InsetSpec",
	"KeyframeSpec",
	"LengthValue",
	"OverflowValue",
	"PointSpec",
	"ShadowSpec",
	"SizeSpec",
	"TrackSpec",
}

type generatedFile struct {
	rel     string
	content []byte
}

// GeneratedFiles returns every generated artifact in deterministic order.
func GeneratedFiles(s *Schema) []generatedFile {
	return []generatedFile{
		{rel: GoDispatchRelPath, content: RenderGoDispatch(s)},
		{rel: GoTestRelPath, content: RenderGoTest(s)},
		{rel: TSDeclarationRelPath, content: RenderTS(s)},
	}
}

// RenderGoDispatch renders the generated Go adapter style dispatch/mapping.
func RenderGoDispatch(s *Schema) []byte {
	var b bytes.Buffer
	b.WriteString(GeneratedHeader + "\n")
	b.WriteString("// Native style key dispatch generated from schema/native/styles.json.\n")
	b.WriteString("// Hand-written complex encoders are referenced by name; custom encoder\n")
	b.WriteString("// implementations live in adapter/mygo/style*.go.\n\n")
	b.WriteString("package mygo\n\n")

	var body bytes.Buffer
	renderStyleStateMaps(&body, s)
	renderStateAndEnterExitEncoders(&body, s)
	renderStylePropertyDispatch(&body, s)

	usesFmt := strings.Contains(body.String(), "fmt.")
	usesMath := strings.Contains(body.String(), "math.")
	usesStrings := strings.Contains(body.String(), "strings.")
	usesStyle := strings.Contains(body.String(), "s.")
	if usesFmt || usesMath || usesStrings || usesStyle {
		b.WriteString("import (\n")
		if usesFmt {
			b.WriteString("\t\"fmt\"\n")
		}
		if usesMath {
			b.WriteString("\t\"math\"\n")
		}
		if usesStrings {
			b.WriteString("\t\"strings\"\n")
		}
		if usesStyle {
			b.WriteString("\n\ts \"github.com/egoist/mygo/style\"\n")
		}
		b.WriteString(")\n\n")
	}
	b.Write(body.Bytes())
	return formatGo(b.Bytes())
}

// formatGo runs gofmt over generated Go source so generated artifacts stay
// gofmt-clean without a post-generation write step.
func formatGo(src []byte) []byte {
	formatted, err := format.Source(src)
	if err != nil {
		panic(fmt.Sprintf("stylegen: generated invalid Go source: %v", err))
	}
	return formatted
}

func renderStyleStateMaps(b *bytes.Buffer, s *Schema) {
	renderMap := func(name, comment string, keys []string) {
		if len(keys) == 0 {
			return
		}
		sorted := append([]string(nil), keys...)
		sort.Strings(sorted)
		fmt.Fprintf(b, "// %s\nvar %s = map[string]bool{\n", comment, name)
		for _, key := range sorted {
			fmt.Fprintf(b, "\t%q: true,\n", key)
		}
		b.WriteString("}\n\n")
	}
	var stateKeys, enterExitKeys, prepassKeys, metaKeys, motionKeys []string
	for _, item := range s.States {
		stateKeys = append(stateKeys, item.Key)
	}
	for _, item := range s.EnterExit {
		enterExitKeys = append(enterExitKeys, item.Key)
	}
	for _, p := range s.Properties {
		switch p.Mode {
		case "prepass":
			prepassKeys = append(prepassKeys, p.Key)
		case "meta":
			metaKeys = append(metaKeys, p.Key)
		case "motion":
			motionKeys = append(motionKeys, p.Key)
		}
	}
	renderMap("styleStateKeys", "styleStateKeys lists nested state keys from the style schema.", stateKeys)
	renderMap("styleEnterExitKeys", "styleEnterExitKeys lists enter/exit style keys from the style schema.", enterExitKeys)
	renderMap("stylePrepassKeys", "stylePrepassKeys lists keys prepared before the sorted attribute loop.", prepassKeys)
	renderMap("styleMetaKeys", "styleMetaKeys lists element-level flag keys from the style schema.", metaKeys)
	renderMap("styleMotionKeys", "styleMotionKeys lists transition/match keys from the style schema.", motionKeys)

	if len(motionKeys) > 0 {
		b.WriteString("// styleMotionKind maps a motion key to its schema valueKind.\n")
		b.WriteString("func styleMotionKind(key string) string {\n\tswitch key {\n")
		for _, p := range s.Properties {
			if p.Mode != "motion" {
				continue
			}
			fmt.Fprintf(b, "\tcase %q:\n\t\treturn %q\n", p.Key, p.ValueKind)
		}
		b.WriteString("\t}\n\treturn \"\"\n}\n\n")
	}
}

func renderStateAndEnterExitEncoders(b *bytes.Buffer, s *Schema) {
	if len(s.States) > 0 {
		b.WriteString("// encodeStyleState maps a nested state key and compiled inner attrs to its MyGo state attribute.\n")
		b.WriteString("func encodeStyleState(key string, inner []s.Attr) (s.Attr, bool) {\n")
		b.WriteString("\tbundle := s.Of(inner...)\n\tswitch key {\n")
		for _, item := range s.States {
			fmt.Fprintf(b, "\tcase %q:\n\t\treturn %s(bundle), true\n", item.Key, item.AdapterEncoder)
		}
		b.WriteString("\t}\n\treturn s.Attr{}, false\n}\n\n")
	}
	if len(s.EnterExit) > 0 {
		b.WriteString("// encodeStyleEnterExit maps an enter/exit key and compiled inner attrs to its MyGo attribute.\n")
		b.WriteString("func encodeStyleEnterExit(key string, inner []s.Attr) (s.Attr, bool) {\n")
		b.WriteString("\tswitch key {\n")
		for _, item := range s.EnterExit {
			fmt.Fprintf(b, "\tcase %q:\n\t\treturn %s(inner...), true\n", item.Key, item.AdapterEncoder)
		}
		b.WriteString("\t}\n\treturn s.Attr{}, false\n}\n\n")
	}
}

func renderStylePropertyDispatch(b *bytes.Buffer, s *Schema) {
	b.WriteString("// encodeStyleProperty encodes one schema base style key. The bool result reports\n")
	b.WriteString("// whether key is recognized by the generated schema dispatch.\n")
	b.WriteString("func encodeStyleProperty(key string, v any) (s.Attr, bool, error) {\n\tswitch key {\n")

	props := make([]Property, 0, len(s.Properties))
	for _, p := range s.Properties {
		if p.Mode == "generated" || p.Mode == "custom" || p.Mode == "reject" {
			props = append(props, p)
		}
	}
	sort.Slice(props, func(i, j int) bool { return props[i].Key < props[j].Key })
	for _, p := range props {
		renderPropertyCase(b, p)
	}
	b.WriteString("\t}\n\treturn s.Attr{}, false, nil\n}\n")
}

func renderPropertyCase(b *bytes.Buffer, p Property) {
	fmt.Fprintf(b, "\tcase %q:\n", p.Key)
	switch p.Mode {
	case "custom":
		fmt.Fprintf(b, "\t\tattr, err := %s(key, v)\n\t\treturn attr, true, err\n", p.AdapterEncoder)
	case "reject":
		b.WriteString("\t\treturn s.Attr{}, true, fmt.Errorf(\"%s: MyGo style supports only a single borderColor (per-side border colors are not supported)\", key)\n")
	case "generated":
		renderGeneratedKindCase(b, p, p.ValueKind)
	}
}

func renderGeneratedKindCase(b *bytes.Buffer, p Property, kind string) {
	wrapErr := func() {
		b.WriteString("\t\tif err != nil {\n\t\t\treturn s.Attr{}, true, fmt.Errorf(\"%s: %w\", key, err)\n\t\t}\n")
	}
	switch kind {
	case "length":
		fmt.Fprintf(b, "\t\tln, err := %s(v)\n", p.AdapterEncoder)
		wrapErr()
		fmt.Fprintf(b, "\t\treturn s.%s(ln), true, nil\n", p.GoTarget)
	case "number":
		b.WriteString("\t\tn, err := asFloat(v)\n")
		wrapErr()
		fmt.Fprintf(b, "\t\treturn s.%s(n), true, nil\n", p.GoTarget)
	case "nonNegativeNumber":
		b.WriteString("\t\tn, err := asFloat(v)\n")
		wrapErr()
		b.WriteString("\t\tif n < 0 {\n\t\t\treturn s.Attr{}, true, fmt.Errorf(\"%s must not be negative\", key)\n\t\t}\n")
		fmt.Fprintf(b, "\t\treturn s.%s(n), true, nil\n", p.GoTarget)
	case "positiveNumber":
		b.WriteString("\t\tn, err := asFloat(v)\n")
		wrapErr()
		b.WriteString("\t\tif math.IsNaN(float64(n)) || math.IsInf(float64(n), 0) || n <= 0 {\n")
		b.WriteString("\t\t\treturn s.Attr{}, true, fmt.Errorf(\"%s must be a positive finite number, got %v\", key, v)\n\t\t}\n")
		fmt.Fprintf(b, "\t\treturn s.%s(n), true, nil\n", p.GoTarget)
	case "nonNegativeInt":
		b.WriteString("\t\tn, err := asFloat(v)\n")
		wrapErr()
		b.WriteString("\t\tif n < 0 || float64(n) != math.Trunc(float64(n)) {\n")
		b.WriteString("\t\t\treturn s.Attr{}, true, fmt.Errorf(\"%s expects a non-negative integer, got %v\", key, v)\n\t\t}\n")
		fmt.Fprintf(b, "\t\treturn s.%s(int(n)), true, nil\n", p.GoTarget)
	case "intRange":
		b.WriteString("\t\tn, err := asFloat(v)\n")
		wrapErr()
		b.WriteString("\t\tif float64(n) != math.Trunc(float64(n)) || n < -32768 || n > 32767 {\n")
		b.WriteString("\t\t\treturn s.Attr{}, true, fmt.Errorf(\"%s expects an integer within -32768..32767, got %v\", key, v)\n\t\t}\n")
		fmt.Fprintf(b, "\t\treturn s.%s(int(n)), true, nil\n", p.GoTarget)
	case "bool":
		b.WriteString("\t\tb, err := asBool(v)\n")
		wrapErr()
		fmt.Fprintf(b, "\t\treturn s.%s(b), true, nil\n", p.GoTarget)
	case "string":
		b.WriteString("\t\tstr, err := asString(v)\n")
		wrapErr()
		fmt.Fprintf(b, "\t\treturn s.%s(str), true, nil\n", p.GoTarget)
	case "nonEmptyString":
		b.WriteString("\t\tstr, err := asString(v)\n")
		wrapErr()
		b.WriteString("\t\tif strings.TrimSpace(str) == \"\" {\n\t\t\treturn s.Attr{}, true, fmt.Errorf(\"%s: must not be empty\", key)\n\t\t}\n")
		fmt.Fprintf(b, "\t\treturn s.%s(str), true, nil\n", p.GoTarget)
	case "color":
		b.WriteString("\t\tc, err := resolveColor(v)\n")
		wrapErr()
		fmt.Fprintf(b, "\t\treturn s.%s(c), true, nil\n", p.GoTarget)
	case "alignment":
		b.WriteString("\t\tstr, err := asString(v)\n")
		wrapErr()
		b.WriteString("\t\ta, err := parseAlignment(str)\n")
		wrapErr()
		fmt.Fprintf(b, "\t\treturn s.%s(a), true, nil\n", p.GoTarget)
	}
}

func compactRaw(raw json.RawMessage) string {
	var buf bytes.Buffer
	if err := json.Compact(&buf, raw); err != nil {
		return string(raw)
	}
	return buf.String()
}

func wrapSpecJSON(key string, raw json.RawMessage) string {
	return "{" + strconv.Quote(key) + ":" + compactRaw(raw) + "}"
}

func constantBodyJSON(s *Schema) string {
	for _, p := range s.Properties {
		hasConstant := false
		for _, scope := range p.Scopes {
			if scope == "constant" {
				hasConstant = true
				break
			}
		}
		if hasConstant && len(p.Tests.Valid) > 0 {
			return wrapSpecJSON(p.Key, p.Tests.Valid[0].Value)
		}
	}
	return "{}"
}

// RenderGoTest renders table-driven adapter validation tests for every schema
// property, state and nesting restriction.
func RenderGoTest(s *Schema) []byte {
	type specCase struct {
		name          string
		specJSON      string
		errorContains string
	}
	var validCases, invalidCases []specCase

	for _, p := range s.Properties {
		for i, c := range p.Tests.Valid {
			validCases = append(validCases, specCase{
				name:     fmt.Sprintf("property/%s/valid/%d", p.Key, i),
				specJSON: wrapSpecJSON(p.Key, c.Value),
			})
		}
		for i, c := range p.Tests.Invalid {
			invalidCases = append(invalidCases, specCase{
				name:          fmt.Sprintf("property/%s/invalid/%d", p.Key, i),
				specJSON:      wrapSpecJSON(p.Key, c.Value),
				errorContains: c.ErrorContains,
			})
		}
	}
	for _, item := range s.States {
		for i, c := range item.Tests.Valid {
			validCases = append(validCases, specCase{
				name:     fmt.Sprintf("state/%s/valid/%d", item.Key, i),
				specJSON: wrapSpecJSON(item.Key, c.Value),
			})
		}
		for i, c := range item.Tests.Invalid {
			invalidCases = append(invalidCases, specCase{
				name:          fmt.Sprintf("state/%s/invalid/%d", item.Key, i),
				specJSON:      wrapSpecJSON(item.Key, c.Value),
				errorContains: c.ErrorContains,
			})
		}
	}
	for _, item := range s.EnterExit {
		for i, c := range item.Tests.Valid {
			validCases = append(validCases, specCase{
				name:     fmt.Sprintf("enterExit/%s/valid/%d", item.Key, i),
				specJSON: wrapSpecJSON(item.Key, c.Value),
			})
		}
		for i, c := range item.Tests.Invalid {
			invalidCases = append(invalidCases, specCase{
				name:          fmt.Sprintf("enterExit/%s/invalid/%d", item.Key, i),
				specJSON:      wrapSpecJSON(item.Key, c.Value),
				errorContains: c.ErrorContains,
			})
		}
	}
	for i, c := range s.Constraints {
		invalidCases = append(invalidCases, specCase{
			name:          fmt.Sprintf("constraint/%d", i),
			specJSON:      compactRaw(c.Spec),
			errorContains: c.ErrorContains,
		})
	}

	// Nesting restrictions derived from the schema's nestingRules.
	nested := s.NestedKeys()
	body := constantBodyJSON(s)
	if !s.NestingRules.StatesMayContainStates || !s.NestingRules.StatesMayContainEnterExit ||
		!s.NestingRules.EnterExitMayContainStates || !s.NestingRules.EnterExitMayContainEnterExit {
		for _, outer := range nested {
			for _, inner := range nested {
				invalidCases = append(invalidCases, specCase{
					name:          fmt.Sprintf("nesting/%s/%s", outer.Key, inner.Key),
					specJSON:      fmt.Sprintf("{%s:{%s:%s}}", strconv.Quote(outer.Key), strconv.Quote(inner.Key), body),
					errorContains: "cannot be nested",
				})
			}
		}
	}
	if !s.NestingRules.MotionAllowedInNestedStyles {
		for _, outer := range nested {
			for _, p := range s.Properties {
				if p.Mode != "motion" || len(p.Tests.Valid) == 0 {
					continue
				}
				invalidCases = append(invalidCases, specCase{
					name:          fmt.Sprintf("nesting/%s/motion/%s", outer.Key, p.Key),
					specJSON:      fmt.Sprintf("{%s:{%s:%s}}", strconv.Quote(outer.Key), strconv.Quote(p.Key), compactRaw(p.Tests.Valid[0].Value)),
					errorContains: "cannot be nested",
				})
			}
		}
	}
	if !s.NestingRules.MetaAllowedInNestedStyles {
		for _, outer := range nested {
			for _, p := range s.Properties {
				if p.Mode != "meta" || len(p.Tests.Valid) == 0 {
					continue
				}
				invalidCases = append(invalidCases, specCase{
					name:          fmt.Sprintf("nesting/%s/meta/%s", outer.Key, p.Key),
					specJSON:      fmt.Sprintf("{%s:{%s:%s}}", strconv.Quote(outer.Key), strconv.Quote(p.Key), compactRaw(p.Tests.Valid[0].Value)),
					errorContains: "cannot be used inside",
				})
			}
		}
	}

	var b bytes.Buffer
	b.WriteString(GeneratedHeader + "\n")
	b.WriteString("// Table-driven validation tests generated from schema/native/styles.json.\n\n")
	b.WriteString("package mygo\n\n")
	b.WriteString("import (\n\t\"encoding/json\"\n\t\"strings\"\n\t\"testing\"\n)\n\n")
	b.WriteString("type styleGeneratedSpecCase struct {\n\tname string\n\tspecJSON string\n\terrorContains string\n}\n\n")

	b.WriteString("var styleGeneratedValidCases = []struct {\n\tname string\n\tspecJSON string\n}{\n")
	for _, c := range validCases {
		fmt.Fprintf(&b, "\t{name: %q, specJSON: %s},\n", c.name, strconv.Quote(c.specJSON))
	}
	b.WriteString("}\n\n")

	b.WriteString("func TestGeneratedStyleValidCases(t *testing.T) {\n")
	b.WriteString("\tfor _, tc := range styleGeneratedValidCases {\n")
	b.WriteString("\t\tt.Run(tc.name, func(t *testing.T) {\n")
	b.WriteString("\t\t\tspec := decodeGeneratedStyleSpec(t, tc.specJSON)\n")
	b.WriteString("\t\t\tif _, err := compileStyleSpec(spec); err != nil {\n")
	b.WriteString("\t\t\t\tt.Fatalf(\"valid style rejected: %v (spec=%s)\", err, tc.specJSON)\n")
	b.WriteString("\t\t\t}\n")
	b.WriteString("\t\t})\n\t}\n}\n\n")

	b.WriteString("var styleGeneratedInvalidCases = []styleGeneratedSpecCase{\n")
	for _, c := range invalidCases {
		fmt.Fprintf(&b, "\t{name: %q, specJSON: %s, errorContains: %q},\n", c.name, strconv.Quote(c.specJSON), c.errorContains)
	}
	b.WriteString("}\n\n")

	b.WriteString("func TestGeneratedStyleInvalidCases(t *testing.T) {\n")
	b.WriteString("\tfor _, tc := range styleGeneratedInvalidCases {\n")
	b.WriteString("\t\tt.Run(tc.name, func(t *testing.T) {\n")
	b.WriteString("\t\t\tspec := decodeGeneratedStyleSpec(t, tc.specJSON)\n")
	b.WriteString("\t\t\t_, err := compileStyleSpec(spec)\n")
	b.WriteString("\t\t\tif err == nil {\n")
	b.WriteString("\t\t\t\tt.Fatalf(\"invalid style accepted (spec=%s)\", tc.specJSON)\n")
	b.WriteString("\t\t\t}\n")
	b.WriteString("\t\t\tif !strings.Contains(err.Error(), tc.errorContains) {\n")
	b.WriteString("\t\t\t\tt.Fatalf(\"invalid style error = %v, want substring %q (spec=%s)\", err, tc.errorContains, tc.specJSON)\n")
	b.WriteString("\t\t\t}\n")
	b.WriteString("\t\t})\n\t}\n}\n\n")

	b.WriteString("func decodeGeneratedStyleSpec(t *testing.T, raw string) map[string]any {\n")
	b.WriteString("\tt.Helper()\n")
	b.WriteString("\tvar spec map[string]any\n")
	b.WriteString("\tif err := json.Unmarshal([]byte(raw), &spec); err != nil {\n")
	b.WriteString("\t\tt.Fatalf(\"decode generated style spec %s: %v\", raw, err)\n")
	b.WriteString("\t}\n\treturn spec\n}\n")
	return formatGo(b.Bytes())
}

func sanitizeTSComment(text string) string {
	return strings.ReplaceAll(strings.TrimSpace(text), "*/", "* /")
}

func tsHelperImports(s *Schema) []string {
	present := map[string]bool{}
	scan := func(typ string) {
		for _, ident := range tsIdentRE.FindAllString(typ, -1) {
			present[ident] = true
		}
	}
	for _, p := range s.Properties {
		scan(p.TSType)
		scan(p.ConstantTSType)
	}
	var out []string
	for _, name := range styleHelperTypes {
		if present[name] {
			out = append(out, name)
		}
	}
	return out
}

// RenderTS renders the generated TypeScript StyleSpec/ConstantStyleSpec
// declarations.
func RenderTS(s *Schema) []byte {
	var b bytes.Buffer
	b.WriteString(GeneratedHeader + "\n")
	b.WriteString("// Generated style prop declarations for @mygo-tsx/core. The hand-written\n")
	b.WriteString("// packages/core/index.d.ts imports and re-exports StyleSpec/ConstantStyleSpec.\n\n")

	imports := tsHelperImports(s)
	if len(imports) > 0 {
		b.WriteString("import type {\n")
		for _, name := range imports {
			fmt.Fprintf(&b, "  %s,\n", name)
		}
		b.WriteString("} from \"../index\";\n\n")
	}

	b.WriteString("export interface ConstantStyleSpec {\n")
	for _, p := range s.Properties {
		if !hasScope(p, "constant") {
			continue
		}
		writeTSField(&b, p.Key, p.ConstantTSType, p.Description)
	}
	b.WriteString("}\n\n")

	b.WriteString("export interface StyleSpec {\n")
	for _, p := range s.Properties {
		if !hasScope(p, "style") {
			continue
		}
		writeTSField(&b, p.Key, p.TSType, p.Description)
	}
	for _, item := range s.States {
		writeTSField(&b, item.Key, "ConstantStyleSpec", item.Description)
	}
	for _, item := range s.EnterExit {
		writeTSField(&b, item.Key, "ConstantStyleSpec", item.Description)
	}
	b.WriteString("}\n")
	return b.Bytes()
}

func hasScope(p Property, scope string) bool {
	for _, s := range p.Scopes {
		if s == scope {
			return true
		}
	}
	return false
}

func writeTSField(b *bytes.Buffer, key, typ, description string) {
	if strings.TrimSpace(description) != "" {
		fmt.Fprintf(b, "  /** %s */\n", sanitizeTSComment(description))
	}
	fmt.Fprintf(b, "  %s?: %s;\n", key, typ)
}
