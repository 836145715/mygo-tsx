package drift

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

// Decoupling guard rule:
//
//   - Runtime Core sources must not depend on the reference component library
//     (mygoui-tsx / mygoui). Scanned non-test sources: packages/core/src/**.ts(x),
//     adapter/mygo, compiler, reconciler, runtime, protocol, quickstart,
//     registry and root package non-test Go files. Any non-comment occurrence
//     of "mygoui" (case-insensitive) in an import/require path, identifier,
//     string literal, template literal or package path fails the check.
//     Comments/doc comments and test files are allowed (test fixtures may use
//     mygoui-tsx as a PackageSource), and the reference library's Go workspace
//     packaging lives outside these scanned sources.
//   - packages/mygoui-tsx non-test TS/TSX sources (src/** and root
//     declarations such as index.d.ts) may import only @mygo-tsx/core (or
//     @mygo-tsx/core/*) and relative modules that stay inside
//     packages/mygoui-tsx. Bare Go/adapter specifiers, other packages and
//     relative paths escaping the package directory fail the check; comments
//     and test files/directories are ignored.
//
// There is intentionally no per-file or per-symbol allowlist. The existing
// core sources contain only doc comments mentioning mygoui-tsx, which are not
// dependencies and remain allowed.

var decouplingGoDirs = []string{
	"adapter/mygo",
	"compiler",
	"reconciler",
	"runtime",
	"protocol",
	"quickstart",
	"registry",
}

var mygouiRefRE = regexp.MustCompile(`(?i)mygoui`)

func containsMygoui(s string) bool {
	return strings.Contains(strings.ToLower(s), "mygoui")
}

func isTestGoName(name string) bool {
	return strings.HasSuffix(name, "_test.go")
}

func isTestTSName(name string) bool {
	lower := strings.ToLower(name)
	return strings.Contains(lower, ".test.") || strings.Contains(lower, ".spec.")
}

func lineAtOffset(text string, offset int) int {
	if offset > len(text) {
		offset = len(text)
	}
	if offset < 0 {
		offset = 0
	}
	return 1 + strings.Count(text[:offset], "\n")
}

func scanGoCoreFile(rootDir, rel string) []string {
	abs := filepath.Join(rootDir, filepath.FromSlash(rel))
	fset := token.NewFileSet()
	file, err := parser.ParseFile(fset, abs, nil, 0)
	if err != nil {
		return []string{fmt.Sprintf("%s: cannot parse Go source: %v", rel, err)}
	}
	var issues []string
	ast.Inspect(file, func(node ast.Node) bool {
		switch x := node.(type) {
		case *ast.ImportSpec:
			if x.Path == nil {
				return true
			}
			path, err := strconv.Unquote(x.Path.Value)
			if err != nil {
				path = strings.Trim(x.Path.Value, `"`)
			}
			if containsMygoui(path) {
				issues = append(issues, fmt.Sprintf("%s:%d: forbidden mygoui import path %q", rel, fset.Position(x.Pos()).Line, path))
			}
		case *ast.Ident:
			if containsMygoui(x.Name) {
				issues = append(issues, fmt.Sprintf("%s:%d: forbidden mygoui identifier %q", rel, fset.Position(x.Pos()).Line, x.Name))
			}
		case *ast.BasicLit:
			if x.Kind != token.STRING {
				return true
			}
			value, err := strconv.Unquote(x.Value)
			if err != nil {
				value = x.Value
			}
			if containsMygoui(value) {
				issues = append(issues, fmt.Sprintf("%s:%d: forbidden mygoui string literal", rel, fset.Position(x.Pos()).Line))
			}
		}
		return true
	})
	return issues
}

func scanCoreGoSources(rootDir string) (issues []string, count int) {
	var rels []string
	if entries, err := os.ReadDir(rootDir); err == nil {
		for _, entry := range entries {
			name := entry.Name()
			if entry.IsDir() || !strings.HasSuffix(name, ".go") || isTestGoName(name) {
				continue
			}
			rels = append(rels, name)
		}
	}
	for _, dir := range decouplingGoDirs {
		base := filepath.Join(rootDir, filepath.FromSlash(dir))
		if st, err := os.Stat(base); err != nil || !st.IsDir() {
			continue
		}
		_ = filepath.WalkDir(base, func(abs string, d fs.DirEntry, err error) error {
			if err != nil || d.IsDir() {
				return nil
			}
			name := d.Name()
			if !strings.HasSuffix(name, ".go") || isTestGoName(name) {
				return nil
			}
			rel, relErr := filepath.Rel(rootDir, abs)
			if relErr != nil {
				return nil
			}
			rels = append(rels, filepath.ToSlash(rel))
			return nil
		})
	}
	sort.Strings(rels)
	for _, rel := range rels {
		count++
		issues = append(issues, scanGoCoreFile(rootDir, rel)...)
	}
	return issues, count
}

func scanCoreTSSources(rootDir string) (issues []string, count int) {
	base := filepath.Join(rootDir, "packages", "core", "src")
	if st, err := os.Stat(base); err != nil || !st.IsDir() {
		return nil, 0
	}
	var rels []string
	_ = filepath.WalkDir(base, func(abs string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return nil
		}
		name := d.Name()
		if (!strings.HasSuffix(name, ".ts") && !strings.HasSuffix(name, ".tsx")) || isTestTSName(name) {
			return nil
		}
		rel, relErr := filepath.Rel(rootDir, abs)
		if relErr != nil {
			return nil
		}
		rels = append(rels, filepath.ToSlash(rel))
		return nil
	})
	sort.Strings(rels)
	for _, rel := range rels {
		count++
		abs := filepath.Join(rootDir, filepath.FromSlash(rel))
		data, err := os.ReadFile(abs)
		if err != nil {
			issues = append(issues, fmt.Sprintf("%s: cannot read: %v", rel, err))
			continue
		}
		// Keep string/template literals and identifiers, blank only comments:
		// imports, runtime identifiers and package strings are dependencies;
		// doc comments are not.
		masked := maskTypeScript(string(data), false)
		reported := map[int]bool{}
		for _, loc := range mygouiRefRE.FindAllStringIndex(masked, -1) {
			line := lineAtOffset(masked, loc[0])
			if reported[line] {
				continue
			}
			reported[line] = true
			issues = append(issues, fmt.Sprintf("%s:%d: forbidden mygoui reference outside comments", rel, line))
		}
	}
	return issues, count
}

func isTSQuote(b byte) bool {
	return b == '"' || b == '\'' || b == '`'
}

func skipTSString(text string, i int) int {
	quote := text[i]
	i++
	for i < len(text) {
		if text[i] == '\\' {
			i += 2
			continue
		}
		if i < len(text) && text[i] == quote {
			return i + 1
		}
		i++
	}
	return len(text)
}

func readTSString(text string, i int) (string, int) {
	quote := text[i]
	i++
	var b strings.Builder
	for i < len(text) {
		if text[i] == '\\' && i+1 < len(text) {
			b.WriteByte(text[i+1])
			i += 2
			continue
		}
		if text[i] == quote {
			return b.String(), i + 1
		}
		b.WriteByte(text[i])
		i++
	}
	return b.String(), len(text)
}

type tsSpecifier struct {
	spec   string
	offset int
}

// extractTSModuleSpecifiers returns static import/export-from, side-effect
// import, dynamic import and require specifiers from comment-masked TS source.
func extractTSModuleSpecifiers(masked string) []tsSpecifier {
	var out []tsSpecifier
	n := len(masked)
	for i := 0; i < n; {
		ch := masked[i]
		if isTSQuote(ch) {
			i = skipTSString(masked, i)
			continue
		}
		if ch >= '0' && ch <= '9' {
			i++
			continue
		}
		if !wordAt(ch) {
			i++
			continue
		}
		start := i
		for i < n && wordAt(masked[i]) {
			i++
		}
		word := masked[start:i]
		p := skipSpace(masked, i)
		switch word {
		case "from":
			if p < n && isTSQuote(masked[p]) {
				spec, end := readTSString(masked, p)
				out = append(out, tsSpecifier{spec: spec, offset: start})
				i = end
			}
		case "import":
			if p < n && isTSQuote(masked[p]) {
				spec, end := readTSString(masked, p)
				out = append(out, tsSpecifier{spec: spec, offset: start})
				i = end
				continue
			}
			if p < n && masked[p] == '(' {
				q := skipSpace(masked, p+1)
				if q < n && isTSQuote(masked[q]) {
					spec, end := readTSString(masked, q)
					out = append(out, tsSpecifier{spec: spec, offset: start})
					i = end
				}
			}
		case "require":
			if p < n && masked[p] == '(' {
				q := skipSpace(masked, p+1)
				if q < n && isTSQuote(masked[q]) {
					spec, end := readTSString(masked, q)
					out = append(out, tsSpecifier{spec: spec, offset: start})
					i = end
				}
			}
		}
	}
	return out
}

func pathInsideDir(baseDir, abs string) bool {
	rel, err := filepath.Rel(baseDir, abs)
	if err != nil {
		return false
	}
	return rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator))
}

func mygouiImportIssue(rootDir, fileAbs, spec string) string {
	if spec == "@mygo-tsx/core" || strings.HasPrefix(spec, "@mygo-tsx/core/") {
		return ""
	}
	if strings.HasPrefix(spec, ".") {
		pkgDir := filepath.Join(rootDir, "packages", "mygoui-tsx")
		target := filepath.Clean(filepath.Join(filepath.Dir(fileAbs), filepath.FromSlash(spec)))
		if !pathInsideDir(pkgDir, target) {
			return fmt.Sprintf("import %q escapes packages/mygoui-tsx", spec)
		}
		return ""
	}
	return fmt.Sprintf("import %q is not allowed (mygoui-tsx source may import only @mygo-tsx/core and its own relative modules)", spec)
}

func scanMygouiImports(rootDir string) (issues []string, count int) {
	base := filepath.Join(rootDir, "packages", "mygoui-tsx")
	if st, err := os.Stat(base); err != nil || !st.IsDir() {
		return nil, 0
	}
	var rels []string
	_ = filepath.WalkDir(base, func(abs string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if d.IsDir() {
			switch d.Name() {
			case "test", "dist", "node_modules":
				return filepath.SkipDir
			}
			return nil
		}
		name := d.Name()
		if (!strings.HasSuffix(name, ".ts") && !strings.HasSuffix(name, ".tsx")) || isTestTSName(name) {
			return nil
		}
		rel, relErr := filepath.Rel(rootDir, abs)
		if relErr != nil {
			return nil
		}
		rels = append(rels, filepath.ToSlash(rel))
		return nil
	})
	sort.Strings(rels)
	for _, rel := range rels {
		count++
		abs := filepath.Join(rootDir, filepath.FromSlash(rel))
		data, err := os.ReadFile(abs)
		if err != nil {
			issues = append(issues, fmt.Sprintf("%s: cannot read: %v", rel, err))
			continue
		}
		masked := maskTypeScript(string(data), false)
		for _, item := range extractTSModuleSpecifiers(masked) {
			if msg := mygouiImportIssue(rootDir, abs, item.spec); msg != "" {
				issues = append(issues, fmt.Sprintf("%s:%d: %s", rel, lineAtOffset(masked, item.offset), msg))
			}
		}
	}
	return issues, count
}

// CheckDecoupling enforces the one-way dependency between Runtime Core and the
// optional mygoui-tsx reference component library.
func CheckDecoupling(rootDir string) (issues []string, summary string) {
	goIssues, goCount := scanCoreGoSources(rootDir)
	tsIssues, tsCount := scanCoreTSSources(rootDir)
	importIssues, mygouiCount := scanMygouiImports(rootDir)
	issues = append(issues, goIssues...)
	issues = append(issues, tsIssues...)
	issues = append(issues, importIssues...)
	if goCount == 0 || tsCount == 0 || mygouiCount == 0 {
		issues = append(issues, fmt.Sprintf(
			"decoupling scan found incomplete source set: %d core Go, %d core TS, %d mygoui-tsx files",
			goCount, tsCount, mygouiCount,
		))
	}
	summary = fmt.Sprintf("%d core Go + %d core TS clean, %d mygoui-tsx clean", goCount, tsCount, mygouiCount)
	if len(issues) > 0 {
		summary = fmt.Sprintf("%d decoupling issues", len(issues))
	}
	return issues, summary
}
