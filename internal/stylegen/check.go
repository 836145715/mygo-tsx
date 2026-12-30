package stylegen

import (
	"bytes"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

// Write writes every generated artifact under root, reporting only files whose
// content changed.
func Write(root string, s *Schema) ([]string, error) {
	var changed []string
	for _, f := range GeneratedFiles(s) {
		path := filepath.Join(root, filepath.FromSlash(f.rel))
		if existing, err := os.ReadFile(path); err == nil && bytes.Equal(existing, f.content) {
			continue
		}
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			return changed, fmt.Errorf("stylegen: create %s: %w", filepath.Dir(f.rel), err)
		}
		if err := os.WriteFile(path, f.content, 0o644); err != nil {
			return changed, fmt.Errorf("stylegen: write %s: %w", f.rel, err)
		}
		changed = append(changed, f.rel)
	}
	return changed, nil
}

// CheckGenerated compares committed generated artifacts with schema output.
func CheckGenerated(root string, s *Schema) []string {
	var issues []string
	for _, f := range GeneratedFiles(s) {
		path := filepath.Join(root, filepath.FromSlash(f.rel))
		committed, err := os.ReadFile(path)
		if err != nil {
			if os.IsNotExist(err) {
				issues = append(issues, fmt.Sprintf("%s is missing; run `go run ./cmd/stylegen` to regenerate", f.rel))
			} else {
				issues = append(issues, fmt.Sprintf("%s: %v", f.rel, err))
			}
			continue
		}
		if !bytes.Equal(committed, f.content) {
			issues = append(issues, fmt.Sprintf("%s is stale; run `go run ./cmd/stylegen` to regenerate", f.rel))
		}
	}
	return issues
}

// CheckAll validates schema/generated staleness, bidirectional TS key parity,
// adapter encoder support and generated dispatch keys.
func CheckAll(root string) (issues []string, summary string, err error) {
	schema, err := Load(root)
	if err != nil {
		return nil, "", err
	}
	issues = append(issues, CheckGenerated(root, schema)...)
	issues = append(issues, CheckTSParity(root, schema)...)
	issues = append(issues, CheckAdapterParity(root, schema)...)
	if len(issues) > 0 {
		return issues, fmt.Sprintf("%d issues", len(issues)), nil
	}
	summary = fmt.Sprintf("%d StyleSpec keys, %d ConstantStyleSpec keys, %d properties (%d rejected), %d states, %d enter/exit in sync with adapter",
		len(schema.StyleKeys()), len(schema.ConstantKeys()), len(schema.Properties), len(schema.RejectedProperties()), len(schema.States), len(schema.EnterExit))
	return nil, summary, nil
}

// CheckTSParity verifies generated TS interface keys match the schema and that
// the hand-written packages/core/index.d.ts only re-exports the generated
// StyleSpec/ConstantStyleSpec declarations.
func CheckTSParity(root string, s *Schema) []string {
	var issues []string
	tsPath := filepath.Join(root, filepath.FromSlash(TSDeclarationRelPath))
	data, err := os.ReadFile(tsPath)
	if err != nil {
		issues = append(issues, fmt.Sprintf("cannot read %s: %v", TSDeclarationRelPath, err))
	} else {
		if got, ok := extractTSInterfaceKeys(string(data), "StyleSpec"); !ok {
			issues = append(issues, fmt.Sprintf("%s: missing generated interface StyleSpec", TSDeclarationRelPath))
		} else {
			issues = append(issues, compareKeySets("StyleSpec keys", got, s.StyleKeys())...)
		}
		if got, ok := extractTSInterfaceKeys(string(data), "ConstantStyleSpec"); !ok {
			issues = append(issues, fmt.Sprintf("%s: missing generated interface ConstantStyleSpec", TSDeclarationRelPath))
		} else {
			issues = append(issues, compareKeySets("ConstantStyleSpec keys", got, s.ConstantKeys())...)
		}
	}

	const indexRel = "packages/core/index.d.ts"
	indexData, err := os.ReadFile(filepath.Join(root, filepath.FromSlash(indexRel)))
	if err != nil {
		issues = append(issues, fmt.Sprintf("cannot read %s: %v", indexRel, err))
		return issues
	}
	indexText := string(indexData)
	if !hasStyleImport(indexText) {
		issues = append(issues, fmt.Sprintf("%s: must import type { StyleSpec, ConstantStyleSpec } from \"./src/style.generated\"", indexRel))
	}
	if !hasStyleReexport(indexText) {
		issues = append(issues, fmt.Sprintf("%s: must export type { StyleSpec, ConstantStyleSpec } from \"./src/style.generated\"", indexRel))
	}
	ownedRE := regexp.MustCompile(`(?m)^\s*export\s+(?:interface|type)\s+(StyleSpec|ConstantStyleSpec)\b`)
	if m := ownedRE.FindStringSubmatch(indexText); m != nil {
		issues = append(issues, fmt.Sprintf("%s: hand-written %s declaration duplicates generated style.generated.d.ts", indexRel, m[1]))
	}
	return issues
}

var (
	importStyleGeneratedRE = regexp.MustCompile(`import\s+type\s*\{([^}]*)\}\s*from\s*"\./src/style\.generated"`)
	exportStyleGeneratedRE = regexp.MustCompile(`export\s+type\s*\{([^}]*)\}\s*from\s*"\./src/style\.generated"`)
)

func namesFromStyleClause(text string, re *regexp.Regexp, want ...string) bool {
	m := re.FindStringSubmatch(text)
	if m == nil {
		return false
	}
	for _, name := range want {
		if !regexp.MustCompile(`\b` + name + `\b`).MatchString(m[1]) {
			return false
		}
	}
	return true
}

func hasStyleImport(text string) bool {
	return namesFromStyleClause(text, importStyleGeneratedRE, "StyleSpec", "ConstantStyleSpec")
}

func hasStyleReexport(text string) bool {
	return namesFromStyleClause(text, exportStyleGeneratedRE, "StyleSpec", "ConstantStyleSpec")
}

var tsInterfaceFieldRE = regexp.MustCompile(`^\s*([A-Za-z_$][A-Za-z0-9_$]*)\??\s*:`)

func extractTSInterfaceKeys(text, name string) ([]string, bool) {
	lines := strings.Split(text, "\n")
	start := -1
	for i, line := range lines {
		if strings.HasPrefix(strings.TrimSpace(line), "export interface "+name+" {") {
			start = i
			break
		}
	}
	if start < 0 {
		return nil, false
	}
	var keys []string
	for i := start + 1; i < len(lines); i++ {
		trimmed := strings.TrimSpace(lines[i])
		if trimmed == "}" {
			sort.Strings(keys)
			return keys, true
		}
		if strings.HasPrefix(trimmed, "/**") || strings.HasPrefix(trimmed, "*") || strings.HasPrefix(trimmed, "//") {
			continue
		}
		if m := tsInterfaceFieldRE.FindStringSubmatch(lines[i]); m != nil {
			keys = append(keys, m[1])
		}
	}
	return nil, false
}

func compareKeySets(label string, got, want []string) []string {
	gotSorted := append([]string(nil), got...)
	wantSorted := append([]string(nil), want...)
	sort.Strings(gotSorted)
	sort.Strings(wantSorted)
	if strings.Join(gotSorted, ",") == strings.Join(wantSorted, ",") {
		return nil
	}
	wantSet := map[string]bool{}
	for _, k := range wantSorted {
		wantSet[k] = true
	}
	gotSet := map[string]bool{}
	for _, k := range gotSorted {
		gotSet[k] = true
	}
	var missing, extra []string
	for _, k := range wantSorted {
		if !gotSet[k] {
			missing = append(missing, k)
		}
	}
	for _, k := range gotSorted {
		if !wantSet[k] {
			extra = append(extra, k)
		}
	}
	var issues []string
	if len(missing) > 0 {
		issues = append(issues, fmt.Sprintf("%s is missing schema keys: %s", label, strings.Join(missing, ", ")))
	}
	if len(extra) > 0 {
		issues = append(issues, fmt.Sprintf("%s has keys not in schema/native/styles.json: %s", label, strings.Join(extra, ", ")))
	}
	return issues
}

// CheckAdapterParity verifies every hand-written/custom encoder named by the
// schema exists in adapter/mygo and that the generated Go dispatch switch
// covers exactly the schema's base keys.
func CheckAdapterParity(root string, s *Schema) []string {
	var issues []string
	adapterDir := filepath.Join(root, "adapter", "mygo")
	fset := token.NewFileSet()
	pkgs, err := parser.ParseDir(fset, adapterDir, func(info os.FileInfo) bool {
		name := info.Name()
		if strings.HasSuffix(name, "_test.go") || name == "style_generated.go" {
			return false
		}
		return !info.IsDir()
	}, 0)
	if err != nil {
		return []string{fmt.Sprintf("cannot parse adapter/mygo sources: %v", err)}
	}
	funcs := map[string]bool{}
	for _, pkg := range pkgs {
		for _, file := range pkg.Files {
			for _, decl := range file.Decls {
				fn, ok := decl.(*ast.FuncDecl)
				if !ok || fn.Recv != nil {
					continue
				}
				funcs[fn.Name.Name] = true
			}
		}
	}
	for _, p := range s.Properties {
		switch p.Mode {
		case "generated", "custom", "prepass", "meta", "motion":
			if !funcs[p.AdapterEncoder] {
				issues = append(issues, fmt.Sprintf("schema property %q (%s mode) references missing adapter/mygo function %s", p.Key, p.Mode, p.AdapterEncoder))
			}
		}
	}

	dispatchPath := filepath.Join(root, filepath.FromSlash(GoDispatchRelPath))
	data, err := os.ReadFile(dispatchPath)
	if err != nil {
		issues = append(issues, fmt.Sprintf("cannot read %s: %v", GoDispatchRelPath, err))
		return issues
	}
	gotKeys, err := extractGoDispatchKeys(data)
	if err != nil {
		issues = append(issues, fmt.Sprintf("%s: %v", GoDispatchRelPath, err))
		return issues
	}
	var wantKeys []string
	for _, p := range s.Properties {
		if p.Mode == "generated" || p.Mode == "custom" || p.Mode == "reject" {
			wantKeys = append(wantKeys, p.Key)
		}
	}
	sort.Strings(wantKeys)
	issues = append(issues, compareKeySets(GoDispatchRelPath+" encodeStyleProperty", gotKeys, wantKeys)...)
	return issues
}

func extractGoDispatchKeys(data []byte) ([]string, error) {
	fset := token.NewFileSet()
	file, err := parser.ParseFile(fset, GoDispatchRelPath, data, 0)
	if err != nil {
		return nil, err
	}
	var keys []string
	found := false
	for _, decl := range file.Decls {
		fn, ok := decl.(*ast.FuncDecl)
		if !ok || fn.Name.Name != "encodeStyleProperty" || fn.Body == nil {
			continue
		}
		found = true
		ast.Inspect(fn.Body, func(node ast.Node) bool {
			sw, ok := node.(*ast.SwitchStmt)
			if !ok {
				return true
			}
			for _, stmt := range sw.Body.List {
				cc, ok := stmt.(*ast.CaseClause)
				if !ok {
					continue
				}
				for _, expr := range cc.List {
					lit, ok := expr.(*ast.BasicLit)
					if !ok || lit.Kind != token.STRING {
						continue
					}
					if value, err := strconv.Unquote(lit.Value); err == nil {
						keys = append(keys, value)
					}
				}
			}
			return false
		})
	}
	if !found {
		return nil, fmt.Errorf("missing encodeStyleProperty function")
	}
	sort.Strings(keys)
	return keys, nil
}
