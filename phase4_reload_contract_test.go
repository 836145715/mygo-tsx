package mygotsx_test

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/ed25519"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/archive"
	"mygotsx/protocol"
)

func p4TaggedModule(tag string) string {
	return fixtureMeta + fmt.Sprintf(`
import { registerStyles, createNode, insertChild, addEvent, setProp, batchCommit } from "__mygo_bridge";
let count = 0;
let textId = 0;
export function __mygo_mount() {
  registerStyles({ 1: { p: 8, gap: 4 } });
  const root = createNode("Column", { style: 1 });
  textId = createNode("Text", { text: "%s: 0" });
  insertChild(root, textId, 0);
  const btn = createNode("Button", { text: "Inc" });
  insertChild(root, btn, 0);
  addEvent(btn, "click", 1);
  batchCommit();
  return root;
}
export function __mygo_dispatch(cbId) {
  if (cbId === 1) { count++; setProp(textId, "text", "%s: " + count); batchCommit(); }
}
`, tag, tag)
}

func p4RequireReloadError(t *testing.T, err error, wantStage string) *protocol.ReloadError {
	t.Helper()
	if err == nil {
		t.Fatalf("expected Reload error at stage %q, got nil", wantStage)
	}
	var re *protocol.ReloadError
	if !errors.As(err, &re) {
		t.Fatalf("error = %T (%v), want *protocol.ReloadError", err, err)
	}
	if re.Stage != wantStage {
		t.Fatalf("ReloadError stage = %q, want %q (err=%v)", re.Stage, wantStage, err)
	}
	if re.Attempt == 0 {
		t.Fatalf("ReloadError attempt = 0: %+v", re)
	}
	if protocol.ReloadStageOf(err) != wantStage {
		t.Fatalf("ReloadStageOf = %q, want %q", protocol.ReloadStageOf(err), wantStage)
	}
	return re
}

func TestReloadFailureMatrixPreservesOldSessionAndUI(t *testing.T) {
	ctx := context.Background()

	setup := func(t *testing.T, dev bool) (*mygotsx.Engine, *mygotsx.Instance, *ui.Tester) {
		t.Helper()
		eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: dev, ExecTimeout: 2 * time.Second})
		ins, err := eng.Load(ctx, mygotsx.FromBytes([]byte(p4TaggedModule("keep"))), mygotsx.MountOptions{ID: "matrix"})
		if err != nil {
			t.Fatalf("Load: %v", err)
		}
		tt := ui.NewTester(func() { ins.Render() }, 400, 300)
		waitCond(t, tt, ins, func() bool { return tt.HasExactText("keep: 0") }, "initial UI")
		return eng, ins, tt
	}

	assertOldIntact := func(t *testing.T, ins *mygotsx.Instance, tt *ui.Tester, wantGen uint64) {
		t.Helper()
		tt.Frame()
		if !tt.HasExactText("keep: 0") {
			t.Fatalf("old UI lost: %q", tt.Texts())
		}
		if ins.Err() != nil {
			t.Fatalf("failed reload changed Instance.Err: %v", ins.Err())
		}
		clickAndWait(t, tt, ins, "Inc", func() bool { return tt.HasExactText("keep: 1") }, "old UI still interactive")
		st := ins.ReloadStatus()
		if st.Generation != wantGen {
			t.Fatalf("generation changed on failed reload: %+v", st)
		}
	}

	t.Run("meta_error", func(t *testing.T) {
		_, ins, tt := setup(t, true)
		defer closeAndDone(t, ins, tt)
		err := ins.Reload(ctx, mygotsx.FromBytes([]byte(`export function __mygo_mount() { return 0; }`)))
		re := p4RequireReloadError(t, err, protocol.ReloadStageMeta)
		if re.Generation != 1 || re.Attempt != 1 {
			t.Fatalf("ReloadError = %+v", re)
		}
		var pe *protocol.ProtocolError
		if !errors.As(err, &pe) {
			t.Fatalf("inner error = %T, want *ProtocolError", err)
		}
		if protocol.CodeOf(err) != protocol.CodeProtocol {
			t.Fatalf("code = %q", protocol.CodeOf(err))
		}
		st := ins.ReloadStatus()
		if st.Failures != 1 || st.Rollbacks != 0 || st.LastFailureStage != protocol.ReloadStageMeta {
			t.Fatalf("status after meta failure = %+v", st)
		}
		assertOldIntact(t, ins, tt, 1)
	})

	t.Run("source_read_error", func(t *testing.T) {
		_, ins, tt := setup(t, true)
		defer closeAndDone(t, ins, tt)
		err := ins.Reload(ctx, mygotsx.FromBytes(nil))
		p4RequireReloadError(t, err, protocol.ReloadStageSource)
		var ce *protocol.CompileError
		if !errors.As(err, &ce) {
			t.Fatalf("inner error = %T, want *CompileError", err)
		}
		assertOldIntact(t, ins, tt, 1)
	})

	t.Run("archive_verification_error", func(t *testing.T) {
		pub, _, data := makeSignedModuleArchive(t, fixtureModule, nil)
		eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
		src := mygotsx.ModuleSource{Archive: data, TrustedKeys: []ed25519.PublicKey{pub}}
		ins, err := eng.Load(ctx, src, mygotsx.MountOptions{ID: "archive-matrix"})
		if err != nil {
			t.Fatalf("Load archive: %v", err)
		}
		tt := ui.NewTester(func() { ins.Render() }, 400, 300)
		defer closeAndDone(t, ins, tt)
		waitCond(t, tt, ins, func() bool { return tt.HasExactText("count: 0") }, "archive UI")
		tampered := rewriteZipEntry(t, data, archive.EntryName, func(b []byte) []byte {
			return append(append([]byte(nil), b...), []byte("\n// tampered\n")...)
		})
		bad := mygotsx.ModuleSource{Archive: tampered, TrustedKeys: []ed25519.PublicKey{pub}}
		err = ins.Reload(ctx, bad)
		p4RequireReloadError(t, err, protocol.ReloadStageArchive)
		var ae *archive.Error
		if !errors.As(err, &ae) {
			t.Fatalf("inner error = %T, want *archive.Error", err)
		}
		if protocol.CodeOf(err) != protocol.CodeArchive {
			t.Fatalf("code = %q", protocol.CodeOf(err))
		}
		tt.Frame()
		if !tt.HasExactText("count: 0") {
			t.Fatalf("archive UI lost: %q", tt.Texts())
		}
	})

	t.Run("compile_error", func(t *testing.T) {
		_, ins, tt := setup(t, true)
		defer closeAndDone(t, ins, tt)
		err := ins.Reload(ctx, mygotsx.FromBytes([]byte(fixtureMeta+`export function __mygo_mount( {`)))
		p4RequireReloadError(t, err, protocol.ReloadStageCompile)
		var ce *protocol.CompileError
		if !errors.As(err, &ce) {
			t.Fatalf("inner error = %T, want *CompileError", err)
		}
		if protocol.CodeOf(err) != protocol.CodeCompile {
			t.Fatalf("code = %q", protocol.CodeOf(err))
		}
		assertOldIntact(t, ins, tt, 1)
	})

	t.Run("module_build_error", func(t *testing.T) {
		eng, ins, tt := setup(t, true)
		defer closeAndDone(t, ins, tt)
		var arm atomic.Bool
		var cleanups atomic.Int64
		if err := eng.RegisterModule("host:flaky", func(sess mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
			sess.OnCleanup(func() { cleanups.Add(1) })
			if arm.Load() {
				return nil, errors.New("module factory boom")
			}
			return map[string]mygotsx.HostFunc{
				"ping": func(args []any) (any, error) { return "ok", nil },
			}, nil
		}); err != nil {
			t.Fatalf("RegisterModule: %v", err)
		}
		arm.Store(true)
		err := ins.Reload(ctx, mygotsx.FromBytes([]byte(p4TaggedModule("keep"))))
		p4RequireReloadError(t, err, protocol.ReloadStageModule)
		var rte *protocol.RuntimeError
		if !errors.As(err, &rte) {
			t.Fatalf("inner error = %T, want *RuntimeError", err)
		}
		if !strings.Contains(err.Error(), "module factory boom") {
			t.Fatalf("module error missing cause: %v", err)
		}
		if cleanups.Load() == 0 {
			t.Fatal("new host session cleanups did not run after module build failure")
		}
		st := ins.ReloadStatus()
		if st.Failures != 1 || st.Rollbacks != 0 {
			t.Fatalf("status = %+v", st)
		}
		assertOldIntact(t, ins, tt, 1)
	})

	t.Run("new_session_creation_error_rolls_back", func(t *testing.T) {
		_, ins, tt := setup(t, true)
		defer closeAndDone(t, ins, tt)
		topThrow := fixtureMeta + `throw new Error("top-level-boom"); export function __mygo_mount() { return 0; } export function __mygo_dispatch() {}`
		err := ins.Reload(ctx, mygotsx.FromBytes([]byte(topThrow)))
		p4RequireReloadError(t, err, protocol.ReloadStageSession)
		if !strings.Contains(err.Error(), "top-level-boom") {
			t.Fatalf("session error missing cause: %v", err)
		}
		st := ins.ReloadStatus()
		if st.Failures != 1 || st.Rollbacks != 1 || st.Generation != 1 {
			t.Fatalf("status after session failure = %+v", st)
		}
		assertOldIntact(t, ins, tt, 1)
	})

	t.Run("mount_error_rolls_back", func(t *testing.T) {
		_, ins, tt := setup(t, true)
		defer closeAndDone(t, ins, tt)
		mountThrow := fixtureMeta + `
import { batchCommit } from "__mygo_bridge";
export function __mygo_mount() { throw new Error("mount-boom"); }
export function __mygo_dispatch() {}
`
		err := ins.Reload(ctx, mygotsx.FromBytes([]byte(mountThrow)))
		p4RequireReloadError(t, err, protocol.ReloadStageMount)
		if !strings.Contains(err.Error(), "mount-boom") {
			t.Fatalf("mount error missing cause: %v", err)
		}
		st := ins.ReloadStatus()
		if st.Failures != 1 || st.Rollbacks != 1 || st.Generation != 1 {
			t.Fatalf("status after mount failure = %+v", st)
		}
		assertOldIntact(t, ins, tt, 1)
	})

	t.Run("canceled_before_start", func(t *testing.T) {
		_, ins, tt := setup(t, true)
		defer closeAndDone(t, ins, tt)
		cctx, cancel := context.WithCancel(ctx)
		cancel()
		err := ins.Reload(cctx, mygotsx.FromBytes([]byte(p4TaggedModule("unused"))))
		p4RequireReloadError(t, err, protocol.ReloadStageCancel)
		var te *protocol.TimeoutError
		if !errors.As(err, &te) {
			t.Fatalf("inner error = %T, want *TimeoutError", err)
		}
		if protocol.CodeOf(err) != protocol.CodeTimeout {
			t.Fatalf("code = %q", protocol.CodeOf(err))
		}
		st := ins.ReloadStatus()
		if st.Failures != 1 || st.Rollbacks != 0 {
			t.Fatalf("status after early cancel = %+v", st)
		}
		assertOldIntact(t, ins, tt, 1)
	})

	t.Run("canceled_during_session_staging_rolls_back", func(t *testing.T) {
		_, ins, tt := setup(t, true)
		defer closeAndDone(t, ins, tt)
		busy := fixtureMeta + `while (true) {} export function __mygo_mount() { return 0; } export function __mygo_dispatch() {}`
		cctx, cancel := context.WithTimeout(ctx, 40*time.Millisecond)
		defer cancel()
		err := ins.Reload(cctx, mygotsx.FromBytes([]byte(busy)))
		if err == nil {
			t.Fatal("busy top-level reload unexpectedly succeeded")
		}
		var te *protocol.TimeoutError
		if !errors.As(err, &te) || protocol.CodeOf(err) != protocol.CodeTimeout {
			t.Fatalf("err = %T (%v), want timeout", err, err)
		}
		stage := protocol.ReloadStageOf(err)
		if stage != protocol.ReloadStageCancel && stage != protocol.ReloadStageSession {
			t.Fatalf("stage = %q, want cancel/session", stage)
		}
		if stage == protocol.ReloadStageCancel {
			var re *protocol.ReloadError
			errors.As(err, &re)
			if re == nil || re.Attempt == 0 {
				t.Fatalf("missing ReloadError: %v", err)
			}
		}
		assertOldIntact(t, ins, tt, 1)
	})

	t.Run("repeat_reload_and_recover_after_failures", func(t *testing.T) {
		_, ins, tt := setup(t, true)
		defer closeAndDone(t, ins, tt)
		for i := 0; i < 3; i++ {
			if err := ins.Reload(ctx, mygotsx.FromBytes([]byte(p4TaggedModule(fmt.Sprintf("cycle%d", i))))); err != nil {
				t.Fatalf("reload %d: %v", i, err)
			}
			want := fmt.Sprintf("cycle%d: 0", i)
			waitCond(t, tt, ins, func() bool { return tt.HasExactText(want) }, "cycle view")
		}
		// Failed compiles in between do not advance the generation.
		for i := 0; i < 2; i++ {
			err := ins.Reload(ctx, mygotsx.FromBytes([]byte(fixtureMeta+`export function (`)))
			p4RequireReloadError(t, err, protocol.ReloadStageCompile)
		}
		if err := ins.Reload(ctx, mygotsx.FromBytes([]byte(p4TaggedModule("recovered")))); err != nil {
			t.Fatalf("recovery reload: %v", err)
		}
		waitCond(t, tt, ins, func() bool { return tt.HasExactText("recovered: 0") }, "recovered view")
		st := ins.ReloadStatus()
		if st.Generation != 5 || st.Attempts != 6 || st.Successes != 4 || st.Failures != 2 || st.Rollbacks != 0 {
			t.Fatalf("status = %+v", st)
		}
		stats := ins.Stats()
		if stats.Generation != 5 || stats.ReloadAttempts != 6 || stats.ReloadSuccesses != 4 || stats.ReloadFailures != 2 {
			t.Fatalf("stats reload counters = %+v", stats)
		}
		d := ins.Diagnostics()
		if d.Reload.Generation != 5 || d.Reload.Attempts != 6 || d.Reload.LastFailureStage != protocol.ReloadStageCompile {
			t.Fatalf("Diagnostics.Reload = %+v", d.Reload)
		}
	})
}

func rewriteZipEntry(t *testing.T, data []byte, name string, fn func([]byte) []byte) []byte {
	t.Helper()
	zr, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		t.Fatal(err)
	}
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	for _, f := range zr.File {
		rc, err := f.Open()
		if err != nil {
			t.Fatal(err)
		}
		var b bytes.Buffer
		_, _ = b.ReadFrom(rc)
		rc.Close()
		if f.Name == name {
			b.Reset()
			b.Write(fn(b.Bytes()))
		}
		fw, err := zw.Create(f.Name)
		if err != nil {
			t.Fatal(err)
		}
		_, _ = fw.Write(b.Bytes())
	}
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func TestReloadErrorOverlayDevAndReleaseModes(t *testing.T) {
	ctx := context.Background()
	throwTSX := `
import { signal, Column, Button, Text } from "@mygo-tsx/core";
export default function App() {
  const broken = signal(false);
  return <Column>
    <Button label="Throw" hidden={() => (broken.get() ? "bad" : false)} onClick={() => broken.set(true)}>Throw</Button>
    <Text>healthy</Text>
  </Column>;
}
`
	t.Run("dev_overlay_shows_structured_context_and_reload_history", func(t *testing.T) {
		eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
		ins, tt := loadTSX(t, eng, throwTSX, mygotsx.MountOptions{ID: "dev-overlay"})
		defer p4CloseNoErr(t, ins, tt)
		waitCond(t, tt, ins, func() bool { return tt.HasExactText("Throw") }, "mount")
		if err := tt.Click("Throw"); err != nil {
			t.Fatal(err)
		}
		deadline := time.Now().Add(3 * time.Second)
		for {
			tt.Frame()
			texts := strings.Join(tt.Texts(), "\n")
			if strings.Contains(texts, "界面渲染错误") && strings.Contains(texts, "组件路径: Box > Column > Button") {
				break
			}
			if time.Now().After(deadline) {
				t.Fatalf("dev error overlay missing; texts=%q err=%v", tt.Texts(), ins.Err())
			}
			time.Sleep(5 * time.Millisecond)
		}
		// A failed compile reload updates the visible overlay reload metadata
		// without replacing the old Session or clearing its error.
		err := ins.Reload(ctx, mygotsx.FromBytes([]byte(fixtureMeta+`export function __mygo_mount( {`)))
		p4RequireReloadError(t, err, protocol.ReloadStageCompile)
		// A failed mount reload adds a rollback count.
		err = ins.Reload(ctx, mygotsx.FromBytes([]byte(fixtureMeta+`
import { batchCommit } from "__mygo_bridge";
export function __mygo_mount() { throw new Error("overlay-mount"); }
export function __mygo_dispatch() {}
`)))
		p4RequireReloadError(t, err, protocol.ReloadStageMount)
		deadline = time.Now().Add(3 * time.Second)
		for {
			tt.Frame()
			texts := strings.Join(tt.Texts(), "\n")
			if strings.Contains(texts, "错误类型: render") &&
				strings.Contains(texts, "属性: hidden") &&
				strings.Contains(texts, "重载: 世代 1 · 尝试 2（成功 0 / 失败 2 / 回滚 1）") &&
				strings.Contains(texts, "最近成功重载: 初始加载（世代 1）") &&
				strings.Contains(texts, "最近失败重载: 第 2 次尝试（阶段 mount，保留世代 1）") {
				break
			}
			if time.Now().After(deadline) {
				t.Fatalf("dev overlay reload metadata missing; texts=%q", tt.Texts())
			}
			time.Sleep(5 * time.Millisecond)
		}
		var sawTitle, sawDetail, sawReload bool
		for _, a := range tt.AccessAll() {
			switch {
			case a.Role == ui.RoleText && a.Name == "界面渲染错误":
				sawTitle = true
			case a.Role == ui.RoleText && a.Name == "重新加载":
				sawReload = true
			case a.Role == ui.RoleButton && a.Name == "重新加载":
				sawReload = true
			}
			if a.Role == ui.RoleText && strings.Contains(a.Name, "重载:") {
				sawDetail = true
			}
		}
		if !sawTitle || !sawReload {
			t.Fatalf("error overlay accessible names missing: title=%v reload=%v all=%+v", sawTitle, sawReload, tt.AccessAll())
		}
		_ = sawDetail
		// Clicking 重新加载 recovers the last good source and clears the error.
		if err := tt.Click("重新加载"); err != nil {
			t.Fatalf("click reload: %v", err)
		}
		deadline = time.Now().Add(4 * time.Second)
		for {
			tt.Frame()
			if tt.HasExactText("Throw") && !tt.HasExactText("界面渲染错误") && ins.Err() == nil {
				break
			}
			if time.Now().After(deadline) {
				t.Fatalf("reload button did not recover: texts=%q err=%v", tt.Texts(), ins.Err())
			}
			time.Sleep(5 * time.Millisecond)
		}
		st := ins.ReloadStatus()
		if st.Generation != 2 || st.Attempts != 3 || st.Successes != 1 || st.Failures != 2 || st.Rollbacks != 1 {
			t.Fatalf("status after recovery = %+v", st)
		}
	})

	t.Run("release_overlay_degrades_details", func(t *testing.T) {
		eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: false, ExecTimeout: 2 * time.Second})
		runtimeThrow := fixtureMeta + `
import { createNode, insertChild, addEvent, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  const root = createNode("Column", {});
  const b = createNode("Button", { text: "Boom" });
  insertChild(root, b, 0);
  addEvent(b, "click", 1);
  batchCommit();
  return root;
}
export function __mygo_dispatch(cbId) { if (cbId === 1) { throw new Error("release-boom"); } }
`
		ins, err := eng.Load(ctx, mygotsx.FromBytes([]byte(runtimeThrow)), mygotsx.MountOptions{ID: "release-overlay"})
		if err != nil {
			t.Fatal(err)
		}
		tt := ui.NewTester(func() { ins.Render() }, 400, 300)
		defer p4CloseNoErr(t, ins, tt)
		waitCond(t, tt, ins, func() bool { return tt.HasExactText("Boom") }, "mount")
		if err := tt.Click("Boom"); err != nil {
			t.Fatal(err)
		}
		deadline := time.Now().Add(3 * time.Second)
		for {
			tt.Frame()
			if tt.HasExactText("界面渲染错误") && ins.Err() != nil {
				break
			}
			if time.Now().After(deadline) {
				t.Fatalf("release error card missing: %q", tt.Texts())
			}
			time.Sleep(5 * time.Millisecond)
		}
		texts := strings.Join(tt.Texts(), "\n")
		if !strings.Contains(texts, "错误类型: runtime") || !strings.Contains(texts, "release-boom") {
			t.Fatalf("release overlay missing baseline category/message: %q", texts)
		}
		for _, forbidden := range []string{"调用栈:", "组件路径:", "阶段:", "最近失败重载:", "最近成功重载:"} {
			if strings.Contains(texts, forbidden) {
				t.Fatalf("release overlay leaked detailed diagnostics %q: %q", forbidden, texts)
			}
		}
		if !strings.Contains(texts, "重载: 世代 1 · 尝试 0 · 失败 0") {
			t.Fatalf("release overlay missing compact reload summary: %q", texts)
		}
		var sawTitle, sawMessage, sawReload bool
		for _, a := range tt.AccessAll() {
			switch {
			case a.Role == ui.RoleText && a.Name == "界面渲染错误":
				sawTitle = true
			case a.Role == ui.RoleText && strings.Contains(a.Name, "release-boom"):
				sawMessage = true
			case a.Role == ui.RoleButton && a.Name == "重新加载":
				sawReload = true
			}
		}
		if !sawTitle || !sawMessage || !sawReload {
			t.Fatalf("release overlay accessible names: title=%v message=%v reload=%v all=%+v", sawTitle, sawMessage, sawReload, tt.AccessAll())
		}
	})
}

func TestReloadConcurrentWithCloseAndOtherReloads(t *testing.T) {
	ctx := context.Background()
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	src := mygotsx.FromBytes([]byte(p4TaggedModule("concurrent")))

	// Concurrent Reload calls are serialized; every success advances the
	// generation, and the UI keeps working afterwards.
	ins, err := eng.Load(ctx, src, mygotsx.MountOptions{ID: "concurrent-reload"})
	if err != nil {
		t.Fatal(err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 400, 300)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("concurrent: 0") }, "mount")
	stop := make(chan struct{})
	var frameWG sync.WaitGroup
	frameWG.Add(1)
	go func() {
		defer frameWG.Done()
		for {
			select {
			case <-stop:
				return
			default:
				tt.Frame()
				time.Sleep(1 * time.Millisecond)
			}
		}
	}()
	var wg sync.WaitGroup
	errs := make(chan error, 8)
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			errs <- ins.Reload(ctx, src)
		}()
	}
	wg.Wait()
	close(errs)
	for err := range errs {
		if err != nil {
			t.Fatalf("concurrent Reload: %v", err)
		}
	}
	close(stop)
	frameWG.Wait()
	if st := ins.ReloadStatus(); st.Generation != 9 || st.Successes != 8 || st.Attempts != 8 || st.Failures != 0 {
		t.Fatalf("concurrent reload status = %+v", st)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("concurrent: 0") }, "post-concurrent UI")
	clickAndWait(t, tt, ins, "Inc", func() bool { return tt.HasExactText("concurrent: 1") }, "post-concurrent click")
	closeAndDone(t, ins, tt)

	// Reload racing Close: both are serialized. Either Reload runs first and
	// succeeds, or Close wins and Reload returns ErrClosed; no deadlock, panic
	// or stuck goroutine/cleanup.
	for iter := 0; iter < 12; iter++ {
		ins2, err := eng.Load(ctx, src, mygotsx.MountOptions{ID: fmt.Sprintf("race-%d", iter)})
		if err != nil {
			t.Fatalf("iter %d Load: %v", iter, err)
		}
		tt2 := ui.NewTester(func() { ins2.Render() }, 400, 300)
		waitFrameUntil(t, tt2, ins2, func() bool { return tt2.HasExactText("concurrent: 0") }, "race mount")
		var reloadErr, closeErr error
		start := make(chan struct{})
		var raceWG sync.WaitGroup
		raceWG.Add(2)
		go func() {
			defer raceWG.Done()
			<-start
			reloadErr = ins2.Reload(ctx, src)
		}()
		go func() {
			defer raceWG.Done()
			<-start
			closeErr = ins2.Close()
		}()
		close(start)
		raceWG.Wait()
		if closeErr != nil {
			t.Fatalf("iter %d Close: %v", iter, closeErr)
		}
		if reloadErr != nil && reloadErr != protocol.ErrClosed {
			t.Fatalf("iter %d Reload: %v", iter, reloadErr)
		}
		// Drain UI cleanup so Done closes; bound the wait.
		done := ins2.Done()
		deadline := time.Now().Add(2 * time.Second)
		for {
			tt2.Frame()
			select {
			case <-done:
				goto drained
			default:
			}
			if time.Now().After(deadline) {
				t.Fatalf("iter %d Done timeout (reloadErr=%v)", iter, reloadErr)
			}
			time.Sleep(2 * time.Millisecond)
		}
	drained:
		if err := ins2.Wait(ctx); err != nil {
			t.Fatalf("iter %d Wait: %v", iter, err)
		}
		tt2.Close()
		if reloadErr == protocol.ErrClosed {
			d := ins2.Diagnostics()
			if d.State != "closed" {
				t.Fatalf("iter %d Diagnostics = %+v", iter, d)
			}
		}
	}
}

func p4CloseNoErr(t *testing.T, ins *mygotsx.Instance, tt *ui.Tester) {
	t.Helper()
	_ = ins.Close()
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Errorf("Done timeout")
	}
	tt.Close()
}

func TestReloadDiagnosticsJSONShape(t *testing.T) {
	// Diagnostics.Reload and ReloadError fields are JSON-friendly for host logs.
	b, err := json.Marshal(mygotsx.ReloadStatus{Generation: 2, Attempts: 3, Failures: 1})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(b), `"Generation":2`) && !strings.Contains(string(b), `"generation":2`) {
		t.Fatalf("unexpected JSON: %s", b)
	}
}
