// Command dev-state demonstrates the optional coarse-grained development
// state snapshot/injection contract: explicit host state hooks and a declared
// JS snapshot (defineDevState) survive a Reload when the host calls
// Instance.EnableDevState.
//
//	go run ./examples/dev-state
package main

import (
	"embed"

	mygotsx "mygotsx"
	"mygotsx/examples/internal/demo"
	"mygotsx/quickstart"
)

//go:embed src/*.tsx
var source embed.FS

func main() {
	state := newDevState(source)
	demo.RunSource(source, "src/ui.tsx", quickstart.Options{
		Title: "mygo-tsx Dev State",
		Width: 480, Height: 320,
		Engine: mygotsx.EngineOptions{DevMode: true},
		Mount: mygotsx.MountOptions{
			ID:    "dev-state",
			Props: map[string]any{"note": "example"},
		},
		OnReady: state.install,
	})
}
