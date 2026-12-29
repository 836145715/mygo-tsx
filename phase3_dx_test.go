package mygotsx_test

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
	"mygotsx/protocol"
)

func TestErrorOverlayShowsStructuredDetails(t *testing.T) {
	t.Run("render_error_path_and_prop", func(t *testing.T) {
		eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: time.Second})
		ins, err := compiler.LoadTSX(context.Background(), eng, "ui.tsx", `
import { signal, Column, Button } from "@mygo-tsx/core";
export default function App() {
  const bad = signal(false);
  return <Column><Button label="break-btn" hidden={() => (bad.get() ? "oops" : false)} onClick={() => bad.set(true)}>break</Button></Column>;
}`, mygotsx.MountOptions{})
		if err != nil {
			t.Fatalf("LoadTSX: %v", err)
		}
		tt := ui.NewTester(func() { ins.Render() }, 400, 300)
		defer tt.Close()
		deadline := time.Now().Add(2 * time.Second)
		for {
			tt.Frame()
			if tt.HasExactText("break") {
				break
			}
			if time.Now().After(deadline) {
				t.Fatal("timed out waiting for break button")
			}
			time.Sleep(5 * time.Millisecond)
		}
		if err := tt.Click("break"); err != nil {
			t.Fatalf("click break: %v", err)
		}
		deadline = time.Now().Add(2 * time.Second)
		for {
			tt.Frame()
			if ins.Err() != nil {
				break
			}
			if time.Now().After(deadline) {
				t.Fatal("timed out waiting for render error")
			}
			time.Sleep(5 * time.Millisecond)
		}
		// The native card keeps title + message and adds structured context.
		deadline = time.Now().Add(2 * time.Second)
		for {
			tt.Frame()
			texts := strings.Join(tt.Texts(), "\n")
			if strings.Contains(texts, "界面渲染错误") &&
				strings.Contains(texts, "错误类型: render") &&
				strings.Contains(texts, "组件路径:") &&
				strings.Contains(texts, "Column > Button") &&
				strings.Contains(texts, "属性: hidden") {
				break
			}
			if time.Now().After(deadline) {
				t.Fatalf("error overlay details missing; texts=%q", tt.Texts())
			}
			time.Sleep(5 * time.Millisecond)
		}
		// Structured error itself is unchanged.
		if protocol.CodeOf(ins.Err()) != protocol.CodeRender {
			t.Fatalf("Err code = %q", protocol.CodeOf(ins.Err()))
		}
		// Diagnostics reflects the error state and stats.
		d := ins.Diagnostics()
		if d.ID != ins.ID() || d.State != "error" || d.ErrCode != protocol.CodeRender || d.Error == nil {
			t.Fatalf("Diagnostics = %+v", d)
		}
		if d.Stats.Nodes == 0 || d.Stats.Builds == 0 {
			t.Fatalf("Diagnostics.Stats empty: %+v", d.Stats)
		}
		_ = ins.Close()
		tt.Frame()
		<-ins.Done()
		if d := ins.Diagnostics(); d.State != "closed" || d.Stats.Nodes != 0 {
			t.Fatalf("closed Diagnostics = %+v", d)
		}
	})

	t.Run("runtime_error_stack_excerpt", func(t *testing.T) {
		eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
		ins, tt := loadTSX(t, eng, `
import { signal, Column, Button, Text } from "@mygo-tsx/core";
export default function App() {
  const ok = signal(true);
  return <Column>
    <Button onClick={() => { throw new Error("dx-boom"); }}>Throw</Button>
    <Text>{() => (ok.get() ? "healthy" : "bad")}</Text>
  </Column>;
}`, mygotsx.MountOptions{})
		defer tt.Close()
		waitCond(t, tt, ins, func() bool { return tt.HasExactText("healthy") || tt.HasExactText("Throw") }, "mount")
		if err := tt.Click("Throw"); err != nil {
			t.Fatalf("click Throw: %v", err)
		}
		deadline := time.Now().Add(3 * time.Second)
		for {
			tt.Frame()
			texts := strings.Join(tt.Texts(), "\n")
			if strings.Contains(texts, "界面渲染错误") &&
				strings.Contains(texts, "dx-boom") &&
				strings.Contains(texts, "错误类型: runtime") &&
				strings.Contains(texts, "阶段: js") &&
				strings.Contains(texts, "调用栈:") {
				break
			}
			if time.Now().After(deadline) {
				t.Fatalf("runtime overlay missing details; texts=%q err=%v", tt.Texts(), ins.Err())
			}
			time.Sleep(5 * time.Millisecond)
		}
		if ins.Diagnostics().State != "error" || ins.Diagnostics().ErrCode != protocol.CodeRuntime {
			t.Fatalf("Diagnostics = %+v", ins.Diagnostics())
		}
		_ = ins.Close()
		tt.Frame()
		<-ins.Done()
	})
}

func TestDiagnosticsActiveSnapshot(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, tt := loadTSX(t, eng, `
import { Column, Text } from "@mygo-tsx/core";
export default function App() { return <Column><Text>diag-active</Text></Column>; }`, mygotsx.MountOptions{ID: "diag-id"})
	defer tt.Close()
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("diag-active") }, "diag mount")
	d := ins.Diagnostics()
	if d.ID != "diag-id" || d.State != "active" || d.ErrCode != "" || d.Error != nil {
		t.Fatalf("Diagnostics = %+v", d)
	}
	stats := d.Stats
	if stats.Nodes <= 0 || stats.Styles < 0 || stats.Batches == 0 || stats.AppliedOps == 0 || stats.Builds == 0 || stats.LiveCanvases != 0 {
		t.Fatalf("Stats = %+v", stats)
	}
}
