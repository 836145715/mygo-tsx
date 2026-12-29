package mygotsx

import (
	"context"
	"runtime"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

const lifecycleFixture = `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */
import { registerStyles, createNode, insertChild, addEvent, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  registerStyles({ 1: { p: 8, gap: 4 }, 2: { bg: "accent", fg: "accentText" } });
  const root = createNode("Column", { style: 1 });
  const btn = createNode("Button", { text: "Go", style: 2 });
  insertChild(root, btn, 0);
  addEvent(btn, "click", 1);
  batchCommit();
  return root;
}
export function __mygo_dispatch() {}
`

func waitText(t *testing.T, tt *ui.Tester, ins *Instance, want string) {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for {
		tt.Frame()
		if tt.HasExactText(want) {
			return
		}
		if err := ins.Err(); err != nil {
			t.Fatalf("instance error: %v", err)
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %q; texts=%q", want, tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func TestRepeatedLoadCloseHandlesAndNoGoroutineLeak(t *testing.T) {
	eng := NewEngine(EngineOptions{ExecTimeout: time.Second})
	src := FromBytes([]byte(lifecycleFixture))

	// Warm up lazy globals/packages.
	for i := 0; i < 2; i++ {
		ins, err := eng.Load(context.Background(), src, MountOptions{})
		if err != nil {
			t.Fatal(err)
		}
		tt := ui.NewTester(func() { ins.Render() }, 300, 200)
		waitText(t, tt, ins, "Go")
		if err := ins.Close(); err != nil {
			t.Fatal(err)
		}
		tt.Frame()
		<-ins.Done()
		if ins.session.NodeCount() != 0 || ins.session.StyleCount() != 0 || ins.session.CallbackCount() != 0 {
			t.Fatalf("handles not zero after Close")
		}
		tt.Close()
	}
	time.Sleep(30 * time.Millisecond)
	before := runtime.NumGoroutine()

	for i := 0; i < 10; i++ {
		ins, err := eng.Load(context.Background(), src, MountOptions{})
		if err != nil {
			t.Fatalf("cycle %d Load: %v", i, err)
		}
		if ins.session.NodeCount() != 2 || ins.session.StyleCount() != 2 || ins.session.CallbackCount() != 1 {
			tt := ui.NewTester(func() { ins.Render() }, 300, 200)
			tt.Frame()
			t.Fatalf("cycle %d handles: nodes=%d styles=%d callbacks=%d",
				i, ins.session.NodeCount(), ins.session.StyleCount(), ins.session.CallbackCount())
		}
		tt := ui.NewTester(func() { ins.Render() }, 300, 200)
		waitText(t, tt, ins, "Go")
		if err := ins.Close(); err != nil {
			t.Fatalf("cycle %d Close: %v", i, err)
		}
		if ins.session.NodeCount() != 0 || ins.session.StyleCount() != 0 || ins.session.CallbackCount() != 0 || ins.session.PendingOps() != 0 {
			t.Fatalf("cycle %d handles not zero after Close: nodes=%d styles=%d callbacks=%d pending=%d",
				i, ins.session.NodeCount(), ins.session.StyleCount(), ins.session.CallbackCount(), ins.session.PendingOps())
		}
		tt.Frame()
		select {
		case <-ins.Done():
		case <-time.After(2 * time.Second):
			t.Fatalf("cycle %d Done timeout", i)
		}
		tt.Close()
	}
	time.Sleep(80 * time.Millisecond)
	runtime.GC()
	after := runtime.NumGoroutine()
	if after > before+2 {
		t.Fatalf("goroutine leak: before=%d after=%d", before, after)
	}
}

func TestSharedLastSourceAcrossInstances(t *testing.T) {
	eng := NewEngine(EngineOptions{ExecTimeout: time.Second})
	src := FromBytes([]byte(lifecycleFixture))
	ins1, err := eng.Load(context.Background(), src, MountOptions{ID: "shared-1"})
	if err != nil {
		t.Fatal(err)
	}
	ins2, err := eng.Load(context.Background(), src, MountOptions{ID: "shared-2"})
	if err != nil {
		t.Fatal(err)
	}
	if len(ins1.lastSrc.Source) == 0 || len(ins2.lastSrc.Source) == 0 {
		t.Fatal("last source not retained for reload")
	}
	if &ins1.lastSrc.Source[0] != &ins2.lastSrc.Source[0] {
		t.Fatal("instances from the same Engine artifact should share immutable source bytes")
	}
	// Both instances can still close and clean up cleanly.
	_ = ins1.Close()
	_ = ins2.Close()
}

func TestReloadAndClosedErrors(t *testing.T) {
	eng := NewEngine(EngineOptions{})
	ins, err := eng.Load(context.Background(), FromBytes([]byte(lifecycleFixture)), MountOptions{})
	if err != nil {
		t.Fatal(err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 300, 200)
	waitText(t, tt, ins, "Go")
	// Phase 2: Reload rebuilds the Session/view with the new source.
	if err := ins.Reload(context.Background(), FromBytes([]byte(lifecycleFixture))); err != nil {
		t.Fatalf("Reload: %v", err)
	}
	tt.Frame()
	waitText(t, tt, ins, "Go")
	if err := ins.Close(); err != nil {
		t.Fatal(err)
	}
	tt.Frame()
	<-ins.Done()
	tt.Close()
	if err := ins.Reload(context.Background(), FromBytes([]byte(lifecycleFixture))); err != protocol.ErrClosed {
		t.Fatalf("Reload after Close = %v, want ErrClosed", err)
	}
	if err := ins.Close(); err != nil {
		t.Fatalf("second Close: %v", err)
	}
}
