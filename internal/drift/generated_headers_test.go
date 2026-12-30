package drift

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// generatedHeaderFiles lists every committed generator output that carries a
// "Code generated ... DO NOT EDIT" banner. runtime/*_virtual.js are esbuild
// bundles without a banner; core-virtual/build-core -check compares them
// byte-for-byte instead.
var generatedHeaderFiles = []string{
	"adapter/mygo/style_generated.go",
	"adapter/mygo/style_generated_test.go",
	"adapter/mygo/props_generated.go",
	"adapter/mygo/props_generated_test.go",
	"adapter/mygo/events_generated.go",
	"adapter/mygo/events_generated_test.go",
	"adapter/mygo/aria_generated.go",
	"adapter/mygo/aria_generated_test.go",
	"reconciler/bridge_contract.generated.go",
	"reconciler/bridge_contract.generated_test.go",
	"packages/core/src/bridge.d.ts",
	"packages/core/src/style.generated.d.ts",
	"packages/core/src/props.generated.d.ts",
	"packages/core/src/events.generated.d.ts",
	"packages/core/src/aria.generated.d.ts",
	"packages/core/test/bridge-stub.generated.mjs",
	"packages/mygoui-tsx/src/uiarc/index.ts",
	"packages/mygoui-tsx/src/headless/index.ts",
	"packages/mygoui-tsx/src/blocks/index.ts",
	"packages/mygoui-tsx/src/screens/index.ts",
	"packages/mygoui-tsx/index.d.ts",
	"packages/mygoui-tsx/src/uiarc/icons.generated.ts",
	"examples/mygoui-tsx-gallery/src/catalog.ts",
	"examples/mygoui-tsx-gallery/src/pages/controls/index.ts",
	"examples/mygoui-tsx-gallery/src/pages/uiarc/index.ts",
	"examples/mygoui-tsx-gallery/src/pages/blocks/index.ts",
	"examples/mygoui-tsx-gallery/src/pages/screens/index.ts",
	"examples/typed-bindings/src/host-bindings.d.ts",
}

func TestGeneratedFilesHaveDoNotEditHeader(t *testing.T) {
	root := findRepositoryRoot(t)
	for _, rel := range generatedHeaderFiles {
		path := filepath.Join(root, filepath.FromSlash(rel))
		data, err := os.ReadFile(path)
		if err != nil {
			t.Errorf("%s: %v", rel, err)
			continue
		}
		firstLine := strings.TrimSuffix(strings.SplitN(string(data), "\n", 2)[0], "\r")
		if !strings.Contains(firstLine, "Code generated") || !strings.Contains(firstLine, "DO NOT EDIT") {
			t.Errorf("%s: first line must be a Code generated ... DO NOT EDIT header, got %q", rel, firstLine)
		}
	}
}

func TestCoreVirtualModulesExist(t *testing.T) {
	root := findRepositoryRoot(t)
	for _, rel := range []string{"runtime/core_virtual.js", "runtime/jsx_runtime_virtual.js"} {
		path := filepath.Join(root, filepath.FromSlash(rel))
		data, err := os.ReadFile(path)
		if err != nil {
			t.Errorf("%s: %v", rel, err)
			continue
		}
		if len(data) == 0 {
			t.Errorf("%s is empty", rel)
		}
	}
}
