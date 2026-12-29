// Command workbench is the Phase 2 demo workbench: a real MyGo native window
// whose TSX UI combines Sidebar, Tabs, List, Dialog and a custom Go widget.
//
//	go run ./examples/workbench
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
	demo.RunSource(source, "src/ui.tsx", quickstart.Options{
		Title: "mygo-tsx Workbench",
		Width: 860, Height: 560,
		Mount:    mygotsx.MountOptions{ID: "workbench"},
		OnEngine: registerStatusBadge,
	})
}
