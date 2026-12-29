package reconciler

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"mygotsx/protocol"
	"mygotsx/runtime"
)

type p0Dispatcher struct {
	mu    sync.Mutex
	queue []func()
}

func (d *p0Dispatcher) Post(fn func()) {
	d.mu.Lock()
	d.queue = append(d.queue, fn)
	d.mu.Unlock()
}

func (d *p0Dispatcher) Drain() {
	for {
		d.mu.Lock()
		q := d.queue
		d.queue = nil
		d.mu.Unlock()
		if len(q) == 0 {
			return
		}
		for _, fn := range q {
			fn()
		}
	}
}

type p0Applier struct {
	mu  sync.Mutex
	ops []protocol.Op
}

func (a *p0Applier) ApplyBatch(ops []protocol.Op) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.ops = append(a.ops, ops...)
	return nil
}

func (a *p0Applier) Cleanup() {}

func (a *p0Applier) opCount() int {
	a.mu.Lock()
	defer a.mu.Unlock()
	return len(a.ops)
}

func newP0Session(t *testing.T, src string) (*Session, *p0Dispatcher, *p0Applier) {
	t.Helper()
	compiler := runtime.NewCompiler()
	mod, err := compiler.Compile(context.Background(), "p0-test.js", []byte(src), nil)
	if err != nil {
		t.Fatalf("compile: %v", err)
	}
	disp := &p0Dispatcher{}
	app := &p0Applier{}
	sess, err := NewSession(context.Background(), Options{
		Compiler:    compiler,
		Module:      mod,
		Dispatcher:  disp,
		Applier:     app,
		ExecTimeout: time.Second,
	})
	if err != nil {
		t.Fatalf("NewSession: %v", err)
	}
	if _, err := sess.Mount(context.Background()); err != nil {
		t.Fatalf("Mount: %v", err)
	}
	t.Cleanup(func() {
		_ = sess.Close()
		disp.Drain()
		<-sess.Done()
	})
	return sess, disp, app
}

// TestHostBatchCommitAtomicValidation verifies that a batch with a failing op
// leaves neither handle-table changes nor pending buffered operations behind.
func TestHostBatchCommitAtomicValidation(t *testing.T) {
	const src = `
import { batchCommit } from "__mygo_bridge";
export function __mygo_mount() { return 1; }
export function badBatch() {
  batchCommit([
    { op: "createNode", id: 10, type: "Text", props: { text: "first" } },
    { op: "createNode", id: 10, type: "Text", props: { text: "duplicate" } }
  ]);
}
export function registerOne() {
  batchCommit([{ op: "registerStyles", styles: { 1: { p: 4 } } }]);
}
export function registerManyWithDuplicate() {
  const styles = {};
  for (let i = 2; i <= 70; i++) styles[i] = { p: i };
  styles[1] = { p: 8 };
  batchCommit([{ op: "registerStyles", styles }]);
}
`
	sess, disp, app := newP0Session(t, src)
	disp.Drain()

	if _, err := sess.Script().Call(context.Background(), "badBatch"); err == nil {
		t.Fatal("batch with duplicate node id succeeded")
	}
	if sess.NodeCount() != 0 || sess.PendingOps() != 0 {
		t.Fatalf("failed batch leaked handle/pending state: nodes=%d pending=%d", sess.NodeCount(), sess.PendingOps())
	}
	disp.Drain()
	if app.opCount() != 0 {
		t.Fatalf("failed batch posted %d ops to UI", app.opCount())
	}

	// RegisterStyles must validate every entry before committing any style ID.
	if _, err := sess.Script().Call(context.Background(), "registerOne"); err != nil {
		t.Fatalf("registerOne: %v", err)
	}
	disp.Drain()
	if sess.StyleCount() != 1 {
		t.Fatalf("StyleCount after registerOne = %d, want 1", sess.StyleCount())
	}
	_, err := sess.Script().Call(context.Background(), "registerManyWithDuplicate")
	if err == nil {
		t.Fatal("registerStyles batch with duplicate style id succeeded")
	}
	var be *protocol.BridgeError
	if !errors.As(err, &be) || !strings.Contains(err.Error(), "style ID already registered") {
		t.Fatalf("registerStyles error = %T (%v), want duplicate style BridgeError", err, err)
	}
	if sess.StyleCount() != 1 {
		t.Fatalf("failed registerStyles partially registered styles: StyleCount=%d, want 1", sess.StyleCount())
	}
}

// TestApplyHotUpdateFailureClearsGoSideBuffers simulates a hot update script
// that queues a valid Go-side op through the bridge and then throws. The
// rolled-back transaction must restore handle tables/pending ops and must never
// post the staged op to the UI.
func TestApplyHotUpdateFailureClearsGoSideBuffers(t *testing.T) {
	hostSrc := []byte(`
const host = globalThis["__test_p0_queue_host"];
delete globalThis["__test_p0_queue_host"];
export function queue() { return host.queue(); }
`)
	modSrc := []byte(`
import { queue } from "host:p0queue";
globalThis.__p0_queue = queue;
export function __mygo_mount() { return 1; }
export function __mygo_dispatch() {}
`)
	compiler := runtime.NewCompiler()
	mod, err := compiler.Compile(context.Background(), "p0-hmr.js", modSrc, map[string][]byte{"host:p0queue": hostSrc})
	if err != nil {
		t.Fatalf("compile: %v", err)
	}
	disp := &p0Dispatcher{}
	app := &p0Applier{}
	var sess *Session
	hostFn := func(args []any) (any, error) {
		op := `[{"op":"createNode","id":77,"type":"Text","props":{"text":"ghost"}}]`
		return sess.hostBatchCommit([]any{op})
	}
	sess, err = NewSession(context.Background(), Options{
		Compiler:    compiler,
		Module:      mod,
		Dispatcher:  disp,
		Applier:     app,
		ExecTimeout: time.Second,
		Modules: []runtime.HostModule{{
			Specifier: "host:p0queue",
			Global:    "__test_p0_queue_host",
			Source:    hostSrc,
			Host:      map[string]runtime.HostFunc{"queue": hostFn},
		}},
	})
	if err != nil {
		t.Fatalf("NewSession: %v", err)
	}
	if _, err := sess.Mount(context.Background()); err != nil {
		t.Fatalf("Mount: %v", err)
	}
	disp.Drain()

	script := []byte(`globalThis.__p0_queue(); throw new Error("hmr-fail");`)
	_, err = sess.ApplyHotUpdate(context.Background(), "ui.tsx", nil, script)
	if err == nil {
		t.Fatal("hot update script failure succeeded")
	}
	if protocol.HotUpdateStageOf(err) != protocol.HotUpdateStageScript {
		t.Fatalf("stage = %q, want script (err=%v)", protocol.HotUpdateStageOf(err), err)
	}
	if sess.NodeCount() != 0 || sess.PendingOps() != 0 {
		t.Fatalf("failed HMR leaked Go buffers: nodes=%d pending=%d", sess.NodeCount(), sess.PendingOps())
	}
	disp.Drain()
	if app.opCount() != 0 {
		t.Fatalf("failed HMR posted %d staged ops to UI", app.opCount())
	}
	if err := sess.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	disp.Drain()
	<-sess.Done()
}
