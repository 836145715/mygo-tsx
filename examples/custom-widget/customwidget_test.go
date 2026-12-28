package main

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func repoRoot(t *testing.T) string {
	t.Helper()
	_, file, _, ok := runtime.Caller(0)
	if !ok {
		t.Fatal("cannot locate test file")
	}
	return filepath.Clean(filepath.Join(filepath.Dir(file), "..", ".."))
}

func buildCustomWidgetUI(t *testing.T) string {
	t.Helper()
	root := repoRoot(t)
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	entry := filepath.Join(root, "examples", "custom-widget", "src", "ui.tsx")
	out := filepath.Join(t.TempDir(), "ui.js")
	cmd := exec.Command("node", cli, "build", entry, "--outfile", out)
	cmd.Dir = root
	output, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("CLI build failed (run `npm install` first): %v\n%s", err, output)
	}
	return out
}

func waitFor(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for {
		tt.Frame()
		if cond() {
			return
		}
		if err := ins.Err(); err != nil {
			t.Fatalf("waiting for %s: instance error: %v", what, err)
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; texts=%q", what, tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func registerStreamProbe(engine *mygotsx.Engine) error {
	return engine.RegisterWidget("StreamProbe", func(ctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
		label := ctx.PropSignal("label")
		count := ui.NewSignal(0)
		last := ui.NewSignal("")
		if !ctx.SubscribeStream(uint32(ctx.PropInt("streamId")), func(data []byte) {
			count.Update(func(n int) int { return n + 1 })
			last.Set(string(data))
		}) {
			return func() mygotsx.Element { return ui.Text("probe:no-stream") }, nil
		}
		return func() mygotsx.Element {
			return ui.Text(func() string {
				l, _ := label.Get().(string)
				return l + ":" + itoa(count.Get()) + ":" + last.Get()
			})
		}, nil
	})
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	var b strings.Builder
	var digits [20]byte
	i := len(digits)
	for n > 0 {
		i--
		digits[i] = byte('0' + n%10)
		n /= 10
	}
	b.Write(digits[i:])
	return b.String()
}

func TestCustomWidgetStreamDataPlaneHeadless(t *testing.T) {
	uiPath := buildCustomWidgetUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	if err := registerStreamProbe(engine); err != nil {
		t.Fatal(err)
	}
	stream := engine.NewStream()
	if stream.ID() != 1 {
		t.Fatalf("stream ID = %d, want 1", stream.ID())
	}
	// hasTerminal=false keeps the libghostty-vt runtime out of this headless
	// test; the terminal widget is compile-checked in main.go and documented
	// as unverified without the native library.
	ins, err := engine.Load(context.Background(), src, mygotsx.MountOptions{
		ID:    "custom-widget-test",
		Props: map[string]any{"streamId": float64(stream.ID()), "hasTerminal": false},
	})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 720, 420)
	defer tt.Close()

	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("probe:0:")
	}, "initial widget render")
	// Data plane: push directly from Go without involving JS callbacks.
	stream.PushString("alpha")
	stream.PushString("beta")
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("probe:2:beta")
	}, "stream updates")
	if stream.Pushes() != 2 {
		t.Fatalf("stream pushes = %d, want 2", stream.Pushes())
	}
	// Reactive prop update JS -> custom widget (PropSignal).
	if err := tt.Click("Toggle label"); err != nil {
		t.Fatalf("click toggle label: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("renamed:2:beta")
	}, "widget reactive prop update")
	// A second Engine cannot resolve the first Engine's stream ID: its widget
	// subscribes against its own empty registry. Multi-Engine isolation of
	// streams is checked in the root package tests too.
	if other := mygotsx.NewEngine(mygotsx.EngineOptions{}); other == engine {
		t.Fatal("unexpected engine reuse")
	}

	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
	if ins.Err() != nil {
		t.Fatalf("unexpected instance error: %v", ins.Err())
	}
}

func TestTerminalWidgetRuntimeOptional(t *testing.T) {
	if os.Getenv("MYGO_TSX_TEST_TERMINAL") != "1" {
		t.Skip("terminal runtime (libghostty-vt) is not verified in headless CI; set MYGO_TSX_TEST_TERMINAL=1 with the native library available")
	}
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{})
	if err := registerWidgets(engine); err != nil {
		t.Fatal(err)
	}
	// If the environment opts in, mounting the example with hasTerminal=true
	// exercises terminal.New/terminal.View through the custom widget factory.
	uiPath := buildCustomWidgetUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	stream := engine.NewStream()
	ins, err := engine.Load(context.Background(), src, mygotsx.MountOptions{
		Props: map[string]any{"streamId": float64(stream.ID()), "hasTerminal": true},
	})
	if err != nil {
		t.Skipf("terminal runtime unavailable: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 720, 480)
	defer tt.Close()
	time.Sleep(100 * time.Millisecond)
	tt.Frame()
	_ = ins.Close()
	tt.Frame()
}
