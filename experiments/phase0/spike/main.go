// Command spike is a headless Phase 0 smoke program used to prove that the
// MyGo + moejs dependency boundary builds with CGO_ENABLED=0.
package main

import (
	"fmt"
	"os"

	"github.com/MoeForge/moejs"
	"github.com/egoist/mygo"
	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// A window-level native view is ui.View(builder) (*ui.Content), which is the
// only concrete mygo.Content implementation external code can use.
var _ mygo.Content = ui.View(func() { ui.Text("window content") })

func main() {
	mod, err := moejs.Compile("spike.js", `export function hello(name) { return "hello " + name; }`)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	hook, err := mod.Hook("hello")
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	rt := moejs.NewRuntime(moejs.Options{})
	if err := rt.Load(mod); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	res, err := rt.Call(hook, moejs.String("phase0"))
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}

	text := ui.NewSignal(res.String())
	tt := ui.NewTester(func() {
		ui.Column().Style(s.Padding(12), s.Gap(8)).Children(func() {
			ui.Text(text).Label("hello")
			ui.Button("Ping").OnClick(func() { text.Set("pong") })
		})
	}, 240, 120)
	defer tt.Close()
	if err := tt.Click("Ping"); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	if !tt.HasExactText("pong") {
		fmt.Fprintln(os.Stderr, "UI did not update")
		os.Exit(1)
	}
	fmt.Println("phase0 spike ok")
}
