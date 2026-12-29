// Command dev-state demonstrates the optional coarse-grained development
// state snapshot/injection contract: explicit host state hooks and a declared
// JS snapshot (defineDevState) survive a Reload when the host calls
// Instance.EnableDevState.
//
// Build & run:
//
//	npm install
//	node packages/cli/bin/mygo-tsx.mjs build examples/dev-state/src/ui.tsx --outfile examples/dev-state/dist/ui.js
//	go run ./examples/dev-state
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
)

type hostState struct {
	mu    sync.Mutex
	value map[string]any
}

func findUI() (string, error) {
	if p := os.Getenv("MYGO_TSX_UI"); p != "" {
		return p, nil
	}
	candidates := []string{
		filepath.Join("examples", "dev-state", "dist", "ui.js"),
		filepath.Join("dist", "ui.js"),
	}
	if exe, err := os.Executable(); err == nil {
		dir := filepath.Dir(exe)
		candidates = append(candidates,
			filepath.Join(dir, "dist", "ui.js"),
			filepath.Join(dir, "examples", "dev-state", "dist", "ui.js"),
		)
	}
	for _, c := range candidates {
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			abs, _ := filepath.Abs(c)
			return abs, nil
		}
	}
	return "", fmt.Errorf("dist/ui.js not found; build examples/dev-state/src/ui.tsx or set MYGO_TSX_UI (searched: %v)", candidates)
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
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true})
	inst, err := engine.Load(context.Background(), src, mygotsx.MountOptions{
		ID:    "dev-state",
		Props: map[string]any{"note": "example"},
	})
	if err != nil {
		log.Fatal(err)
	}
	defer func() { _ = inst.Close() }()

	// Explicit host state: exported before Reload and imported before the new
	// Session mounts. This is coarse-grained and only for declared values.
	hs := &hostState{value: map[string]any{"theme": "light"}}
	inst.EnableDevState(mygotsx.DevStateHooks{
		ExportHost: func() (map[string]any, error) {
			hs.mu.Lock()
			defer hs.mu.Unlock()
			cp := make(map[string]any, len(hs.value))
			for k, v := range hs.value {
				cp[k] = v
			}
			return cp, nil
		},
		ImportHost: func(state map[string]any) error {
			hs.mu.Lock()
			hs.value = state
			hs.mu.Unlock()
			return nil
		},
	})

	reload := func() {
		newSrc, err := mygotsx.FromFile(uiPath)
		if err != nil {
			log.Printf("reload source: %v", err)
			return
		}
		if err := inst.Reload(context.Background(), newSrc); err != nil {
			log.Printf("reload: %v", err)
			return
		}
		st := inst.ReloadStatus()
		log.Printf("reloaded generation=%d attempts=%d failures=%d rollbacks=%d",
			st.Generation, st.Attempts, st.Failures, st.Rollbacks)
	}
	mygo.App.SetMenu(mygo.NewMenu([]*mygo.MenuItem{
		{Label: "Dev", Submenu: []*mygo.MenuItem{
			{Label: "Reload (restore declared state)", Click: func(*mygo.MenuItem, *mygo.Window) { reload() }},
			{Label: "Reload (reset all state)", Click: func(*mygo.MenuItem, *mygo.Window) {
				inst.DisableDevState()
				reload()
				inst.EnableDevState(mygotsx.DevStateHooks{})
			}},
		}},
	}))

	mygo.App.WhenReady(func() {
		mygo.NewWindow(mygo.WindowOptions{
			Title:   "mygo-tsx Dev State",
			Width:   480,
			Height:  320,
			Content: inst.Content(),
		})
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
