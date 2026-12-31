// Command mygoui-tsx-gallery is the mygoui Headless parity gallery: it opens
// a real MyGo window and loads the Gallery TSX compiled in process, mirroring
// the 13 mygoui Headless groups and 86 examples in the navigation (all 13
// groups / 86 pages implemented). The UIArc section mirrors 12 groups / 121
// components and the pinned Foundations page keeps the 5 base components
// (Badge, Separator, Kbd, Spinner, Button).
//
// Run:
//
//	go run ./examples/mygoui-tsx-gallery
//
// By default src/ui.tsx is compiled at startup as a low-memory single-file
// bundle with the workspace mygoui-tsx package and source files are watched
// for full reloads; set MYGO_TSX_GALLERY_HMR=1 to opt into the per-module HMR
// registry (incremental updates, higher JavaScript/bytecode memory).
// MYGO_TSX_GALLERY_SRC overrides the source dir, MYGO_TSX_GALLERY_WATCH=0
// disables auto-watch, and MYGO_TSX_UI or MYGO_TSX_GALLERY_UI loads a prebuilt
// artifact instead.
//
// Headless tests: CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -v
// Real-window opt-in smoke: MYGO_TSX_GALLERY_WINDOW=1 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -v
package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"runtime/debug"
	"strings"
	"time"

	"github.com/egoist/mygo"
	_ "github.com/egoist/mygo/plugins/automation"

	"mygotsx/internal/gallerydev"
)

func envEnabled(name string) bool {
	switch strings.ToLower(strings.TrimSpace(os.Getenv(name))) {
	case "1", "true", "on", "yes":
		return true
	default:
		return false
	}
}

func main() {
	if os.Getenv("GOGC") == "" {
		// Keep the Go heap close to its live set; the gallery is idle most of
		// the time and the default GOGC=100 headroom is the main RSS driver.
		debug.SetGCPercent(50)
	}
	if d := os.Getenv("MYGO_TSX_GALLERY_TIMEOUT_MS"); d != "" {
		var ms int
		if _, err := fmt.Sscanf(d, "%d", &ms); err == nil && ms > 0 {
			time.AfterFunc(time.Duration(ms)*time.Millisecond, func() {
				log.Printf("gallery watchdog timeout after %dms", ms)
				mygo.App.Quit()
			})
		}
	}

	ctx := context.Background()
	opts := gallerydev.Options{
		ID:      "mygoui-tsx-gallery",
		Watch:   gallerydev.WatchEnabled(),
		Legacy:  !envEnabled("MYGO_TSX_GALLERY_HMR"),
		Logf:    log.Printf,
		OnError: func(err error) { log.Printf("gallery: %v", err) },
		OnUpdate: func(gallerydev.UpdateResult) {
			debug.FreeOSMemory()
		},
	}
	var dev *gallerydev.Dev
	var err error
	if prebuilt := gallerydev.PrebuiltPath(); prebuilt != "" {
		dev, err = gallerydev.OpenPrebuilt(ctx, prebuilt, opts)
	} else {
		dev, err = gallerydev.OpenSource(ctx, opts)
	}
	if err != nil {
		log.Fatal(err)
	}
	debug.FreeOSMemory()
	debug.FreeOSMemory()
	defer func() { _ = dev.Close() }()
	inst := dev.Instance()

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
			Title:           "MyGo UI · Gallery",
			Width:           1440,
			Height:          900,
			MinWidth:        720,
			MinHeight:       560,
			TitleBarStyle:   mygo.TitleBarHiddenInset,
			TitleBarHeight:  52,
			BackgroundColor: "light-dark(#ffffff, #141414)",
			StateKey:        "mygoui-gallery",
			Content:         inst.Content(),
		})
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
