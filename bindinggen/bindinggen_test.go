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
		t.Fatalf("examples/typed-bindings/src/host-bindings.d.ts is stale; run `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts`\n--- got ---\n%s", got)
	}
}

func TestGenerateAdversarialShapes(t *testing.T) {
	source := `package badpkg

type Record struct {
	ID string ` + "`json:\"id\"`" + `
}

type MaybeText *string

type Tagged struct {
	Default  string     ` + "`json:\"default\"`" + `
	Dash     string     ` + "`json:\"a-b\"`" + `
	Optional int        ` + "`json:\"optional,omitempty\"`" + `
	Nullable MaybeText  ` + "`json:\"nullable\"`" + `
}

// mygotsx:service host:edge
type Edge struct{}

func (e *Edge) Blanks(_ string, _ int) string { return "" }
func (e *Edge) Map(v map[string]Record) Record { return Record{} }
func (e *Edge) NamedPtr(v MaybeText) string { return "" }
func (e *Edge) Nested(v []MaybeText) []MaybeText { return v }
func (e *Edge) Params(arg2 string, _ int) string { return arg2 }
func (e *Edge) Tags(v Tagged) Tagged { return v }
`
	dir := writeTempPackage(t, source)
	got, err := Generate(Options{Dir: dir, Pkg: "."})
	if err != nil {
		t.Fatalf("Generate adversarial shapes: %v", err)
	}
	text := string(got)
	for _, want := range []string{
		"export interface Record {\n    id: string;\n  }",
		"export interface Tagged {\n    \"default\": string;\n    \"a-b\": string;\n    optional?: number;\n    nullable: string | null;\n  }",
		"export function Blanks(arg1: string, arg2: number): string;",
		"export function Map(v: { [key: string]: Record }): Record;",
		"export function NamedPtr(v: string | null): string;",
		"export function Nested(v: (string | null)[]): (string | null)[];",
		"export function Params(arg2: string, arg2_1: number): string;",
		"export function Tags(v: Tagged): Tagged;",
	} {
		if !strings.Contains(text, want) {
			t.Fatalf("output missing %q:\n%s", want, text)
		}
	}
	if strings.Contains(text, "Record<") {
		t.Fatalf("Record interface collides with built-in Record<K, V>:\n%s", text)
	}
	again, err := Generate(Options{Dir: dir, Pkg: "."})
	if err != nil {
		t.Fatalf("Generate second run: %v", err)
	}
	if string(again) != text {
		t.Fatal("adversarial generation is not deterministic")
	}
}

func TestGenerateMultiFilePackage(t *testing.T) {
	dir := writeTempPackage(t, `package badpkg

// mygotsx:service host:multi
type Service struct{}

func (s *Service) Echo(d DTO) DTO { return d }
`)
	if err := os.WriteFile(filepath.Join(dir, "dto.go"), []byte(`package badpkg

// DTO is documented in a second file.
type DTO struct {
	Value string `+"`json:\"value\"`"+`
}
`), 0o644); err != nil {
		t.Fatal(err)
	}
	got, err := Generate(Options{Dir: dir, Pkg: "."})
	if err != nil {
		t.Fatalf("Generate multi-file package: %v", err)
	}
	text := string(got)
	for _, want := range []string{
		`declare module "host:multi" {`,
		"/** DTO is documented in a second file. */",
		"export interface DTO {\n    value: string;\n  }",
		"export function Echo(d: DTO): DTO;",
	} {
		if !strings.Contains(text, want) {
			t.Fatalf("output missing %q:\n%s", want, text)
		}
	}
}

func TestGenerateAsyncContextMethods(t *testing.T) {
	source := `package badpkg

import (
	"context"
)

type Item struct {
	Name string ` + "`json:\"name\"`" + `
}

type CtxAlias = context.Context

// mygotsx:service host:async
type Service struct{}

// Greet returns a greeting after work.
func (s *Service) Greet(req context.Context, name string) (string, error) { return "hi " + name, nil }

func (s *Service) ErrorOnly(ctx context.Context) error { return nil }

func (s *Service) Void(ctx context.Context) {}

func (s *Service) Count(c CtxAlias, n int) (Item, error) { return Item{Name: "x"}, nil }

func (s *Service) AliasCtx(c context.Context, value string) string { return value }

func (s *Service) NamedCtx(ctx string) string { return "sync:" + ctx }
`
	dir := writeTempPackage(t, source)
	got, err := Generate(Options{Dir: dir, Pkg: "."})
	if err != nil {
		t.Fatalf("Generate async methods: %v", err)
	}
	text := string(got)
	for _, want := range []string{
		"export interface Item {\n    name: string;\n  }",
		"export function AliasCtx(value: string): Promise<string>;",
		"export function Count(n: number): Promise<Item>;",
		"export function ErrorOnly(): Promise<void>;",
		"export function Greet(name: string): Promise<string>;",
		"export function NamedCtx(ctx: string): string;",
		"export function Void(): Promise<void>;",
		"@throws {Error} When the Go method returns a non-nil error or panics (rejects the returned Promise).",
	} {
		if !strings.Contains(text, want) {
			t.Fatalf("output missing %q:\n%s", want, text)
		}
	}
	if strings.Contains(text, "Greet(req") || strings.Contains(text, "Greet(ctx") {
		t.Fatalf("context parameter leaked into TS signature:\n%s", text)
	}
	if strings.Contains(text, "Promise). */\n  export function Void") {
		t.Fatalf("Void should not document @throws for a missing error return:\n%s", text)
	}
	again, err := Generate(Options{Dir: dir, Pkg: "."})
	if err != nil {
		t.Fatalf("Generate second run: %v", err)
	}
	if string(again) != text {
		t.Fatal("async generation is not deterministic")
	}
}

func TestGenerateAsyncContextErrors(t *testing.T) {
	cases := []struct {
		name   string
		source string
		want   []string
	}{
		{
			name: "context-not-first",
			source: `package badpkg
import "context"
// mygotsx:service host:bad
type Service struct{}
func (s *Service) Bad(name string, ctx context.Context) string { return name }
`,
			want: []string{`service "host:bad"`, `method "Bad"`, "context.Context", "first parameter"},
		},
		{
			name: "context-return",
			source: `package badpkg
import "context"
// mygotsx:service host:bad
type Service struct{}
func (s *Service) Bad() context.Context { return context.Background() }
`,
			want: []string{`method "Bad"`, "return value", "context.Context"},
		},
		{
			name: "context-dto-field",
			source: `package badpkg
import "context"
type Holder struct { Ctx context.Context ` + "`json:\"ctx\"`" + ` }
// mygotsx:service host:bad
type Service struct{}
func (s *Service) Bad(h Holder) {}
`,
			want: []string{`method "Bad"`, "context.Context", "not supported"},
		},
		{
			name: "context-then-channel",
			source: `package badpkg
import "context"
// mygotsx:service host:bad
type Service struct{}
func (s *Service) Bad(ctx context.Context, ch chan int) {}
`,
			want: []string{`method "Bad"`, "parameter 1", "channel"},
		},
		{
			name: "defined-context-type",
			source: `package badpkg
import "context"
type MyCtx context.Context
// mygotsx:service host:bad
type Service struct{}
func (s *Service) Bad(c MyCtx) {}
`,
			want: []string{`method "Bad"`, "parameter 1", "MyCtx"},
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

func TestGenerateRejectsMultiPackagePattern(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "go.mod"), []byte("module multipkg\n\ngo 1.27\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"a", "b"} {
		sub := filepath.Join(dir, name)
		if err := os.MkdirAll(sub, 0o755); err != nil {
			t.Fatal(err)
		}
		source := "package " + name + "\n\ntype Service struct{}\n"
		if err := os.WriteFile(filepath.Join(sub, "bindings.go"), []byte(source), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	_, err := Generate(Options{Dir: dir, Pkg: "./..."})
	if err == nil || !strings.Contains(err.Error(), "matched multiple packages") {
		t.Fatalf("multi-package pattern err = %v", err)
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
			name: "unexported-embedded-field",
			source: `package badpkg
type base struct { Name string ` + "`json:\"name\"`" + ` }
type Embedded struct { base; Age int ` + "`json:\"age\"`" + ` }
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithEmbedded(v Embedded) {}
`,
			want: []string{`method "WithEmbedded"`, "embedded field", `"base"`},
		},
		{
			name: "named-pointer-to-pointer",
			source: `package badpkg
type Maybe *string
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithNamedPtrPtr(v *Maybe) {}
`,
			want: []string{`method "WithNamedPtrPtr"`, "parameter 1", "pointer-to-pointer"},
		},
		{
			name: "defined-pointer-to-pointer",
			source: `package badpkg
type Maybe *string
type MaybePtr *Maybe
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithDefinedPtrPtr(v MaybePtr) {}
`,
			want: []string{`method "WithDefinedPtrPtr"`, "parameter 1", "pointer-to-pointer"},
		},
		{
			name: "generic-dto",
			source: `package badpkg
type Box[T any] struct { Value T ` + "`json:\"value\"`" + ` }
// mygotsx:service host:bad
type Service struct{}
func (s *Service) WithGeneric(v Box[int]) {}
`,
			want: []string{`method "WithGeneric"`, "parameter 1", "generic type"},
		},
		{
			name: "non-ascii-method",
			source: `package badpkg
// mygotsx:service host:bad
type Service struct{}
func (s *Service) Café() string { return "" }
`,
			want: []string{`service "host:bad"`, `method "Café"`, "ASCII JavaScript export identifier"},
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
