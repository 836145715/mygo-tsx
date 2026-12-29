package mygotsx_test

import (
	"context"
	"fmt"
	"os"
	"runtime"
	"sync/atomic"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/protocol"
)

func mixedReloadFixture(label string) string {
	return fixtureMeta + fmt.Sprintf(`
import { registerStyles, createNode, insertChild, batchCommit } from "__mygo_bridge";
export function __mygo_mount(props) {
  registerStyles({ 1: { p: 8, gap: 4 }, 2: { w: 32, h: 16 } });
  const root = createNode("Column", { style: 1 });
  const t = createNode("Text", { text: "%s" });
  insertChild(root, t, 0);
  const canvas = createNode("Canvas", { commands: [["rect", 0, 0, 16, 16, "#ff0000"]], width: 16, height: 16 });
  insertChild(root, canvas, 0);
  const shader = createNode("ShaderBox", { preset: "shimmer", style: 2 });
  insertChild(root, shader, 0);
  const probe = createNode("P4Probe", { streamId: props.streamId });
  insertChild(root, probe, 0);
  batchCommit();
  return root;
}
export function __mygo_dispatch() {}
`, label)
}

func runMixedReloadStability(t *testing.T, cycles int) {
	t.Helper()
	ctx := context.Background()
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
	stream := eng.NewStream()
	defer stream.Close()

	var activeWidgets, disposedWidgets, createdWidgets atomic.Int64
	if err := eng.RegisterWidget("P4Probe", func(wctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
		createdWidgets.Add(1)
		activeWidgets.Add(1)
		ok := wctx.SubscribeStream(uint32(wctx.PropInt("streamId")), func(data []byte) {})
		wctx.OnDispose(func() {
			activeWidgets.Add(-1)
			disposedWidgets.Add(1)
		})
		return func() mygotsx.Element {
			if !ok {
				return ui.Text("probe-no-stream")
			}
			return ui.Text("probe")
		}, nil
	}); err != nil {
		t.Fatalf("RegisterWidget: %v", err)
	}
	props := map[string]any{"streamId": float64(stream.ID())}
	srcA := mygotsx.FromBytes([]byte(mixedReloadFixture("mix-A")))
	srcB := mygotsx.FromBytes([]byte(mixedReloadFixture("mix-B")))
	ins, err := eng.Load(ctx, srcA, mygotsx.MountOptions{ID: "mixed-stability", Props: props})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 500, 320)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("mix-A") }, "initial mixed UI")
	// Let the canvas/shader first draw and subscribe settle.
	waitCond(t, tt, ins, func() bool {
		st := ins.Stats()
		return st.LiveCanvases == 1 && st.LiveShaders == 1
	}, "initial graphics resources")

	// Warm up cleanup/loop teardown paths, then take the goroutine baseline.
	for i := 0; i < 2; i++ {
		if err := ins.Reload(ctx, srcB); err != nil {
			t.Fatalf("warmup reload: %v", err)
		}
		waitCond(t, tt, ins, func() bool { return tt.HasExactText("mix-B") }, "warmup B")
		if err := ins.Reload(ctx, srcA); err != nil {
			t.Fatalf("warmup reload A: %v", err)
		}
		waitCond(t, tt, ins, func() bool { return tt.HasExactText("mix-A") }, "warmup A")
	}
	tt.Frame()
	beforeGoroutines := runtime.NumGoroutine()
	beforeStats := ins.Stats()

	var successful, failed, canceled int
	compileBad := mygotsx.FromBytes([]byte(fixtureMeta + `export function __mygo_mount( {`))
	mountBad := mygotsx.FromBytes([]byte(fixtureMeta + `
import { batchCommit } from "__mygo_bridge";
export function __mygo_mount() { throw new Error("mixed-mount-boom"); }
export function __mygo_dispatch() {}
`))
	canceledCtx, cancel := context.WithCancel(ctx)
	cancel()
	defer cancel()

	for i := 0; i < cycles; i++ {
		wantLabel := "mix-A"
		if i%5 == 0 || i%5 == 1 {
			src := srcA
			if i%5 == 1 {
				src = srcB
				wantLabel = "mix-B"
			}
			if err := ins.Reload(ctx, src); err != nil {
				t.Fatalf("cycle %d reload: %v", i, err)
			}
			successful++
			waitCond(t, tt, ins, func() bool { return tt.HasExactText(wantLabel) }, "cycle view")
		} else {
			var rerr error
			switch i % 5 {
			case 2:
				rerr = ins.Reload(ctx, compileBad)
				if protocol.ReloadStageOf(rerr) != protocol.ReloadStageCompile {
					t.Fatalf("cycle %d compile failure = %T %v", i, rerr, rerr)
				}
			case 3:
				rerr = ins.Reload(ctx, mountBad)
				if protocol.ReloadStageOf(rerr) != protocol.ReloadStageMount {
					t.Fatalf("cycle %d mount failure = %T %v", i, rerr, rerr)
				}
			case 4:
				rerr = ins.Reload(canceledCtx, srcB)
				if protocol.ReloadStageOf(rerr) != protocol.ReloadStageCancel {
					t.Fatalf("cycle %d cancel failure = %T %v", i, rerr, rerr)
				}
				canceled++
				failed++ // counted as a failed attempt with cancel stage
				if rerr != nil {
					// continue below without recounting failure twice
				}
			}
			if rerr == nil {
				t.Fatalf("cycle %d expected failure", i)
			}
			if i%5 != 4 {
				failed++
			}
			// Preserve the old view (label from the previous successful cycle),
			// which is still whatever is currently shown.
			tt.Frame()
			if !tt.HasExactText(wantLabel) && !tt.HasExactText("mix-A") && !tt.HasExactText("mix-B") {
				t.Fatalf("cycle %d lost old UI: %q", i, tt.Texts())
			}
		}
		tt.Frame()
		// Resources from the old Session must never grow: one live widget
		// subscription, one Canvas and one ShaderBox for the active view.
		if st := ins.Stats(); st.LiveCanvases > 1 || st.LiveShaders > 1 || st.Nodes > beforeStats.Nodes+4 {
			t.Fatalf("cycle %d resource growth: stats=%+v before=%+v", i, st, beforeStats)
		}
		if subs := stream.Subscribers(); subs > 1 {
			t.Fatalf("cycle %d stream subscriber growth: %d", i, subs)
		}
	}
	// Drain and verify steady-state resources for the active Session.
	tt.Frame()
	deadline := time.Now().Add(2 * time.Second)
	for {
		if activeWidgets.Load() == 1 && stream.Subscribers() == 1 && ins.Stats().LiveCanvases == 1 && ins.Stats().LiveShaders == 1 {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("steady-state resources: activeWidgets=%d subs=%d stats=%+v",
				activeWidgets.Load(), stream.Subscribers(), ins.Stats())
		}
		tt.Frame()
		time.Sleep(2 * time.Millisecond)
	}
	endStats := ins.Stats()
	successfulReloads := endStats.ReloadSuccesses
	status := ins.ReloadStatus()
	if status.Generation != 1+successfulReloads || status.Successes != status.Attempts-status.Failures {
		t.Fatalf("reload status inconsistent: %+v", status)
	}
	if status.Failures != uint64(failed) || status.Rollbacks == 0 {
		t.Fatalf("reload failure/rollback counters: %+v (want failures=%d)", status, failed)
	}
	if int(successfulReloads) < successful {
		t.Fatalf("success count %d < loop successes %d (%+v)", successfulReloads, successful, status)
	}

	// Close: all native resources, widget disposers and stream subscriptions
	// must be released and handle tables zeroed.
	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
	// Extra frames drain any cleanup posted by the final Session.
	tt.Frame()
	if activeWidgets.Load() != 0 {
		t.Fatalf("active widgets after Close = %d", activeWidgets.Load())
	}
	if disposedWidgets.Load() != createdWidgets.Load() {
		t.Fatalf("widget disposers = %d, created = %d", disposedWidgets.Load(), createdWidgets.Load())
	}
	if stream.Subscribers() != 0 {
		t.Fatalf("stream subscribers after Close = %d", stream.Subscribers())
	}
	if post := ins.Diagnostics(); post.State != "closed" || post.Stats.Nodes != 0 || post.Stats.LiveCanvases != 0 || post.Stats.LiveShaders != 0 {
		t.Fatalf("post-close diagnostics = %+v", post)
	}
	tt.Close()
	time.Sleep(80 * time.Millisecond)
	runtime.GC()
	afterGoroutines := runtime.NumGoroutine()
	if afterGoroutines > beforeGoroutines+2 {
		t.Fatalf("goroutine leak after mixed reload cycles: before=%d after=%d", beforeGoroutines, afterGoroutines)
	}
	t.Logf("PHASE4_MIXED_RELOAD cycles=%d successes=%d failures=%d canceled=%d generation=%d rollbacks=%d createdWidgets=%d disposedWidgets=%d goroutines=%d->%d nodesBefore=%d nodesEnd=%d",
		cycles, status.Successes, status.Failures, canceled, status.Generation, status.Rollbacks,
		createdWidgets.Load(), disposedWidgets.Load(), beforeGoroutines, afterGoroutines, beforeStats.Nodes, endStats.Nodes)
}

func TestPhase4MixedReloadStability(t *testing.T) {
	cycles := 30
	if os.Getenv("MYGO_TSX_PHASE4_METRICS") == "1" {
		cycles = 120
	}
	runMixedReloadStability(t, cycles)
}

func TestPhase4MetricsOptIn(t *testing.T) {
	if os.Getenv("MYGO_TSX_PHASE4_METRICS") != "1" {
		t.Skip("set MYGO_TSX_PHASE4_METRICS=1 to run the extended mixed reload stability metrics")
	}
	runMixedReloadStability(t, 200)
}
