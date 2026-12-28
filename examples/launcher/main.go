// Command launcher is a minimal but real launcher / plugin host dogfooding
// example: one Go host loads the same TSX plugin artifact into two isolated
// Instances ("commands" and "files"), injects per-Session host capabilities
// with Engine.RegisterModule, streams status data directly to a custom
// RegisterWidget via Engine.NewStream, and supports Reload through the host
// menu (or Instance.Reload from Go).
//
// Build & run:
//
//	npm run build:launcher
//	CGO_ENABLED=0 go run ./examples/launcher
//
// Real-window automation smoke (opt-in):
//
//	MYGO_TSX_LAUNCHER_WINDOW=1 go test ./examples/launcher -run TestRealWindow -v
package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/egoist/mygo"
	_ "github.com/egoist/mygo/plugins/automation"
	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

type launcherItem struct {
	Key    string
	Text   string
	Detail string
	Path   string
	Kind   string
}

type launcherHost struct {
	mu              sync.Mutex
	items           map[string][]launcherItem
	streams         map[string]*mygotsx.Stream
	opens           map[string]int
	cleanups        map[string]int
	widgetDisposals int
	widgetSubs      int
}

func newLauncherHost() *launcherHost {
	return &launcherHost{
		items: map[string][]launcherItem{
			"commands": {
				{Key: "open-docs", Text: "Open documentation", Detail: "Requirements, architecture and roadmap docs", Path: "docs/01-requirements.md", Kind: "command"},
				{Key: "open-readme", Text: "Open README", Detail: "Project overview and usage", Path: "README.md", Kind: "command"},
				{Key: "build-examples", Text: "Build TSX examples", Detail: "Run npm run build:examples", Path: "package.json", Kind: "command"},
				{Key: "reload-plugin", Text: "Reload launcher plugin", Detail: "Rebuild Session from dist/ui.js", Path: "examples/launcher/dist/ui.js", Kind: "command"},
				{Key: "inspect-ci", Text: "Inspect CI workflow", Detail: "Windows + macOS GitHub Actions", Path: ".github/workflows/ci.yml", Kind: "command"},
			},
			"files": {
				{Key: "ui-tsx", Text: "src/ui.tsx", Detail: "Launcher TSX plugin source", Path: "examples/launcher/src/ui.tsx", Kind: "file"},
				{Key: "main-go", Text: "main.go", Detail: "Launcher Go host and registrations", Path: "examples/launcher/main.go", Kind: "file"},
				{Key: "host-dts", Text: "src/host-launcher.d.ts", Detail: "Host module contract for RegisterModule", Path: "examples/launcher/src/host-launcher.d.ts", Kind: "file"},
				{Key: "launcher-readme", Text: "README.md", Detail: "Launcher example usage", Path: "examples/launcher/README.md", Kind: "file"},
				{Key: "ci-yml", Text: "ci.yml", Detail: "GitHub Actions workflow", Path: ".github/workflows/ci.yml", Kind: "file"},
				{Key: "launcher-test", Text: "launcher_test.go", Detail: "Headless launcher interactions", Path: "examples/launcher/launcher_test.go", Kind: "file"},
			},
		},
		streams:  map[string]*mygotsx.Stream{},
		opens:    map[string]int{},
		cleanups: map[string]int{},
	}
}

func (h *launcherHost) itemsFor(plugin string) []launcherItem {
	h.mu.Lock()
	defer h.mu.Unlock()
	items := h.items[plugin]
	out := make([]launcherItem, len(items))
	copy(out, items)
	return out
}

func (h *launcherHost) newStream(engine *mygotsx.Engine, plugin string) *mygotsx.Stream {
	s := engine.NewStream()
	h.mu.Lock()
	h.streams[plugin] = s
	h.mu.Unlock()
	return s
}

func (h *launcherHost) stream(plugin string) *mygotsx.Stream {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.streams[plugin]
}

func (h *launcherHost) recordCleanup(plugin string) {
	h.mu.Lock()
	h.cleanups[plugin]++
	h.mu.Unlock()
}

func (h *launcherHost) recordWidgetDispose() {
	h.mu.Lock()
	h.widgetDisposals++
	h.mu.Unlock()
}

func (h *launcherHost) cleanupCount(plugin string) int {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.cleanups[plugin]
}

func (h *launcherHost) openCount(plugin string) int {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.opens[plugin]
}

func (h *launcherHost) widgetDisposeCount() int {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.widgetDisposals
}

// registerWidgets registers the custom native StatusFeed widget. It binds a
// reactive label prop and subscribes to an Engine-owned data-plane stream by
// integer streamId; Go pushes bytes straight to the widget's UI-thread signal
// without crossing moejs.
func registerWidgets(engine *mygotsx.Engine, host *launcherHost) error {
	return engine.RegisterWidget("StatusFeed", func(ctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
		label := ctx.PropSignal("label")
		count := ui.NewSignal(0)
		last := ui.NewSignal("idle")
		streamID := uint32(ctx.PropInt("streamId"))
		subscribed := ctx.SubscribeStream(streamID, func(data []byte) {
			count.Update(func(n int) int { return n + 1 })
			last.Set(string(data))
		})
		ctx.OnDispose(func() { host.recordWidgetDispose() })
		return func() mygotsx.Element {
			if !subscribed {
				return ui.Text("status:no-stream")
			}
			return ui.Text(func() string {
				l, _ := label.Get().(string)
				if l == "" {
					l = "status"
				}
				return fmt.Sprintf("%s [%d] %s", l, count.Get(), last.Get())
			})
		}, nil
	})
}

func stringArg(args []any, idx int, fn, name string) (string, error) {
	if idx >= len(args) {
		return "", fmt.Errorf("%s: missing argument %s", fn, name)
	}
	s, ok := args[idx].(string)
	if !ok {
		return "", fmt.Errorf("%s: %s must be a string", fn, name)
	}
	return s, nil
}

// registerHostModule injects the "host:launcher" module. The factory receives
// the per-Session HostSession, so each Instance (plugin id) gets its own item
// catalog, open counter and OnCleanup hook while sharing the Engine.
func registerHostModule(engine *mygotsx.Engine, host *launcherHost) error {
	return engine.RegisterModule("host:launcher", func(sess mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
		plugin := sess.ID()
		sess.OnCleanup(func() { host.recordCleanup(plugin) })
		return map[string]mygotsx.HostFunc{
			"listItems": func(args []any) (any, error) {
				items := host.itemsFor(plugin)
				out := make([]map[string]any, len(items))
				for i, it := range items {
					out[i] = map[string]any{
						"key": it.Key, "text": it.Text, "detail": it.Detail, "path": it.Path, "kind": it.Kind,
					}
				}
				return out, nil
			},
			"openPath": func(args []any) (any, error) {
				key, err := stringArg(args, 0, "openPath", "key")
				if err != nil {
					return nil, err
				}
				path, err := stringArg(args, 1, "openPath", "path")
				if err != nil {
					return nil, err
				}
				if strings.TrimSpace(path) == "" {
					return nil, fmt.Errorf("openPath: path is empty")
				}
				host.mu.Lock()
				host.opens[plugin]++
				seq := host.opens[plugin]
				host.mu.Unlock()
				message := fmt.Sprintf("opened %s (%s #%d)", path, plugin, seq)
				// The host function also pushes a status event into this
				// plugin's data-plane stream; StatusFeed sees it via Go
				// without another JS round trip.
				if s := host.stream(plugin); s != nil {
					s.PushString("open:" + key)
				}
				return map[string]any{
					"ok": true, "message": message, "seq": seq, "plugin": plugin,
				}, nil
			},
		}, nil
	})
}

type loadedPlugin struct {
	id       string
	title    string
	instance *mygotsx.Instance
	stream   *mygotsx.Stream
}

var launcherPlugins = []struct {
	id    string
	title string
}{
	{id: "commands", title: "Commands"},
	{id: "files", title: "Files"},
}

func loadLauncherPlugins(engine *mygotsx.Engine, host *launcherHost, src mygotsx.ModuleSource) ([]*loadedPlugin, error) {
	for _, p := range launcherPlugins {
		host.newStream(engine, p.id)
	}
	out := make([]*loadedPlugin, 0, len(launcherPlugins))
	for _, p := range launcherPlugins {
		s := host.stream(p.id)
		inst, err := engine.Load(context.Background(), src, mygotsx.MountOptions{
			ID: p.id,
			Props: map[string]any{
				"plugin":   p.id,
				"title":    p.title,
				"streamId": float64(s.ID()),
			},
		})
		if err != nil {
			for _, l := range out {
				_ = l.instance.Close()
			}
			return nil, fmt.Errorf("load %s: %w", p.id, err)
		}
		out = append(out, &loadedPlugin{id: p.id, title: p.title, instance: inst, stream: s})
	}
	return out, nil
}

func findUI() (string, error) {
	if p := os.Getenv("MYGO_TSX_UI"); p != "" {
		return p, nil
	}
	candidates := []string{
		filepath.Join("examples", "launcher", "dist", "ui.js"),
		filepath.Join("dist", "ui.js"),
	}
	if exe, err := os.Executable(); err == nil {
		dir := filepath.Dir(exe)
		candidates = append(candidates,
			filepath.Join(dir, "dist", "ui.js"),
			filepath.Join(dir, "examples", "launcher", "dist", "ui.js"),
		)
	}
	for _, c := range candidates {
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			abs, _ := filepath.Abs(c)
			return abs, nil
		}
	}
	return "", fmt.Errorf("dist/ui.js not found; run `npm run build:launcher` or set MYGO_TSX_UI")
}

func main() {
	if d := os.Getenv("MYGO_TSX_LAUNCHER_TIMEOUT_MS"); d != "" {
		var ms int
		if _, err := fmt.Sscanf(d, "%d", &ms); err == nil && ms > 0 {
			time.AfterFunc(time.Duration(ms)*time.Millisecond, func() {
				log.Printf("launcher watchdog timeout after %dms", ms)
				mygo.App.Quit()
			})
		}
	} else {
		time.AfterFunc(60*time.Second, func() {
			log.Printf("launcher watchdog timeout after 60s")
			mygo.App.Quit()
		})
	}

	uiPath, err := findUI()
	if err != nil {
		log.Fatal(err)
	}
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{})
	host := newLauncherHost()
	if err := registerWidgets(engine, host); err != nil {
		log.Fatal(err)
	}
	if err := registerHostModule(engine, host); err != nil {
		log.Fatal(err)
	}
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		log.Fatal(err)
	}
	plugins, err := loadLauncherPlugins(engine, host, src)
	if err != nil {
		log.Fatal(err)
	}
	defer func() {
		for _, p := range plugins {
			_ = p.instance.Close()
		}
		for _, p := range plugins {
			p.stream.Close()
		}
	}()

	stopTicker := make(chan struct{})
	go func() {
		t := time.NewTicker(800 * time.Millisecond)
		defer t.Stop()
		n := 0
		for {
			select {
			case <-stopTicker:
				return
			case <-t.C:
				n++
				payload := fmt.Sprintf("tick-%d", n)
				for _, p := range plugins {
					p.stream.PushString(payload)
				}
			}
		}
	}()

	reload := func(pluginID string) {
		var inst *mygotsx.Instance
		for _, p := range plugins {
			if p.id == pluginID {
				inst = p.instance
			}
		}
		if inst == nil {
			return
		}
		start := time.Now()
		newSrc, err := mygotsx.FromFile(uiPath)
		if err != nil {
			log.Printf("reload %s: %v", pluginID, err)
			return
		}
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := inst.Reload(ctx, newSrc); err != nil {
			log.Printf("reload %s: %v", pluginID, err)
			return
		}
		log.Printf("reload %s ok in %.2fms", pluginID, float64(time.Since(start).Microseconds())/1000)
	}

	mygo.App.SetMenu(mygo.NewMenu([]*mygo.MenuItem{
		{Label: "Launcher", Submenu: []*mygo.MenuItem{
			{Label: "Reload Commands", Click: func(*mygo.MenuItem, *mygo.Window) { reload("commands") }},
			{Label: "Reload Files", Click: func(*mygo.MenuItem, *mygo.Window) { reload("files") }},
			mygo.Separator(),
			{Label: "Focus Window", Click: func(_ *mygo.MenuItem, w *mygo.Window) {
				if w != nil {
					w.Focus()
				}
			}},
			{Label: "Quit", Click: func(*mygo.MenuItem, *mygo.Window) { mygo.App.Quit() }},
		}},
	}))

	mygo.App.WhenReady(func() {
		mygo.NewWindow(mygo.WindowOptions{
			Title:          "mygo-tsx Launcher",
			Width:          1120,
			Height:         680,
			UseContentSize: true,
			Content: ui.View(func() {
				ui.Row().Children(func() {
					for _, p := range plugins {
						p.instance.Render()
					}
				})
			}),
		})
	})
	err = mygo.App.Run()
	close(stopTicker)
	for _, p := range plugins {
		_ = p.instance.Close()
	}
	if err != nil {
		log.Fatal(err)
	}
}
