package threadingphase0

import (
	"errors"
	"fmt"
	"sync/atomic"
	"testing"
	"time"

	"github.com/MoeForge/moejs"
	"github.com/MoeForge/moejs/eventloop"
	"github.com/egoist/mygo/ui"
)

// Dispatcher is the only UI-thread entry point adapter/mygo needs. In a real
// window the implementation wraps ui.Context.Post (main-thread dispatch); in
// headless tests it wraps the Context captured from ui.NewTester's view.
type Dispatcher interface {
	Post(fn func())
}

type contextDispatcher struct {
	c      *ui.Context
	posted chan struct{}
}

func (d *contextDispatcher) Post(fn func()) {
	d.c.Post(fn)
	if d.posted != nil {
		select {
		case d.posted <- struct{}{}:
		default:
		}
	}
}

type op struct {
	kind string
	text string
}

// Session owns one moejs Runtime + eventloop. All fields touched from the JS
// goroutine (pending) are owned by that goroutine; the UI model is touched
// only in apply, which runs on the UI thread via Dispatcher.Post.
type Session struct {
	rt   *moejs.Runtime
	loop *eventloop.Loop

	closed  atomic.Bool
	pending []op

	dispatch Dispatcher
	apply    func([]op)
	cleanup  func()

	runHook   moejs.Hook
	eventHook moejs.Hook
	spinHook  moejs.Hook
	spinCh    chan struct{}

	// UI-side counters, read after a Tester frame.
	batches int
	applied int
}

func newSession(t testing.TB, dispatch Dispatcher, apply func([]op), cleanup func()) *Session {
	t.Helper()
	s := &Session{dispatch: dispatch, apply: apply, cleanup: cleanup}

	bridgeMod, err := moejs.Compile("__mygo_bridge.js", `
const host = globalThis.__mygo_host;
export function setText(text) { host.setText(String(text)); }
export function increment() { host.increment(); }
export function commit() { host.commit(); }
`)
	if err != nil {
		t.Fatal(err)
	}
	coreMod, err := moejs.Compile("@mygo-tsx/core.js", `
import { setText, increment, commit } from "__mygo_bridge";
export function runBatch(a, b) {
  setText(a);
  setText(b);
  increment();
  commit();
  return "ok";
}
export function onEvent(name) {
  if (name === "click") {
    increment();
    commit();
  }
  return name;
}
export function spin() {
  globalThis.__mygo_host.enterSpin();
  for (;;) {}
}
`)
	if err != nil {
		t.Fatal(err)
	}
	entry, err := moejs.Compile("ui.js", `
import { runBatch, onEvent, spin } from "@mygo-tsx/core";
export { runBatch, onEvent, spin };
export function ping() { return "pong"; }
`)
	if err != nil {
		t.Fatal(err)
	}
	modules := map[string]*moejs.Module{
		"__mygo_bridge":  bridgeMod,
		"@mygo-tsx/core": coreMod,
	}
	linked, err := moejs.Link(entry, func(_ moejs.Referrer, specifier string) (*moejs.Module, error) {
		if m, ok := modules[specifier]; ok {
			return m, nil
		}
		return nil, fmt.Errorf("unknown module %q", specifier)
	})
	if err != nil {
		t.Fatal(err)
	}

	s.rt = moejs.NewRuntime(moejs.Options{})
	spinCh := make(chan struct{}, 1)
	s.spinCh = spinCh
	enterSpin := moejs.NativeFunc(func(_ *moejs.Realm, _ moejs.Value, _ []moejs.Value) (moejs.Value, error) {
		select {
		case spinCh <- struct{}{}:
		default:
		}
		return moejs.Undefined(), nil
	})
	// Host functions enter the JS runtime through SetGlobal. The Resolver only
	// supplies JS module source; it cannot export Go functions directly.
	host := map[string]any{
		"setText": moejs.NativeFunc(func(_ *moejs.Realm, _ moejs.Value, args []moejs.Value) (moejs.Value, error) {
			s.pending = append(s.pending, op{kind: "text", text: moejs.Arg(args, 0).String()})
			return moejs.Undefined(), nil
		}),
		"increment": moejs.NativeFunc(func(_ *moejs.Realm, _ moejs.Value, _ []moejs.Value) (moejs.Value, error) {
			s.pending = append(s.pending, op{kind: "increment"})
			return moejs.Undefined(), nil
		}),
		"commit": moejs.NativeFunc(func(_ *moejs.Realm, _ moejs.Value, _ []moejs.Value) (moejs.Value, error) {
			if s.closed.Load() {
				s.pending = nil
				return moejs.Undefined(), nil
			}
			batch := s.pending
			s.pending = nil
			if len(batch) == 0 {
				return moejs.Undefined(), nil
			}
			s.dispatch.Post(func() {
				if s.closed.Load() {
					return
				}
				s.batches++
				s.applied += len(batch)
				s.apply(batch)
			})
			return moejs.Undefined(), nil
		}),
		"enterSpin": enterSpin,
	}
	if err := s.rt.SetGlobal("__mygo_host", host); err != nil {
		t.Fatal(err)
	}
	if err := s.rt.Load(linked); err != nil {
		t.Fatal(err)
	}
	s.loop, err = eventloop.New(s.rt, eventloop.Options{})
	if err != nil {
		t.Fatal(err)
	}
	s.runHook, err = linked.Hook("runBatch")
	if err != nil {
		t.Fatal(err)
	}
	s.eventHook, err = linked.Hook("onEvent")
	if err != nil {
		t.Fatal(err)
	}
	s.spinHook, err = linked.Hook("spin")
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func (s *Session) Start() error {
	return s.loop.Start()
}

func (s *Session) CallOnLoop(h moejs.Hook, args ...moejs.Value) (string, error) {
	type result struct {
		v   string
		err error
	}
	ch := make(chan result, 1)
	if !s.loop.RunOnLoop(func(rt *moejs.Runtime) {
		res, err := rt.Call(h, args...)
		if err != nil {
			ch <- result{err: err}
			return
		}
		ch <- result{v: res.String()}
	}) {
		return "", errors.New("loop terminated")
	}
	select {
	case r := <-ch:
		return r.v, r.err
	case <-time.After(2 * time.Second):
		return "", errors.New("call timed out")
	}
}

// SendEvent is the UI -> JS direction: it only posts to the loop and never
// blocks the UI thread waiting for JS.
func (s *Session) SendEvent(name string) {
	if s.closed.Load() {
		return
	}
	s.loop.RunOnLoop(func(rt *moejs.Runtime) {
		if s.closed.Load() {
			return
		}
		_, _ = rt.Call(s.eventHook, moejs.String(name))
	})
}

// Close marks the session closed, terminates the event loop with interrupt,
// and posts UI cleanup. It must not be called on the JS goroutine.
func (s *Session) Close() error {
	if !s.closed.CompareAndSwap(false, true) {
		return nil
	}
	done := make(chan struct{})
	go func() {
		s.loop.Terminate()
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		return errors.New("event loop did not terminate")
	}
	if s.dispatch != nil && s.cleanup != nil {
		s.dispatch.Post(s.cleanup)
	}
	return nil
}

func TestJSQueueToUIThreadBatch(t *testing.T) {
	var (
		text  *ui.Signal[string]
		count *ui.Signal[int]
		ctx   *ui.Context
	)
	tt := ui.NewTester(func() {
		ctx = ui.Current()
		text = ui.NewSignal("initial")
		count = ui.NewSignal(0)
		ui.Column().Children(func() {
			ui.Text(text).Label("js-text")
			ui.Textf("count: %d", count).Label("js-count")
			ui.Button("from-ui").OnClick(func() {})
		})
	}, 320, 160)
	t.Cleanup(tt.Close)

	dispatcher := &contextDispatcher{c: ctx, posted: make(chan struct{}, 4)}
	session := newSession(t, dispatcher, func(ops []op) {
		for _, o := range ops {
			switch o.kind {
			case "text":
				text.Set(o.text)
			case "increment":
				count.Update(func(n int) int { return n + 1 })
			}
		}
	}, func() {
		text.Set("")
	})
	if err := session.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = session.Close() })

	// JS runs on its own event-loop goroutine and queues a single batch of
	// three ops. The UI thread (test goroutine) must do nothing until Frame()
	// drains c.Post, proving JS never touches MyGo signals directly.
	callDone := make(chan error, 1)
	go func() {
		got, err := session.CallOnLoop(session.runHook, moejs.String("first"), moejs.String("second"))
		if err == nil && got != "ok" {
			err = fmt.Errorf("runBatch returned %q", got)
		}
		callDone <- err
	}()
	select {
	case <-dispatcher.posted:
	case <-time.After(2 * time.Second):
		t.Fatal("JS did not post a UI batch")
	}
	if err := <-callDone; err != nil {
		t.Fatal(err)
	}
	if got := text.Peek(); got != "initial" {
		t.Fatalf("UI signal changed before Frame: %q", got)
	}
	tt.Frame()
	if got := text.Peek(); got != "second" {
		t.Fatalf("text after batch = %q, want second", got)
	}
	if count.Peek() != 1 {
		t.Fatalf("count after batch = %d, want 1", count.Peek())
	}
	if session.batches != 1 || session.applied != 3 {
		t.Fatalf("batches=%d applied=%d, want 1 batch / 3 ops", session.batches, session.applied)
	}
	if !tt.HasExactText("second") || !tt.HasExactText("count: 1") {
		t.Fatalf("UI texts = %q", tt.Texts())
	}
}

func TestUIToJSAndBack(t *testing.T) {
	var (
		text  *ui.Signal[string]
		count *ui.Signal[int]
		ctx   *ui.Context
	)
	tt := ui.NewTester(func() {
		ctx = ui.Current()
		text = ui.NewSignal("ready")
		count = ui.NewSignal(0)
		ui.Column().Children(func() {
			ui.Text(text).Label("js-text")
			ui.Textf("count: %d", count).Label("js-count")
		})
	}, 320, 160)
	t.Cleanup(tt.Close)

	dispatcher := &contextDispatcher{c: ctx, posted: make(chan struct{}, 4)}
	var session *Session
	session = newSession(t, dispatcher, func(ops []op) {
		for _, o := range ops {
			switch o.kind {
			case "text":
				text.Set(o.text)
			case "increment":
				count.Update(func(n int) int { return n + 1 })
			}
		}
	}, func() {})
	if err := session.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = session.Close() })

	// Simulate a native button click on the UI thread: the handler only posts
	// an event to the JS loop and returns immediately.
	session.SendEvent("click")
	select {
	case <-dispatcher.posted:
	case <-time.After(2 * time.Second):
		t.Fatal("JS event did not produce a UI batch")
	}
	tt.Frame()
	if count.Peek() != 1 || !tt.HasExactText("count: 1") {
		t.Fatalf("count=%d texts=%q", count.Peek(), tt.Texts())
	}
}

func TestCloseWhileJSSpinningNoDeadlock(t *testing.T) {
	var (
		text *ui.Signal[string]
		ctx  *ui.Context
	)
	tt := ui.NewTester(func() {
		ctx = ui.Current()
		text = ui.NewSignal("ready")
		ui.Column().Children(func() {
			ui.Text(text).Label("js-text")
		})
	}, 320, 160)
	t.Cleanup(tt.Close)

	dispatcher := &contextDispatcher{c: ctx}
	cleaned := false
	session := newSession(t, dispatcher, func(ops []op) {
		for _, o := range ops {
			if o.kind == "text" {
				text.Set(o.text)
			}
		}
	}, func() {
		cleaned = true
		text.Set("")
	})
	if err := session.Start(); err != nil {
		t.Fatal(err)
	}

	// Start an endless JS loop on the loop goroutine.
	if !session.loop.RunOnLoop(func(rt *moejs.Runtime) {
		_, _ = rt.Call(session.spinHook)
	}) {
		t.Fatal("failed to post spin task")
	}
	select {
	case <-session.spinCh:
	case <-time.After(2 * time.Second):
		t.Fatal("JS never entered the infinite loop")
	}

	closeDone := make(chan error, 1)
	go func() { closeDone <- session.Close() }()
	select {
	case err := <-closeDone:
		if err != nil {
			t.Fatalf("Close: %v", err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("Close deadlocked while JS was spinning")
	}
	// Cleanup was posted to the UI dispatcher; draining it happens on Frame.
	tt.Frame()
	if !cleaned {
		t.Fatal("UI cleanup did not run on the UI thread")
	}
	if tt.HasExactText("ready") {
		t.Fatalf("text not cleared by cleanup: %q", tt.Texts())
	}
	if session.pending != nil {
		t.Fatalf("pending ops not cleared: %v", session.pending)
	}
}
