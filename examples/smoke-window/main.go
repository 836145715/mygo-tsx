// Command smoke-window is the real-window smoke app for mygo-tsx: it opens a
// real MyGo window and loads TSX built by the Go mygotsx CLI. While an automation
// socket is requested (MYGO_AUTOMATION=...), the app also exposes a small
// "Smoke" menu used by the end-to-end smoke test to trigger host-side Reload,
// Instance.Close and window Close paths.
//
// Build & run:
//
//	go run ./cmd/mygotsx build examples/smoke-window/src/ui.tsx --outfile examples/smoke-window/dist/ui.js
//	CGO_ENABLED=0 go run ./examples/smoke-window
//
// Real-window automation smoke:
//
//	MYGO_TSX_SMOKE_WINDOW=1 go test ./examples/smoke-window -run TestRealWindowSmoke -v
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"sync"
	"time"

	"github.com/egoist/mygo"
	_ "github.com/egoist/mygo/plugins/automation"

	mygotsx "mygotsx"
	"mygotsx/devbridge"
	"mygotsx/examples/internal/demo"
)

const brokenTSX = `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */
import { createNode } from "__mygo_bridge";
export function __mygo_mount( { return 0; }
`

const brokenMountTSX = `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */
import { batchCommit } from "__mygo_bridge";
export function __mygo_mount() { throw new Error("real-window mount boom"); }
export function __mygo_dispatch() {}
`

type timing struct {
	mu              sync.Mutex
	logMu           sync.Mutex
	started         time.Time
	startedAt       string
	log             []string
	uiPath          string
	loadMS          float64
	windowMS        float64
	reloadMS        float64
	reloadErr       string
	brokenErr       string
	brokenMountErr  string
	closeErr        string
	waitErr         string
	postRunCloseMS  float64
	postRunCloseErr string
	closed          bool
	timedOut        bool
	runErr          string
	finalErr        string
}

func errText(err error) string {
	if err == nil {
		return ""
	}
	return err.Error()
}

func (t *timing) event(format string, args ...any) string {
	line := fmt.Sprintf(format, args...)
	t.mu.Lock()
	t.log = append(t.log, line)
	t.mu.Unlock()
	t.logMu.Lock()
	fmt.Fprintf(os.Stderr, "[smoke-window] %s\n", line)
	t.logMu.Unlock()
	return line
}

func (t *timing) writeReport(path string) {
	if path == "" {
		return
	}
	t.mu.Lock()
	rep := map[string]any{
		"startedAt":            t.startedAt,
		"ui":                   t.uiPath,
		"loadMs":               t.loadMS,
		"windowMs":             t.windowMS,
		"eventLog":             append([]string(nil), t.log...),
		"reloadGoodMs":         t.reloadMS,
		"reloadGoodErr":        t.reloadErr,
		"reloadBrokenErr":      t.brokenErr,
		"reloadBrokenMountErr": t.brokenMountErr,
		"instanceCloseErr":     t.closeErr,
		"instanceWaitErr":      t.waitErr,
		"postRunCloseMs":       t.postRunCloseMS,
		"postRunCloseErr":      t.postRunCloseErr,
		"windowClosed":         t.closed,
		"timedOut":             t.timedOut,
		"appRunErr":            t.runErr,
		"finalInstanceErr":     t.finalErr,
	}
	t.mu.Unlock()
	data, err := json.MarshalIndent(rep, "", "  ")
	if err != nil {
		return
	}
	_ = os.WriteFile(path, data, 0o644)
}

func main() {
	start := time.Now()
	tr := &timing{started: start, startedAt: start.Format(time.RFC3339Nano)}
	if d := os.Getenv("MYGO_TSX_SMOKE_TIMEOUT_MS"); d != "" {
		var ms int
		if _, err := fmt.Sscanf(d, "%d", &ms); err == nil && ms > 0 {
			time.AfterFunc(time.Duration(ms)*time.Millisecond, func() {
				if tr.event("watchdog-timeout") != "" {
					tr.mu.Lock()
					tr.timedOut = true
					tr.mu.Unlock()
					mygo.App.Quit()
				}
			})
		}
	} else {
		time.AfterFunc(60*time.Second, func() {
			if tr.event("watchdog-timeout") != "" {
				tr.mu.Lock()
				tr.timedOut = true
				tr.mu.Unlock()
				mygo.App.Quit()
			}
		})
	}

	uiPath, err := demo.FindUI("smoke-window")
	if err != nil {
		log.Fatal(err)
	}
	tr.uiPath = uiPath
	tr.event("ui-path path=%s", uiPath)

	loadStart := time.Now()
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		log.Fatal(err)
	}
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true})
	inst, err := engine.Load(context.Background(), src, mygotsx.MountOptions{ID: "smoke-window"})
	if err != nil {
		log.Fatal(err)
	}
	tr.mu.Lock()
	tr.loadMS = float64(time.Since(loadStart).Microseconds()) / 1000
	tr.mu.Unlock()
	tr.event("instance-loaded id=%s loadMs=%.2f", inst.ID(), tr.loadMS)

	// Optional HMR dev-bridge watcher used by the real-window HMR smoke test
	// (and manual dev runs): watches MYGO_TSX_HMR_MANIFEST and applies events
	// through devbridge.Host (prefer HotUpdate, fall back to Reload).
	hmrCtx, hmrCancel := context.WithCancel(context.Background())
	if hmrManifest := os.Getenv("MYGO_TSX_HMR_MANIFEST"); hmrManifest != "" {
		host := &devbridge.Host{Instance: inst, ReloadTimeout: 5 * time.Second}
		host.OnResult = func(res devbridge.Result) {
			tr.event("hmr-apply generation=%d attempt=%d ok=%t hotUpdated=%t reloaded=%t fallback=%t hotErr=%v err=%v",
				res.Event.Generation, res.Attempt, res.Event.OK, res.HotUpdated, res.Reloaded, res.Fallback, res.HotUpdateErr, res.Err)
		}
		watcher := &devbridge.FileWatcher{
			Path:     hmrManifest,
			Interval: 20 * time.Millisecond,
			OnEvent:  func(ev devbridge.Event) { host.Apply(hmrCtx, ev) },
		}
		go func() {
			_ = watcher.Run(hmrCtx)
		}()
	}

	var win *mygo.Window
	var instMu sync.Mutex
	withInst := func(fn func(*mygotsx.Instance)) {
		instMu.Lock()
		defer instMu.Unlock()
		fn(inst)
	}

	reloadGood := func() {
		startReload := time.Now()
		newSrc, err := mygotsx.FromFile(uiPath)
		if err != nil {
			tr.event("reload-good-error err=%v", err)
			return
		}
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		var rerr error
		withInst(func(in *mygotsx.Instance) { rerr = in.Reload(ctx, newSrc) })
		ms := float64(time.Since(startReload).Microseconds()) / 1000
		tr.mu.Lock()
		tr.reloadMS = ms
		tr.reloadErr = errText(rerr)
		tr.mu.Unlock()
		tr.event("reload-good ms=%.2f err=%v", ms, rerr)
	}
	reloadBroken := func() {
		startReload := time.Now()
		srcBroken := mygotsx.FromBytesNamed("broken.js", []byte(brokenTSX))
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		var rerr error
		withInst(func(in *mygotsx.Instance) { rerr = in.Reload(ctx, srcBroken) })
		tr.mu.Lock()
		tr.brokenErr = errText(rerr)
		tr.mu.Unlock()
		tr.event("reload-broken ms=%.2f err=%v", float64(time.Since(startReload).Microseconds())/1000, rerr)
	}
	reloadFailMount := func() {
		startReload := time.Now()
		srcBrokenMount := mygotsx.FromBytesNamed("broken-mount.js", []byte(brokenMountTSX))
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		var rerr error
		withInst(func(in *mygotsx.Instance) { rerr = in.Reload(ctx, srcBrokenMount) })
		tr.mu.Lock()
		tr.brokenMountErr = errText(rerr)
		tr.mu.Unlock()
		tr.event("reload-broken-mount ms=%.2f err=%v", float64(time.Since(startReload).Microseconds())/1000, rerr)
	}
	closeInstance := func() {
		tr.event("instance-close-start")
		go func() {
			var cerr, werr error
			withInst(func(in *mygotsx.Instance) {
				cerr = in.Close()
				ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
				werr = in.Wait(ctx)
				cancel()
				tr.mu.Lock()
				tr.finalErr = errText(in.Err())
				tr.mu.Unlock()
			})
			tr.mu.Lock()
			tr.closeErr = errText(cerr)
			tr.waitErr = errText(werr)
			tr.mu.Unlock()
			tr.event("instance-closed err=%v wait=%v", cerr, werr)
		}()
	}
	closeWindow := func() {
		tr.event("window-close-request")
		if win != nil {
			win.Close()
		} else {
			mygo.App.Quit()
		}
	}

	menu := mygo.NewMenu([]*mygo.MenuItem{
		{Label: "Smoke", Submenu: []*mygo.MenuItem{
			{Label: "Reload Good", Click: func(*mygo.MenuItem, *mygo.Window) { reloadGood() }},
			{Label: "Reload Broken", Click: func(*mygo.MenuItem, *mygo.Window) { reloadBroken() }},
			{Label: "Reload Fail Mount", Click: func(*mygo.MenuItem, *mygo.Window) { reloadFailMount() }},
			{Label: "Close Instance", Click: func(*mygo.MenuItem, *mygo.Window) { closeInstance() }},
			mygo.Separator(),
			{Label: "Focus Window", Click: func(_ *mygo.MenuItem, w *mygo.Window) {
				if w == nil {
					w = win
				}
				if w != nil {
					w.Focus()
				}
				tr.event("focus-request")
			}},
			{Label: "Close Window", Click: func(*mygo.MenuItem, *mygo.Window) { closeWindow() }},
			{Label: "Quit", Click: func(*mygo.MenuItem, *mygo.Window) { mygo.App.Quit() }},
		}},
	})
	mygo.App.SetMenu(menu)

	mygo.App.WhenReady(func() {
		win = mygo.NewWindow(mygo.WindowOptions{
			Title:          "mygo-tsx Smoke Window",
			Width:          920,
			Height:         700,
			UseContentSize: true,
			Content:        inst.Content(),
		})
		win.OnClosed(func() {
			tr.mu.Lock()
			tr.closed = true
			tr.mu.Unlock()
			tr.event("window-closed")
		})
		tr.mu.Lock()
		tr.windowMS = float64(time.Since(start).Microseconds()) / 1000
		tr.mu.Unlock()
		tr.event("window-created sinceStartMs=%.2f", tr.windowMS)
	})

	if err := mygo.App.Run(); err != nil {
		tr.event("app-run-exit err=%v", err)
		tr.mu.Lock()
		tr.runErr = errText(err)
		tr.mu.Unlock()
	} else {
		tr.event("app-run-exit err=<nil>")
	}

	hmrCancel()

	// When the last window closed, MyGo has already disposed the view and
	// stopped the UI loop. Close is idempotent and does not wait for a frame;
	// the smoke test separately verifies Instance.Close/Done while the window
	// is still alive via the "Close Instance" menu item, and that closing the
	// window directly with a live instance still exits cleanly.
	closeStart := time.Now()
	postRunCloseErr := inst.Close()
	tr.mu.Lock()
	tr.postRunCloseMS = float64(time.Since(closeStart).Microseconds()) / 1000
	tr.postRunCloseErr = errText(postRunCloseErr)
	tr.mu.Unlock()
	tr.event("post-run-close ms=%.2f err=%v", float64(time.Since(closeStart).Microseconds())/1000, postRunCloseErr)

	tr.writeReport(os.Getenv("MYGO_TSX_SMOKE_REPORT"))
}
