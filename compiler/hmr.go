package compiler

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io/fs"
	"net/url"
	"path"
	"regexp"
	"sort"
	"strings"

	"github.com/evanw/esbuild/pkg/api"

	"mygotsx/protocol"
)

// HMR artifact/capability constants shared with protocol.Meta.
const (
	HMRFormat        = protocol.FormatHMR
	HMRSchemaVersion = protocol.HMRSchemaVersion
)

var hmrRequireRE = regexp.MustCompile(`require\(\s*["']([^"']+)["']\s*\)`)

// HMRStyleDef is one extracted static style-site definition. Site is
// "<moduleId>#<Component>#style<n>"; Hash identifies the static literal
// content; Spec is the validated JS object-literal source used by generated
// bootstrap/update scripts (not part of the JSON manifest).
type HMRStyleDef struct {
	Site string `json:"site"`
	Hash string `json:"hash"`
	Spec string `json:"-"`
}

// HMRModule is one module-registry entry in an HMR build: a stable relative
// module ID, content hash of its transformed CJS factory, initHash of its
// non-component top-level code, component export segment hashes, static local
// dependency IDs and the factory source itself.
type HMRModule struct {
	ID         string            `json:"id"`
	Hash       string            `json:"hash"`
	InitHash   string            `json:"initHash"`
	Deps       []string          `json:"deps,omitempty"`
	Components map[string]string `json:"components,omitempty"`
	Styles     []HMRStyleDef     `json:"styles,omitempty"`
	// SourceName is the stable source identity embedded in stack/source-map
	// data (the module ID/relative source path).
	SourceName string `json:"sourceName,omitempty"`
	// SourceMap is the esbuild Source Map v3 JSON (external, with
	// sourcesContent unless HMRCompileOptions.OmitSourcesContent is set) for
	// this module's transformed factory code. It is embedded into the
	// bootstrap/update script registration payload, not the JSON manifest.
	SourceMap string `json:"-"`
	// Code is the transformed CommonJS-style factory body. It is embedded into
	// the bootstrap ESM (initial build) or a classic-script update payload; it
	// is not part of the JSON manifest.
	Code string `json:"-"`
}

// HMRBuild is a complete HMR build of an entry and its local module graph.
// Bootstrap is a single-file ESM artifact (same Engine.Load entry as legacy
// artifacts) carrying format=mygo-tsx-hmr metadata and the initial module
// registry payload.
type HMRBuild struct {
	EntryID   string
	Modules   []HMRModule // dependency-topological order
	Externals []string    // bare host-module specifiers imported by factories
	Bootstrap []byte
}

// HMRManifest describes one HMR update payload for Session.ApplyHotUpdate /
// Instance.HotUpdate. ActiveModuleIDs is the complete set of module IDs after
// the update; UpdatedModules/RemovedModules summarize the delta. BaseGeneration
// and PrevHashes capture the committed baseline the delta was built from so the
// runtime kernel/Host can reject missing, mismatched or skipped updates instead
// of applying them to stale module state.
type HMRManifest struct {
	HMRSchema       int               `json:"hmrSchema"`
	Generation      uint64            `json:"generation"`
	BaseGeneration  uint64            `json:"baseGeneration"`
	Entry           string            `json:"entry"`
	ActiveModuleIDs []string          `json:"activeModuleIds"`
	UpdatedModules  []string          `json:"updatedModules,omitempty"`
	RemovedModules  []string          `json:"removedModules,omitempty"`
	UpdatedStyles   []string          `json:"updatedStyles,omitempty"`
	PrevHashes      map[string]string `json:"prevHashes"`
}

type hmrInfo struct {
	Entry          string             `json:"entry"`
	Active         []string           `json:"active"`
	BaseGeneration *uint64            `json:"baseGeneration,omitempty"`
	PrevHashes     *map[string]string `json:"prevHashes,omitempty"`
}

type hmrModuleMeta struct {
	Components map[string]string `json:"components"`
	Deps       []string          `json:"deps,omitempty"`
}

type hmrRawModule struct {
	id          string
	source      string
	code        string
	sourceMap   string
	hash        string
	initHash    string
	components  map[string]string
	styles      []HMRStyleDef
	deps        []string
	externalDep []string
}

// hmrPackageSource is one validated PackageSource available to the HMR
// module graph. Package modules are addressed under hmrPackageIDPrefix so
// their IDs never collide with project-relative module IDs.
type hmrPackageSource struct {
	spec  string
	fsys  fs.FS
	entry string
}

// hmrModuleRef identifies one source file in the HMR module graph: its stable
// registry ID, the fs.FS and slash path used to read it, and (for bundled
// package files) the package it belongs to.
type hmrModuleRef struct {
	id   string
	fsys fs.FS
	path string
	pkg  *hmrPackageSource
}

const hmrPackageIDPrefix = "__mygo_pkg__/"

func hmrPackageID(spec, file string) string {
	return hmrPackageIDPrefix + url.PathEscape(spec) + "/" + file
}

func resolveHMRPackages(packages []PackageSource) ([]hmrPackageSource, error) {
	out := make([]hmrPackageSource, 0, len(packages))
	seen := map[string]bool{}
	for i, pkg := range packages {
		spec := strings.TrimSpace(pkg.Specifier)
		if spec == "" {
			return nil, fmt.Errorf("mygo-tsx compiler: package %d has an empty specifier", i)
		}
		if seen[spec] {
			return nil, fmt.Errorf("mygo-tsx compiler: duplicate package specifier %q", spec)
		}
		if pkg.FS == nil {
			return nil, fmt.Errorf("mygo-tsx compiler: package %q has a nil fs.FS", spec)
		}
		seen[spec] = true
		entry := strings.TrimSpace(pkg.Entry)
		if entry == "" {
			var err error
			entry, err = detectPackageEntry(pkg.FS)
			if err != nil {
				return nil, fmt.Errorf("mygo-tsx compiler: package %q: %v", spec, err)
			}
		} else {
			clean := path.Clean(strings.TrimPrefix(strings.ReplaceAll(entry, "\\", "/"), "./"))
			if !fs.ValidPath(clean) {
				return nil, fmt.Errorf("mygo-tsx compiler: package %q has invalid entry %q", spec, pkg.Entry)
			}
			resolved, err := resolveFSFile(pkg.FS, clean)
			if err != nil {
				return nil, fmt.Errorf("mygo-tsx compiler: package %q entry %s: %v", spec, clean, err)
			}
			entry = resolved
		}
		out = append(out, hmrPackageSource{spec: spec, fsys: pkg.FS, entry: entry})
	}
	return out, nil
}

func resolveHMRPackageSpec(pkgs []hmrPackageSource, spec string) (*hmrPackageSource, string, bool, error) {
	var best *hmrPackageSource
	bestSub := ""
	for i := range pkgs {
		p := &pkgs[i]
		if spec == p.spec {
			return p, p.entry, true, nil
		}
		if strings.HasPrefix(spec, p.spec+"/") && (best == nil || len(p.spec) > len(best.spec)) {
			best = p
			bestSub = strings.TrimPrefix(spec, p.spec+"/")
		}
	}
	if best == nil {
		return nil, "", false, nil
	}
	resolved, err := resolveFSFile(best.fsys, path.Clean(bestSub))
	if err != nil {
		return nil, "", true, fmt.Errorf("mygo-tsx compiler: cannot resolve %q: %v", spec, err)
	}
	return best, resolved, true, nil
}

func sortedStringSet(set map[string]bool) []string {
	if len(set) == 0 {
		return nil
	}
	out := make([]string, 0, len(set))
	for v := range set {
		out = append(out, v)
	}
	sort.Strings(out)
	return out
}

// hmrRelativeSpecifier returns a dot-relative require specifier that the HMR
// kernel resolves from fromID to targetID. Bare bundled package specifiers are
// rewritten to these so the runtime resolves them through the same module
// registry path logic as project files.
func hmrRelativeSpecifier(fromID, targetID string) string {
	var fromParts []string
	if dir := path.Dir(fromID); dir != "." && dir != "/" {
		fromParts = strings.Split(dir, "/")
	}
	targetParts := strings.Split(targetID, "/")
	common := 0
	for common < len(fromParts) && common < len(targetParts)-1 && fromParts[common] == targetParts[common] {
		common++
	}
	parts := make([]string, 0, len(fromParts)-common+len(targetParts)-common)
	for i := common; i < len(fromParts); i++ {
		parts = append(parts, "..")
	}
	parts = append(parts, targetParts[common:]...)
	rel := strings.Join(parts, "/")
	if !strings.HasPrefix(rel, ".") {
		rel = "./" + rel
	}
	return rel
}

// processHMRRequires resolves every require() emitted by the CJS transform,
// enqueues local/package dependencies, rewrites bundled package specifiers to
// relative registry IDs, and reports sorted local dep and external lists.
func processHMRRequires(code string, ref hmrModuleRef, pkgs []hmrPackageSource, enqueue func(hmrModuleRef) error) (string, []string, []string, error) {
	matches := hmrRequireRE.FindAllStringSubmatchIndex(code, -1)
	if len(matches) == 0 {
		return code, nil, nil, nil
	}
	deps := map[string]bool{}
	externals := map[string]bool{}
	rewrites := map[string]string{}
	var b strings.Builder
	last := 0
	changed := false
	for _, m := range matches {
		spec := code[m[2]:m[3]]
		newSpec, ok := rewrites[spec]
		if !ok {
			resolved, err := resolveHMRRequire(spec, ref, pkgs, enqueue, deps, externals)
			if err != nil {
				return "", nil, nil, err
			}
			newSpec = resolved
			rewrites[spec] = newSpec
		}
		if newSpec != spec {
			b.WriteString(code[last:m[2]])
			b.WriteString(newSpec)
			last = m[3]
			changed = true
		}
	}
	if changed {
		b.WriteString(code[last:])
		code = b.String()
	}
	return code, sortedStringSet(deps), sortedStringSet(externals), nil
}

func resolveHMRRequire(spec string, ref hmrModuleRef, pkgs []hmrPackageSource, enqueue func(hmrModuleRef) error, deps, externals map[string]bool) (string, error) {
	if strings.HasPrefix(spec, ".") {
		base := path.Join(path.Dir(ref.path), spec)
		depRel, derr := resolveFSFile(ref.fsys, base)
		if derr != nil {
			return "", fmt.Errorf("mygo-tsx compiler: cannot resolve %q from %q: %v", spec, ref.id, derr)
		}
		depRef := hmrModuleRef{fsys: ref.fsys, path: depRel, pkg: ref.pkg}
		if ref.pkg != nil {
			depRef.id = hmrPackageID(ref.pkg.spec, depRel)
		} else {
			depRef.id = depRel
		}
		if err := enqueue(depRef); err != nil {
			return "", err
		}
		deps[depRef.id] = true
		return spec, nil
	}
	if spec == "@mygo-tsx/core" || spec == "@mygo-tsx/core/jsx-runtime" || spec == "@mygo-tsx/core/hmr" || spec == "__mygo_bridge" {
		return spec, nil
	}
	if pkg, file, ok, err := resolveHMRPackageSpec(pkgs, spec); err != nil {
		return "", err
	} else if ok {
		depRef := hmrModuleRef{id: hmrPackageID(pkg.spec, file), fsys: pkg.fsys, path: file, pkg: pkg}
		if err := enqueue(depRef); err != nil {
			return "", err
		}
		deps[depRef.id] = true
		return hmrRelativeSpecifier(ref.id, depRef.id), nil
	}
	externals[spec] = true
	return spec, nil
}

// TransformFSHMR builds a Phase 5 HMR artifact from the TS/TSX entry inside
// fsys. Relative imports resolve inside fsys only (same rules as TransformFS);
// @mygo-tsx/core and @mygo-tsx/core/jsx-runtime are built in; bare specifiers
// provided through packages (PackageSource, for example the workspace
// mygoui-tsx library) are bundled into the HMR module registry; other bare
// specifiers (registered host modules) stay external and are imported by the
// generated bootstrap so the Go runtime installs their host globals.
//
// Module IDs are stable slash-separated paths relative to the fsys root (for
// example "src/ui.tsx", "src/store.ts"); bundled package modules use a stable
// __mygo_pkg__/<specifier>/<path> ID namespace. Component metadata is derived
// from top-level exported default/uppercase function declarations and exported
// uppercase const arrow/function expressions; changes to a component body
// invalidate only that component's signature, while changes outside component
// segments change initHash and invalidate all components of the module.
//
// M1 limits: circular local imports are rejected; source maps and incremental
// CLI dev transport are later milestones.
func TransformFSHMR(ctx context.Context, fsys fs.FS, entry string, packages ...PackageSource) (*HMRBuild, error) {
	return TransformFSHMROptions(ctx, fsys, entry, HMRCompileOptions{}, packages...)
}

// HMRCompileOptions controls optional TransformFSHMROptions behavior.
type HMRCompileOptions struct {
	// OmitSourcesContent omits embedded original source text from per-module
	// source maps. Line/column mappings and source names remain; omitting the
	// duplicated source text substantially shrinks the HMR bootstrap and the
	// JS engine's compiled heap.
	OmitSourcesContent bool
}

// TransformFSHMROptions is TransformFSHMR with optional compile settings.
func TransformFSHMROptions(ctx context.Context, fsys fs.FS, entry string, opts HMRCompileOptions, packages ...PackageSource) (*HMRBuild, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ctx.Err(); err != nil {
		return nil, &protocol.TimeoutError{Stage: "compile", Err: err}
	}
	if fsys == nil {
		return nil, fsCompileError(entry, "mygo-tsx compiler: TransformFSHMR requires a non-nil fs.FS")
	}
	cleanEntry := path.Clean(strings.TrimPrefix(strings.ReplaceAll(entry, "\\", "/"), "./"))
	if entry == "" || cleanEntry == "." || !fs.ValidPath(cleanEntry) {
		return nil, fsCompileError(entry, fmt.Sprintf("mygo-tsx compiler: invalid entry path %q", entry))
	}
	entryID, err := resolveFSFile(fsys, cleanEntry)
	if err != nil {
		return nil, fsCompileError(cleanEntry, fmt.Sprintf("mygo-tsx compiler: entry %s: %v", cleanEntry, err))
	}
	hmrPkgs, pkerr := resolveHMRPackages(packages)
	if pkerr != nil {
		return nil, fsCompileError(entry, pkerr.Error())
	}
	raw := make(map[string]*hmrRawModule)
	externals := map[string]bool{}
	sources := map[string]hmrModuleRef{}
	var queue []string
	enqueue := func(ref hmrModuleRef) error {
		if prev, ok := sources[ref.id]; ok {
			if prev.path != ref.path || prev.pkg != ref.pkg || (prev.pkg == nil) != (ref.pkg == nil) {
				return fmt.Errorf("mygo-tsx compiler: HMR module ID collision for %q", ref.id)
			}
			return nil
		}
		sources[ref.id] = ref
		queue = append(queue, ref.id)
		return nil
	}
	if err := enqueue(hmrModuleRef{id: entryID, fsys: fsys, path: entryID}); err != nil {
		return nil, fsCompileError(entryID, err.Error())
	}
	for len(queue) > 0 {
		id := queue[0]
		queue = queue[1:]
		if _, ok := raw[id]; ok {
			continue
		}
		ref := sources[id]
		if err := ctx.Err(); err != nil {
			return nil, &protocol.TimeoutError{Stage: "compile", Err: err}
		}
		data, rerr := fs.ReadFile(ref.fsys, ref.path)
		if rerr != nil {
			return nil, fsCompileError(id, fmt.Sprintf("mygo-tsx compiler: cannot read %s: %v", id, rerr))
		}
		if len(data) > MaxTransformSourceBytes {
			return nil, fsCompileError(id, fmt.Sprintf("mygo-tsx compiler: source %s too large (%d bytes > %d limit)", id, len(data), MaxTransformSourceBytes))
		}
		loader, lerr := loaderForPath(ref.path)
		if lerr != nil {
			return nil, fsCompileError(id, lerr.Error())
		}
		srcText := string(data)
		components, initHash, sites := scanModuleMetadata(srcText)
		styles := make([]HMRStyleDef, 0, len(sites))
		for _, site := range sites {
			styles = append(styles, HMRStyleDef{
				Site: id + "#" + site.Key,
				Hash: site.Hash,
				Spec: site.Spec,
			})
		}
		instrumented := instrumentHMRSource(srcText, id, sites)
		sourcesContent := api.SourcesContentInclude
		if opts.OmitSourcesContent {
			sourcesContent = api.SourcesContentExclude
		}
		res := api.Transform(instrumented, api.TransformOptions{
			Loader:          transformLoader(loader),
			Format:          api.FormatCommonJS,
			JSX:             api.JSXAutomatic,
			JSXImportSource: "@mygo-tsx/core",
			Platform:        api.PlatformNeutral,
			Target:          api.ES2022,
			Sourcefile:      id,
			LogLevel:        api.LogLevelSilent,
			Charset:         api.CharsetUTF8,
			Sourcemap:       api.SourceMapExternal,
			SourcesContent:  sourcesContent,
		})
		if len(res.Errors) > 0 {
			d := toDiagnostic(id, id, res.Errors[0])
			return nil, &protocol.CompileError{
				File: d.File, Line: d.Line, Column: d.Column, Message: d.Text,
				Err:      fmt.Errorf("%s", d.Text),
				Location: &protocol.SourceLocation{File: d.File, Line: d.Line, Column: d.Column},
			}
		}
		code, deps, externalDeps, rwerr := processHMRRequires(string(res.Code), ref, hmrPkgs, enqueue)
		if rwerr != nil {
			return nil, fsCompileError(id, rwerr.Error())
		}
		m := &hmrRawModule{
			id:          id,
			source:      srcText,
			code:        code,
			sourceMap:   string(res.Map),
			hash:        shortContentHash(code),
			initHash:    initHash,
			components:  components,
			styles:      styles,
			deps:        deps,
			externalDep: externalDeps,
		}
		for _, spec := range externalDeps {
			externals[spec] = true
		}
		raw[id] = m
	}

	state := map[string]int{}
	var order []*hmrRawModule
	var visit func(id string) error
	visit = func(id string) error {
		switch state[id] {
		case 1:
			return fsCompileError(id, fmt.Sprintf("mygo-tsx compiler: circular module dependency involving %q is not supported in HMR schema 1", id))
		case 2:
			return nil
		}
		state[id] = 1
		m := raw[id]
		for _, dep := range m.deps {
			if err := visit(dep); err != nil {
				return err
			}
		}
		state[id] = 2
		order = append(order, m)
		return nil
	}
	if err := visit(entryID); err != nil {
		return nil, err
	}
	extList := make([]string, 0, len(externals))
	for spec := range externals {
		extList = append(extList, spec)
	}
	sort.Strings(extList)

	build := &HMRBuild{EntryID: entryID, Externals: extList}
	for _, m := range order {
		build.Modules = append(build.Modules, HMRModule{
			ID:         m.id,
			Hash:       m.hash,
			InitHash:   m.initHash,
			Deps:       m.deps,
			Components: m.components,
			Styles:     m.styles,
			SourceName: m.id,
			SourceMap:  m.sourceMap,
			Code:       m.code,
		})
	}
	boot, err := buildHMRBootstrap(build, make(map[string]string, len(order)))
	if err != nil {
		return nil, err
	}
	build.Bootstrap = boot
	return build, nil
}

func transformLoader(l api.Loader) api.Loader {
	switch l {
	case api.LoaderTSX:
		return api.LoaderTSX
	case api.LoaderTS:
		return api.LoaderTS
	case api.LoaderJSX:
		return api.LoaderJSX
	case api.LoaderJS:
		return api.LoaderJS
	case api.LoaderJSON:
		return api.LoaderJSON
	default:
		return l
	}
}

// BuildHMRUpdate returns a classic-script hot update payload and its JSON
// manifest for moving from prev to next at generation. Only added or changed
// modules are transmitted; unchanged module factories and their state stay in
// the runtime registry. All next active module IDs are listed so removed
// modules can be disposed. prev may be nil to send a full graph.
//
// The update carries BaseGeneration=generation-1 and the previous module hash
// set (PrevHashes) in both the manifest and the classic-script begin info; the
// runtime kernel checks them against its committed baseline before executing
// any delta code.
func BuildHMRUpdate(prev, next *HMRBuild, generation uint64) (script []byte, manifest []byte, err error) {
	if next == nil {
		return nil, nil, fmt.Errorf("mygo-tsx HMR: nil next build")
	}
	if generation == 0 {
		return nil, nil, fmt.Errorf("mygo-tsx HMR: update generation must be >= 1")
	}
	if prev != nil && prev.EntryID != next.EntryID {
		return nil, nil, fmt.Errorf("mygo-tsx HMR: entry changed from %q to %q (use Instance.Reload instead)", prev.EntryID, next.EntryID)
	}
	baseGeneration := generation - 1
	prevHash := map[string]string{}
	if prev != nil {
		for _, m := range prev.Modules {
			prevHash[m.ID] = m.Hash
		}
	}
	active := make([]string, 0, len(next.Modules))
	var updated []HMRModule
	for _, m := range next.Modules {
		active = append(active, m.ID)
		if prev == nil || prevHash[m.ID] != m.Hash {
			updated = append(updated, m)
		}
	}
	prevStyles := map[string]string{}
	if prev != nil {
		for _, m := range prev.Modules {
			for _, st := range m.Styles {
				prevStyles[st.Site] = st.Hash
			}
		}
	}
	var updatedStyles []HMRStyleDef
	for _, m := range next.Modules {
		for _, st := range m.Styles {
			if prev == nil || prevStyles[st.Site] != st.Hash {
				updatedStyles = append(updatedStyles, st)
			}
		}
	}
	nextIDs := make(map[string]bool, len(next.Modules))
	for _, m := range next.Modules {
		nextIDs[m.ID] = true
	}
	var removed []string
	if prev != nil {
		for _, m := range prev.Modules {
			if !nextIDs[m.ID] {
				removed = append(removed, m.ID)
			}
		}
		sort.Strings(removed)
	}
	infoJSON, _ := json.Marshal(hmrInfo{
		Entry:          next.EntryID,
		Active:         active,
		BaseGeneration: &baseGeneration,
		PrevHashes:     &prevHash,
	})
	var b bytes.Buffer
	fmt.Fprintf(&b, "(function () {\n  var __hmr = globalThis.__mygo_hmr;\n")
	fmt.Fprintf(&b, "  if (!__hmr) { throw new Error(\"mygo-tsx HMR: kernel is not loaded\"); }\n")
	fmt.Fprintf(&b, "  __hmr.begin(%d, %s);\n", generation, infoJSON)
	fmt.Fprintf(&b, "  try {\n")
	if len(updatedStyles) > 0 {
		fmt.Fprintf(&b, "    __hmr.styles(%s);\n", hmrStylesObjectJS(updatedStyles))
	}
	for _, m := range updated {
		writeHMRModuleCall(&b, m, "__hmr", "    ")
	}
	fmt.Fprintf(&b, "    return JSON.stringify(__hmr.end());\n")
	fmt.Fprintf(&b, "  } catch (err) {\n    __hmr.abort();\n    throw err;\n  }\n})()\n")
	manifestStruct := HMRManifest{
		HMRSchema:       HMRSchemaVersion,
		Generation:      generation,
		BaseGeneration:  baseGeneration,
		Entry:           next.EntryID,
		ActiveModuleIDs: active,
		UpdatedModules:  moduleIDs(updated),
		RemovedModules:  removed,
		UpdatedStyles:   styleSites(updatedStyles),
		PrevHashes:      prevHash,
	}
	mbytes, merr := json.Marshal(manifestStruct)
	if merr != nil {
		return nil, nil, merr
	}
	return b.Bytes(), mbytes, nil
}

func moduleIDs(mods []HMRModule) []string {
	if len(mods) == 0 {
		return nil
	}
	out := make([]string, len(mods))
	for i, m := range mods {
		out[i] = m.ID
	}
	return out
}

func styleSites(styles []HMRStyleDef) []string {
	if len(styles) == 0 {
		return nil
	}
	out := make([]string, len(styles))
	for i, st := range styles {
		out[i] = st.Site
	}
	return out
}

func hmrStylesObjectJS(defs []HMRStyleDef) string {
	var b strings.Builder
	b.WriteString("{")
	for i, def := range defs {
		if i > 0 {
			b.WriteString(",")
		}
		siteJSON, _ := json.Marshal(def.Site)
		hashJSON, _ := json.Marshal(def.Hash)
		b.WriteString(string(siteJSON))
		b.WriteString(":{hash:")
		b.WriteString(string(hashJSON))
		b.WriteString(",spec:")
		if def.Spec == "" {
			b.WriteString("null")
		} else {
			b.WriteString(def.Spec)
		}
		b.WriteString("}")
	}
	b.WriteString("}")
	return b.String()
}

func collectHMRStyles(mods []HMRModule) []HMRStyleDef {
	var out []HMRStyleDef
	for _, m := range mods {
		out = append(out, m.Styles...)
	}
	return out
}

func moduleMetaJSON(m HMRModule) string {
	meta := hmrModuleMeta{Components: m.Components, Deps: m.Deps}
	if meta.Components == nil {
		meta.Components = map[string]string{}
	}
	b, _ := json.Marshal(meta)
	return string(b)
}

func currentLine(b *bytes.Buffer) int {
	return bytes.Count(b.Bytes(), []byte("\n")) + 1
}

func writeHMRModuleCall(b *bytes.Buffer, m HMRModule, receiver, indent string) {
	idJSON, _ := json.Marshal(m.ID)
	hashJSON, _ := json.Marshal(m.Hash)
	initJSON, _ := json.Marshal(m.InitHash)
	fmt.Fprintf(b, "%s%s.module(%s, %s, %s, %s, function (module, exports, require) {\n",
		indent, receiver, idJSON, hashJSON, initJSON, moduleMetaJSON(m))
	lineOffset := currentLine(b)
	sourceName := m.SourceName
	if sourceName == "" {
		sourceName = m.ID
	}
	sourceInfo, _ := json.Marshal(map[string]any{
		"sourceName": sourceName,
		"lineOffset": lineOffset,
		"sourceMap":  m.SourceMap,
	})
	fmt.Fprintf(b, "%s\n%s}, %s);\n", m.Code, indent, sourceInfo)
}

func buildHMRBootstrap(build *HMRBuild, _ map[string]string) ([]byte, error) {
	meta := protocol.Meta{
		ProtocolVersion:  protocol.ProtocolVersion,
		MinEngineVersion: protocol.EngineVersion,
		Format:           HMRFormat,
		HMRSchema:        HMRSchemaVersion,
		EntryID:          build.EntryID,
		Capabilities:     []string{"hmr-module-registry", "hmr-hot-update"},
	}
	header, err := protocol.FormatHeader(meta)
	if err != nil {
		return nil, err
	}
	active := make([]string, len(build.Modules))
	for i, m := range build.Modules {
		active[i] = m.ID
	}
	infoJSON, _ := json.Marshal(hmrInfo{Entry: build.EntryID, Active: active})
	entryJSON, _ := json.Marshal(build.EntryID)
	var b bytes.Buffer
	b.WriteString(header)
	b.WriteString("\n")
	b.WriteString("import * as __mygo_core from \"@mygo-tsx/core\";\n")
	for i, spec := range build.Externals {
		specJSON, _ := json.Marshal(spec)
		fmt.Fprintf(&b, "import * as __mygo_ext_%d from %s;\n", i, specJSON)
	}
	b.WriteString("const __mygo_hmr_kernel = __mygo_core.__createHMRKernel(__mygo_core);\n")
	b.WriteString("globalThis.__mygo_hmr = __mygo_hmr_kernel;\n")
	for i, spec := range build.Externals {
		specJSON, _ := json.Marshal(spec)
		fmt.Fprintf(&b, "__mygo_hmr_kernel.external(%s, __mygo_ext_%d);\n", specJSON, i)
	}
	fmt.Fprintf(&b, "__mygo_hmr_kernel.begin(0, %s);\n", infoJSON)
	b.WriteString("try {\n")
	if allStyles := collectHMRStyles(build.Modules); len(allStyles) > 0 {
		fmt.Fprintf(&b, "  __mygo_hmr_kernel.styles(%s);\n", hmrStylesObjectJS(allStyles))
	}
	for _, m := range build.Modules {
		writeHMRModuleCall(&b, m, "__mygo_hmr_kernel", "  ")
	}
	b.WriteString("  __mygo_hmr_kernel.end();\n")
	b.WriteString("} catch (err) { __mygo_hmr_kernel.abort(); throw err; }\n")
	b.WriteString("export const __mygo_tsx_meta__ = __mygo_core.__mygo_tsx_meta__;\n")
	fmt.Fprintf(&b, "export function __mygo_mount(props) { return __mygo_hmr_kernel.mount(%s, props || {}); }\n", entryJSON)
	b.WriteString("export function __mygo_dispatch(cbId, payloadJson) { return __mygo_core.__dispatchEvent(cbId, payloadJson); }\n")
	b.WriteString("export function __mygo_export_dev_state() { return __mygo_core.__mygo_export_dev_state(); }\n")
	b.WriteString("export function __mygo_restore_dev_state(state) { return __mygo_core.__mygo_restore_dev_state(state); }\n")
	b.WriteString("export function __mygo_store_apply(key, entryJson) { return __mygo_core.__mygo_store_apply(key, entryJson); }\n")
	b.WriteString("export function __mygo_store_reset(key) { return __mygo_core.__mygo_store_reset(key); }\n")
	b.WriteString("export function __mygo_hmr_stats() { return __mygo_hmr_kernel.statsJson(); }\n")
	b.WriteString("export function __mygo_hmr_probe(name) { return __mygo_hmr_kernel.probe(name); }\n")
	b.WriteString("export function __mygo_devtools_set_enabled(enabled) { return __mygo_core.__mygo_devtools_set_enabled(enabled); }\n")
	b.WriteString("export function __mygo_devtools_snapshot() { return JSON.stringify({ core: JSON.parse(__mygo_core.__mygo_core_metrics()), hmr: JSON.parse(__mygo_hmr_kernel.statsJson()) }); }\n")
	return b.Bytes(), nil
}
