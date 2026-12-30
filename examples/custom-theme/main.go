// Command custom-theme demonstrates a self-contained third-party theme and
// motion library built only on @mygo-tsx/core (no dependency on mygoui-tsx):
// custom token context, ThemeProvider/ThemeScope, styled components,
// Context values and declarative custom spring/duration animations.
//
//	go run ./examples/custom-theme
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
		Title: "mygo-tsx custom theme",
		Width: 780, Height: 720,
		Mount: mygotsx.MountOptions{ID: "custom-theme"},
	})
}
