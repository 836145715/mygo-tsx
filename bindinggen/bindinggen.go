// Package bindinggen generates TypeScript module declarations (.d.ts) for
// Engine.RegisterService typed Go services. It reads a Go package with the
// standard go/parser + go/types toolchain (no x/tools dependency) and maps
// exported service methods and JSON-tagged structs to a `declare module`
// block per service specifier.
package bindinggen

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"go/ast"
	"go/importer"
	"go/parser"
	"go/token"
	"go/types"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

// Options configures Generate.
type Options struct {
	// Pkg is the Go package passed to `go list` (for example "./bindings" or
	// "./examples/typed-bindings/bindings").
	Pkg string
	// Bindings lists extra specifier=Type mappings (for example
	// "host:calculator=Calculator"). Marker comments in the package source
	// (`// mygotsx:service host:name`) are discovered automatically; entries
	// here are added on top of them and duplicate specifiers are rejected.
	Bindings []string
	// Dir is the working directory for `go list`; empty uses the process cwd.
	Dir string
}

type goListPackage struct {
	Dir        string
	ImportPath string
	Name       string
	Export     string
	GoFiles    []string
	CgoFiles   []string
	Error      *struct {
		Err string
	}
}

var markerPattern = regexp.MustCompile(`^mygotsx:service\s+(\S+)\s*$`)

type serviceSpec struct {
	specifier string
	typeName  string
	marker    bool
}

type typeDocs struct {
	types   map[string]string
	methods map[*types.Func]string
}

// Generate type-checks opts.Pkg and returns the generated .d.ts bytes.
func Generate(opts Options) ([]byte, error) {
	if strings.TrimSpace(opts.Pkg) == "" {
		return nil, errors.New("bindings: --pkg is required")
	}
	pkgInfo, err := loadGoListTarget(opts)
	if err != nil {
		return nil, err
	}
	exports, err := loadExportData(opts)
	if err != nil {
		return nil, err
	}
	fset := token.NewFileSet()
	files := make([]*ast.File, 0, len(pkgInfo.GoFiles))
	for _, name := range pkgInfo.GoFiles {
		path := filepath.Join(pkgInfo.Dir, name)
		file, parseErr := parser.ParseFile(fset, path, nil, parser.ParseComments)
		if parseErr != nil {
			return nil, fmt.Errorf("bindings: parse %s: %w", path, parseErr)
		}
		files = append(files, file)
	}
	if len(files) == 0 {
		return nil, fmt.Errorf("bindings: package %s has no Go files", opts.Pkg)
	}

	imp := importerForExportData(fset, exports)
	var typeErrs []error
	conf := &types.Config{
		Importer: imp,
		Error: func(err error) {
			typeErrs = append(typeErrs, err)
		},
	}
	info := &types.Info{
		Defs: make(map[*ast.Ident]types.Object),
	}
	pkgPath := pkgInfo.ImportPath
	if pkgPath == "" {
		pkgPath = opts.Pkg
	}
	pkg, checkErr := conf.Check(pkgPath, fset, files, info)
	if checkErr != nil {
		if len(typeErrs) > 0 {
			return nil, fmt.Errorf("bindings: type-check package %s: %w", opts.Pkg, typeErrs[0])
		}
		return nil, fmt.Errorf("bindings: type-check package %s: %w", opts.Pkg, checkErr)
	}

	services, docs, err := discoverServices(fset, files, info, pkg, opts)
	if err != nil {
		return nil, err
	}
	return emitDeclarations(pkg, services, docs)
}

func loadGoListTarget(opts Options) (*goListPackage, error) {
	cmd := exec.Command("go", "list", "-e", "-json", opts.Pkg)
	if opts.Dir != "" {
		cmd.Dir = opts.Dir
	}
	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr
	runErr := cmd.Run()
	var pkg goListPackage
	dec := json.NewDecoder(&stdout)
	if err := dec.Decode(&pkg); err != nil {
		if runErr != nil {
			return nil, fmt.Errorf("bindings: go list %s: %v: %s", opts.Pkg, runErr, strings.TrimSpace(stderr.String()))
		}
		return nil, fmt.Errorf("bindings: decode go list output for %s: %w", opts.Pkg, err)
	}
	if pkg.Error != nil && pkg.Error.Err != "" {
		return nil, fmt.Errorf("bindings: package %s: %s", opts.Pkg, pkg.Error.Err)
	}
	if runErr != nil {
		return nil, fmt.Errorf("bindings: go list %s: %v: %s", opts.Pkg, runErr, strings.TrimSpace(stderr.String()))
	}
	var extra goListPackage
	switch err := dec.Decode(&extra); {
	case err == nil:
		return nil, fmt.Errorf("bindings: package pattern %s matched multiple packages; pass a single package", opts.Pkg)
	case !errors.Is(err, io.EOF):
		return nil, fmt.Errorf("bindings: decode go list output for %s: %w", opts.Pkg, err)
	}
	if pkg.Dir == "" || len(pkg.GoFiles) == 0 {
		return nil, fmt.Errorf("bindings: package %s has no Go files", opts.Pkg)
	}
	return &pkg, nil
}

func loadExportData(opts Options) (map[string]string, error) {
	cmd := exec.Command("go", "list", "-deps", "-export", "-e", "-json", opts.Pkg)
	if opts.Dir != "" {
		cmd.Dir = opts.Dir
	}
	output, runErr := cmd.Output()
	exports := make(map[string]string)
	dec := json.NewDecoder(bytes.NewReader(output))
	for {
		var pkg goListPackage
		if err := dec.Decode(&pkg); err != nil {
			if errors.Is(err, io.EOF) {
				break
			}
			if runErr != nil {
				return nil, fmt.Errorf("bindings: go list -deps %s: %v", opts.Pkg, runErr)
			}
			return nil, fmt.Errorf("bindings: decode go list -deps output: %w", err)
		}
		if pkg.ImportPath != "" && pkg.Export != "" {
			exports[pkg.ImportPath] = pkg.Export
		}
	}
	// The target itself is loaded from source, so it does not need export
	// data; stdlib/imported packages do.
	return exports, nil
}

func discoverServices(fset *token.FileSet, files []*ast.File, info *types.Info, pkg *types.Package, opts Options) ([]serviceSpec, *typeDocs, error) {
	docs := &typeDocs{types: make(map[string]string), methods: make(map[*types.Func]string)}
	bySpec := make(map[string]serviceSpec)
	addService := func(spec serviceSpec) error {
		if spec.specifier == "" || spec.typeName == "" {
			return fmt.Errorf("bindings: invalid service marker %q", spec.specifier)
		}
		if existing, ok := bySpec[spec.specifier]; ok {
			return fmt.Errorf("bindings: duplicate service specifier %q (types %s and %s)", spec.specifier, existing.typeName, spec.typeName)
		}
		bySpec[spec.specifier] = spec
		return nil
	}

	for _, file := range files {
		for _, decl := range file.Decls {
			switch d := decl.(type) {
			case *ast.GenDecl:
				if d.Tok != token.TYPE {
					continue
				}
				for _, spec := range d.Specs {
					ts, ok := spec.(*ast.TypeSpec)
					if !ok {
						continue
					}
					if doc := cleanDocText(ts.Doc, d.Doc); doc != "" {
						docs.types[ts.Name.Name] = doc
					}
					var markers []string
					for _, cg := range []*ast.CommentGroup{ts.Doc, d.Doc, ts.Comment} {
						markers = append(markers, extractMarkers(cg)...)
					}
					for _, specifier := range markers {
						if err := addService(serviceSpec{specifier: specifier, typeName: ts.Name.Name, marker: true}); err != nil {
							return nil, nil, err
						}
					}
				}
			case *ast.FuncDecl:
				if d.Recv == nil {
					continue
				}
				if fn, ok := info.Defs[d.Name].(*types.Func); ok {
					if doc := cleanDocText(d.Doc, nil); doc != "" {
						docs.methods[fn] = doc
					}
				}
			}
		}
	}

	for _, raw := range opts.Bindings {
		specifier, typeName, ok := strings.Cut(raw, "=")
		specifier = strings.TrimSpace(specifier)
		typeName = strings.TrimSpace(typeName)
		if !ok || specifier == "" || typeName == "" {
			return nil, nil, fmt.Errorf("bindings: invalid --bind %q; want host:name=Type", raw)
		}
		typeName = strings.TrimPrefix(typeName, "*")
		if typeName == "" {
			return nil, nil, fmt.Errorf("bindings: invalid --bind %q; want host:name=Type", raw)
		}
		if err := addService(serviceSpec{specifier: specifier, typeName: typeName}); err != nil {
			return nil, nil, err
		}
	}

	if len(bySpec) == 0 {
		return nil, nil, fmt.Errorf("bindings: no services found in package %s; add a `// mygotsx:service host:<name>` comment above a service struct type or pass --bind host:<name>=Type", opts.Pkg)
	}

	services := make([]serviceSpec, 0, len(bySpec))
	for _, spec := range bySpec {
		obj := pkg.Scope().Lookup(spec.typeName)
		if obj == nil {
			return nil, nil, fmt.Errorf("bindings: service %q: type %s not found in package %s", spec.specifier, spec.typeName, pkg.Path())
		}
		tn, ok := obj.(*types.TypeName)
		if !ok {
			return nil, nil, fmt.Errorf("bindings: service %q: %s is not a type", spec.specifier, spec.typeName)
		}
		if _, ok := tn.Type().Underlying().(*types.Struct); !ok {
			return nil, nil, fmt.Errorf("bindings: service %q: type %s is not a struct", spec.specifier, spec.typeName)
		}
		services = append(services, spec)
	}
	sort.Slice(services, func(i, j int) bool { return services[i].specifier < services[j].specifier })
	return services, docs, nil
}

func extractMarkers(cg *ast.CommentGroup) []string {
	if cg == nil {
		return nil
	}
	var out []string
	for _, c := range cg.List {
		text := strings.TrimSpace(c.Text)
		if !strings.HasPrefix(text, "//") {
			continue
		}
		body := strings.TrimSpace(strings.TrimPrefix(text, "//"))
		if m := markerPattern.FindStringSubmatch(body); m != nil {
			out = append(out, m[1])
		}
	}
	return out
}

func cleanDocText(groups ...*ast.CommentGroup) string {
	var lines []string
	for _, cg := range groups {
		if cg == nil {
			continue
		}
		text := cg.Text()
		for _, line := range strings.Split(text, "\n") {
			trimmed := strings.TrimSpace(line)
			if strings.HasPrefix(trimmed, "mygotsx:service") {
				continue
			}
			lines = append(lines, line)
		}
		if len(lines) > 0 {
			break // prefer the first non-empty doc group
		}
	}
	text := strings.TrimSpace(strings.Join(lines, "\n"))
	if text == "" {
		return ""
	}
	return text
}

// importerForExportData adapts go/importer to export files reported by go list -export.
func importerForExportData(fset *token.FileSet, exports map[string]string) types.Importer {
	return importer.ForCompiler(fset, "gc", func(path string) (io.ReadCloser, error) {
		exportPath, ok := exports[path]
		if !ok || exportPath == "" {
			return nil, fmt.Errorf("no export data for imported package %q (run go list -export)", path)
		}
		return os.Open(exportPath)
	})
}

type tsField struct {
	name     string
	typ      string
	optional bool
}

type typeMapper struct {
	targetPkg    *types.Package
	avoidRecord  bool
	structs      map[string]*types.Named
	structFields map[string][]tsField
	structDocs   map[string]string
}

func newTypeMapper(pkg *types.Package, docs *typeDocs) *typeMapper {
	_, hasRecord := pkg.Scope().Lookup("Record").(*types.TypeName)
	return &typeMapper{
		targetPkg:    pkg,
		avoidRecord:  hasRecord,
		structs:      make(map[string]*types.Named),
		structFields: make(map[string][]tsField),
		structDocs:   docs.types,
	}
}

func (m *typeMapper) tsType(t types.Type, where string) (string, error) {
	t = types.Unalias(t)
	if t == nil {
		return "", fmt.Errorf("%s: nil type", where)
	}
	if isContextType(t) {
		return "", fmt.Errorf("%s: interface type context.Context is not supported here (context.Context is only supported as the first parameter of a method)", where)
	}
	switch tt := t.(type) {
	case *types.Named:
		obj := tt.Obj()
		if obj == nil {
			return "", fmt.Errorf("%s: unnamed type %s is not supported", where, t)
		}
		if obj.Pkg() != nil && obj.Pkg().Path() == "time" && obj.Name() == "Time" {
			return "string", nil
		}
		if obj.Pkg() == nil {
			return "", fmt.Errorf("%s: builtin type %s is not supported here", where, t)
		}
		if obj.Pkg() != m.targetPkg {
			return "", fmt.Errorf("%s: unsupported external type %s.%s (only time.Time is supported across packages)", where, obj.Pkg().Path(), obj.Name())
		}
		if tt.TypeArgs().Len() > 0 {
			return "", fmt.Errorf("%s: generic type %s is not supported", where, t)
		}
		switch u := tt.Underlying().(type) {
		case *types.Struct:
			if err := m.collectStruct(tt, where); err != nil {
				return "", err
			}
			return obj.Name(), nil
		case *types.Basic:
			return basicTS(u, where)
		case *types.Slice:
			return m.sliceType(u, where)
		case *types.Map:
			return m.mapType(u, where)
		case *types.Pointer:
			// Named single-level pointer types share the underlying pointer
			// mapping; pointer-to-pointer is still rejected below.
			return m.tsType(u, where)
		default:
			return "", fmt.Errorf("%s: named type %s with underlying %s is not supported", where, t, tt.Underlying())
		}
	case *types.Basic:
		return basicTS(tt, where)
	case *types.Pointer:
		if isPointerType(tt.Elem()) {
			return "", fmt.Errorf("%s: pointer-to-pointer type %s is not supported", where, t)
		}
		elem, err := m.tsType(tt.Elem(), where)
		if err != nil {
			return "", err
		}
		if strings.Contains(elem, " | ") {
			return "(" + elem + ") | null", nil
		}
		return elem + " | null", nil
	case *types.Slice:
		return m.sliceType(tt, where)
	case *types.Map:
		return m.mapType(tt, where)
	case *types.Array:
		return "", fmt.Errorf("%s: array type %s is not supported (use a slice []T)", where, t)
	case *types.Struct:
		return "", fmt.Errorf("%s: anonymous struct type is not supported; declare a named struct type", where)
	case *types.Interface:
		return "", fmt.Errorf("%s: interface type %s is not supported (only a trailing error return)", where, t)
	case *types.Chan:
		return "", fmt.Errorf("%s: channel type %s is not supported", where, t)
	case *types.Signature:
		return "", fmt.Errorf("%s: function type %s is not supported", where, t)
	case *types.TypeParam:
		return "", fmt.Errorf("%s: type parameter %s is not supported", where, t)
	default:
		return "", fmt.Errorf("%s: unsupported type %s", where, t)
	}
}

func isPointerType(t types.Type) bool {
	if t == nil {
		return false
	}
	_, ok := types.Unalias(t).Underlying().(*types.Pointer)
	return ok
}

// isContextType reports whether t is exactly context.Context (including a type
// alias of it). Parameter names are irrelevant; a local defined interface
// type with a similar shape is not treated as the lifecycle context.
func isContextType(t types.Type) bool {
	if t == nil {
		return false
	}
	named, ok := types.Unalias(t).(*types.Named)
	if !ok {
		return false
	}
	obj := named.Obj()
	return obj != nil && obj.Pkg() != nil && obj.Pkg().Path() == "context" && obj.Name() == "Context"
}

func basicTS(b *types.Basic, where string) (string, error) {
	switch b.Kind() {
	case types.Bool:
		return "boolean", nil
	case types.String:
		return "string", nil
	case types.Int, types.Int8, types.Int16, types.Int32, types.Int64,
		types.Uint, types.Uint8, types.Uint16, types.Uint32, types.Uint64, types.Uintptr,
		types.Float32, types.Float64:
		return "number", nil
	case types.Complex64, types.Complex128:
		return "", fmt.Errorf("%s: complex type %s is not supported", where, b)
	default:
		return "", fmt.Errorf("%s: unsupported basic type %s", where, b)
	}
}

func (m *typeMapper) sliceType(s *types.Slice, where string) (string, error) {
	elem, err := m.tsType(s.Elem(), where+"[]")
	if err != nil {
		return "", err
	}
	if strings.Contains(elem, " | ") {
		return "(" + elem + ")[]", nil
	}
	return elem + "[]", nil
}

func (m *typeMapper) mapType(mp *types.Map, where string) (string, error) {
	key := types.Unalias(mp.Key())
	basic, ok := key.Underlying().(*types.Basic)
	if !ok || basic.Kind() != types.String {
		return "", fmt.Errorf("%s: map key type %s is not supported (only string keys)", where, mp.Key())
	}
	val, err := m.tsType(mp.Elem(), where+"[key]")
	if err != nil {
		return "", err
	}
	if m.avoidRecord {
		// A same-module interface named Record would shadow TypeScript's
		// built-in generic Record<K, V>; an index signature stays equivalent.
		return "{ [key: string]: " + val + " }", nil
	}
	return "Record<string, " + val + ">", nil
}

func (m *typeMapper) collectStruct(named *types.Named, where string) error {
	name := named.Obj().Name()
	if _, exists := m.structs[name]; exists {
		return nil
	}
	m.structs[name] = named
	st := named.Underlying().(*types.Struct)
	fields := make([]tsField, 0, st.NumFields())
	seenNames := make(map[string]bool, st.NumFields())
	for i := 0; i < st.NumFields(); i++ {
		f := st.Field(i)
		if f.Anonymous() {
			return fmt.Errorf("%s: embedded field %q (%s) is not supported; use a named field", where, f.Name(), f.Type())
		}
		if !f.Exported() {
			continue
		}
		tag := reflect.StructTag(st.Tag(i)).Get("json")
		if tag == "-" {
			continue
		}
		jsonName := f.Name()
		var opts []string
		if tag != "" {
			parts := strings.Split(tag, ",")
			if parts[0] != "" {
				jsonName = parts[0]
			}
			opts = parts[1:]
		}
		omitempty := false
		for _, opt := range opts {
			switch opt {
			case "", "omitempty":
				if opt == "omitempty" {
					omitempty = true
				}
			default:
				return fmt.Errorf("%s: field %q has unsupported json tag option %q", where, f.Name(), opt)
			}
		}
		if seenNames[jsonName] {
			return fmt.Errorf("%s: duplicate json field name %q", where, jsonName)
		}
		seenNames[jsonName] = true
		fieldType, err := m.tsType(f.Type(), where+"."+jsonName)
		if err != nil {
			return err
		}
		fields = append(fields, tsField{name: jsonName, typ: fieldType, optional: omitempty})
	}
	m.structFields[name] = fields
	return nil
}

type methodDecl struct {
	name   string
	params string
	ret    string
	doc    string
	throws bool
	async  bool
}

type moduleDecl struct {
	specifier string
	methods   []methodDecl
	mapper    *typeMapper
}

func emitDeclarations(pkg *types.Package, services []serviceSpec, docs *typeDocs) ([]byte, error) {
	modules := make([]moduleDecl, 0, len(services))
	for _, spec := range services {
		mod, err := buildModule(pkg, spec, docs)
		if err != nil {
			return nil, err
		}
		modules = append(modules, mod)
	}
	var b strings.Builder
	b.WriteString("// Code generated by mygotsx-bindings. DO NOT EDIT.\n\n")
	for i, mod := range modules {
		if i > 0 {
			b.WriteString("\n")
		}
		fmt.Fprintf(&b, "declare module %s {\n", strconv.Quote(mod.specifier))
		structNames := make([]string, 0, len(mod.mapper.structFields))
		for name := range mod.mapper.structFields {
			structNames = append(structNames, name)
		}
		sort.Strings(structNames)
		for _, name := range structNames {
			if doc := mod.mapper.structDocs[name]; doc != "" {
				writeJSDoc(&b, doc, "  ")
			}
			fmt.Fprintf(&b, "  export interface %s {\n", name)
			for _, field := range mod.mapper.structFields[name] {
				key := tsPropertyName(field.name)
				opt := ""
				if field.optional {
					opt = "?"
				}
				fmt.Fprintf(&b, "    %s%s: %s;\n", key, opt, field.typ)
			}
			b.WriteString("  }\n")
		}
		if len(structNames) > 0 && len(mod.methods) > 0 {
			b.WriteString("\n")
		}
		for _, method := range mod.methods {
			doc := method.doc
			throwDoc := "@throws {Error} When the Go method returns a non-nil error."
			if method.async {
				throwDoc = "@throws {Error} When the Go method returns a non-nil error or panics (rejects the returned Promise)."
			}
			if doc != "" {
				if method.throws {
					doc += "\n\n" + throwDoc
				}
				writeJSDoc(&b, doc, "  ")
			} else if method.throws {
				writeJSDoc(&b, throwDoc, "  ")
			}
			fmt.Fprintf(&b, "  export function %s(%s): %s;\n", method.name, method.params, method.ret)
		}
		b.WriteString("}\n")
	}
	return []byte(b.String()), nil
}

func buildModule(pkg *types.Package, spec serviceSpec, docs *typeDocs) (moduleDecl, error) {
	obj := pkg.Scope().Lookup(spec.typeName)
	tn, ok := obj.(*types.TypeName)
	if !ok {
		return moduleDecl{}, fmt.Errorf("bindings: service %q: type %s not found", spec.specifier, spec.typeName)
	}
	named, ok := types.Unalias(tn.Type()).(*types.Named)
	if !ok {
		return moduleDecl{}, fmt.Errorf("bindings: service %q: type %s is not a named struct", spec.specifier, spec.typeName)
	}
	mapper := newTypeMapper(pkg, docs)
	methodSet := types.NewMethodSet(types.NewPointer(named))
	var methods []methodDecl
	errType := types.Universe.Lookup("error").Type()
	for i := 0; i < methodSet.Len(); i++ {
		sel := methodSet.At(i)
		fn, ok := sel.Obj().(*types.Func)
		if !ok || !fn.Exported() {
			continue
		}
		sig, ok := sel.Type().(*types.Signature)
		if !ok {
			return moduleDecl{}, fmt.Errorf("bindings: service %q: method %q has unexpected type", spec.specifier, fn.Name())
		}
		if isLifecycleMethod(fn.Name(), sig, errType) {
			continue
		}
		if !tsIdentPattern.MatchString(fn.Name()) {
			return moduleDecl{}, fmt.Errorf("bindings: service %q: method %q: name is not a valid ASCII JavaScript export identifier", spec.specifier, fn.Name())
		}
		if sig.Variadic() {
			return moduleDecl{}, fmt.Errorf("bindings: service %q: method %q: variadic parameters are not supported", spec.specifier, fn.Name())
		}
		async := sig.Params().Len() > 0 && isContextType(sig.Params().At(0).Type())
		startParam := 0
		if async {
			// A leading context.Context is injected by the runtime and omitted
			// from the TS signature; the exported function returns a Promise.
			startParam = 1
		}
		params := make([]string, 0, sig.Params().Len()-startParam)
		usedParamNames := make(map[string]bool, sig.Params().Len()-startParam)
		for p := startParam; p < sig.Params().Len(); p++ {
			pv := sig.Params().At(p)
			paramIndex := p - startParam + 1
			if isContextType(pv.Type()) {
				return moduleDecl{}, fmt.Errorf("bindings: service %q: method %q: parameter %d: context.Context is only supported as the first parameter of a method", spec.specifier, fn.Name(), paramIndex)
			}
			ts, terr := mapper.tsType(pv.Type(), fmt.Sprintf("parameter %d", paramIndex))
			if terr != nil {
				return moduleDecl{}, fmt.Errorf("bindings: service %q: method %q: %w", spec.specifier, fn.Name(), terr)
			}
			name := tsParamName(pv.Name(), len(params), usedParamNames)
			usedParamNames[name] = true
			params = append(params, name+": "+ts)
		}
		ret := "void"
		throws := false
		switch sig.Results().Len() {
		case 0:
		case 1:
			res := sig.Results().At(0).Type()
			if types.Identical(types.Unalias(res), errType) {
				throws = true
			} else {
				ts, terr := mapper.tsType(res, "return value")
				if terr != nil {
					return moduleDecl{}, fmt.Errorf("bindings: service %q: method %q: %w", spec.specifier, fn.Name(), terr)
				}
				ret = ts
			}
		case 2:
			if !types.Identical(types.Unalias(sig.Results().At(1).Type()), errType) {
				return moduleDecl{}, fmt.Errorf("bindings: service %q: method %q: unsupported return shape %s; want (T, error) with the trailing error", spec.specifier, fn.Name(), sig)
			}
			if types.Identical(types.Unalias(sig.Results().At(0).Type()), errType) {
				return moduleDecl{}, fmt.Errorf("bindings: service %q: method %q: multiple error return values are not supported", spec.specifier, fn.Name())
			}
			ts, terr := mapper.tsType(sig.Results().At(0).Type(), "return value")
			if terr != nil {
				return moduleDecl{}, fmt.Errorf("bindings: service %q: method %q: %w", spec.specifier, fn.Name(), terr)
			}
			ret = ts
			throws = true
		default:
			return moduleDecl{}, fmt.Errorf("bindings: service %q: method %q: unsupported return shape %s; at most one value return plus an optional trailing error are supported", spec.specifier, fn.Name(), sig)
		}
		if async {
			ret = "Promise<" + ret + ">"
		}
		methods = append(methods, methodDecl{
			name:   fn.Name(),
			params: strings.Join(params, ", "),
			ret:    ret,
			doc:    docs.methods[fn],
			throws: throws,
			async:  async,
		})
	}
	if len(methods) == 0 {
		return moduleDecl{}, fmt.Errorf("bindings: service %q (%s): no exported bindable methods", spec.specifier, spec.typeName)
	}
	sort.Slice(methods, func(i, j int) bool { return methods[i].name < methods[j].name })
	return moduleDecl{specifier: spec.specifier, methods: methods, mapper: mapper}, nil
}

func isLifecycleMethod(name string, sig *types.Signature, errType types.Type) bool {
	if name != "Close" && name != "Dispose" {
		return false
	}
	if sig.Params().Len() != 0 || sig.Variadic() {
		return false
	}
	switch sig.Results().Len() {
	case 0:
		return true
	case 1:
		return types.Identical(types.Unalias(sig.Results().At(0).Type()), errType)
	default:
		return false
	}
}

func tsPropertyName(name string) string {
	if tsIdentPattern.MatchString(name) && !tsReservedWords[name] {
		return name
	}
	return strconv.Quote(name)
}

var tsIdentPattern = regexp.MustCompile(`^[A-Za-z_$][A-Za-z0-9_$]*$`)

func tsParamName(name string, index int, used map[string]bool) string {
	if name != "_" && tsIdentPattern.MatchString(name) && !tsReservedWords[name] && !used[name] {
		return name
	}
	base := fmt.Sprintf("arg%d", index+1)
	candidate := base
	for suffix := 1; used[candidate] || tsReservedWords[candidate] || candidate == "_"; suffix++ {
		candidate = fmt.Sprintf("%s_%d", base, suffix)
	}
	return candidate
}

var tsReservedWords = map[string]bool{
	"break": true, "case": true, "catch": true, "class": true, "const": true,
	"continue": true, "debugger": true, "default": true, "delete": true, "do": true,
	"else": true, "enum": true, "export": true, "extends": true, "false": true,
	"finally": true, "for": true, "function": true, "if": true, "import": true,
	"in": true, "instanceof": true, "new": true, "null": true, "return": true,
	"super": true, "switch": true, "this": true, "throw": true, "true": true,
	"try": true, "typeof": true, "var": true, "void": true, "while": true,
	"with": true, "yield": true, "let": true, "static": true, "implements": true,
	"interface": true, "package": true, "private": true, "protected": true,
	"public": true, "await": true, "type": true, "as": true, "any": true,
}

func writeJSDoc(b *strings.Builder, doc, indent string) {
	doc = strings.ReplaceAll(strings.TrimSpace(doc), "*/", "* /")
	lines := strings.Split(doc, "\n")
	if len(lines) == 1 {
		fmt.Fprintf(b, "%s/** %s */\n", indent, lines[0])
		return
	}
	fmt.Fprintf(b, "%s/**\n", indent)
	for _, line := range lines {
		line = strings.TrimRight(line, " \t")
		if strings.TrimSpace(line) == "" {
			fmt.Fprintf(b, "%s *\n", indent)
			continue
		}
		fmt.Fprintf(b, "%s * %s\n", indent, line)
	}
	fmt.Fprintf(b, "%s */\n", indent)
}
