package componentgen

import (
	"bytes"
	"fmt"
	"path"
	"sort"
	"strconv"
	"strings"
	"unicode"
)

// Generated file paths relative to the repository root.
const (
	UIArcIndexRel       = "packages/mygoui-tsx/src/uiarc/index.ts"
	HeadlessIndexRel    = "packages/mygoui-tsx/src/headless/index.ts"
	BlocksIndexRel      = "packages/mygoui-tsx/src/blocks/index.ts"
	ScreensIndexRel     = "packages/mygoui-tsx/src/screens/index.ts"
	DeclarationShellRel = "packages/mygoui-tsx/index.d.ts"
	GalleryCatalogRel   = "examples/mygoui-tsx-gallery/src/catalog.ts"
	ControlsPagesIndex  = "examples/mygoui-tsx-gallery/src/pages/controls/index.ts"
	UIArcPagesIndex     = "examples/mygoui-tsx-gallery/src/pages/uiarc/index.ts"
	BlockPagesIndex     = "examples/mygoui-tsx-gallery/src/pages/blocks/index.ts"
	ScreenPagesIndex    = "examples/mygoui-tsx-gallery/src/pages/screens/index.ts"
)

var generatedRelPaths = []string{
	UIArcIndexRel,
	HeadlessIndexRel,
	BlocksIndexRel,
	ScreensIndexRel,
	DeclarationShellRel,
	GalleryCatalogRel,
	ControlsPagesIndex,
	UIArcPagesIndex,
	BlockPagesIndex,
	ScreenPagesIndex,
}

// GeneratedPaths returns the generated repository-relative paths in write order.
func GeneratedPaths() []string {
	return append([]string(nil), generatedRelPaths...)
}

// Render renders every generated file from the manifests. It is a pure
// function of the manifest data (no filesystem reads), so output is
// deterministic and suitable for golden tests and -check comparisons.
func Render(manifests []*Manifest) (map[string][]byte, error) {
	byID := map[string]*Manifest{}
	for _, manifest := range manifests {
		byID[manifest.Section.ID] = manifest
	}
	uiarc := byID["uiarc"]
	headless := byID["headless"]
	blocks := byID["blocks"]
	screens := byID["screens"]
	if uiarc == nil || headless == nil || blocks == nil || screens == nil {
		return nil, fmt.Errorf("componentgen: manifest must define headless, uiarc, blocks and screens sections")
	}
	if icons := byID["icons"]; icons == nil {
		return nil, fmt.Errorf("componentgen: manifest must define icons section")
	}

	out := map[string][]byte{}
	uiarcBytes, err := renderAggregateBarrel(uiarc, true)
	if err != nil {
		return nil, err
	}
	out[UIArcIndexRel] = uiarcBytes
	headlessBytes, err := renderAggregateBarrel(headless, false)
	if err != nil {
		return nil, err
	}
	out[HeadlessIndexRel] = headlessBytes
	blocksBytes, err := renderNamedBarrel(blocks)
	if err != nil {
		return nil, err
	}
	out[BlocksIndexRel] = blocksBytes
	screensBytes, err := renderNamedBarrel(screens)
	if err != nil {
		return nil, err
	}
	out[ScreensIndexRel] = screensBytes
	out[DeclarationShellRel] = []byte(GeneratedHeader + "\n\nexport * from \"./types\";\n")
	out[GalleryCatalogRel] = []byte(renderCatalog(manifests))

	controlsPages, err := renderControlsPagesIndex(headless, uiarc)
	if err != nil {
		return nil, err
	}
	out[ControlsPagesIndex] = controlsPages
	uiarcPages, err := renderUIArcPagesIndex(uiarc)
	if err != nil {
		return nil, err
	}
	out[UIArcPagesIndex] = uiarcPages
	blockPages := renderSectionPagesIndex(blocks, "BLOCK_PAGES")
	out[BlockPagesIndex] = blockPages
	screenPages := renderSectionPagesIndex(screens, "SCREEN_PAGES")
	out[ScreenPagesIndex] = screenPages
	return out, nil
}

func renderAggregateBarrel(manifest *Manifest, perFileExports bool) ([]byte, error) {
	pkg := manifest.Package
	if pkg == nil || pkg.Aggregate == "" {
		return nil, fmt.Errorf("componentgen: section %s: package.aggregate is required", manifest.Section.ID)
	}
	var b bytes.Buffer
	b.WriteString(GeneratedHeader + "\n")
	if perFileExports {
		b.WriteString("// UIArc styled controls layer: each component consumes a Headless control for\n")
		b.WriteString("// behavior/state/keyboard/accessibility and applies UIArc tokens and visuals.\n")
	}
	b.WriteString("\n")
	for _, module := range pkg.BarrelModules {
		fmt.Fprintf(&b, "export * from %s;\n", strconv.Quote("./"+module))
	}
	b.WriteString("\n")

	byModule := map[string][]string{}
	for _, comp := range pkg.Components {
		if comp.Module == "" || comp.Name == "" || comp.Aggregate == "" {
			return nil, fmt.Errorf("componentgen: section %s: component %+v needs module, name and aggregate", manifest.Section.ID, comp)
		}
		byModule[comp.Module] = append(byModule[comp.Module], comp.Name)
	}
	for _, module := range pkg.BarrelModules {
		names := byModule[module]
		if len(names) == 0 {
			continue
		}
		fmt.Fprintf(&b, "import { %s } from %s;\n", strings.Join(names, ", "), strconv.Quote("./"+module))
	}
	b.WriteString("\n")
	fmt.Fprintf(&b, "export const %s = {\n", pkg.Aggregate)
	for _, comp := range pkg.Components {
		fmt.Fprintf(&b, "  %s: %s,\n", comp.Aggregate, comp.Name)
	}
	b.WriteString("};\n")
	return b.Bytes(), nil
}

func renderNamedBarrel(manifest *Manifest) ([]byte, error) {
	if manifest.Package == nil {
		return nil, fmt.Errorf("componentgen: section %s: package is required", manifest.Section.ID)
	}
	var b bytes.Buffer
	b.WriteString(GeneratedHeader + "\n\n")
	for _, comp := range manifest.Package.Components {
		if comp.Module == "" || comp.Name == "" || comp.Props == "" {
			return nil, fmt.Errorf("componentgen: section %s: component %+v needs module, name and props", manifest.Section.ID, comp)
		}
		fmt.Fprintf(&b, "export {\n  %s,\n  type %s,\n} from %s;\n", comp.Name, comp.Props, strconv.Quote("./"+comp.Module))
	}
	return b.Bytes(), nil
}

func tsString(s string) string {
	return strconv.Quote(s)
}

func groupArrayName(sectionID string) string {
	switch sectionID {
	case "headless":
		return "HEADLESS_GROUPS"
	case "uiarc":
		return "UIARC_GROUPS"
	case "blocks":
		return "BLOCK_GROUPS"
	case "screens":
		return "SCREEN_GROUPS"
	case "icons":
		return "ICON_GROUPS"
	default:
		return strings.ToUpper(strings.ReplaceAll(sectionID, "-", "_")) + "_GROUPS"
	}
}

func totalName(sectionID string) string {
	switch sectionID {
	case "headless":
		return "TOTAL_HEADLESS"
	case "uiarc":
		return "TOTAL_UIARC"
	case "blocks":
		return "TOTAL_BLOCKS"
	case "screens":
		return "TOTAL_SCREENS"
	default:
		return "TOTAL_" + strings.ToUpper(strings.ReplaceAll(sectionID, "-", "_"))
	}
}

func renderCatalog(manifests []*Manifest) string {
	var b bytes.Buffer
	b.WriteString(GeneratedHeader + "\n")
	b.WriteString("// Catalog of mygoui Gallery navigation datasets generated from\n")
	b.WriteString("// schema/components/*.json. Hand-written page metadata stays in the page files.\n\n")
	b.WriteString(`export type SectionId = "headless" | "uiarc" | "blocks" | "screens" | "icons";

export interface PageEntry {
  id: string;
  title: string;
  implemented: boolean;
}

export interface GroupEntry {
  id: string;
  title: string;
  open: boolean;
  implemented: boolean;
  pages: PageEntry[];
}

export interface SectionDef {
  id: SectionId;
  label: string;
  directoryLabel: string;
  filterPlaceholder: string;
  groups: GroupEntry[];
}

function p(id: string, title: string, implemented = false): PageEntry {
  return { id, title, implemented };
}

function g(id: string, title: string, open: boolean, pages: PageEntry[]): GroupEntry {
  return { id, title, open, implemented: pages.length > 0 && pages.every((page) => page.implemented), pages };
}

`)
	for _, manifest := range manifests {
		fmt.Fprintf(&b, "const %s: GroupEntry[] = [\n", groupArrayName(manifest.Section.ID))
		for _, group := range manifest.Groups {
			fmt.Fprintf(&b, "  g(%s, %s, %t, [\n", tsString(group.ID), tsString(group.Title), group.Open)
			for _, page := range group.Pages {
				fmt.Fprintf(&b, "    p(%s, %s, %t),\n", tsString(page.ID), tsString(page.Title), page.Implemented)
			}
			b.WriteString("  ]),\n")
		}
		b.WriteString("];\n\n")
	}
	b.WriteString("export const GROUPS = HEADLESS_GROUPS;\n")
	for _, manifest := range manifests {
		switch manifest.Section.ID {
		case "headless", "uiarc", "blocks", "screens":
			array := groupArrayName(manifest.Section.ID)
			fmt.Fprintf(&b, "export const %s = %s.reduce((n, grp) => n + grp.pages.length, 0);\n", totalName(manifest.Section.ID), array)
		}
	}
	b.WriteString("\nexport const SECTIONS: SectionDef[] = [\n")
	for _, manifest := range manifests {
		arr := groupArrayName(manifest.Section.ID)
		fmt.Fprintf(&b, "  {\n    id: %s,\n    label: %s,\n    directoryLabel: %s,\n    filterPlaceholder: %s,\n    groups: %s,\n  },\n",
			tsString(manifest.Section.ID), tsString(manifest.Section.Label), tsString(manifest.Section.DirectoryLabel),
			tsString(manifest.Section.FilterPlaceholder), arr)
	}
	b.WriteString("];\n\n")
	b.WriteString(`export function findSection(id: string): SectionDef | undefined {
  return SECTIONS.find((section) => section.id === id);
}

export function firstPage(sectionId: SectionId): { group: string; page: string } {
  const section = findSection(sectionId) || SECTIONS[0];
  const group = section.groups.find((entry) => entry.pages.length > 0);
  if (!group) return { group: "controls", page: "button" };
  return { group: group.id, page: group.pages[0].id };
}

export function findPage(
  sectionId: string,
  groupId: string,
  pageId: string
): { section: SectionDef; group: GroupEntry; page: PageEntry } | null {
  const section = findSection(sectionId);
  if (!section) return null;
  const group = section.groups.find((grp) => grp.id === groupId);
  if (!group) return null;
  const page = group.pages.find((pg) => pg.id === pageId);
  if (!page) return null;
  return { section, group, page };
}

export const FOUNDATIONS_PAGE = "foundations";

// UIArc tab page ids mapped to their shared Headless/UIArc gallery page module.
export const UIARC_MODULE_MAP: Record<string, string> = {
`)
	if uiarc := ManifestBySection(manifests, "uiarc"); uiarc != nil {
		for _, item := range uiarc.ModuleMap {
			fmt.Fprintf(&b, "  %s: %s,\n", tsString(item.Page), tsString(item.Module))
		}
	}
	b.WriteString("};\nexport function uiarcModuleId(pageId: string): string { return UIARC_MODULE_MAP[pageId] || pageId; }\n")
	return b.String()
}

func lowerCamel(s string) string {
	parts := strings.FieldsFunc(s, func(r rune) bool {
		return r == '-' || r == '_' || r == '/' || r == '.' || r == ' '
	})
	var b strings.Builder
	for _, part := range parts {
		if part == "" {
			continue
		}
		runes := []rune(part)
		if b.Len() == 0 {
			runes[0] = unicode.ToLower(runes[0])
		} else {
			runes[0] = unicode.ToUpper(runes[0])
		}
		b.WriteString(string(runes))
	}
	return b.String()
}

func isIdentifier(s string) bool {
	if s == "" {
		return false
	}
	for i, r := range s {
		if i == 0 && !(unicode.IsLetter(r) || r == '_' || r == '$') {
			return false
		}
		if !(unicode.IsLetter(r) || unicode.IsDigit(r) || r == '_' || r == '$') {
			return false
		}
	}
	return true
}

var reservedWords = map[string]bool{
	"break": true, "case": true, "catch": true, "class": true, "const": true, "continue": true,
	"debugger": true, "default": true, "delete": true, "do": true, "else": true, "enum": true,
	"export": true, "extends": true, "false": true, "finally": true, "for": true, "function": true,
	"if": true, "import": true, "in": true, "instanceof": true, "new": true, "null": true,
	"return": true, "super": true, "switch": true, "this": true, "throw": true, "true": true,
	"try": true, "typeof": true, "var": true, "void": true, "while": true, "with": true,
	"as": true, "implements": true, "interface": true, "let": true, "package": true, "private": true,
	"protected": true, "public": true, "static": true, "yield": true, "await": true, "async": true,
}

func assignVarNames(modules []string) map[string]string {
	names := map[string]string{}
	used := map[string]bool{}
	for _, module := range modules {
		name := lowerCamel(path.Base(module))
		if reservedWords[name] {
			name += "Page"
		}
		if used[name] {
			name = lowerCamel(module)
			if reservedWords[name] || used[name] {
				name += "Page"
			}
		}
		base := name
		for n := 2; used[name]; n++ {
			name = fmt.Sprintf("%s%d", base, n)
		}
		used[name] = true
		names[module] = name
	}
	return names
}

func relativePageImport(fromDir, module string) string {
	if strings.HasPrefix(module, fromDir+"/") {
		return "./" + strings.TrimPrefix(module, fromDir+"/")
	}
	return "../" + module
}

type pageMapEntry struct {
	Key    string
	Module string
}

func renderPageMap(header string, entries []pageMapEntry, fromDir, typeImport string, mapName string) []byte {
	modules := make([]string, 0, len(entries))
	seen := map[string]bool{}
	for _, e := range entries {
		if !seen[e.Module] {
			seen[e.Module] = true
			modules = append(modules, e.Module)
		}
	}
	varNames := assignVarNames(modules)
	var b bytes.Buffer
	b.WriteString(GeneratedHeader + "\n\n")
	fmt.Fprintf(&b, "import type { ControlPageModule } from %s;\n", tsString(typeImport))
	for _, module := range modules {
		fmt.Fprintf(&b, "import %s from %s;\n", varNames[module], tsString(relativePageImport(fromDir, module)))
	}
	b.WriteString("\n")
	if header != "" {
		b.WriteString(header)
	}
	fmt.Fprintf(&b, "export const %s: Record<string, ControlPageModule> = {\n", mapName)
	for _, e := range entries {
		v := varNames[e.Module]
		if e.Key == v && isIdentifier(e.Key) {
			fmt.Fprintf(&b, "  %s,\n", e.Key)
		} else {
			fmt.Fprintf(&b, "  %s: %s,\n", tsString(e.Key), v)
		}
	}
	b.WriteString("};\n")
	return b.Bytes()
}

func renderControlsPagesIndex(headless, uiarc *Manifest) ([]byte, error) {
	var entries []pageMapEntry
	for _, group := range headless.Groups {
		for _, page := range group.Pages {
			if page.Page == "" {
				return nil, fmt.Errorf("componentgen: headless page %q has no page module", page.ID)
			}
			entries = append(entries, pageMapEntry{Key: page.ID, Module: page.Page})
		}
	}
	for _, group := range uiarc.Groups {
		for _, page := range group.Pages {
			if page.Registry != "controls" {
				continue
			}
			if page.Page == "" {
				return nil, fmt.Errorf("componentgen: uiarc page %q has no page module", page.ID)
			}
			entries = append(entries, pageMapEntry{Key: page.ID, Module: page.Page})
		}
	}
	return renderPageMap("export * from \"./types\";\n\n", entries, "controls", "./types", "CONTROL_PAGES"), nil
}

func renderUIArcPagesIndex(uiarc *Manifest) ([]byte, error) {
	var entries []pageMapEntry
	for _, group := range uiarc.Groups {
		for _, page := range group.Pages {
			if page.Registry != "uiarc" {
				continue
			}
			if page.Page == "" {
				return nil, fmt.Errorf("componentgen: uiarc page %q has no page module", page.ID)
			}
			entries = append(entries, pageMapEntry{Key: uiarc.ModuleID(page.ID), Module: page.Page})
		}
	}
	return renderPageMap("export * from \"../controls/types\";\n\n", entries, "uiarc", "../controls/types", "UIARC_PAGES"), nil
}

func renderSectionPagesIndex(manifest *Manifest, mapName string) []byte {
	dir := manifest.Section.ID
	var entries []pageMapEntry
	for _, group := range manifest.Groups {
		for _, page := range group.Pages {
			if page.Page == "" {
				continue
			}
			entries = append(entries, pageMapEntry{Key: page.ID, Module: page.Page})
		}
	}
	return renderPageMap("", entries, dir, "../controls/types", mapName)
}

// SortedGeneratedPaths returns a stable sorted copy useful for diagnostics.
func SortedGeneratedPaths() []string {
	paths := GeneratedPaths()
	sort.Strings(paths)
	return paths
}
