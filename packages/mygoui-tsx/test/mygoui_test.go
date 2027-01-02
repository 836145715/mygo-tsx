package mygouitest

import (
	"path/filepath"
	"testing"

	"mygotsx/internal/corebuild"
)

func TestMygouiSuites(t *testing.T) {
	root, err := corebuild.FindRoot(".")
	if err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"theme.test.mjs", "components.test.mjs", "icons.test.mjs", "feedback.test.mjs", "feedback-display.test.mjs", "text-motion.test.mjs", "compositions.test.mjs", "collections.test.mjs", "pickers.test.mjs", "workspace.test.mjs", "charts.test.mjs", "parity_collections.test.mjs", "parity_charts.test.mjs", "viewers.test.mjs", "viewers-syntax.test.mjs", "controls-form-parity.test.mjs"} {
		name := name
		t.Run(name, func(t *testing.T) {
			err := corebuild.RunTest(root, corebuild.TestOptions{
				Entry:       filepath.Join("packages", "mygoui-tsx", "test", name),
				ResolveCore: true,
				Log:         func(line string) { t.Log(line) },
			})
			if err != nil {
				t.Fatal(err)
			}
		})
	}
}
