// Command visuals is the Phase 3 visual enhancements example: declarative
// animation (enter/exit/animate/matchId), Svg, offscreen-cached Canvas and
// controlled ShaderBox presets in a real MyGo window.
//
// Build & run:
//
//	npm run build:visuals
//	CGO_ENABLED=0 go run ./examples/visuals
//
// Real-window automation smoke (opt-in):
//
//	MYGO_TSX_VISUALS_WINDOW=1 go test ./examples/visuals -run TestRealWindowVisuals -v
package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"time"

	"github.com/egoist/mygo"
	_ "github.com/egoist/mygo/plugins/automation"

	mygotsx "mygotsx"
)

func findUI() (string, error) {
	if p := os.Getenv("MYGO_TSX_UI"); p != "" {
		return p, nil
	}
	candidates := []string{
		filepath.Join("examples", "visuals", "dist", "ui.js"),
		filepath.Join("dist", "ui.js"),
	}
	if exe, err := os.Executable(); err == nil {
		dir := filepath.Dir(exe)
		candidates = append(candidates,
			filepath.Join(dir, "dist", "ui.js"),
			filepath.Join(dir, "examples", "visuals", "dist", "ui.js"),
		)
	}
	for _, c := range candidates {
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			abs, _ := filepath.Abs(c)
			return abs, nil
		}
	}
	return "", fmt.Errorf("dist/ui.js not found; run `npm run build:visuals` or set MYGO_TSX_UI")
}

func main() {
	if d := os.Getenv("MYGO_TSX_VISUALS_TIMEOUT_MS"); d != "" {
		var ms int
		if _, err := fmt.Sscanf(d, "%d", &ms); err == nil && ms > 0 {
			time.AfterFunc(time.Duration(ms)*time.Millisecond, func() {
				log.Printf("visuals watchdog timeout after %dms", ms)
				mygo.App.Quit()
			})
		}
	} else {
		time.AfterFunc(60*time.Second, func() {
			log.Printf("visuals watchdog timeout after 60s")
			mygo.App.Quit()
		})
	}

	uiPath, err := findUI()
	if err != nil {
		log.Fatal(err)
	}
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		log.Fatal(err)
	}
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{})
	inst, err := engine.Load(context.Background(), src, mygotsx.MountOptions{ID: "visuals"})
	if err != nil {
		log.Fatal(err)
	}
	defer func() { _ = inst.Close() }()

	mygo.App.SetMenu(mygo.NewMenu([]*mygo.MenuItem{
		{Label: "Visuals", Submenu: []*mygo.MenuItem{
			{Label: "Quit", Click: func(*mygo.MenuItem, *mygo.Window) { mygo.App.Quit() }},
		}},
	}))

	mygo.App.WhenReady(func() {
		mygo.NewWindow(mygo.WindowOptions{
			Title:          "mygo-tsx Visuals",
			Width:          860,
			Height:         620,
			UseContentSize: true,
			Content:        inst.Content(),
		})
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
