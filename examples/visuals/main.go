// Command visuals is the visual enhancements example: declarative animation
// (enter/exit/animate/matchId), Svg, offscreen-cached Canvas and controlled
// ShaderBox presets in a real MyGo window.
//
// Real-window automation smoke (opt-in):
//
//	MYGO_TSX_VISUALS_WINDOW=1 go test ./examples/visuals -run TestRealWindowVisuals -v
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
	startWatchdog()
	demo.RunSource(source, "src/ui.tsx", quickstart.Options{
		Title: "mygo-tsx Visuals",
		Width: 860, Height: 620,
		UseContentSize: true,
		Mount:          mygotsx.MountOptions{ID: "visuals"},
		OnReady:        func(*mygotsx.Instance) { setupMenu() },
	})
}
