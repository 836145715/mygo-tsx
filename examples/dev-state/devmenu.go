package main

import (
	"context"
	"io/fs"
	"log"
	"sync"

	"github.com/egoist/mygo"

	mygotsx "mygotsx"
	"mygotsx/examples/internal/demo"
)

type hostState struct {
	mu    sync.Mutex
	value map[string]any
}

// devState wires the example's host state hooks, Reload menu and embedded
// source into a small helper so main.go stays a few lines.
type devState struct {
	fsys fs.FS
	inst *mygotsx.Instance
	host *hostState
}

func newDevState(fsys fs.FS) *devState {
	return &devState{
		fsys: fsys,
		host: &hostState{value: map[string]any{"theme": "light"}},
	}
}

func (d *devState) install(inst *mygotsx.Instance) {
	d.inst = inst
	d.enable(inst)
	mygo.App.SetMenu(d.menu())
}

func (d *devState) enable(inst *mygotsx.Instance) {
	inst.EnableDevState(mygotsx.DevStateHooks{
		ExportHost: func() (map[string]any, error) {
			d.host.mu.Lock()
			defer d.host.mu.Unlock()
			cp := make(map[string]any, len(d.host.value))
			for k, v := range d.host.value {
				cp[k] = v
			}
			return cp, nil
		},
		ImportHost: func(state map[string]any) error {
			d.host.mu.Lock()
			d.host.value = state
			d.host.mu.Unlock()
			return nil
		},
	})
}

func (d *devState) reload() {
	if err := demo.ReloadSource(context.Background(), d.inst, d.fsys, "src/ui.tsx"); err != nil {
		log.Printf("reload: %v", err)
		return
	}
	st := d.inst.ReloadStatus()
	log.Printf("reloaded generation=%d attempts=%d failures=%d rollbacks=%d",
		st.Generation, st.Attempts, st.Failures, st.Rollbacks)
}

func (d *devState) menu() *mygo.Menu {
	return mygo.NewMenu([]*mygo.MenuItem{
		{Label: "Dev", Submenu: []*mygo.MenuItem{
			{Label: "Reload (restore declared state)", Click: func(*mygo.MenuItem, *mygo.Window) { d.reload() }},
			{Label: "Reload (reset all state)", Click: func(*mygo.MenuItem, *mygo.Window) {
				d.inst.DisableDevState()
				d.reload()
				d.inst.EnableDevState(mygotsx.DevStateHooks{})
			}},
		}},
	})
}
