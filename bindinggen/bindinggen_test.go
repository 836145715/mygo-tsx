package bindinggen

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestGenerateGolden(t *testing.T) {
	got, err := Generate(Options{Pkg: "./testdata/basic"})
	if err != nil {
		t.Fatalf("Generate: %v", err)
	}
	want, err := os.ReadFile(filepath.Join("testdata", "basic", "want.d.ts"))
	if err != nil {
		t.Fatalf("read golden: %v", err)
	}
	if string(got) != string(want) {
		t.Fatalf("generated output differs from testdata/basic/want.d.ts\n--- got ---\n%s\n--- want ---\n%s", got, want)
	}
	// Deterministic across runs.
	again, err := Generate(Options{Pkg: "./testdata/basic"})
	if err != nil {
		t.Fatalf("Generate second run: %v", err)
	}
	if string(again) != string(got) {
		t.Fatal("Generate output is not deterministic")
	}
}

func TestExampleDeclarationUpToDate(t *testing.T) {
	got, err := Generate(Options{Pkg: "../examples/typed-bindings/bindings"})
	if err != nil {
		t.Fatalf("Generate example bindings: %v", err)
	}
	want, err := os.ReadFile(filepath.Join("..", "examples", "typed-bindings", "src", "host-bindings.d.ts"))
	if err != nil {
		t.Fatalf("read example declaration: %v", err)
	}
	if string(got) != string(want) {
		t.Fatalf("examples/typed-bindings/src/host-bindings.d.ts is stale; run npm run generate:typed-bindings\n--- got ---\n%s", got)
	}
}

func TestGenerateBindFlagAndManualPackage(t *testing.T) {
	if _, err := Generate(Options{Pkg: "./testdata/manual"}); err == nil || !strings.Contains(err.Error(), "no services found") {
		t.Fatalf("manual package without --bind err = %v", err)
	}
	got, err := Generate(Options{
		Pkg:      "./testdata/manual",
		Bindings: []string{"host:manual=*Manual"},
	})
	if err != nil {
		t.Fatalf("Generate with --bind: %v", err)
	}
	text := string(got)
	for _, want := range []string{
		`declare module "host:manual" {`,
		`export function Hello(name: string): string;`,
	} {
		if !strings.Contains(text, want) {
			t.Fatalf("output missing %q:\n%s", want, text)
		}
	}
	// Marker + extra binding under another specifier in the same package.
	extra, err := Generate(Options{
		Pkg:      "./testdata/basic",
		Bindings: []string{"host:manual=Calculator"},
	})
	if err != nil {
		t.Fatalf("Generate with extra --bind: %v", err)
	}
	if !strings.Contains(string(extra), `declare module "host:manual" {`) {
		t.Fatalf("extra binding missing:\n%s", extra)
	}
	if _, err := Generate(Options{Pkg: "./testdata/basic", Bindings: []string{"host:calc=Calculator"}}); err == nil || !strings.Contains(err.Error(), "duplicate service specifier") {
		t.Fatalf("duplicate specifier err = %v", err)
	}
	if _, err := Generate(Options{Pkg: "./testdata/basic", Bindings: []string{"bad-bind"}}); err == nil || !strings.Contains(err.Error(), "invalid --bind") {
		t.Fatalf("invalid bind err = %v", err)
	}
	if _, err := Generate(Options{Pkg: "./testdata/basic", Bindings: []string{"host:missing=Missing"}}); err == nil || !strings.Contains(err.Error(), "not found") {
		t.Fatalf("missing bind type err = %v", err)
	}
}

func writeTempPackage(t *testing.T, source string) string {
	t.Helper()
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "go.mod"), []byte("module badpkg\n\ngo 1.27\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "bindings.go"), []byte(source), 0o644); err != nil {
		t.Fatal(err)
	}
	return dir
}

func TestGenerateUnsupportedTypesReportErrors(t *testing.T) {
	cases := []struct {
		name   string
		source string
		want   []string
	}{
		{
			name: "channel-param",
			source: `package badpkg
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithChan(c chan int) {}
`,
			want: []string{`service "host:bad"`, `method "WithChan"`, "parameter 1", "channel"},
		},
		{
			name: "interface-param",
			source: `package badpkg
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithAny(v any) {}
`,
			want: []string{`method "WithAny"`, "parameter 1", "interface"},
		},
		{
			name: "func-param",
			source: `package badpkg
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithFunc(f func()) {}
`,
			want: []string{`method "WithFunc"`, "parameter 1", "function"},
		},
		{
			name: "array-param",
			source: `package badpkg
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithArray(a [2]int) {}
`,
			want: []string{`method "WithArray"`, "parameter 1", "array"},
		},
		{
			name: "map-key",
			source: `package badpkg
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithIntMap(m map[int]string) {}
`,
			want: []string{`method "WithIntMap"`, "parameter 1", "map key"},
		},
		{
			name: "pointer-to-pointer",
			source: `package badpkg
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithPtrPtr(p **int) {}
`,
			want: []string{`method "WithPtrPtr"`, "pointer-to-pointer"},
		},
		{
			name: "anonymous-struct",
			source: `package badpkg
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithAnon(v struct{ X int }) {}
`,
			want: []string{`method "WithAnon"`, "anonymous struct"},
		},
		{
			name: "external-type",
			source: `package badpkg
import "net/url"
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithExternal(v url.URL) {}
`,
			want: []string{`method "WithExternal"`, "unsupported external type", "net/url.URL"},
		},
		{
			name: "embedded-field",
			source: `package badpkg
type Base struct { Name string ` + "`json:\"name\"`" + ` }
type Embedded struct { Base; Age int ` + "`json:\"age\"`" + ` }
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithEmbedded(v Embedded) {}
`,
			want: []string{`method "WithEmbedded"`, "embedded field"},
		},
		{
			name: "json-tag-option",
			source: `package badpkg
type Tagged struct { Count int ` + "`json:\"count,string\"`" + ` }
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithTagOption(v Tagged) {}
`,
			want: []string{`method "WithTagOption"`, `json tag option "string"`},
		},
		{
			name: "duplicate-json-field",
			source: `package badpkg
type Duplicate struct {
	A string ` + "`json:\"same\"`" + `
	B int ` + "`json:\"same\"`" + `
}
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithDuplicateTag(v Duplicate) {}
`,
			want: []string{`method "WithDuplicateTag"`, "duplicate json field name"},
		},
		{
			name: "variadic",
			source: `package badpkg
// mygotsx:service host:bad
type Service struct{}
func (s *Service) Sum(nums ...int) int { return 0 }
`,
			want: []string{`method "Sum"`, "variadic"},
		},
		{
			name: "multiple-non-error-returns",
			source: `package badpkg
// mygotsx:service host:bad
type Service struct{}
func (s *Service) Two() (int, string) { return 0, "" }
`,
			want: []string{`method "Two"`, "unsupported return shape"},
		},
		{
			name: "missing-trailing-error",
			source: `package badpkg
// mygotsx:service host:bad
type Service struct{}
func (s *Service) SecondNotError() (string, bool) { return "", false }
`,
			want: []string{`method "SecondNotError"`, "trailing error"},
		},
		{
			name: "chan-return",
			source: `package badpkg
// mygotsx:service host:bad
type Service struct{}
func (s *Service) ReturnChan() chan int { return nil }
`,
			want: []string{`method "ReturnChan"`, "return value", "channel"},
		},
		{
			name: "no-exported-methods",
			source: `package badpkg
// mygotsx:service host:bad
type Service struct{}
func (s *Service) hidden() {}
func (s *Service) Close() error { return nil }
`,
			want: []string{`service "host:bad"`, "no exported bindable methods"},
		},
		{
			name: "marker-on-non-struct",
			source: `package badpkg
// mygotsx:service host:bad
type NotAStruct string
`,
			want: []string{`service "host:bad"`, "not a struct"},
		},
		{
			name: "duplicate-marker",
			source: `package badpkg
// mygotsx:service host:same
type A struct{}
func (a *A) Hit() {}
// mygotsx:service host:same
type B struct{}
func (b *B) Hit() {}
`,
			want: []string{"duplicate service specifier"},
		},
		{
			name: "type-error",
			source: `package badpkg
// mygotsx:service host:bad
type Service struct{}
func (s *Service) Bad() int { return "nope" }
`,
			want: []string{"type-check", "cannot use"},
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			dir := writeTempPackage(t, tc.source)
			_, err := Generate(Options{Dir: dir, Pkg: "."})
			if err == nil {
				t.Fatalf("expected error")
			}
			for _, want := range tc.want {
				if !strings.Contains(err.Error(), want) {
					t.Fatalf("error = %q, want substring %q", err.Error(), want)
				}
			}
		})
	}
}
