package drift

import (
	"strings"
	"testing"
)

func cleanDecouplingFiles() map[string]string {
	return map[string]string{
		"mygotsx.go":                       "package mygotsx\n",
		"packages/core/src/index.ts":       "export const core = 1;\n",
		"packages/mygoui-tsx/src/index.ts": "export const ui = 1;\n",
	}
}

func withDecouplingFile(rel, text string) map[string]string {
	files := cleanDecouplingFiles()
	files[rel] = text
	return files
}

func TestDecouplingAllowsCommentsAndTestFiles(t *testing.T) {
	files := cleanDecouplingFiles()
	files["mygotsx.go"] = strings.Join([]string{
		"package mygotsx",
		"// mygoui-tsx is a reference library, never a runtime dependency.",
		"const engineName = \"engine\"",
	}, "\n")
	files["adapter/mygo/adapter.go"] = strings.Join([]string{
		"package mygo",
		"// The reference mygoui palette is supplied by callers, not imported here.",
		"const adapterName = \"mygo\"",
	}, "\n")
	files["compiler/compiler.go"] = strings.Join([]string{
		"package compiler",
		"// PackageSource may point at packages/mygoui-tsx in tests and examples.",
		"type PackageSource struct{ Specifier string }",
	}, "\n")
	files["quickstart/quickstart.go"] = "package quickstart\n// Callers may pass os.DirFS(\"packages/mygoui-tsx\") as a PackageSource.\n"
	files["registry/registry.go"] = "package registry\n// mygoui mention in a doc comment is fine.\n"
	files["packages/core/src/index.ts"] = strings.Join([]string{
		"// Reference libraries such as mygoui-tsx build on this core.",
		"export const core = 1;",
	}, "\n")
	files["packages/core/src/index.test.ts"] = strings.Join([]string{
		`import { signal } from "mygoui-tsx";`,
		`const mygouiTheme = "packages/mygoui-tsx";`,
	}, "\n")
	files["packages/core/src/fixture.spec.tsx"] = `export const spec = "mygoui";`
	files["packages/mygoui-tsx/src/index.ts"] = strings.Join([]string{
		`import { signal } from "@mygo-tsx/core";`,
		`import type { StyleSpec } from "@mygo-tsx/core";`,
		`import { helper } from "./theme";`,
		"// adapter/mygo is never imported by the reference library.",
		"export const ui = signal(1);",
		"export type Spec = StyleSpec;",
		"export const value = helper;",
	}, "\n")
	files["packages/mygoui-tsx/src/theme.ts"] = "export const helper = 1;\n"
	files["packages/mygoui-tsx/index.d.ts"] = "import type { StyleSpec } from \"@mygo-tsx/core\";\nexport type Spec = StyleSpec;\n"
	files["packages/mygoui-tsx/test/runner.mjs"] = "import { ops } from \"../../core/test/bridge-stub.mjs\";\n"

	root := makeParityFixture(t, files)
	issues, summary := CheckDecoupling(root)
	if len(issues) != 0 {
		t.Fatalf("clean fixture reported issues:\n%s\nsummary=%s", strings.Join(issues, "\n"), summary)
	}
	if !strings.Contains(summary, "mygoui-tsx clean") {
		t.Fatalf("summary = %q", summary)
	}
}

func TestDecouplingFlagsCoreDependencies(t *testing.T) {
	cases := []struct {
		name string
		rel  string
		text string
		want string
	}{
		{
			name: "go import path",
			rel:  "adapter/mygo/leak.go",
			text: "package mygo\nimport _ \"mygotsx/packages/mygoui-tsx\"\n",
			want: "forbidden mygoui import path",
		},
		{
			name: "go identifier",
			rel:  "quickstart/quickstart.go",
			text: "package quickstart\nvar mygouiBundle = 1\n",
			want: "forbidden mygoui identifier",
		},
		{
			name: "go string literal",
			rel:  "compiler/compiler.go",
			text: "package compiler\nconst defaultPkg = \"packages/mygoui-tsx\"\n",
			want: "forbidden mygoui string literal",
		},
		{
			name: "root package literal",
			rel:  "source.go",
			text: "package mygotsx\nconst name = \"mygoui-tsx\"\n",
			want: "forbidden mygoui string literal",
		},
		{
			name: "protocol identifier",
			rel:  "protocol/protocol.go",
			text: "package protocol\nconst mygouiProtocol = 1\n",
			want: "forbidden mygoui identifier",
		},
		{
			name: "ts import",
			rel:  "packages/core/src/theme.ts",
			text: "import { signal } from \"mygoui-tsx\";\nexport const x = signal;\n",
			want: "forbidden mygoui reference outside comments",
		},
		{
			name: "ts package string",
			rel:  "packages/core/src/meta.ts",
			text: "export const pkg = \"packages/mygoui-tsx\";\n",
			want: "forbidden mygoui reference outside comments",
		},
		{
			name: "ts runtime identifier",
			rel:  "packages/core/src/theme.ts",
			text: "export const mygouiTheme = { bg: \"surface\" };\n",
			want: "forbidden mygoui reference outside comments",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			root := makeParityFixture(t, withDecouplingFile(tc.rel, tc.text))
			issues, _ := CheckDecoupling(root)
			joined := strings.Join(issues, "\n")
			if len(issues) == 0 {
				t.Fatalf("violation not reported")
			}
			if !strings.Contains(joined, tc.want) {
				t.Fatalf("issues missing %q:\n%s", tc.want, joined)
			}
			if !strings.Contains(joined, tc.rel) {
				t.Fatalf("issues missing path %q:\n%s", tc.rel, joined)
			}
		})
	}
}

func TestDecouplingFlagsMygouiImports(t *testing.T) {
	clean := cleanDecouplingFiles()
	clean["packages/mygoui-tsx/src/a.ts"] = strings.Join([]string{
		`import { signal } from "@mygo-tsx/core";`,
		`import type { StyleSpec } from "@mygo-tsx/core";`,
		`import { helper } from "./helper";`,
		`export { helper } from "./helper";`,
		`const lazy = import("./helper");`,
		`const req = require("./helper");`,
		`export const value = [signal, lazy, req];`,
	}, "\n")
	clean["packages/mygoui-tsx/src/helper.ts"] = "export const helper = 1;\n"
	issues, _ := CheckDecoupling(makeParityFixture(t, clean))
	if len(issues) != 0 {
		t.Fatalf("clean mygoui imports reported issues:\n%s", strings.Join(issues, "\n"))
	}

	cases := []struct {
		name string
		text string
		want string
	}{
		{
			name: "go adapter import",
			text: `import { adapter } from "mygotsx/adapter/mygo";` + "\n" + "export const x = adapter;\n",
			want: "not allowed",
		},
		{
			name: "bare package path",
			text: `import { core } from "packages/core/src/index";` + "\n" + "export const x = core;\n",
			want: "not allowed",
		},
		{
			name: "require go path",
			text: `const go = require("mygotsx/quickstart");` + "\n" + "export const x = go;\n",
			want: "not allowed",
		},
		{
			name: "escape package root",
			text: `import { x } from "../../../adapter/mygo/theme";` + "\n" + "export const y = x;\n",
			want: "escapes packages/mygoui-tsx",
		},
		{
			name: "relative go path",
			text: `import { x } from "../../adapter/mygo/theme";` + "\n" + "export const y = x;\n",
			want: "escapes packages/mygoui-tsx",
		},
		{
			name: "bare mygoui self import",
			text: `import { x } from "mygoui-tsx";` + "\n" + "export const y = x;\n",
			want: "not allowed",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			files := cleanDecouplingFiles()
			files["packages/mygoui-tsx/src/index.ts"] = tc.text
			issues, _ := CheckDecoupling(makeParityFixture(t, files))
			joined := strings.Join(issues, "\n")
			if len(issues) == 0 || !strings.Contains(joined, tc.want) {
				t.Fatalf("issues missing %q:\n%s", tc.want, joined)
			}
			if !strings.Contains(joined, "packages/mygoui-tsx/src/index.ts") {
				t.Fatalf("issues missing source path:\n%s", joined)
			}
		})
	}
}

func TestDecouplingScanIncompleteFails(t *testing.T) {
	root := makeParityFixture(t, map[string]string{
		"packages/core/src/index.ts": "export const x = 1;\n",
	})
	issues, _ := CheckDecoupling(root)
	if len(issues) == 0 || !strings.Contains(strings.Join(issues, "\n"), "incomplete source set") {
		t.Fatalf("incomplete fixture not reported: %#v", issues)
	}
}

func TestRepositoryDecoupling(t *testing.T) {
	root := findRepoRootForTest(t)
	issues, summary := CheckDecoupling(root)
	if len(issues) != 0 {
		t.Fatalf("repository decoupling issues:\n%s\nsummary=%s", strings.Join(issues, "\n"), summary)
	}
}
