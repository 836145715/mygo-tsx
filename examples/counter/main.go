// Command counter is the Phase 1 MVP example: a MyGo native window whose UI
// is written in TSX, compiled to examples/counter/dist/ui.js by @mygo-tsx/cli
// and loaded dynamically in the moejs sandbox.
//
// Build & run:
//
//	npm install
//	npm run build:example
//	go run ./examples/counter
package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"

	"github.com/egoist/mygo"

	mygotsx "mygotsx"
)

func findUI() (string, error) {
	if p := os.Getenv("MYGO_TSX_UI"); p != "" {
		return p, nil
	}
	candidates := []string{
		filepath.Join("examples", "counter", "dist", "ui.js"),
		filepath.Join("dist", "ui.js"),
		filepath.Join("examples", "counter", "dist", "ui.js"),
	}
	if exe, err := os.Executable(); err == nil {
		dir := filepath.Dir(exe)
		candidates = append(candidates,
			filepath.Join(dir, "dist", "ui.js"),
			filepath.Join(dir, "examples", "counter", "dist", "ui.js"),
		)
	}
	for _, c := range candidates {
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			abs, _ := filepath.Abs(c)
			return abs, nil
		}
	}
	return "", fmt.Errorf("dist/ui.js not found; run `npm run build:example` or set MYGO_TSX_UI (searched: %v)", candidates)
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
	inst, err := engine.Load(context.Background(), src, mygotsx.MountOptions{ID: "counter"})
	if err != nil {
		log.Fatal(err)
	}
	defer func() { _ = inst.Close() }()

	mygo.App.WhenReady(func() {
		mygo.NewWindow(mygo.WindowOptions{
			Title:   "mygo-tsx Counter",
			Width:   480,
			Height:  420,
			Content: inst.Content(),
		})
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
