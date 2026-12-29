package mygotsx_test

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
)

func TestReloadRuntimeErrorAfterSwapUsesLiveErrorHandler(t *testing.T) {
	tsx := `
import { signal, Column, Button, Text } from "@mygo-tsx/core";
export default function App() {
  const count = signal(0);
  return <Column>
    <Button onClick={() => count.update((n) => n + 1)}>Increment</Button>
    <Button onClick={() => count.set(0)}>Reset</Button>
    <Button onClick={() => { throw new Error("tmp-boom"); }}>Throw error</Button>
    <Text>{() => "Count: " + count.get()}</Text>
  </Column>;
}
`
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
	src, _, err := compiler.TransformTSX("ui.tsx", tsx)
	if err != nil {
		t.Fatal(err)
	}
	ins, err := eng.Load(context.Background(), mygotsx.FromBytesNamed("ui.js", src), mygotsx.MountOptions{})
	if err != nil {
		t.Fatal(err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 600, 400)
	defer func() {
		_ = ins.Close()
		tt.Frame()
		<-ins.Done()
		tt.Close()
	}()
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("Count: 0") }, "mount")
	for i := 0; i < 3; i++ {
		if err := ins.Reload(context.Background(), mygotsx.FromBytesNamed("ui.js", src)); err != nil {
			t.Fatalf("reload %d: %v", i, err)
		}
		waitCond(t, tt, ins, func() bool { return tt.HasExactText("Count: 0") }, "reload")
	}
	if err := tt.Click("Throw error"); err != nil {
		t.Fatal(err)
	}
	deadline := time.Now().Add(3 * time.Second)
	for {
		tt.Frame()
		if tt.HasExactText("界面渲染错误") {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("error card missing: %q err=%v", tt.Texts(), ins.Err())
		}
		time.Sleep(5 * time.Millisecond)
	}
	joined := ""
	for _, txt := range tt.Texts() {
		joined += txt + "\n"
	}
	if !strings.Contains(joined, "错误类型: runtime") || !strings.Contains(joined, "重载: 世代 4 · 尝试 3") {
		t.Fatalf("post-reload error overlay missing structured context: %q", joined)
	}
	// The native reload button routes through the live Instance error handler
	// and recovers to the last successful source.
	if err := tt.Click("重新加载"); err != nil {
		t.Fatal(err)
	}
	deadline = time.Now().Add(4 * time.Second)
	for {
		tt.Frame()
		if tt.HasExactText("Throw error") && !tt.HasExactText("界面渲染错误") && ins.Err() == nil {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("reload button did not recover: texts=%q err=%v", tt.Texts(), ins.Err())
		}
		time.Sleep(5 * time.Millisecond)
	}
	if st := ins.ReloadStatus(); st.Generation != 5 || st.Attempts != 4 || st.Successes != 4 {
		t.Fatalf("status after recovery = %+v", st)
	}
}
