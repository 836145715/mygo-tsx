// Command typed-bindings demonstrates Wails-style typed Go service bindings:
// ordinary Go structs in ./bindings are registered once with
// Engine.RegisterService, called from TSX via `import { Method } from
// "host:..."`, and mirrored to TypeScript by `mygotsx-bindings`.
//
// Build & run:
//
//	npm run build:typed-bindings
//	go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts
//	CGO_ENABLED=0 go run ./examples/typed-bindings
package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"sync"

	"github.com/egoist/mygo"

	mygotsx "mygotsx"
	"mygotsx/examples/typed-bindings/bindings"
)

// cleanupTracker records per-Session service cleanup callbacks so the host
// (and headless tests) can observe Close/OnCleanup on Reload and Close.
type cleanupTracker struct {
	mu    sync.Mutex
	byKey map[string]int
}

func newCleanupTracker() *cleanupTracker {
	return &cleanupTracker{byKey: make(map[string]int)}
}

func (t *cleanupTracker) record(kind, id string) {
	t.mu.Lock()
	t.byKey[kind+":"+id]++
	t.mu.Unlock()
}

func (t *cleanupTracker) count(kind, id string) int {
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.byKey[kind+":"+id]
}

// registerServices wires the typed services for every Session. The factory is
// called once per Instance/Reload; Calculator cleans up through Close() while
// Store uses HostSession.OnCleanup directly.
func registerServices(engine *mygotsx.Engine, tracker *cleanupTracker) error {
	if err := engine.RegisterService("host:calculator", func(sess mygotsx.HostSession) any {
		id := sess.ID()
		return bindings.NewCalculatorWithHooks(
			func() { tracker.record("calculator", id) },
			func() { tracker.record("cancel", id) },
		)
	}); err != nil {
		return err
	}
	if err := engine.RegisterService("host:store", func(sess mygotsx.HostSession) any {
		id := sess.ID()
		sess.OnCleanup(func() { tracker.record("store", id) })
		return bindings.NewStore(id)
	}); err != nil {
		return err
	}
	return nil
}

func findUI() (string, error) {
	if p := os.Getenv("MYGO_TSX_UI"); p != "" {
		return p, nil
	}
	candidates := []string{
		filepath.Join("examples", "typed-bindings", "dist", "ui.js"),
		filepath.Join("dist", "ui.js"),
	}
	if exe, err := os.Executable(); err == nil {
		dir := filepath.Dir(exe)
		candidates = append(candidates,
			filepath.Join(dir, "dist", "ui.js"),
			filepath.Join(dir, "examples", "typed-bindings", "dist", "ui.js"),
		)
	}
	for _, c := range candidates {
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			abs, _ := filepath.Abs(c)
			return abs, nil
		}
	}
	return "", fmt.Errorf("dist/ui.js not found; run `npm run build:typed-bindings` or set MYGO_TSX_UI")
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
	tracker := newCleanupTracker()
	if err := registerServices(engine, tracker); err != nil {
		log.Fatal(err)
	}
	inst, err := engine.Load(context.Background(), src, mygotsx.MountOptions{
		ID:    "typed-bindings",
		Props: map[string]any{"name": "Typed Bindings"},
	})
	if err != nil {
		log.Fatal(err)
	}
	defer func() { _ = inst.Close() }()

	mygo.App.WhenReady(func() {
		mygo.NewWindow(mygo.WindowOptions{
			Title:          "mygo-tsx Typed Bindings",
			Width:          700,
			Height:         940,
			UseContentSize: true,
			Content:        inst.Content(),
		})
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
