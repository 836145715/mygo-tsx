// Command counter is the minimal quickstart example: a MyGo native window
// whose TSX UI is embedded and compiled at startup.
//
//	go run ./examples/counter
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
		Title: "mygo-tsx Counter",
		Width: 480, Height: 420,
		Mount: mygotsx.MountOptions{ID: "counter"},
	})
}
