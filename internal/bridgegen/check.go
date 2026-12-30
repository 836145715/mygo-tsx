package bridgegen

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

type generatedFile struct {
	rel     string
	content []byte
}

// GeneratedFiles returns every generated artifact in deterministic order.
func GeneratedFiles(s *Schema) []generatedFile {
	return []generatedFile{
		{rel: TSDeclarationRelPath, content: RenderTS(s)},
		{rel: TestStubRelPath, content: RenderStub(s)},
		{rel: GoContractRelPath, content: RenderGoContract(s)},
		{rel: GoContractTestRelPath, content: RenderGoContractTest(s)},
	}
}

// Write writes every generated artifact under root.
func Write(root string, s *Schema) ([]string, error) {
	files := GeneratedFiles(s)
	written := make([]string, 0, len(files))
	for _, f := range files {
		path := filepath.Join(root, filepath.FromSlash(f.rel))
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			return written, fmt.Errorf("bridgegen: create %s: %w", filepath.Dir(f.rel), err)
		}
		if err := os.WriteFile(path, f.content, 0o644); err != nil {
			return written, fmt.Errorf("bridgegen: write %s: %w", f.rel, err)
		}
		written = append(written, f.rel)
	}
	return written, nil
}

// CheckGenerated compares the committed generated artifacts with the schema
// and reports one stale/missing issue per file.
func CheckGenerated(root string, s *Schema) []string {
	var issues []string
	for _, f := range GeneratedFiles(s) {
		path := filepath.Join(root, filepath.FromSlash(f.rel))
		committed, err := os.ReadFile(path)
		if err != nil {
			if os.IsNotExist(err) {
				issues = append(issues, fmt.Sprintf("%s is missing; run `go run ./cmd/bridgegen` to regenerate", f.rel))
			} else {
				issues = append(issues, fmt.Sprintf("%s: %v", f.rel, err))
			}
			continue
		}
		if !bytes.Equal(committed, f.content) {
			issues = append(issues, fmt.Sprintf("%s is stale; run `go run ./cmd/bridgegen` to regenerate", f.rel))
		}
	}
	return issues
}

// CheckAll validates schema alignment across runtime/bridge.js, the generated
// TS declaration, the generated test stub, the generated Go contract and the
// hand-written Go handler tables in reconciler/bridge.go, plus generated-file
// staleness.
func CheckAll(root string) (issues []string, summary string, err error) {
	schema, err := Load(root)
	if err != nil {
		return nil, "", err
	}
	issues = append(issues, CheckGenerated(root, schema)...)
	issues = append(issues, CheckRuntimeParity(root, schema)...)
	if len(issues) > 0 {
		return issues, fmt.Sprintf("%d methods out of sync", len(schema.Methods)), nil
	}
	return nil, fmt.Sprintf("%d methods (%d sync, %d async): schema, runtime, TS declaration, stub and Go contract in sync",
		len(schema.Methods), len(schema.SyncMethods()), len(schema.AsyncMethods())), nil
}

// CheckRuntimeParity compares schema method sets against runtime/bridge.js,
// the generated TS declaration, the generated test stub, the generated Go
// contract interfaces and the hand-written Go bridge host tables.
func CheckRuntimeParity(root string, s *Schema) []string {
	var issues []string

	// runtime/bridge.js exports
	if data, err := readRepoFile(root, RuntimeBridgeRelPath); err != nil {
		issues = append(issues, err.Error())
	} else {
		got := extractJSExports(data)
		issues = append(issues, compareNameSets("runtime/bridge.js", got, s.MethodNames())...)
	}

	// generated TS declaration exports
	if data, err := readRepoFile(root, TSDeclarationRelPath); err != nil {
		issues = append(issues, err.Error())
	} else {
		got := extractJSExports(data)
		issues = append(issues, compareNameSets(TSDeclarationRelPath, got, s.MethodNames())...)
	}

	// generated test stub exports (bridge methods only, excluding __ helpers)
	if data, err := readRepoFile(root, TestStubRelPath); err != nil {
		issues = append(issues, err.Error())
	} else {
		all := extractJSExports(data)
		got := make([]string, 0, len(all))
		for _, name := range all {
			if strings.HasPrefix(name, "__") {
				continue
			}
			got = append(got, name)
		}
		issues = append(issues, compareNameSets(TestStubRelPath, got, s.MethodNames())...)
	}

	// generated Go contract interfaces
	wantSyncHandlers := handlerNames(s.SyncMethods())
	wantAsyncHandlers := handlerNames(s.AsyncMethods())
	if data, err := readRepoFile(root, GoContractRelPath); err != nil {
		issues = append(issues, err.Error())
	} else {
		gotSync, gotAsync, perr := extractGoContractHandlers(data)
		if perr != nil {
			issues = append(issues, fmt.Sprintf("%s: %v", GoContractRelPath, perr))
		} else {
			issues = append(issues, compareNameSets(GoContractRelPath+" sync interface", gotSync, wantSyncHandlers)...)
			issues = append(issues, compareNameSets(GoContractRelPath+" async interface", gotAsync, wantAsyncHandlers)...)
		}
	}

	// hand-written Go host tables in reconciler/bridge.go
	if data, err := readRepoFile(root, GoBridgeHandlersRelPath); err != nil {
		issues = append(issues, err.Error())
	} else {
		gotSync, gotAsync, perr := extractGoHostTables(data)
		if perr != nil {
			issues = append(issues, fmt.Sprintf("%s: %v", GoBridgeHandlersRelPath, perr))
		} else {
			issues = append(issues, compareNameSets(GoBridgeHandlersRelPath+" bridgeHost", gotSync, methodNames(s.SyncMethods()))...)
			issues = append(issues, compareNameSets(GoBridgeHandlersRelPath+" bridgeAsyncHost", gotAsync, methodNames(s.AsyncMethods()))...)
		}
	}
	return issues
}

func readRepoFile(root, rel string) ([]byte, error) {
	path := filepath.Join(root, filepath.FromSlash(rel))
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("cannot read %s: %w", rel, err)
	}
	return data, nil
}

func methodNames(methods []Method) []string {
	out := make([]string, 0, len(methods))
	for _, m := range methods {
		out = append(out, m.Name)
	}
	sort.Strings(out)
	return out
}

func handlerNames(methods []Method) []string {
	out := make([]string, 0, len(methods))
	for _, m := range methods {
		out = append(out, m.GoHandler)
	}
	sort.Strings(out)
	return out
}

func compareNameSets(label string, got, want []string) []string {
	gotSorted := append([]string(nil), got...)
	wantSorted := append([]string(nil), want...)
	sort.Strings(gotSorted)
	sort.Strings(wantSorted)
	if strings.Join(gotSorted, ",") == strings.Join(wantSorted, ",") {
		return nil
	}
	wantSet := make(map[string]bool, len(wantSorted))
	for _, name := range wantSorted {
		wantSet[name] = true
	}
	gotSet := make(map[string]bool, len(gotSorted))
	for _, name := range gotSorted {
		gotSet[name] = true
	}
	var issues []string
	var missing, extra []string
	for _, name := range wantSorted {
		if !gotSet[name] {
			missing = append(missing, name)
		}
	}
	for _, name := range gotSorted {
		if !wantSet[name] {
			extra = append(extra, name)
		}
	}
	if len(missing) > 0 {
		issues = append(issues, fmt.Sprintf("%s is missing schema bridge methods: %s", label, strings.Join(missing, ", ")))
	}
	if len(extra) > 0 {
		issues = append(issues, fmt.Sprintf("%s has methods not in schema/bridge.json: %s", label, strings.Join(extra, ", ")))
	}
	return issues
}

var bridgeExportRE = regexp.MustCompile(`(?m)^\s*export\s+function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(`)

func extractJSExports(data []byte) []string {
	matches := bridgeExportRE.FindAllSubmatch(data, -1)
	out := make([]string, 0, len(matches))
	for _, m := range matches {
		out = append(out, string(m[1]))
	}
	sort.Strings(out)
	return out
}

func extractGoContractHandlers(data []byte) (syncNames, asyncNames []string, err error) {
	fset := token.NewFileSet()
	file, err := parser.ParseFile(fset, GoContractRelPath, data, 0)
	if err != nil {
		return nil, nil, err
	}
	foundSync, foundAsync := false, false
	for _, decl := range file.Decls {
		gen, ok := decl.(*ast.GenDecl)
		if !ok || gen.Tok != token.TYPE {
			continue
		}
		for _, spec := range gen.Specs {
			ts, ok := spec.(*ast.TypeSpec)
			if !ok {
				continue
			}
			it, ok := ts.Type.(*ast.InterfaceType)
			if !ok || it.Methods == nil {
				continue
			}
			var names []string
			for _, field := range it.Methods.List {
				for _, name := range field.Names {
					names = append(names, name.Name)
				}
			}
			sort.Strings(names)
			switch ts.Name.Name {
			case "bridgeSyncContract":
				syncNames = names
				foundSync = true
			case "bridgeAsyncContract":
				asyncNames = names
				foundAsync = true
			}
		}
	}
	if !foundSync || !foundAsync {
		return nil, nil, fmt.Errorf("missing generated bridgeSyncContract/bridgeAsyncContract interface")
	}
	return syncNames, asyncNames, nil
}

func extractGoHostTables(data []byte) (syncNames, asyncNames []string, err error) {
	fset := token.NewFileSet()
	file, err := parser.ParseFile(fset, GoBridgeHandlersRelPath, data, 0)
	if err != nil {
		return nil, nil, err
	}
	foundSync, foundAsync := false, false
	for _, decl := range file.Decls {
		fn, ok := decl.(*ast.FuncDecl)
		if !ok || fn.Recv == nil || len(fn.Recv.List) == 0 {
			continue
		}
		if !isSessionReceiver(fn.Recv.List[0].Type) {
			continue
		}
		var target *[]string
		switch fn.Name.Name {
		case "bridgeHost":
			foundSync = true
		case "bridgeAsyncHost":
			foundAsync = true
		default:
			continue
		}
		names := extractMapStringKeys(fn.Body)
		if fn.Name.Name == "bridgeHost" {
			target = &syncNames
		} else {
			target = &asyncNames
		}
		*target = names
	}
	if !foundSync || !foundAsync {
		return nil, nil, fmt.Errorf("missing bridgeHost/bridgeAsyncHost methods on *Session")
	}
	sort.Strings(syncNames)
	sort.Strings(asyncNames)
	return syncNames, asyncNames, nil
}

func isSessionReceiver(expr ast.Expr) bool {
	star, ok := expr.(*ast.StarExpr)
	if !ok {
		return false
	}
	ident, ok := star.X.(*ast.Ident)
	return ok && ident.Name == "Session"
}

func extractMapStringKeys(body *ast.BlockStmt) []string {
	var keys []string
	found := false
	ast.Inspect(body, func(node ast.Node) bool {
		if found {
			return false
		}
		lit, ok := node.(*ast.CompositeLit)
		if !ok {
			return true
		}
		if _, ok := lit.Type.(*ast.MapType); !ok {
			return true
		}
		found = true
		for _, elt := range lit.Elts {
			kv, ok := elt.(*ast.KeyValueExpr)
			if !ok {
				continue
			}
			basic, ok := kv.Key.(*ast.BasicLit)
			if !ok || basic.Kind != token.STRING {
				continue
			}
			value, err := strconv.Unquote(basic.Value)
			if err != nil {
				continue
			}
			keys = append(keys, value)
		}
		return false
	})
	return keys
}
