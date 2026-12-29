package mygotsx_test

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/protocol"
)

// TestPhase5P0StateCellLoopSignalsNotAliased guards the compiler state-cell
// boundary at runtime: signal(i) inside a loop must create one signal per
// iteration instead of all iterations aliasing the first wrapped state cell.
func TestPhase5P0StateCellLoopSignalsNotAliased(t *testing.T) {
	src := `import { Column, Text, signal } from "@mygo-tsx/core";
const rows = [];
for (let i = 0; i < 3; i++) {
  const loopSignal = signal(i);
  rows.push(loopSignal);
}
export default function App() {
  return <Column><Text>{() => rows.map((s: any) => String(s.get())).join(",")}</Text></Column>;
}
`
	build := hmrBuild(t, map[string]string{"src/ui.tsx": src}, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "0,1,2", "loop signals remain distinct")
	if strings.Contains(hmrTexts(tt), "0,0,0") {
		t.Fatalf("loop signals were aliased by state-cell injection: %q", hmrTexts(tt))
	}
}

func waitP0ErrorCard(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, substr string, what string) {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for {
		tt.Frame()
		text := strings.Join(tt.Texts(), "\n")
		if strings.Contains(text, "界面渲染错误") && strings.Contains(text, substr) {
			return
		}
		if time.Now().After(deadline) {
			t.Fatalf("error card for %s missing %q; err=%v texts=%q", what, substr, ins.Err(), text)
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func TestPhase5P0HotUpdateFatalErrorsReportInstanceState(t *testing.T) {
	baseSrc := `import { Column, Text } from "@mygo-tsx/core";
export default function App() { return <Column><Text>base-ok</Text></Column>; }
`
	t.Run("timeout", func(t *testing.T) {
		build := hmrBuild(t, map[string]string{"src/ui.tsx": baseSrc}, "src/ui.tsx")
		_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 150 * time.Millisecond}, build, nil)
		defer closeInstanceAllowError(t, ins, tt)
		waitHMRContains(t, tt, ins, "base-ok", "base UI")

		_, err := ins.HotUpdate(context.Background(), mygotsx.HotUpdate{
			Generation: 1,
			Entry:      "src/ui.tsx",
			Script:     []byte("for (;;) {}"),
		})
		if err == nil {
			t.Fatal("timeout hot update succeeded")
		}
		if protocol.HotUpdateStageOf(err) != protocol.HotUpdateStageScript {
			t.Fatalf("timeout stage = %q (err=%v)", protocol.HotUpdateStageOf(err), err)
		}
		instanceErr := ins.Err()
		if instanceErr == nil {
			t.Fatal("fatal hot update timeout left Instance.Err nil (zombie active instance)")
		}
		if protocol.CodeOf(instanceErr) != protocol.CodeTimeout {
			t.Fatalf("Instance.Err code = %q (err=%v), want timeout", protocol.CodeOf(instanceErr), instanceErr)
		}
		var te *protocol.TimeoutError
		if !errors.As(instanceErr, &te) {
			t.Fatalf("Instance.Err = %T (%v), want *TimeoutError", instanceErr, instanceErr)
		}
		if diag := ins.Diagnostics(); diag.State != "error" || diag.ErrCode != protocol.CodeTimeout || diag.Error == nil {
			t.Fatalf("Diagnostics after fatal timeout = %+v", diag)
		}
		if st := ins.HotUpdateStatus(); st.Generation != 0 || st.Failures != 1 || st.Rollbacks != 0 {
			t.Fatalf("HotUpdateStatus after fatal timeout = %+v", st)
		}
		waitP0ErrorCard(t, tt, ins, "错误类型: timeout", "hot-update timeout")
	})

	t.Run("memory_limit", func(t *testing.T) {
		build := hmrBuild(t, map[string]string{"src/ui.tsx": baseSrc}, "src/ui.tsx")
		_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{
			DevMode:        true,
			ExecTimeout:    3 * time.Second,
			MaxMemoryBytes: 2 << 20,
		}, build, nil)
		defer closeInstanceAllowError(t, ins, tt)
		waitHMRContains(t, tt, ins, "base-ok", "base UI")

		_, err := ins.HotUpdate(context.Background(), mygotsx.HotUpdate{
			Generation: 1,
			Entry:      "src/ui.tsx",
			Script: []byte(`const keep = [];
for (;;) keep.push({ n: keep.length, s: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" });`),
		})
		if err == nil {
			t.Fatal("memory-limit hot update succeeded")
		}
		if protocol.CodeOf(err) != protocol.CodeMemoryLimit {
			t.Fatalf("hot update error code = %q (err=%v), want memory_limit", protocol.CodeOf(err), err)
		}
		instanceErr := ins.Err()
		if instanceErr == nil {
			t.Fatal("fatal hot update OOM left Instance.Err nil (zombie active instance)")
		}
		if protocol.CodeOf(instanceErr) != protocol.CodeMemoryLimit {
			t.Fatalf("Instance.Err code = %q (err=%v), want memory_limit", protocol.CodeOf(instanceErr), instanceErr)
		}
		var mle *protocol.MemoryLimitError
		if !errors.As(instanceErr, &mle) {
			t.Fatalf("Instance.Err = %T (%v), want *MemoryLimitError", instanceErr, instanceErr)
		}
		if diag := ins.Diagnostics(); diag.State != "error" || diag.ErrCode != protocol.CodeMemoryLimit || diag.Error == nil {
			t.Fatalf("Diagnostics after fatal OOM = %+v", diag)
		}
		waitP0ErrorCard(t, tt, ins, "错误类型: memory_limit", "hot-update OOM")
	})

	t.Run("execution_ctx_cancel", func(t *testing.T) {
		build := hmrBuild(t, map[string]string{"src/ui.tsx": baseSrc}, "src/ui.tsx")
		_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
		defer closeInstanceAllowError(t, ins, tt)
		waitHMRContains(t, tt, ins, "base-ok", "base UI")

		ctx, cancel := context.WithTimeout(context.Background(), 60*time.Millisecond)
		defer cancel()
		_, err := ins.HotUpdate(ctx, mygotsx.HotUpdate{
			Generation: 1,
			Entry:      "src/ui.tsx",
			Script:     []byte("for (;;) {}"),
		})
		if err == nil {
			t.Fatal("ctx-canceled hot update succeeded")
		}
		if protocol.HotUpdateStageOf(err) != protocol.HotUpdateStageCancel {
			t.Fatalf("ctx cancel stage = %q (err=%v)", protocol.HotUpdateStageOf(err), err)
		}
		instanceErr := ins.Err()
		if instanceErr == nil {
			t.Fatal("fatal hot update ctx cancellation left Instance.Err nil (zombie active instance)")
		}
		if protocol.CodeOf(instanceErr) != protocol.CodeTimeout {
			t.Fatalf("Instance.Err code = %q (err=%v), want timeout", protocol.CodeOf(instanceErr), instanceErr)
		}
		if diag := ins.Diagnostics(); diag.State != "error" || diag.ErrCode != protocol.CodeTimeout || diag.Error == nil {
			t.Fatalf("Diagnostics after fatal ctx cancel = %+v", diag)
		}
		waitP0ErrorCard(t, tt, ins, "错误类型: timeout", "hot-update ctx cancellation")
	})
}

// TestPhase5P0SourceMapLifecycleAcrossUpdatesAndFailures covers both P0
// source-map regressions in the real Session: an unchanged module keeps its
// map after more than 8 update scripts, and a failed HMR update neither
// replaces nor pollutes committed maps.
func TestPhase5P0SourceMapLifecycleAcrossUpdatesAndFailures(t *testing.T) {
	uiSrc := `import { Button, Column, Text } from "@mygo-tsx/core";
import { Chip } from "./widgets";
export default function App() {
  return (
    <Column>
      <Chip />
      <Button onClick={() => { throw new Error("map-after-many-boom"); }}>Boom</Button>
      <Text>ui-stable</Text>
    </Column>
  );
}
`
	widgets := func(version string) string {
		return fmt.Sprintf(`import { Text } from "@mygo-tsx/core";
export function Chip() { return <Text>{"chip-%s"}</Text>; }
`, version)
	}
	sources := map[string]string{
		"src/widgets.tsx": widgets("v0"),
		"src/ui.tsx":      uiSrc,
	}
	prev := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, prev, nil)
	defer closeInstanceAllowError(t, ins, tt)
	waitHMRContains(t, tt, ins, "chip-v0", "initial chip UI")

	// More than 8 updates changing only widgets.tsx; ui.tsx stays unchanged
	// and its map lives in the original bootstrap script.
	for i := 1; i <= 10; i++ {
		version := fmt.Sprintf("v%d", i)
		sources["src/widgets.tsx"] = widgets(version)
		next := hmrBuild(t, sources, "src/ui.tsx")
		upd, err := hmrUpdate(prev, next, uint64(i))
		if err != nil {
			t.Fatalf("update %d payload: %v", i, err)
		}
		if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
			t.Fatalf("update %d HotUpdate: %v", i, err)
		}
		prev = next
		waitHMRContains(t, tt, ins, "chip-"+version, "chip "+version)
	}

	// Failed HMR update of ui.tsx: evaluation throws before commit; old map
	// must remain untouched and no failed-script map may be used later.
	badUI := `import { Button, Column, Text } from "@mygo-tsx/core";
throw new Error("bad-ui-map");
export default function App() {
  return (
    <Column>
      <Chip />
      <Button onClick={() => { throw new Error("map-after-many-boom"); }}>Boom</Button>
      <Text>ui-stable</Text>
    </Column>
  );
}
`
	sources["src/ui.tsx"] = badUI
	bad := hmrBuild(t, sources, "src/ui.tsx")
	failUpd, err := hmrUpdate(prev, bad, 11)
	if err != nil {
		t.Fatalf("failed update payload: %v", err)
	}
	if _, err := ins.HotUpdate(context.Background(), failUpd); err == nil {
		t.Fatal("bad ui.tsx HMR update succeeded")
	}
	if !strings.Contains(hmrTexts(tt), "chip-v10") || !strings.Contains(hmrTexts(tt), "Boom") {
		t.Fatalf("failed HMR changed old UI: %q", hmrTexts(tt))
	}

	clickBoom := func() {
		deadline := time.Now().Add(3 * time.Second)
		for {
			tt.Frame()
			if err := tt.Click("Boom"); err == nil {
				return
			}
			if time.Now().After(deadline) {
				t.Fatal("Boom button not clickable")
			}
			time.Sleep(10 * time.Millisecond)
		}
	}
	clickBoom()
	errBoom := waitForInstanceError(t, tt, ins, 3*time.Second, protocol.CodeRuntime)
	var re *protocol.RuntimeError
	if !errors.As(errBoom, &re) {
		t.Fatalf("runtime error = %T (%v), want RuntimeError", errBoom, errBoom)
	}
	if re.Location == nil || re.Location.File != "src/ui.tsx" || re.Location.Line != 7 {
		t.Fatalf("unchanged module map lost after 10 updates + failed update: Location=%+v, stack=%q", re.Location, re.Stack)
	}
	if !strings.Contains(re.MappedStack, "src/ui.tsx:7:") {
		t.Fatalf("mapped stack missing original ui.tsx line: %q", re.MappedStack)
	}
}
