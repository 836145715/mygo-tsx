// Command custom-widget demonstrates a custom native widget and the Stream
// data plane: Go payloads go straight to the widget's UI-thread signal without
// crossing moejs.
//
//	go run ./examples/custom-widget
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
	var stream *mygotsx.Stream
	stop := func() {}
	demo.RunSource(source, "src/ui.tsx", quickstart.Options{
		Title: "mygo-tsx custom widget",
		Width: 720, Height: 480,
		Mount: mygotsx.MountOptions{ID: "custom-widget"},
		OnEngine: func(engine *mygotsx.Engine) error {
			if err := registerWidgets(engine); err != nil {
				return err
			}
			stream = engine.NewStream()
			stop = startStreamTicker(stream)
			return nil
		},
		MountProps: func(*mygotsx.Engine) map[string]any {
			return map[string]any{"streamId": float64(stream.ID()), "hasTerminal": true}
		},
		OnClose: stop,
	})
}
