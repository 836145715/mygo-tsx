package mygotsx_test

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"testing"
	"time"

	mygotsx "mygotsx"
	"mygotsx/compiler"
	"mygotsx/protocol"
)

func p1BaselineApp(version string) string {
	return fmt.Sprintf(`
import { Column, Text } from "@mygo-tsx/core";
export default function App() {
  return <Column><Text>{"%s"}</Text></Column>;
}
`, version)
}

func p1RequireUpdateError(t *testing.T, err error, wantStage string, wantSubstr string) {
	t.Helper()
	if err == nil {
		t.Fatalf("hot update unexpectedly succeeded, want %s error containing %q", wantStage, wantSubstr)
	}
	if wantStage != "" && protocol.HotUpdateStageOf(err) != wantStage {
		t.Fatalf("hot update stage = %q, want %q (err=%v)", protocol.HotUpdateStageOf(err), wantStage, err)
	}
	if wantSubstr != "" && !strings.Contains(err.Error(), wantSubstr) {
		t.Fatalf("hot update error = %v, want substring %q", err, wantSubstr)
	}
}

// TestHMRBaselineValidationAndGenerationLedger covers matching updates,
// mismatched prevHashes, missing/mismatched manifest baseline, generation
// jumps and kernel-return generation mismatches. Every rejected attempt must
// leave the previous UI, generation and state intact.
func TestHMRBaselineValidationAndGenerationLedger(t *testing.T) {
	sources := map[string]string{"src/ui.tsx": p1BaselineApp("base-v1")}
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "base-v1", "initial baseline UI")

	// Matching baseline update succeeds.
	sources["src/ui.tsx"] = p1BaselineApp("base-v2")
	buildV2 := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(build, buildV2, 1)
	if err != nil {
		t.Fatalf("v2 update payload: %v", err)
	}
	res, err := ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("matching baseline HotUpdate: %v", err)
	}
	if res.Generation != 1 {
		t.Fatalf("matching result = %+v", res)
	}
	waitHMRContains(t, tt, ins, "base-v2", "matching update UI")

	// Mismatched previous-module hashes: a delta built from another v2 source
	// has the right baseGeneration but the wrong prevHashes baseline. The
	// kernel must reject it before applying any module and preserve v2 UI.
	sources["src/ui.tsx"] = p1BaselineApp("base-v3")
	buildV3 := hmrBuild(t, sources, "src/ui.tsx")
	wrongPrev := hmrBuild(t, map[string]string{"src/ui.tsx": p1BaselineApp("base-v2b")}, "src/ui.tsx")
	mismatched, err := hmrUpdate(wrongPrev, buildV3, 2)
	if err != nil {
		t.Fatalf("mismatched payload: %v", err)
	}
	_, err = ins.HotUpdate(context.Background(), mismatched)
	p1RequireUpdateError(t, err, protocol.HotUpdateStageScript, "prevHashes baseline mismatch")
	tt.Frame()
	if !strings.Contains(hmrTexts(tt), "base-v2") || strings.Contains(hmrTexts(tt), "base-v3") {
		t.Fatalf("baseline mismatch changed UI: %q", hmrTexts(tt))
	}
	st := ins.HotUpdateStatus()
	if st.Generation != 1 || st.Failures != 1 || st.Successes != 1 {
		t.Fatalf("status after mismatched baseline = %+v", st)
	}

	// Correct delta from the actually committed v2 baseline still applies as
	// generation 2 (the failed attempt did not advance the ledger).
	upd, err = hmrUpdate(buildV2, buildV3, 2)
	if err != nil {
		t.Fatalf("v3 update payload: %v", err)
	}
	if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
		t.Fatalf("v3 matching HotUpdate after failure: %v", err)
	}
	waitHMRContains(t, tt, ins, "base-v3", "v3 recovery UI")

	// Generation jump/skip (4 after committed 2) is rejected in precheck.
	sources["src/ui.tsx"] = p1BaselineApp("base-v4")
	buildV4 := hmrBuild(t, sources, "src/ui.tsx")
	jump, err := hmrUpdate(buildV3, buildV4, 4)
	if err != nil {
		t.Fatalf("jump payload: %v", err)
	}
	_, err = ins.HotUpdate(context.Background(), jump)
	p1RequireUpdateError(t, err, protocol.HotUpdateStagePrecheck, "generation")

	// Valid generation-3 payload with missing manifest baseline is rejected.
	good3, err := hmrUpdate(buildV3, buildV4, 3)
	if err != nil {
		t.Fatalf("v4 payload: %v", err)
	}
	var manifestObj map[string]any
	if err := json.Unmarshal(good3.Manifest, &manifestObj); err != nil {
		t.Fatal(err)
	}
	delete(manifestObj, "baseGeneration")
	delete(manifestObj, "prevHashes")
	noBaselineManifest, _ := json.Marshal(manifestObj)
	missingBaseline := good3
	missingBaseline.Manifest = noBaselineManifest
	_, err = ins.HotUpdate(context.Background(), missingBaseline)
	p1RequireUpdateError(t, err, protocol.HotUpdateStageSource, "missing baseGeneration baseline")

	// Manifest generation disagreeing with requested generation is rejected.
	manifestObj["baseGeneration"] = 2
	manifestObj["prevHashes"] = map[string]any{}
	manifestObj["generation"] = 4
	wrongManifestGen, _ := json.Marshal(manifestObj)
	badManifestGen := good3
	badManifestGen.Manifest = wrongManifestGen
	_, err = ins.HotUpdate(context.Background(), badManifestGen)
	p1RequireUpdateError(t, err, protocol.HotUpdateStageSource, "does not match requested generation")

	// Script whose kernel begin generation jumps/skips is rejected by the
	// kernel before module execution.
	badScript := good3
	badScript.Script = []byte(`(function(){var h=globalThis.__mygo_hmr;h.begin(4,` +
		string(mustBaselineJSON(t, buildV3)) + `);return JSON.stringify(h.end());})()`)
	_, err = ins.HotUpdate(context.Background(), badScript)
	p1RequireUpdateError(t, err, protocol.HotUpdateStageScript, "generation")

	// Kernel return generation disagreeing with the requested/manifest
	// generation is rejected by the Go apply path without committing UI ops.
	badReturn := good3
	badReturn.Script = []byte(`JSON.stringify({generation:99,entry:"src/ui.tsx"})`)
	_, err = ins.HotUpdate(context.Background(), badReturn)
	p1RequireUpdateError(t, err, protocol.HotUpdateStageScript, "kernel returned generation 99")

	tt.Frame()
	if !strings.Contains(hmrTexts(tt), "base-v3") || strings.Contains(hmrTexts(tt), "base-v4") {
		t.Fatalf("rejected updates changed UI: %q", hmrTexts(tt))
	}
	st = ins.HotUpdateStatus()
	if st.Generation != 2 || st.Successes != 2 || st.Failures < 5 {
		t.Fatalf("status after rejected attempts = %+v", st)
	}

	// The still-intact generation-2 baseline accepts the real generation-3
	// update afterwards.
	if _, err := ins.HotUpdate(context.Background(), good3); err != nil {
		t.Fatalf("final v4 HotUpdate: %v", err)
	}
	waitHMRContains(t, tt, ins, "base-v4", "final v4 UI")
	if got := ins.HotUpdateStatus().Generation; got != 3 {
		t.Fatalf("final generation = %d, want 3", got)
	}
}

func mustBaselineJSON(t *testing.T, prev *compiler.HMRBuild) []byte {
	t.Helper()
	// Build a baseline begin info matching the kernel's committed v3 modules.
	// The script under test is rejected for its generation jump before module
	// execution, so only the baseline fields need to match.
	prevHashes := map[string]string{}
	for _, m := range prev.Modules {
		prevHashes[m.ID] = m.Hash
	}
	active := make([]string, 0, len(prev.Modules))
	for _, m := range prev.Modules {
		active = append(active, m.ID)
	}
	data, err := json.Marshal(map[string]any{
		"entry":          prev.EntryID,
		"active":         active,
		"baseGeneration": 2,
		"prevHashes":     prevHashes,
	})
	if err != nil {
		t.Fatal(err)
	}
	return data
}

func p1RenderFailureApp(version string) string {
	return fmt.Sprintf(`
import { Column, Show, Text } from "@mygo-tsx/core";
import { Child } from "./child";
export default function App() {
  return (
    <Column>
      <Show when={true} fallback={<Text>{"hidden"}</Text>}>
        <Child label="%s" />
      </Show>
    </Column>
  );
}
`, version)
}

const p1RenderFailureChild = `
import { Text } from "@mygo-tsx/core";
export function Child(props: any) {
  if (props.label === "boom") { throw new Error("p1-show-child-boom"); }
  return <Text>{() => "p1-child:" + props.label}</Text>;
}
`

// TestHMRP1RenderFailurePlainShow verifies failures in a plain function
// component inside a Show branch increment RenderFailures and keep the old
// UI/error state until a subsequent successful update clears it.
func TestHMRP1RenderFailurePlainShow(t *testing.T) {
	sources := map[string]string{
		"src/child.tsx": p1RenderFailureChild,
		"src/ui.tsx":    p1RenderFailureApp("ok1"),
	}
	build := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, build, nil)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "p1-child:ok1", "initial Show child UI")

	sources["src/ui.tsx"] = p1RenderFailureApp("boom")
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(build, next, 1)
	if err != nil {
		t.Fatalf("failure payload: %v", err)
	}
	res, err := ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("HotUpdate with Show plain child failure returned error: %v", err)
	}
	if res.RenderFailures != 1 {
		t.Fatalf("Show branch plain child failure result = %+v, want RenderFailures=1", res)
	}
	waitCond(t, tt, ins, func() bool { return ins.Err() != nil }, "Show child render error recorded")
	if !strings.Contains(ins.Err().Error(), "p1-show-child-boom") {
		t.Fatalf("instance error = %v, want p1-show-child-boom", ins.Err())
	}
	if st := ins.HotUpdateStatus(); st.LastRenderFailures != 1 || st.Generation != 1 {
		t.Fatalf("status after Show failure = %+v", st)
	}

	sources["src/ui.tsx"] = p1RenderFailureApp("ok2")
	next2 := hmrBuild(t, sources, "src/ui.tsx")
	upd, err = hmrUpdate(next, next2, 2)
	if err != nil {
		t.Fatalf("recovery payload: %v", err)
	}
	res, err = ins.HotUpdate(context.Background(), upd)
	if err != nil {
		t.Fatalf("Show recovery HotUpdate: %v", err)
	}
	if res.RenderFailures != 0 {
		t.Fatalf("Show recovery result = %+v, want RenderFailures=0", res)
	}
	waitCond(t, tt, ins, func() bool {
		return ins.Err() == nil && strings.Contains(hmrTexts(tt), "p1-child:ok2")
	}, "Show child recovered UI")
	if st := ins.HotUpdateStatus(); st.LastRenderFailures != 0 || st.Generation != 2 {
		t.Fatalf("status after Show recovery = %+v", st)
	}
}
