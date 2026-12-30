package reconciler_test

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"mygotsx/protocol"
	"mygotsx/reconciler"
	"mygotsx/runtime"
)

type fakeHostActions struct {
	mu          sync.Mutex
	clipboard   string
	writes      []string
	openCalls   []string
	pickCalls   []protocol.HostFilePickOptions
	pickResult  []string
	pickErr     error
	state       protocol.HostWindowState
	stateOK     bool
	zoomCalls   []float64
	zoomResult  float64
	dropNext    int
	dropSubs    map[int]func([]string)
	dropCancel  []int
	openErr     error
	clipReadErr error
}

func (f *fakeHostActions) ClipboardWriteText(ctx context.Context, text string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.writes = append(f.writes, text)
	f.clipboard = text
	return nil
}

func (f *fakeHostActions) ClipboardReadText(ctx context.Context) (string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.clipboard, f.clipReadErr
}

func (f *fakeHostActions) OpenURL(ctx context.Context, rawURL string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.openCalls = append(f.openCalls, rawURL)
	return f.openErr
}

func (f *fakeHostActions) PickFiles(ctx context.Context, options protocol.HostFilePickOptions) ([]string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.pickCalls = append(f.pickCalls, options)
	if f.pickErr != nil {
		return nil, f.pickErr
	}
	return append([]string(nil), f.pickResult...), nil
}

func (f *fakeHostActions) SubscribeFileDrop(fn func(paths []string)) (func(), error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.dropNext++
	id := f.dropNext
	if f.dropSubs == nil {
		f.dropSubs = make(map[int]func([]string))
	}
	f.dropSubs[id] = fn
	return func() {
		f.mu.Lock()
		defer f.mu.Unlock()
		delete(f.dropSubs, id)
		f.dropCancel = append(f.dropCancel, id)
	}, nil
}

func (f *fakeHostActions) WindowState() (protocol.HostWindowState, bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.state, f.stateOK
}

func (f *fakeHostActions) SetWindowZoom(ctx context.Context, zoom float64) (float64, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.zoomCalls = append(f.zoomCalls, zoom)
	if f.zoomResult > 0 {
		return f.zoomResult, nil
	}
	return zoom, nil
}

func (f *fakeHostActions) emitDrop(paths []string) {
	f.mu.Lock()
	subs := make([]func([]string), 0, len(f.dropSubs))
	for _, fn := range f.dropSubs {
		subs = append(subs, fn)
	}
	f.mu.Unlock()
	for _, fn := range subs {
		fn(paths)
	}
}

const hostActionModule = `
import {
  hostCapabilities,
  hostWindowState,
  hostSubscribeWindowState,
  hostClipboardWriteText,
  hostClipboardReadText,
  hostOpenURL,
  hostPickFiles,
  hostWindowStateQuery,
  hostSetWindowZoom,
  hostSubscribeFileDrop,
  hostUnsubscribeFileDrop,
} from "__mygo_bridge";

const log = [];
function rec(label, p) {
  p.then(
    function (v) { log.push(label + "=ok:" + String(v)); },
    function (e) { log.push(label + "=err:" + String(e && e.message ? e.message : e)); }
  );
}

export function __mygo_mount() { return 1; }
export function __mygo_dispatch(cbId, payloadJson) { log.push("cb:" + cbId + ":" + payloadJson); }
export function caps() { return hostCapabilities(); }
export function state() { return hostWindowState(); }
export function subscribeState(id) { hostSubscribeWindowState(id); }
export function startWrite() {
  rec("write", hostClipboardWriteText("hello"));
}
export function startRead() {
  rec("read", hostClipboardReadText());
}
export function startOpen() {
  rec("open", hostOpenURL("https://example.com/a"));
  rec("bad", hostOpenURL("javascript:alert(1)"));
  rec("file", hostOpenURL("file:///etc/passwd"));
}
export function startPick() {
  rec("pick", hostPickFiles(JSON.stringify({ title: "P", multiple: true, filters: [{ name: "Text", extensions: ["txt"] }] })));
}
export function startWindow() {
  rec("wstate", hostWindowStateQuery());
  rec("zoom", hostSetWindowZoom(9));
}
export function subscribeDrop(id) { hostSubscribeFileDrop(id); }
export function unsubscribeDrop(id) { hostUnsubscribeFileDrop(id); }
export function snapshot() { return log.join("|"); }
`

func newHostActionSession(t *testing.T, actions reconciler.HostActions) *reconciler.Session {
	t.Helper()
	compiler := runtime.NewCompiler()
	mod, err := compiler.Compile(context.Background(), "host-actions.js", []byte(hostActionModule), nil)
	if err != nil {
		t.Fatalf("compile: %v", err)
	}
	disp := &fakeDispatcher{}
	app := &fakeApplier{}
	sess, err := reconciler.NewSession(context.Background(), reconciler.Options{
		Compiler:    compiler,
		Module:      mod,
		Dispatcher:  disp,
		Applier:     app,
		HostActions: actions,
		ExecTimeout: time.Second,
	})
	if err != nil {
		t.Fatalf("NewSession: %v", err)
	}
	if _, err := sess.Mount(context.Background()); err != nil {
		_ = sess.Close()
		t.Fatalf("Mount: %v", err)
	}
	t.Cleanup(func() {
		_ = sess.Close()
		disp.Drain()
		<-sess.Done()
	})
	return sess
}

func hostSnapshot(t *testing.T, sess *reconciler.Session) string {
	t.Helper()
	v, err := sess.Script().Call(context.Background(), "snapshot")
	if err != nil {
		t.Fatalf("snapshot: %v", err)
	}
	s, _ := v.(string)
	return s
}

func waitHostLog(t *testing.T, sess *reconciler.Session, wants ...string) string {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for {
		snap := hostSnapshot(t, sess)
		ok := true
		for _, want := range wants {
			if !strings.Contains(snap, want) {
				ok = false
				break
			}
		}
		if ok {
			return snap
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %v in %q", wants, snap)
		}
		time.Sleep(2 * time.Millisecond)
	}
}

func TestHostActionsDisabledByDefault(t *testing.T) {
	sess := newHostActionSession(t, nil)
	capsRaw, err := sess.Script().Call(context.Background(), "caps")
	if err != nil {
		t.Fatalf("caps: %v", err)
	}
	var caps protocol.HostCapabilities
	if s, ok := capsRaw.(string); !ok || json.Unmarshal([]byte(s), &caps) != nil {
		t.Fatalf("caps = %#v", capsRaw)
	}
	if caps != (protocol.HostCapabilities{}) {
		t.Fatalf("disabled caps = %+v, want zero", caps)
	}
	stateRaw, err := sess.Script().Call(context.Background(), "state")
	if err != nil {
		t.Fatalf("state: %v", err)
	}
	var state protocol.HostWindowState
	if s, ok := stateRaw.(string); !ok || json.Unmarshal([]byte(s), &state) != nil {
		t.Fatalf("state = %#v", stateRaw)
	}
	if state.Ready {
		t.Fatalf("disabled state ready = true")
	}

	if _, err := sess.Script().Call(context.Background(), "startWrite"); err != nil {
		t.Fatalf("startWrite: %v", err)
	}
	if _, err := sess.Script().Call(context.Background(), "startRead"); err != nil {
		t.Fatalf("startRead: %v", err)
	}
	if _, err := sess.Script().Call(context.Background(), "startOpen"); err != nil {
		t.Fatalf("startOpen: %v", err)
	}
	if _, err := sess.Script().Call(context.Background(), "startPick"); err != nil {
		t.Fatalf("startPick: %v", err)
	}
	if _, err := sess.Script().Call(context.Background(), "startWindow"); err != nil {
		t.Fatalf("startWindow: %v", err)
	}
	snap := waitHostLog(t, sess, "write=err:", "read=err:", "open=err:", "pick=err:", "wstate=err:", "zoom=err:")
	for _, label := range []string{"write=err:", "read=err:", "open=err:", "pick=err:", "wstate=err:", "zoom=err:"} {
		if !strings.Contains(snap, label) || !strings.Contains(snap, "host actions are disabled") {
			t.Fatalf("snapshot missing disabled error for %s: %q", label, snap)
		}
	}
	if _, err := sess.Script().Call(context.Background(), "subscribeDrop", 9); err == nil || !strings.Contains(err.Error(), "host actions are disabled") {
		t.Fatalf("subscribeDrop error = %v, want host actions are disabled", err)
	}
}

func TestHostActionsBridgeDispatchAndCapabilities(t *testing.T) {
	actions := &fakeHostActions{
		state: protocol.HostWindowState{
			Ready:  true,
			Active: true,
			Zoom:   1.25,
			Preferences: protocol.HostWindowPreferences{
				ReduceMotion: true,
				Accent:       "#db2777",
				TextScale:    1.5,
				Pointer:      "fine",
				AnyPointer:   "coarse",
			},
		},
		stateOK:    true,
		pickResult: []string{"/picked/a.txt", "/picked/b.txt"},
		zoomResult: 5,
	}
	sess := newHostActionSession(t, actions)

	capsRaw, err := sess.Script().Call(context.Background(), "caps")
	if err != nil {
		t.Fatalf("caps: %v", err)
	}
	var caps protocol.HostCapabilities
	if s, ok := capsRaw.(string); !ok || json.Unmarshal([]byte(s), &caps) != nil {
		t.Fatalf("caps = %#v", capsRaw)
	}
	if !caps.Available || !caps.Clipboard || !caps.OpenURL || !caps.PickFiles || !caps.FileDrop || !caps.Window {
		t.Fatalf("enabled caps = %+v, want all true", caps)
	}

	if _, err := sess.Script().Call(context.Background(), "startWrite"); err != nil {
		t.Fatalf("startWrite: %v", err)
	}
	waitHostLog(t, sess, "write=ok:undefined")
	if _, err := sess.Script().Call(context.Background(), "startRead"); err != nil {
		t.Fatalf("startRead: %v", err)
	}
	if _, err := sess.Script().Call(context.Background(), "startOpen"); err != nil {
		t.Fatalf("startOpen: %v", err)
	}
	if _, err := sess.Script().Call(context.Background(), "startPick"); err != nil {
		t.Fatalf("startPick: %v", err)
	}
	if _, err := sess.Script().Call(context.Background(), "startWindow"); err != nil {
		t.Fatalf("startWindow: %v", err)
	}
	waitHostLog(t, sess,
		"read=ok:hello",
		"open=ok:undefined",
		`pick=ok:["/picked/a.txt","/picked/b.txt"]`,
		`zoom=ok:5`,
		"wstate=ok:",
		"bad=err:",
		"file=err:",
	)
	snap := hostSnapshot(t, sess)
	if !strings.Contains(snap, "bad=err:") || !strings.Contains(snap, "unsupported url scheme") {
		t.Fatalf("invalid scheme not rejected: %q", snap)
	}

	actions.mu.Lock()
	if len(actions.writes) != 1 || actions.writes[0] != "hello" {
		t.Fatalf("clipboard writes = %v", actions.writes)
	}
	if len(actions.openCalls) != 1 || actions.openCalls[0] != "https://example.com/a" {
		t.Fatalf("openURL calls = %v, want only valid URL", actions.openCalls)
	}
	if len(actions.pickCalls) != 1 {
		t.Fatalf("pick calls = %d, want 1", len(actions.pickCalls))
	}
	pick := actions.pickCalls[0]
	if pick.Title != "P" || !pick.Multiple || len(pick.Filters) != 1 || pick.Filters[0].Name != "Text" || len(pick.Filters[0].Extensions) != 1 || pick.Filters[0].Extensions[0] != "txt" {
		t.Fatalf("pick options = %+v", pick)
	}
	if len(actions.zoomCalls) != 1 || actions.zoomCalls[0] != 9 {
		t.Fatalf("zoom calls = %v", actions.zoomCalls)
	}
	actions.mu.Unlock()

	// Window state query returns the host snapshot through the async bridge.
	wantState := `"reduceMotion":true`
	if !strings.Contains(snap, wantState) || !strings.Contains(snap, `"zoom":1.25`) {
		t.Fatalf("window state query snapshot = %q, want %s", snap, wantState)
	}

	// Sync window state snapshot carries ready=true.
	stateRaw, err := sess.Script().Call(context.Background(), "state")
	if err != nil {
		t.Fatalf("state: %v", err)
	}
	var state protocol.HostWindowState
	if s, ok := stateRaw.(string); !ok || json.Unmarshal([]byte(s), &state) != nil {
		t.Fatalf("state = %#v", stateRaw)
	}
	if !state.Ready || !state.Active || state.Zoom != 1.25 || state.Preferences.Accent != "#db2777" {
		t.Fatalf("sync window state = %+v", state)
	}

	// Window state pushes go to the subscribed callback id.
	if _, err := sess.Script().Call(context.Background(), "subscribeState", 7); err != nil {
		t.Fatalf("subscribeState: %v", err)
	}
	if !sess.DispatchWindowState(protocol.HostWindowState{Ready: true, Active: false, Zoom: 2}) {
		t.Fatal("DispatchWindowState returned false")
	}
	waitHostLog(t, sess, `cb:7:{`, `"zoom":2`)

	// File drop subscribe -> native callback -> JS dispatch -> unsubscribe.
	if _, err := sess.Script().Call(context.Background(), "subscribeDrop", 9); err != nil {
		t.Fatalf("subscribeDrop: %v", err)
	}
	actions.mu.Lock()
	subs := len(actions.dropSubs)
	actions.mu.Unlock()
	if subs != 1 {
		t.Fatalf("file drop subscriptions = %d, want 1", subs)
	}
	actions.emitDrop([]string{"/x.txt", "/y.txt"})
	waitHostLog(t, sess, `cb:9:{"paths":["/x.txt","/y.txt"]}`)
	if _, err := sess.Script().Call(context.Background(), "unsubscribeDrop", 9); err != nil {
		t.Fatalf("unsubscribeDrop: %v", err)
	}
	actions.mu.Lock()
	cancelled := len(actions.dropCancel)
	actions.mu.Unlock()
	if cancelled != 1 {
		t.Fatalf("file drop cancels = %d, want 1", cancelled)
	}
	actions.emitDrop([]string{"/after.txt"})
	if strings.Contains(hostSnapshot(t, sess), "/after.txt") {
		t.Fatalf("unsubscribed drop still delivered: %q", hostSnapshot(t, sess))
	}
}

func TestHostActionsErrorsAndCloseCleanup(t *testing.T) {
	actions := &fakeHostActions{
		openErr:     errors.New("no browser"),
		pickErr:     errors.New("dialog unavailable"),
		clipReadErr: errors.New("clipboard busy"),
	}
	sess := newHostActionSession(t, actions)
	if _, err := sess.Script().Call(context.Background(), "startWrite"); err != nil {
		t.Fatalf("startWrite: %v", err)
	}
	if _, err := sess.Script().Call(context.Background(), "startRead"); err != nil {
		t.Fatalf("startRead: %v", err)
	}
	if _, err := sess.Script().Call(context.Background(), "startOpen"); err != nil {
		t.Fatalf("startOpen: %v", err)
	}
	if _, err := sess.Script().Call(context.Background(), "startPick"); err != nil {
		t.Fatalf("startPick: %v", err)
	}
	snap := waitHostLog(t, sess, "write=ok:", "read=err:", "clipboard busy", "open=err:", "no browser", "pick=err:", "dialog unavailable")
	if strings.Contains(snap, "open=ok:") {
		t.Fatalf("open should fail: %q", snap)
	}
	if _, err := sess.Script().Call(context.Background(), "subscribeDrop", 3); err != nil {
		t.Fatalf("subscribeDrop: %v", err)
	}
	if err := sess.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	actions.mu.Lock()
	cancelled := len(actions.dropCancel)
	actions.mu.Unlock()
	if cancelled != 1 {
		t.Fatalf("close did not cancel file drop subscription: cancels=%d", cancelled)
	}
	if _, err := sess.Script().Call(context.Background(), "startWrite"); err == nil {
		t.Fatal("call after Close succeeded")
	}
}
