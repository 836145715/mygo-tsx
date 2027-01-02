package drift

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

var (
	identRE          = regexp.MustCompile(`^[A-Za-z_$][A-Za-z0-9_$]*$`)
	exportDeclRE     = regexp.MustCompile(`^(?:(?:abstract|async|declare)\s+)*(function\s*\*?|class|const|let|var|interface|type|enum|namespace|module)\s+([A-Za-z_$][A-Za-z0-9_$]*)`)
	exportTypeListRE = regexp.MustCompile(`^type\s*(?:\{|from\b)`)
	asSpecifierRE    = regexp.MustCompile(`^(.*?)\s+as\s+([A-Za-z_$][A-Za-z0-9_$]*)$`)
	typePrefixRE     = regexp.MustCompile(`^type\s+`)
)

// MaskTypeScript replaces comments and string/template contents with spaces
// while preserving newlines and character offsets.
func MaskTypeScript(text string) string {
	return maskTypeScript(text, true)
}

// maskTypeScriptSource blanks comments and, when blankStrings is set, string
// and template literal contents. Newlines and byte offsets are preserved.
func maskTypeScript(text string, blankStrings bool) string {
	out := []byte(text)
	n := len(text)
	blank := func(from, to int) {
		if from < 0 {
			from = 0
		}
		if to > n {
			to = n
		}
		for k := from; k < to; k++ {
			if out[k] != '\n' && out[k] != '\r' {
				out[k] = ' '
			}
		}
	}
	i := 0
	for i < n {
		ch := text[i]
		var next byte
		if i+1 < n {
			next = text[i+1]
		}
		if ch == '/' && next == '/' {
			start := i
			i += 2
			for i < n && text[i] != '\n' {
				i++
			}
			blank(start, i)
			continue
		}
		if ch == '/' && next == '*' {
			start := i
			i += 2
			for i < n && !(text[i] == '*' && i+1 < n && text[i+1] == '/') {
				i++
			}
			i += 2
			if i > n {
				i = n
			}
			blank(start, i)
			continue
		}
		if ch == '"' || ch == '\'' || ch == '`' {
			quote := ch
			start := i
			i++
			for i < n {
				if text[i] == '\\' {
					i += 2
					continue
				}
				if i < n && text[i] == quote {
					i++
					break
				}
				i++
			}
			if i > n {
				i = n
			}
			if blankStrings {
				blank(start, i)
			}
			continue
		}
		i++
	}
	return string(out)
}

func skipSpace(text string, i int) int {
	if i > len(text) {
		return len(text)
	}
	for i < len(text) && isTypeScriptSpace(text[i]) {
		i++
	}
	return i
}

func isTypeScriptSpace(b byte) bool {
	switch b {
	case ' ', '\t', '\n', '\r', '\f', '\v':
		return true
	}
	return false
}

func wordAt(b byte) bool {
	return b == '_' || b == '$' ||
		(b >= 'a' && b <= 'z') ||
		(b >= 'A' && b <= 'Z') ||
		(b >= '0' && b <= '9')
}

type wordResult struct {
	word string
	end  int
}

func readWord(text string, i int) wordResult {
	start := i
	for i < len(text) && wordAt(text[i]) {
		i++
	}
	return wordResult{word: text[start:i], end: i}
}

func findMatchingBrace(masked string, open int) int {
	depth := 0
	for i := open; i < len(masked); i++ {
		if masked[i] == '{' {
			depth++
		} else if masked[i] == '}' {
			depth--
			if depth == 0 {
				return i
			}
		}
	}
	return -1
}

type namedSpecifier struct {
	imported     string
	exported     string
	explicitType bool
}

func parseNamedSpecifiers(specText string) []namedSpecifier {
	var entries []namedSpecifier
	for _, raw := range strings.Split(specText, ",") {
		part := strings.TrimSpace(raw)
		if part == "" {
			continue
		}
		explicitType := false
		if typePrefixRE.MatchString(part) {
			explicitType = true
			part = strings.TrimSpace(typePrefixRE.ReplaceAllString(part, ""))
		}
		imported := part
		exported := part
		if m := asSpecifierRE.FindStringSubmatch(part); m != nil {
			imported = strings.TrimSpace(m[1])
			exported = strings.TrimSpace(m[2])
		}
		if !identRE.MatchString(exported) || !identRE.MatchString(imported) {
			continue
		}
		entries = append(entries, namedSpecifier{imported: imported, exported: exported, explicitType: explicitType})
	}
	return entries
}

func readModuleSpecifier(original, masked string, fromPos int) string {
	at := skipSpace(masked, fromPos)
	if !strings.HasPrefix(masked[at:], "from") {
		return ""
	}
	afterWord := at + 4
	if afterWord < len(masked) && wordAt(masked[afterWord]) {
		return ""
	}
	afterFrom := afterWord
	for afterFrom < len(original) && isTypeScriptSpace(original[afterFrom]) {
		afterFrom++
	}
	if afterFrom >= len(original) {
		return ""
	}
	quote := original[afterFrom]
	if quote != '"' && quote != '\'' {
		return ""
	}
	end := afterFrom + 1
	for end < len(original) && original[end] != quote {
		end++
	}
	if end >= len(original) {
		return ""
	}
	return original[afterFrom+1 : end]
}

type namedReexport struct {
	module       string
	imported     string
	exported     string
	explicitType bool
	namespace    bool
}

type localExport struct {
	name string
	kind string
}

type exportHeader struct {
	direct         map[string]string
	namedReexports []namedReexport
	stars          []string
	localExports   []localExport
	errors         []string
}

func parseExportHeader(text string) exportHeader {
	masked := MaskTypeScript(text)
	header := exportHeader{direct: map[string]string{}}

	for i := 0; i < len(masked); i++ {
		if !strings.HasPrefix(masked[i:], "export") {
			continue
		}
		before := byte('\n')
		if i > 0 {
			before = masked[i-1]
		}
		var after byte
		if i+6 < len(masked) {
			after = masked[i+6]
		}
		if wordAt(before) || wordAt(after) {
			continue
		}

		p := skipSpace(masked, i+6)
		if strings.HasPrefix(masked[p:], "declare") {
			nextIdx := p + 7
			if nextIdx >= len(masked) || !wordAt(masked[nextIdx]) {
				p = skipSpace(masked, nextIdx)
			}
		}
		restOriginal := text[p:]
		restMasked := masked[p:]

		if strings.HasPrefix(restMasked, "type") && exportTypeListRE.MatchString(restMasked) {
			afterType := skipSpace(masked, p+4)
			if afterType < len(masked) && masked[afterType] == '{' {
				closeIdx := findMatchingBrace(masked, afterType)
				if closeIdx < 0 {
					header.errors = append(header.errors, "unterminated export type list")
					continue
				}
				entries := parseNamedSpecifiers(masked[afterType+1 : closeIdx])
				spec := readModuleSpecifier(text, masked, skipSpace(masked, closeIdx+1))
				for _, entry := range entries {
					if spec != "" {
						header.namedReexports = append(header.namedReexports, namedReexport{
							module:       spec,
							imported:     entry.imported,
							exported:     entry.exported,
							explicitType: true,
						})
					} else {
						header.localExports = append(header.localExports, localExport{name: entry.exported, kind: "type"})
					}
				}
				continue
			}
		}

		if strings.HasPrefix(restMasked, "{") {
			open := p
			closeIdx := findMatchingBrace(masked, open)
			if closeIdx < 0 {
				header.errors = append(header.errors, "unterminated export list")
				continue
			}
			entries := parseNamedSpecifiers(masked[open+1 : closeIdx])
			spec := readModuleSpecifier(text, masked, skipSpace(masked, closeIdx+1))
			for _, entry := range entries {
				if spec != "" {
					header.namedReexports = append(header.namedReexports, namedReexport{
						module:       spec,
						imported:     entry.imported,
						exported:     entry.exported,
						explicitType: entry.explicitType,
					})
				} else {
					kind := ""
					if entry.explicitType {
						kind = "type"
					}
					header.localExports = append(header.localExports, localExport{name: entry.exported, kind: kind})
				}
			}
			continue
		}

		if strings.HasPrefix(restMasked, "*") {
			q := skipSpace(masked, p+1)
			namespaceName := ""
			if strings.HasPrefix(masked[q:], "as") {
				nextIdx := q + 2
				if nextIdx >= len(masked) || !wordAt(masked[nextIdx]) {
					q = skipSpace(masked, nextIdx)
					w := readWord(masked, q)
					if w.word != "" {
						namespaceName = w.word
						q = w.end
					}
				}
			}
			spec := readModuleSpecifier(text, masked, q)
			if spec != "" {
				if namespaceName != "" {
					header.namedReexports = append(header.namedReexports, namedReexport{
						module:    spec,
						imported:  "*",
						exported:  namespaceName,
						namespace: true,
					})
				} else {
					header.stars = append(header.stars, spec)
				}
			} else {
				header.errors = append(header.errors, "cannot parse export * directive")
			}
			continue
		}

		if decl := exportDeclRE.FindStringSubmatch(restOriginal); decl != nil {
			keyword := strings.TrimSpace(strings.TrimRight(strings.TrimRight(decl[1], "*"), " "))
			name := decl[2]
			kind := "value"
			switch keyword {
			case "interface", "type", "namespace", "module":
				kind = "type"
			case "class", "enum":
				kind = "both"
			}
			header.direct[name] = kind
		}
	}
	return header
}

func candidateFilesForSpecifier(fromAbs, spec, mode string) []string {
	if !strings.HasPrefix(spec, ".") {
		return nil
	}
	base := filepath.Clean(filepath.Join(filepath.Dir(fromAbs), filepath.FromSlash(spec)))
	dtsFirst := mode == "declaration"
	sourceCandidates := []string{
		base,
		base + ".ts",
		base + ".tsx",
		filepath.Join(base, "index.ts"),
		filepath.Join(base, "index.tsx"),
	}
	declCandidates := []string{
		base,
		base + ".d.ts",
		filepath.Join(base, "index.d.ts"),
	}
	var ordered []string
	if dtsFirst {
		ordered = append(ordered, declCandidates...)
		ordered = append(ordered, sourceCandidates...)
	} else {
		ordered = append(ordered, sourceCandidates...)
		ordered = append(ordered, declCandidates...)
	}
	if strings.HasSuffix(spec, ".js") {
		stem := strings.TrimSuffix(base, ".js")
		ordered = append(ordered, stem+".ts", stem+".tsx", stem+".d.ts")
	}
	return ordered
}

type externalModuleMap map[string]string

var defaultExternalModules = map[string]externalModuleMap{
	"source": {
		"@mygo-tsx/core":             "packages/core/src/index.ts",
		"@mygo-tsx/core/jsx-runtime": "packages/core/src/jsx-runtime.ts",
		"@mygo-tsx/core/hmr":         "packages/core/src/hmr/api.ts",
	},
	"declaration": {
		"@mygo-tsx/core":             "packages/core/index.d.ts",
		"@mygo-tsx/core/jsx-runtime": "packages/core/jsx-runtime.d.ts",
		"@mygo-tsx/core/hmr":         "packages/core/hmr.d.ts",
	},
}

func resolveSpecifier(rootDir, fromAbs, spec, mode string, externalModules map[string]externalModuleMap) string {
	if !strings.HasPrefix(spec, ".") {
		table := defaultExternalModules[mode]
		if externalModules != nil {
			if custom, ok := externalModules[mode]; ok {
				table = custom
			}
		}
		mapped := table[spec]
		if mapped == "" {
			return ""
		}
		abs := filepath.Join(rootDir, filepath.FromSlash(mapped))
		if st, err := os.Stat(abs); err == nil && !st.IsDir() {
			return abs
		}
		return ""
	}
	for _, candidate := range candidateFilesForSpecifier(fromAbs, spec, mode) {
		if st, err := os.Stat(candidate); err == nil && !st.IsDir() {
			return candidate
		}
	}
	return ""
}

// ExportCollection is the recursive export surface of one module entry.
type ExportCollection struct {
	Exports map[string]string
	Errors  []string
}

// CollectOptions controls module export collection.
type CollectOptions struct {
	Mode            string
	ExternalModules map[string]externalModuleMap
	Cache           map[string]*ExportCollection
	Visiting        map[string]bool
}

type collectResult struct {
	exports map[string]string
	errors  []string
}

func relSlash(rootDir, abs string) string {
	rel, err := filepath.Rel(rootDir, abs)
	if err != nil {
		return filepath.ToSlash(abs)
	}
	return filepath.ToSlash(rel)
}

// CollectModuleExports recursively collects exports reachable from entryRel.
func CollectModuleExports(rootDir, entryRel string, opts CollectOptions) (map[string]string, []string) {
	if opts.Mode == "" {
		opts.Mode = "source"
	}
	if opts.Cache == nil {
		opts.Cache = map[string]*ExportCollection{}
	}
	if opts.Visiting == nil {
		opts.Visiting = map[string]bool{}
	}
	entryAbs := filepath.Join(rootDir, filepath.FromSlash(entryRel))
	res := collectAbs(rootDir, entryAbs, &opts)
	return res.exports, res.errors
}

func collectAbs(rootDir, abs string, opts *CollectOptions) *collectResult {
	if cached, ok := opts.Cache[abs]; ok {
		return &collectResult{exports: cached.Exports, errors: cached.Errors}
	}
	if opts.Visiting[abs] {
		return &collectResult{exports: map[string]string{}, errors: nil}
	}
	opts.Visiting[abs] = true

	result := &collectResult{exports: map[string]string{}}
	data, err := os.ReadFile(abs)
	if err != nil {
		result.errors = append(result.errors, fmt.Sprintf("cannot read %s: %v", relSlash(rootDir, abs), err))
		delete(opts.Visiting, abs)
		opts.Cache[abs] = &ExportCollection{Exports: result.exports, Errors: result.errors}
		return result
	}
	header := parseExportHeader(string(data))
	for _, e := range header.errors {
		result.errors = append(result.errors, fmt.Sprintf("%s: %s", relSlash(rootDir, abs), e))
	}

	localDirect := map[string]string{}
	for k, v := range header.direct {
		localDirect[k] = v
	}
	for _, local := range header.localExports {
		if local.kind != "" {
			result.exports[local.name] = local.kind
		} else if kind, ok := localDirect[local.name]; ok {
			result.exports[local.name] = kind
		} else {
			result.exports[local.name] = "value"
		}
	}
	for name, kind := range header.direct {
		result.exports[name] = kind
	}

	for _, reexport := range header.namedReexports {
		kind := ""
		if reexport.explicitType {
			kind = "type"
		}
		if kind == "" && !reexport.namespace {
			target := resolveSpecifier(rootDir, abs, reexport.module, opts.Mode, opts.ExternalModules)
			if target != "" {
				targetRes := collectAbs(rootDir, target, opts)
				if k, ok := targetRes.exports[reexport.imported]; ok && k != "" {
					kind = k
				}
			}
		}
		if kind == "" {
			kind = "value"
		}
		result.exports[reexport.exported] = kind
	}

	for _, spec := range header.stars {
		target := resolveSpecifier(rootDir, abs, spec, opts.Mode, opts.ExternalModules)
		if target == "" {
			result.errors = append(result.errors, fmt.Sprintf("%s: cannot resolve re-export %q (%s)", relSlash(rootDir, abs), spec, opts.Mode))
			continue
		}
		child := collectAbs(rootDir, target, opts)
		for _, e := range child.errors {
			if !containsString(result.errors, e) {
				result.errors = append(result.errors, e)
			}
		}
		for name, kind := range child.exports {
			if _, ok := result.exports[name]; !ok {
				result.exports[name] = kind
			}
		}
	}

	delete(opts.Visiting, abs)
	opts.Cache[abs] = &ExportCollection{Exports: result.exports, Errors: result.errors}
	return result
}

func containsString(items []string, want string) bool {
	for _, item := range items {
		if item == want {
			return true
		}
	}
	return false
}

func kindCompatible(sourceKind, declKind string) bool {
	if sourceKind == declKind {
		return true
	}
	return sourceKind == "both" || declKind == "both"
}

// CompareOptions configures CompareExportSets.
type CompareOptions struct {
	AllowedDeclarationOnly []string
	DeclarationName        string
}

// CompareResult is the outcome of comparing one package's export surfaces.
type CompareResult struct {
	Issues           []string
	SourceCount      int
	DeclarationCount int
	SourceNames      []string
	DeclarationNames []string
}

// CompareExportSets compares source barrel exports with .d.ts exports for one
// package. Type-only declaration extras are allowed only when explicitly listed.
func CompareExportSets(sourceExports, declExports map[string]string, opts CompareOptions) CompareResult {
	var issues []string
	declarationName := opts.DeclarationName
	if declarationName == "" {
		declarationName = "index.d.ts"
	}
	allowed := map[string]bool{}
	for _, name := range opts.AllowedDeclarationOnly {
		allowed[name] = true
	}
	sourceNames := make([]string, 0, len(sourceExports))
	for name := range sourceExports {
		sourceNames = append(sourceNames, name)
	}
	sort.Strings(sourceNames)
	declNames := make([]string, 0, len(declExports))
	for name := range declExports {
		declNames = append(declNames, name)
	}
	sort.Strings(declNames)

	for _, name := range sourceNames {
		declKind, ok := declExports[name]
		if !ok {
			issues = append(issues, fmt.Sprintf("missing in %s: %s (%s)", declarationName, name, sourceExports[name]))
			continue
		}
		sourceKind := sourceExports[name]
		if !kindCompatible(sourceKind, declKind) {
			issues = append(issues, fmt.Sprintf("export kind mismatch for %s: source=%s, declaration=%s", name, sourceKind, declKind))
		}
	}
	for _, name := range declNames {
		if _, ok := sourceExports[name]; ok {
			continue
		}
		declKind := declExports[name]
		if declKind == "type" && allowed[name] {
			continue
		}
		issues = append(issues, fmt.Sprintf("extra in %s (not exported by source): %s (%s)", declarationName, name, declKind))
	}
	return CompareResult{
		Issues:           issues,
		SourceCount:      len(sourceNames),
		DeclarationCount: len(declNames),
		SourceNames:      sourceNames,
		DeclarationNames: declNames,
	}
}

// PackageParityConfig names one package's source barrel and .d.ts contract.
type PackageParityConfig struct {
	Name                   string
	Source                 string
	Declaration            string
	SourceMode             string
	AllowedDeclarationOnly []string
}

// CheckPackageExportParity checks every configured package.
func CheckPackageExportParity(rootDir string, packages []PackageParityConfig) (issues []string, summary string) {
	var summaries []string
	for _, pkg := range packages {
		sourceMode := pkg.SourceMode
		if sourceMode == "" {
			sourceMode = "source"
		}
		sourceExports, sourceErrors := CollectModuleExports(rootDir, pkg.Source, CollectOptions{Mode: sourceMode})
		declExports, declErrors := CollectModuleExports(rootDir, pkg.Declaration, CollectOptions{Mode: "declaration"})
		pkgIssues := append([]string{}, sourceErrors...)
		pkgIssues = append(pkgIssues, declErrors...)
		result := CompareExportSets(sourceExports, declExports, CompareOptions{
			AllowedDeclarationOnly: pkg.AllowedDeclarationOnly,
			DeclarationName:        pkg.Declaration,
		})
		for _, issue := range result.Issues {
			pkgIssues = append(pkgIssues, fmt.Sprintf("%s: %s", pkg.Name, issue))
		}
		issues = append(issues, pkgIssues...)
		item := fmt.Sprintf("%s %d/%d", pkg.Name, result.SourceCount, result.DeclarationCount)
		if len(pkgIssues) > 0 {
			item += fmt.Sprintf(" (%d issues)", len(pkgIssues))
		}
		summaries = append(summaries, item)
	}
	return issues, strings.Join(summaries, "; ")
}

// coreDeclarationOnlyTypes are public prop/style/descriptor types that live
// only in packages/core/index.d.ts (the runtime source uses untyped host
// descriptors). Runtime/value exports are checked in both directions and
// cannot be listed here.
var coreDeclarationOnlyTypes = []string{
	"AlignValue",
	"AnchorName",
	"AnimationSpec",
	"AttachSpec",
	"BadgeProps",
	"BoxProps",
	"ButtonBaseProps",
	"ButtonProps",
	"CanvasAccessNode",
	"CanvasColor",
	"CanvasCommand",
	"CanvasGlyphRun",
	"CanvasProps",
	"CheckboxBaseProps",
	"CheckboxProps",
	"ColorEffectSpec",
	"ColorKeyframeStopSpec",
	"ColorKeyframeTrackSpec",
	"ColorToken",
	"ColumnProps",
	"ComboboxBaseProps",
	"CommonProps",
	"ConstantStyleSpec",
	"ContentTransitionSpec",
	"CornersValue",
	"DialogBaseProps",
	"DialogProps",
	"DividerProps",
	"DrawArcShape",
	"DrawBounds",
	"DrawCheckerPattern",
	"DrawCircleShape",
	"DrawClipRect",
	"DrawColor",
	"DrawEllipseShape",
	"DrawGradient",
	"DrawGradientStop",
	"DrawInset",
	"DrawLayer",
	"DrawLineShape",
	"DrawLinearGradient",
	"DrawPaint",
	"DrawPathCommand",
	"DrawPathShape",
	"DrawPattern",
	"DrawPolylineShape",
	"DrawProps",
	"DrawRadialGradient",
	"DrawRectShape",
	"DrawRingShape",
	"DraggableSpec",
	"DrawShadow",
	"DrawShapeBase",
	"DynamicProps",
	"EasingSpec",
	"EdgesSpec",
	"EventPayload",
	"FocusRingSpec",
	"FontWeightValue",
	"ForProps",
	"GradientKeyframeStopSpec",
	"GradientKeyframeTrackSpec",
	"GradientSpec",
	"GradientStopSpec",
	"GridProps",
	"HighlightTextSpec",
	"HostFunc",
	"HostValue",
	"IconProps",
	"ImageProps",
	"InsetSpec",
	"InputProps",
	"InputSelection",
	"KeyframeSpec",
	"KeyframeStopSpec",
	"KeyframeTrackSpec",
	"LengthValue",
	"LiveMotionTimingSpec",
	"LiveOpacitySpec",
	"LivePoseSpec",
	"LivePoseValueSpec",
	"ListItem",
	"ListProps",
	"MaybeGetter",
	"MenuItemDef",
	"MenuProps",
	"NodeReference",
	"NumericFormatSpec",
	"OneTimeCodeInputProps",
	"OverflowValue",
	"OverlayAlign",
	"OverlayArrowSpec",
	"OverlayBehaviorProps",
	"OverlayHandle",
	"OverlayMotionSpec",
	"OverlayOpenProps",
	"OverlayPlacement",
	"OverlayProps",
	"OverlayTriggerMode",
	"PointSpec",
	"PopoverBaseProps",
	"PopoverProps",
	"PortalProps",
	"PresenceProps",
	"ProgressProps",
	"RadioBaseProps",
	"RadioGroupProps",
	"Reactive",
	"RichTextProps",
	"RichTextRun",
	"RichTextRunEvent",
	"RowProps",
	"ScrollViewProps",
	"ScrollbarStyleSpec",
	"SelectProps",
	"ShaderBoxProps",
	"ShaderPreset",
	"ShaderUniforms",
	"ShadowSpec",
	"ShortcutProps",
	"ShowProps",
	"SidebarItem",
	"SidebarProps",
	"SidebarSection",
	"SizeSpec",
	"SliderProps",
	"RangeSliderProps",
	"SpinnerProps",
	"SplitProps",
	"SpringOptionsSpec",
	"StyleSpec",
	"SvgProps",
	"SwitchBaseProps",
	"SwitchProps",
	"TableColumnDef",
	"TableItem",
	"TableProps",
	"TabsBaseProps",
	"TabsProps",
	"TextMeasureLine",
	"TextMeasureOptions",
	"TextMetrics",
	"TextProps",
	"VirtualGridRange",
	"VirtualGridRangeOptions",
	"VirtualOffsets",
	"VirtualRange",
	"VirtualRangeOptions",
	"VirtualScrollToIndexOptions",
	"VirtualSizeAt",
	"ThemeProviderProps",
	"ToastProps",
	"ToggleBaseProps",
	"ToggleProps",
	"TrackSpec",
	"TreeItem",
	"TreeProps",
}

// PackageExportParityConfig is the repository's export-parity configuration.
var PackageExportParityConfig = []PackageParityConfig{
	{
		Name:                   "@mygo-tsx/core",
		Source:                 "packages/core/src/index.ts",
		Declaration:            "packages/core/index.d.ts",
		AllowedDeclarationOnly: coreDeclarationOnlyTypes,
	},
	{
		Name:                   "@mygo-tsx/core/jsx-runtime",
		Source:                 "packages/core/src/jsx-runtime.ts",
		Declaration:            "packages/core/jsx-runtime.d.ts",
		AllowedDeclarationOnly: []string{"JSX"},
	},
	{
		Name:        "@mygo-tsx/core/hmr",
		Source:      "packages/core/src/hmr/api.ts",
		Declaration: "packages/core/hmr.d.ts",
	},
	{
		Name:        "@mygo-tsx/core bridge",
		Source:      "runtime/bridge.js",
		Declaration: "packages/core/src/bridge.d.ts",
		SourceMode:  "source",
	},
	{
		Name:                   "mygoui-tsx",
		Source:                 "packages/mygoui-tsx/src/index.ts",
		Declaration:            "packages/mygoui-tsx/index.d.ts",
		AllowedDeclarationOnly: []string{},
	},
}
