package iconcodegen

import (
	"bytes"
	"strings"
	"testing"
)

func TestPinnedSourceCountsAndHash(t *testing.T) {
	data, err := LoadSource()
	if err != nil {
		t.Fatal(err)
	}
	if got, want := len(data.Canonical), 2175; got != want {
		t.Fatalf("canonical icons = %d, want %d", got, want)
	}
	if got, want := len(data.Aliases), 247; got != want {
		t.Fatalf("aliases = %d, want %d", got, want)
	}
	if got, want := len(data.AllNames()), 2423; got != want {
		t.Fatalf("all names = %d, want %d", got, want)
	}
	const wantSHA = "01d03899e49f501bfce2e96a6b5f2ca48cf9a1fd3d164ce636bc7bbd701356ce"
	if data.SourceSHA != wantSHA {
		t.Fatalf("source sha = %q, want %q", data.SourceSHA, wantSHA)
	}
}

func TestExportedNamesMatchMygoiconsConvention(t *testing.T) {
	cases := map[string]string{
		"a-arrow-down":     "AArrowDown",
		"check-circle":     "CheckCircle",
		"grid-3x3":         "Grid3x3",
		"building-2":       "Building2",
		"axis-3d":          "Axis3d",
		"axis-3-d":         "Axis3D",
		"id-card":          "IDCard",
		"tv-2":             "TV2",
		"file-code-2":      "FileCode2",
		"chevrons-up-down": "ChevronsUpDown",
	}
	for id, want := range cases {
		got, err := ExportedName(id)
		if err != nil {
			t.Fatalf("ExportedName(%q): %v", id, err)
		}
		if got != want {
			t.Errorf("ExportedName(%q) = %q, want %q", id, got, want)
		}
	}
	if _, err := ExportedName("bad--id"); err == nil {
		t.Fatal("ExportedName accepted empty segment")
	}
	if _, err := ExportedName(""); err == nil {
		t.Fatal("ExportedName accepted empty id")
	}
}

func TestGeneratedIconSetCoversLegacyAndReferenceNames(t *testing.T) {
	data, err := LoadSource()
	if err != nil {
		t.Fatal(err)
	}
	names := map[string]bool{}
	for _, name := range data.AllNames() {
		names[name] = true
	}
	canonical := map[string]Icon{}
	for _, icon := range data.Canonical {
		canonical[icon.Exported] = icon
	}
	aliases := map[string]Alias{}
	for _, alias := range data.Aliases {
		aliases[alias.Exported] = alias
	}
	required := []string{
		// Existing hand-written UIArc names and aliases.
		"Save", "Check", "Minus", "RotateCcw", "Search", "SlidersHorizontal", "Sun", "Moon",
		"ChevronRight", "ChevronDown", "X", "PanelLeftClose", "PanelLeftOpen", "Eye", "Code",
		"EyeOff", "Plus", "ChevronLeft", "ChevronUp", "Lock", "Info", "CheckCircle",
		"AlertTriangle", "Bold", "Italic", "Underline", "List", "LayoutGrid", "Kanban",
		"Star", "Copy", "Link", "Upload", "Scan", "Smartphone", "Maximize2", "ArrowLeft",
		"ArrowRight", "TrendingUp", "TrendingDown", "GitCompareArrows", "GripVertical",
		"ArrowUp", "ArrowDown", "ChevronsUpDown", "ChevronsDownUp", "LoaderCircle",
		"RotateCw", "Folder", "Brand",
		// Previously missing names used by mygoui v0.6.0 reference, blocks, screens and gallery.
		"Calendar", "Inbox", "ArrowUpRight", "CircleHelp", "CircleAlert", "CircleCheck",
		"CircleMinus", "FileCode2", "Hash", "Trash2", "ArrowDownToLine", "MoveHorizontal",
		"Bell", "BellDot", "CheckCheck", "Pencil", "File", "FileText", "FileImage",
		"FileArchive", "Command", "ChevronsLeftRight", "RefreshCw", "Sparkles", "Terminal",
		"Maximize", "Minimize2", "Settings", "UserCheck", "ShieldCheck", "Palette", "Globe",
	}
	for _, name := range required {
		if !names[name] {
			t.Errorf("missing required exported icon name %q", name)
		}
	}
	aliasWant := map[string]string{
		"CheckCircle":   "CircleCheckBig",
		"AlertTriangle": "TriangleExclamationPoint",
		"CircleHelp":    "CircleQuestionMark",
		"CircleAlert":   "CircleExclamationPoint",
		"Trash2":        "Trash",
		"Bold":          "LetterB",
	}
	for alias, target := range aliasWant {
		got, ok := aliases[alias]
		if !ok {
			t.Errorf("expected alias %q", alias)
			continue
		}
		if got.Target != target {
			t.Errorf("alias %q -> %q, want %q", alias, got.Target, target)
		}
		if _, ok := canonical[target]; !ok {
			t.Errorf("alias %q target %q is not canonical", alias, target)
		}
	}
}

func TestRenderPreservesBodiesOnceAndAliasesByReference(t *testing.T) {
	data, err := LoadSource()
	if err != nil {
		t.Fatal(err)
	}
	ts := string(RenderTS(data))
	bodyCounts := map[string]int{}
	for _, icon := range data.Canonical {
		bodyCounts[JSString(icon.Body)]++
	}
	for literal, want := range bodyCounts {
		if got := strings.Count(ts, literal); got != want {
			t.Errorf("canonical body %s appears %d times, want %d", literal[:40], got, want)
		}
	}
	// search-large is the only non-24 icon in the pinned collection.
	if !strings.Contains(ts, "export const LUCIDE_ICON_SIZES = {\n  SearchLarge: 32,\n} as const;") {
		t.Fatal("generated sizes table does not contain SearchLarge: 32")
	}
	if strings.Contains(ts, "CheckCircle: \"<") {
		t.Fatal("alias CheckCircle duplicated SVG body instead of referencing canonical icon")
	}
	if !strings.Contains(ts, `CheckCircle: "CircleCheckBig"`) {
		t.Fatal("generated aliases missing CheckCircle -> CircleCheckBig")
	}
}

func TestGeneratedFilesAreUpToDate(t *testing.T) {
	root, err := FindRoot(".")
	if err != nil {
		t.Fatal(err)
	}
	data, err := LoadSource()
	if err != nil {
		t.Fatal(err)
	}
	issues, err := Check(root, data)
	if err != nil {
		t.Fatal(err)
	}
	for _, issue := range issues {
		t.Error(issue)
	}
}

func TestUpdateDeclarationRewritesOnlyIconUnion(t *testing.T) {
	decl := []byte("// header\nexport type UIArcIconName =\n  | \"Old\";\nexport type Other = string;\n")
	updated, err := UpdateDeclaration(decl, []string{"Brand", "Calendar", "Check"})
	if err != nil {
		t.Fatal(err)
	}
	want := "// header\nexport type UIArcIconName =\n  | \"Brand\"\n  | \"Calendar\"\n  | \"Check\";\nexport type Other = string;\n"
	if string(updated) != want {
		t.Fatalf("updated declaration:\n%s\nwant:\n%s", updated, want)
	}
	if _, err := UpdateDeclaration([]byte("no union"), []string{"Brand"}); err == nil {
		t.Fatal("UpdateDeclaration accepted a declaration without UIArcIconName")
	}
}

func TestParseRejectsInvalidCollections(t *testing.T) {
	cases := []string{
		`{"prefix":"other","icons":{"a":{"body":"<path/>"}}}`,
		`{"prefix":"lucide","icons":{}}`,
		`{"prefix":"lucide","icons":{"a":{"body":""}}}`,
		`{"prefix":"lucide","icons":{"a":{"body":"<path/>","width":32,"height":24}}}`,
		`{"prefix":"lucide","icons":{"a":{"body":"<path/>"}},"aliases":{"b":{"parent":"missing"}}}`,
	}
	for _, raw := range cases {
		if _, err := Parse([]byte(raw)); err == nil {
			t.Errorf("Parse accepted invalid collection: %s", raw)
		}
	}
	if !bytes.Contains([]byte(JSString("a<b>&\"c\"")), []byte(`<`)) {
		t.Fatal("JSString must not HTML-escape markup characters")
	}
}
