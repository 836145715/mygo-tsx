// Package iconcodegen converts the Lucide icon collection into the generated
// TypeScript icon tables used by packages/mygoui-tsx.
//
// The checked-in source snapshot (testdata/lucide-icons.json) is the
// @iconify-json/lucide 1.2.156 collection as packaged by
// github.com/Cyenoch/mygoicons v0.5.0 (sources/lucide/icons.json, SHA-256
// 01d03899e49f501bfce2e96a6b5f2ca48cf9a1fd3d164ce636bc7bbd701356ce).
// It contains 2175 canonical icon bodies and 247 aliases. The generator emits
// the icon bodies once and keeps aliases as a name-to-canonical-name map so
// the generated bundle does not duplicate SVG markup for aliases.
//
// Regenerate from the repository root with:
//
//	go run ./cmd/iconcodegen
//	go run ./cmd/iconcodegen -check
package iconcodegen

import (
	"bytes"
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

const (
	// GeneratedRelPath is the generated icon data module, relative to the repo root.
	GeneratedRelPath = "packages/mygoui-tsx/src/uiarc/icons.generated.ts"
	// DeclarationRelPath is the hand-written declaration supplement whose icon-name union is kept in sync.
	DeclarationRelPath = "packages/mygoui-tsx/types.d.ts"
	// SourceVersion documents the pinned upstream icon collection.
	SourceVersion = "@iconify-json/lucide 1.2.156 via mygoicons v0.5.0 sources/lucide/icons.json"
	// CustomBrandIcon is the one non-Lucide icon name supplied by icons.tsx.
	CustomBrandIcon = "Brand"
)

//go:embed testdata/lucide-icons.json
var sourceJSON []byte

// Icon is one canonical Lucide icon: its exported PascalCase name, its upstream
// Iconify id (kebab-case) and its exact Iconify body markup.
type Icon struct {
	Exported string
	ID       string
	Body     string
	// Size is the square viewBox extent (24 for all Lucide icons except the
	// hidden legacy search-large icon, which is 32).
	Size int
}

// Alias maps a legacy/alternate exported name to the canonical exported name.
type Alias struct {
	Exported string
	ID       string
	Target   string
}

// Data is the parsed and validated icon collection.
type Data struct {
	Prefix    string
	SourceSHA string
	Canonical []Icon  // sorted by Exported name
	Aliases   []Alias // sorted by Exported name
}

type rawEntry struct {
	Body   string `json:"body"`
	Hidden bool   `json:"hidden"`
	Width  int    `json:"width"`
	Height int    `json:"height"`
}

type rawAlias struct {
	Parent string `json:"parent"`
}

type rawCollection struct {
	Prefix  string              `json:"prefix"`
	Icons   map[string]rawEntry `json:"icons"`
	Aliases map[string]rawAlias `json:"aliases"`
	Width   int                 `json:"width"`
	Height  int                 `json:"height"`
}

// EmbeddedSource returns a copy of the pinned Lucide source snapshot.
func EmbeddedSource() []byte {
	return append([]byte(nil), sourceJSON...)
}

// Parse validates and converts an Iconify collection JSON document into Data.
func Parse(raw []byte) (*Data, error) {
	var collection rawCollection
	if err := json.Unmarshal(raw, &collection); err != nil {
		return nil, fmt.Errorf("iconcodegen: parse Lucide JSON: %w", err)
	}
	if collection.Prefix != "lucide" {
		return nil, fmt.Errorf("iconcodegen: unexpected collection prefix %q (want lucide)", collection.Prefix)
	}
	if len(collection.Icons) == 0 {
		return nil, errors.New("iconcodegen: collection has no icons")
	}
	if collection.Width != 0 && collection.Width != 24 || collection.Height != 0 && collection.Height != 24 {
		return nil, fmt.Errorf("iconcodegen: unexpected collection size %dx%d (want 24x24)", collection.Width, collection.Height)
	}

	sum := sha256.Sum256(raw)
	data := &Data{Prefix: collection.Prefix, SourceSHA: hex.EncodeToString(sum[:])}

	byID := make(map[string]Icon, len(collection.Icons))
	seen := make(map[string]string, len(collection.Icons)+len(collection.Aliases))
	for id, entry := range collection.Icons {
		if strings.TrimSpace(entry.Body) == "" {
			return nil, fmt.Errorf("iconcodegen: icon %q has empty body", id)
		}
		width, height := entry.Width, entry.Height
		if width == 0 {
			width = 24
		}
		if height == 0 {
			height = 24
		}
		if width != height {
			return nil, fmt.Errorf("iconcodegen: icon %q has non-square size %dx%d", id, width, height)
		}
		exported, err := ExportedName(id)
		if err != nil {
			return nil, err
		}
		if previous, dup := seen[exported]; dup {
			return nil, fmt.Errorf("iconcodegen: exported name %q collides between %q and %q", exported, previous, id)
		}
		seen[exported] = id
		icon := Icon{Exported: exported, ID: id, Body: entry.Body, Size: width}
		byID[id] = icon
		data.Canonical = append(data.Canonical, icon)
	}
	sort.Slice(data.Canonical, func(i, j int) bool {
		return data.Canonical[i].Exported < data.Canonical[j].Exported
	})

	for id, alias := range collection.Aliases {
		parent := alias.Parent
		if parent == "" {
			return nil, fmt.Errorf("iconcodegen: alias %q has no parent", id)
		}
		// Resolve alias chains defensively; the pinned collection is one level deep.
		visited := map[string]bool{id: true}
		for {
			if target, ok := byID[parent]; ok {
				parent = target.ID
				break
			}
			next, ok := collection.Aliases[parent]
			if !ok {
				return nil, fmt.Errorf("iconcodegen: alias %q points to unknown parent %q", id, parent)
			}
			if visited[parent] {
				return nil, fmt.Errorf("iconcodegen: alias cycle involving %q", id)
			}
			visited[parent] = true
			parent = next.Parent
		}
		exported, err := ExportedName(id)
		if err != nil {
			return nil, err
		}
		if previous, dup := seen[exported]; dup {
			return nil, fmt.Errorf("iconcodegen: exported name %q collides between %q and %q", exported, previous, id)
		}
		seen[exported] = id
		data.Aliases = append(data.Aliases, Alias{Exported: exported, ID: id, Target: byID[parent].Exported})
	}
	sort.Slice(data.Aliases, func(i, j int) bool {
		return data.Aliases[i].Exported < data.Aliases[j].Exported
	})
	return data, nil
}

// LoadSource parses the embedded pinned source snapshot.
func LoadSource() (*Data, error) {
	return Parse(sourceJSON)
}

var initialisms = map[string]string{
	"api": "API", "cpu": "CPU", "css": "CSS", "gpu": "GPU", "html": "HTML",
	"http": "HTTP", "https": "HTTPS", "id": "ID", "ip": "IP", "json": "JSON",
	"nfc": "NFC", "qr": "QR", "sql": "SQL", "svg": "SVG", "tv": "TV",
	"url": "URL", "usb": "USB", "xml": "XML",
}

// ExportedName converts an Iconify kebab-case icon id to the PascalCase name
// used by github.com/Cyenoch/mygoicons/lucide, so generated names stay
// compatible with the mygoui reference and existing exports (for example
// check-circle -> CheckCircle, grid-3x3 -> Grid3x3, id-card -> IDCard).
func ExportedName(id string) (string, error) {
	if id == "" {
		return "", errors.New("iconcodegen: empty icon id")
	}
	parts := strings.Split(id, "-")
	var result strings.Builder
	if parts[0][0] >= '0' && parts[0][0] <= '9' {
		result.WriteString("Icon")
	}
	previousNumeric := false
	for _, part := range parts {
		if part == "" {
			return "", fmt.Errorf("iconcodegen: invalid icon id %q", id)
		}
		numeric := part[0] >= '0' && part[0] <= '9'
		if previousNumeric && numeric {
			result.WriteByte('_')
		}
		if acronym, ok := initialisms[part]; ok {
			result.WriteString(acronym)
		} else {
			result.WriteString(strings.ToUpper(part[:1]))
			result.WriteString(part[1:])
		}
		previousNumeric = numeric
	}
	return result.String(), nil
}

// AllNames returns every exported icon name (canonical, aliases and Brand),
// sorted alphabetically.
func (d *Data) AllNames() []string {
	names := make([]string, 0, len(d.Canonical)+len(d.Aliases)+1)
	for _, icon := range d.Canonical {
		names = append(names, icon.Exported)
	}
	for _, alias := range d.Aliases {
		names = append(names, alias.Exported)
	}
	names = append(names, CustomBrandIcon)
	sort.Strings(names)
	return names
}

// RenderTS renders the generated TypeScript data module.
func RenderTS(d *Data) []byte {
	var b bytes.Buffer
	b.WriteString("// Code generated by cmd/iconcodegen; DO NOT EDIT.\n")
	fmt.Fprintf(&b, "// Source: %s\n", SourceVersion)
	fmt.Fprintf(&b, "// Source SHA-256: %s\n", d.SourceSHA)
	b.WriteString("// Lucide is ISC licensed, with Feather-derived icons under MIT; see NOTICE.md.\n\n")
	b.WriteString("export const LUCIDE_ICON_BODIES = {\n")
	for _, icon := range d.Canonical {
		fmt.Fprintf(&b, "  %s: %s,\n", icon.Exported, JSString(icon.Body))
	}
	b.WriteString("} as const;\n\n")
	b.WriteString("export const LUCIDE_ICON_ALIASES = {\n")
	for _, alias := range d.Aliases {
		fmt.Fprintf(&b, "  %s: %q,\n", alias.Exported, alias.Target)
	}
	b.WriteString("} as const;\n\n")
	b.WriteString("// Non-24 square viewBox extents (all other icons use 24x24).\n")
	b.WriteString("export const LUCIDE_ICON_SIZES = {\n")
	for _, icon := range d.Canonical {
		if icon.Size != 24 {
			fmt.Fprintf(&b, "  %s: %d,\n", icon.Exported, icon.Size)
		}
	}
	b.WriteString("} as const;\n\n")
	b.WriteString("export type LucideIconName =\n")
	b.WriteString("  | keyof typeof LUCIDE_ICON_BODIES\n")
	b.WriteString("  | keyof typeof LUCIDE_ICON_ALIASES;\n")
	return b.Bytes()
}

// JSString renders a JavaScript double-quoted string literal without HTML
// escaping so markup stays readable.
func JSString(s string) string {
	var b bytes.Buffer
	enc := json.NewEncoder(&b)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(s); err != nil {
		panic(fmt.Sprintf("iconcodegen: encode string: %v", err))
	}
	return strings.TrimSuffix(b.String(), "\n")
}

const unionStart = "export type UIArcIconName ="

// RenderIconNameUnion renders the public UIArcIconName union declaration.
func RenderIconNameUnion(names []string) string {
	var b strings.Builder
	b.WriteString(unionStart)
	b.WriteString("\n")
	for _, name := range names {
		fmt.Fprintf(&b, "  | %q\n", name)
	}
	return strings.TrimSuffix(b.String(), "\n") + ";"
}

// UpdateDeclaration rewrites the UIArcIconName union inside types.d.ts,
// preserving the rest of the hand-written declaration file verbatim.
func UpdateDeclaration(decl []byte, names []string) ([]byte, error) {
	start := bytes.Index(decl, []byte(unionStart))
	if start < 0 {
		return nil, fmt.Errorf("iconcodegen: %s: missing %q declaration", DeclarationRelPath, unionStart)
	}
	if bytes.Index(decl[start+len(unionStart):], []byte(unionStart)) >= 0 {
		return nil, fmt.Errorf("iconcodegen: %s: duplicate %q declaration", DeclarationRelPath, unionStart)
	}
	endRel := bytes.Index(decl[start:], []byte(";"))
	if endRel < 0 {
		return nil, fmt.Errorf("iconcodegen: %s: unterminated %q declaration", DeclarationRelPath, unionStart)
	}
	end := start + endRel + 1
	var out bytes.Buffer
	out.Write(decl[:start])
	out.WriteString(RenderIconNameUnion(names))
	out.Write(decl[end:])
	return out.Bytes(), nil
}

// Write generates and writes the icon module and declaration union under root.
func Write(root string, d *Data) error {
	tsPath := filepath.Join(root, filepath.FromSlash(GeneratedRelPath))
	if err := os.MkdirAll(filepath.Dir(tsPath), 0o755); err != nil {
		return fmt.Errorf("iconcodegen: create %s: %w", filepath.Dir(tsPath), err)
	}
	if err := os.WriteFile(tsPath, RenderTS(d), 0o644); err != nil {
		return fmt.Errorf("iconcodegen: write %s: %w", GeneratedRelPath, err)
	}
	declPath := filepath.Join(root, filepath.FromSlash(DeclarationRelPath))
	decl, err := os.ReadFile(declPath)
	if err != nil {
		return fmt.Errorf("iconcodegen: read %s: %w", DeclarationRelPath, err)
	}
	updated, err := UpdateDeclaration(decl, d.AllNames())
	if err != nil {
		return err
	}
	if err := os.WriteFile(declPath, updated, 0o644); err != nil {
		return fmt.Errorf("iconcodegen: write %s: %w", DeclarationRelPath, err)
	}
	return nil
}

// Check compares the generated outputs with the committed files under root
// and returns one human-readable issue per stale file.
func Check(root string, d *Data) ([]string, error) {
	var issues []string
	tsPath := filepath.Join(root, filepath.FromSlash(GeneratedRelPath))
	committedTS, err := os.ReadFile(tsPath)
	if err != nil {
		issues = append(issues, fmt.Sprintf("%s: %v", GeneratedRelPath, err))
	} else if !bytes.Equal(committedTS, RenderTS(d)) {
		issues = append(issues, fmt.Sprintf("%s is stale; run go run ./cmd/iconcodegen", GeneratedRelPath))
	}
	declPath := filepath.Join(root, filepath.FromSlash(DeclarationRelPath))
	committedDecl, err := os.ReadFile(declPath)
	if err != nil {
		issues = append(issues, fmt.Sprintf("%s: %v", DeclarationRelPath, err))
	} else {
		expected, err := UpdateDeclaration(committedDecl, d.AllNames())
		if err != nil {
			return nil, err
		}
		if !bytes.Equal(committedDecl, expected) {
			issues = append(issues, fmt.Sprintf("%s UIArcIconName union is stale; run go run ./cmd/iconcodegen", DeclarationRelPath))
		}
	}
	return issues, nil
}

// FindRoot walks up from start to the repository root (go.mod plus
// packages/mygoui-tsx/index.d.ts).
func FindRoot(start string) (string, error) {
	dir, err := filepath.Abs(start)
	if err != nil {
		return "", fmt.Errorf("iconcodegen: resolve start directory: %w", err)
	}
	if st, err := os.Stat(dir); err == nil && !st.IsDir() {
		dir = filepath.Dir(dir)
	}
	for {
		if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
			if _, err := os.Stat(filepath.Join(dir, "packages", "mygoui-tsx", "index.d.ts")); err == nil {
				return dir, nil
			}
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return "", fmt.Errorf("iconcodegen: repository root not found from %q", start)
		}
		dir = parent
	}
}
