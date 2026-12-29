// Command typed-bindings demonstrates Wails-style typed Go service bindings:
// ordinary Go structs in ./bindings are registered once with
// Engine.RegisterService, called from TSX via `import { Method } from
// "host:..."`, and mirrored to TypeScript by `mygotsx-bindings`.
//
//	go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts
//	CGO_ENABLED=0 go run ./examples/typed-bindings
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
	tracker := newCleanupTracker()
	demo.RunSource(source, "src/ui.tsx", quickstart.Options{
		Title: "mygo-tsx Typed Bindings",
		Width: 700, Height: 940,
		UseContentSize: true,
		Mount: mygotsx.MountOptions{
			ID:    "typed-bindings",
			Props: map[string]any{"name": "Typed Bindings"},
		},
		OnEngine: func(engine *mygotsx.Engine) error {
			return registerServices(engine, tracker)
		},
	})
}
