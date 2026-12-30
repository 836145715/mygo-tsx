// Command mygoui-tsx-gallery is the mygoui Headless parity gallery: it opens
// a real MyGo window and loads TSX built by the Go mygotsx CLI, mirroring the 13
// mygoui Headless groups and 86 examples in the navigation (all 13 groups /
// 86 pages implemented). The UIArc section mirrors 12 groups / 121 components
// and the pinned Foundations page keeps the 5 base components (Badge,
// Separator, Kbd, Spinner, Button).
//
// Build & run:
//
//	go run ./cmd/mygotsx build examples/mygoui-tsx-gallery/src/ui.tsx --outfile examples/mygoui-tsx-gallery/dist/ui.js
//	CGO_ENABLED=0 go run ./examples/mygoui-tsx-gallery
//
// Headless tests: CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -v
// Real-window opt-in smoke: MYGO_TSX_GALLERY_WINDOW=1 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -v
package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"time"

	"github.com/egoist/mygo"
	_ "github.com/egoist/mygo/plugins/automation"

	mygotsx "mygotsx"
	"mygotsx/examples/internal/demo"
)

func main() {
	if d := os.Getenv("MYGO_TSX_GALLERY_TIMEOUT_MS"); d != "" {
		var ms int
		if _, err := fmt.Sscanf(d, "%d", &ms); err == nil && ms > 0 {
			time.AfterFunc(time.Duration(ms)*time.Millisecond, func() {
				log.Printf("gallery watchdog timeout after %dms", ms)
				mygo.App.Quit()
			})
		}
	} else {
		time.AfterFunc(60*time.Second, func() {
			log.Printf("gallery watchdog timeout after 60s")
			mygo.App.Quit()
		})
	}

	uiPath, err := demo.FindUI("mygoui-tsx-gallery")
	if err != nil {
		log.Fatal(err)
	}
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		log.Fatal(err)
	}
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{})
	inst, err := engine.Load(context.Background(), src, mygotsx.MountOptions{ID: "mygoui-tsx-gallery"})
	if err != nil {
		log.Fatal(err)
	}
	defer func() { _ = inst.Close() }()

	var win *mygo.Window
	menuItems := []*mygo.MenuItem{
		{Label: "Quit", Click: func(*mygo.MenuItem, *mygo.Window) { mygo.App.Quit() }},
	}
	if os.Getenv("MYGO_TSX_GALLERY_WINDOW_RESIZE") == "1" {
		resize := func(width, height int) func(*mygo.MenuItem, *mygo.Window) {
			return func(_ *mygo.MenuItem, w *mygo.Window) {
				if w == nil {
					w = win
				}
				if w != nil {
					w.SetContentSize(width, height)
				}
			}
		}
		menuItems = append(menuItems,
			&mygo.MenuItem{Label: "Resize compact", Click: resize(640, 480)},
			&mygo.MenuItem{Label: "Resize desktop", Click: resize(1040, 720)},
		)
	}
	mygo.App.SetMenu(mygo.NewMenu([]*mygo.MenuItem{
		{Label: "Gallery", Submenu: menuItems},
	}))

	mygo.App.WhenReady(func() {
		win = mygo.NewWindow(mygo.WindowOptions{
			Title:          "mygoui-tsx Gallery",
			Width:          920,
			Height:         700,
			MinWidth:       360,
			MinHeight:      480,
			UseContentSize: true,
			Content:        inst.Content(),
		})
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
