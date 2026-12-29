package main

import (
	"fmt"
	"log"
	"os"
	"time"

	"github.com/egoist/mygo"
)

func startWatchdog() {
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
}

func setupMenu() {
	mygo.App.SetMenu(mygo.NewMenu([]*mygo.MenuItem{
		{Label: "Visuals", Submenu: []*mygo.MenuItem{
			{Label: "Quit", Click: func(*mygo.MenuItem, *mygo.Window) { mygo.App.Quit() }},
		}},
	}))
}
