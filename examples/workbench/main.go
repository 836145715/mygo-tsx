// Command workbench is the Phase 2 demo workbench: a real MyGo native window
// whose UI is written in TSX and combines Sidebar, Tabs, List, Dialog and a
// custom Go widget. Build and run:
//
//	npm run build:workbench
//	go run ./examples/workbench
package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"

	"github.com/egoist/mygo"
	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func registerStatusBadge(engine *mygotsx.Engine) error {
	return engine.RegisterWidget("StatusBadge", func(ctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
		text := ctx.PropSignal("text")
		return func() mygotsx.Element {
			return ui.Badge(func() string {
				v, _ := text.Get().(string)
				if v == "" {
					return "status"
				}
				return v
			})
		}, nil
	})
}

func findUI() (string, error) {
	if p := os.Getenv("MYGO_TSX_UI"); p != "" {
		return p, nil
	}
	candidates := []string{
		filepath.Join("examples", "workbench", "dist", "ui.js"),
		filepath.Join("dist", "ui.js"),
	}
	if exe, err := os.Executable(); err == nil {
		dir := filepath.Dir(exe)
		candidates = append(candidates,
			filepath.Join(dir, "dist", "ui.js"),
			filepath.Join(dir, "examples", "workbench", "dist", "ui.js"),
		)
	}
	for _, c := range candidates {
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			abs, _ := filepath.Abs(c)
			return abs, nil
		}
	}
	return "", fmt.Errorf("dist/ui.js not found; run `npm run build:workbench` or set MYGO_TSX_UI")
}

func main() {
	uiPath, err := findUI()
	if err != nil {
		log.Fatal(err)
	}
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		log.Fatal(err)
	}
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{})
	if err := registerStatusBadge(engine); err != nil {
		log.Fatal(err)
	}
	inst, err := engine.Load(context.Background(), src, mygotsx.MountOptions{ID: "workbench"})
	if err != nil {
		log.Fatal(err)
	}
	defer func() { _ = inst.Close() }()

	mygo.App.WhenReady(func() {
		mygo.NewWindow(mygo.WindowOptions{
			Title:   "mygo-tsx Workbench",
			Width:   860,
			Height:  560,
			Content: inst.Content(),
		})
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
