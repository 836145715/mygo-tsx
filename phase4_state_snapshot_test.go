package mygotsx_test

import (
	"context"
	"errors"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
	"mygotsx/protocol"
)

const devStateTSX = `
import { signal, defineDevState, Column, Button, Text } from "@mygo-tsx/core";
import { get } from "host:state";
export default function App(props: any) {
  const count = signal(0);
  const note = signal(String(props.note || "none"));
  const hostVal = signal(Number(get()));
  defineDevState({
    snapshot: () => ({ count: count.get(), note: note.get() }),
    restore: (s: any) => {
      if (s && typeof s === "object") {
        count.set(Number(s.count) || 0);
        note.set(String(s.note || "none"));
      }
    },
  });
  return (
    <Column>
      <Button onClick={() => count.update((n) => n + 1)}>Inc</Button>
      <Text>{() => "dev-count: " + count.get() + " note:" + note.get() + " host:" + hostVal.get()}</Text>
    </Column>
  );
}
`

type testHostState struct {
	mu    sync.Mutex
	value int
}

func (h *testHostState) get() int {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.value
}

func (h *testHostState) set(v int) {
	h.mu.Lock()
	h.value = v
	h.mu.Unlock()
}

func setupDevStateEngine(t *testing.T, host *testHostState) (*mygotsx.Engine, []byte) {
	t.Helper()
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
	if err := eng.RegisterModule("host:state", func(sess mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
		return map[string]mygotsx.HostFunc{
			"get": func(args []any) (any, error) { return host.get(), nil },
		}, nil
	}); err != nil {
		t.Fatalf("RegisterModule: %v", err)
	}
	out, _, err := compiler.TransformTSX("ui.tsx", devStateTSX)
	if err != nil {
		t.Fatalf("TransformTSX: %v", err)
	}
	return eng, out
}

func TestDevStateSnapshotRestoresDeclaredJSAndHostState(t *testing.T) {
	ctx := context.Background()
	host := &testHostState{value: 10}
	eng, artifact := setupDevStateEngine(t, host)
	ins, err := eng.Load(ctx, mygotsx.FromBytesNamed("ui.js", artifact), mygotsx.MountOptions{ID: "dev-state", Props: map[string]any{"note": "hello"}})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 500, 300)
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("dev-count: 0 note:hello host:10") }, "initial state")

	var exports, imports atomic.Int64
	ins.EnableDevState(mygotsx.DevStateHooks{
		ExportHost: func() (map[string]any, error) {
			exports.Add(1)
			return map[string]any{"value": host.get()}, nil
		},
		ImportHost: func(state map[string]any) error {
			imports.Add(1)
			if state == nil {
				return errors.New("missing host state")
			}
			v, ok := state["value"].(int)
			if !ok {
				return errors.New("host state value is not int")
			}
			host.set(v)
			return nil
		},
	})

	clickAndWait(t, tt, ins, "Inc", func() bool { return tt.HasExactText("dev-count: 1 note:hello host:10") }, "increment before reload")
	host.set(20)
	// Reload: explicit JS snapshot and host state are exported before swap and
	// injected into the rebuilt Session (signals restored during setup).
	if err := ins.Reload(ctx, mygotsx.FromBytesNamed("ui.js", artifact)); err != nil {
		t.Fatalf("Reload with dev state: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("dev-count: 1 note:hello host:20") }, "restored state after reload")
	if exports.Load() < 1 || imports.Load() < 1 {
		t.Fatalf("host state hooks not called: exports=%d imports=%d", exports.Load(), imports.Load())
	}
	if st := ins.ReloadStatus(); st.Generation != 2 || st.Attempts != 1 || st.Failures != 0 {
		t.Fatalf("status = %+v", st)
	}

	// Manual ExportDevState captures both host and explicit JS state.
	snap, err := ins.ExportDevState(ctx)
	if err != nil {
		t.Fatalf("ExportDevState: %v", err)
	}
	if snap.Generation != 2 || snap.Host["value"] != 20 {
		t.Fatalf("snapshot host/generation = %+v", snap)
	}
	js, ok := snap.JS.(map[string]any)
	if !ok || js["count"] == nil || js["note"] != "hello" {
		t.Fatalf("snapshot JS = %#v", snap.JS)
	}
	// Change both UI signal and host state, then inject the snapshot manually.
	clickAndWait(t, tt, ins, "Inc", func() bool { return tt.HasExactText("dev-count: 2 note:hello host:20") }, "increment before restore")
	host.set(99)
	if err := ins.RestoreDevState(ctx, snap); err != nil {
		t.Fatalf("RestoreDevState: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("dev-count: 1 note:hello host:20") }, "manual restore")
	if host.get() != 20 {
		t.Fatalf("manual restore did not invoke ImportHost: host=%d", host.get())
	}

	// Opt-out: after DisableDevState, Reload resets JS state again.
	ins.DisableDevState()
	clickAndWait(t, tt, ins, "Inc", func() bool { return tt.HasExactText("dev-count: 2 note:hello host:20") }, "increment before opt-out reload")
	if err := ins.Reload(ctx, mygotsx.FromBytesNamed("ui.js", artifact)); err != nil {
		t.Fatalf("Reload after DisableDevState: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("dev-count: 0 note:hello host:20") }, "opt-out reload resets JS state")
}

func TestDevStateFailureStagesPreserveOldSession(t *testing.T) {
	ctx := context.Background()
	t.Run("host_export_error", func(t *testing.T) {
		host := &testHostState{value: 5}
		eng, artifact := setupDevStateEngine(t, host)
		ins, err := eng.Load(ctx, mygotsx.FromBytesNamed("ui.js", artifact), mygotsx.MountOptions{ID: "state-export-fail", Props: map[string]any{"note": "x"}})
		if err != nil {
			t.Fatal(err)
		}
		tt := ui.NewTester(func() { ins.Render() }, 500, 300)
		defer closeAndDone(t, ins, tt)
		waitCond(t, tt, ins, func() bool { return tt.HasExactText("dev-count: 0 note:x host:5") }, "mount")
		ins.EnableDevState(mygotsx.DevStateHooks{
			ExportHost: func() (map[string]any, error) { return nil, errors.New("host export boom") },
		})
		clickAndWait(t, tt, ins, "Inc", func() bool { return tt.HasExactText("dev-count: 1 note:x host:5") }, "click")
		err = ins.Reload(ctx, mygotsx.FromBytesNamed("ui.js", artifact))
		p4RequireReloadError(t, err, protocol.ReloadStageState)
		if !strings.Contains(err.Error(), "host export boom") {
			t.Fatalf("missing cause: %v", err)
		}
		if st := ins.ReloadStatus(); st.Failures != 1 || st.Rollbacks != 0 || st.Generation != 1 {
			t.Fatalf("status = %+v", st)
		}
		tt.Frame()
		if !tt.HasExactText("dev-count: 1 note:x host:5") {
			t.Fatalf("old UI lost: %q", tt.Texts())
		}
	})

	t.Run("host_import_error", func(t *testing.T) {
		host := &testHostState{value: 6}
		eng, artifact := setupDevStateEngine(t, host)
		ins, err := eng.Load(ctx, mygotsx.FromBytesNamed("ui.js", artifact), mygotsx.MountOptions{ID: "state-import-fail", Props: map[string]any{"note": "y"}})
		if err != nil {
			t.Fatal(err)
		}
		tt := ui.NewTester(func() { ins.Render() }, 500, 300)
		defer closeAndDone(t, ins, tt)
		waitCond(t, tt, ins, func() bool { return tt.HasExactText("dev-count: 0 note:y host:6") }, "mount")
		ins.EnableDevState(mygotsx.DevStateHooks{
			ExportHost: func() (map[string]any, error) { return map[string]any{"value": host.get()}, nil },
			ImportHost: func(state map[string]any) error { return errors.New("host import boom") },
		})
		clickAndWait(t, tt, ins, "Inc", func() bool { return tt.HasExactText("dev-count: 1 note:y host:6") }, "click")
		err = ins.Reload(ctx, mygotsx.FromBytesNamed("ui.js", artifact))
		p4RequireReloadError(t, err, protocol.ReloadStageState)
		if !strings.Contains(err.Error(), "host import boom") {
			t.Fatalf("missing cause: %v", err)
		}
		tt.Frame()
		if !tt.HasExactText("dev-count: 1 note:y host:6") {
			t.Fatalf("old UI lost: %q", tt.Texts())
		}
	})
}
