package mygo

import (
	"context"
	"errors"
	"testing"
	"time"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

func waitHostCall(t *testing.T, tt *ui.Tester, fn func() error) error {
	t.Helper()
	done := make(chan error, 1)
	go func() { done <- fn() }()
	deadline := time.Now().Add(3 * time.Second)
	for {
		tt.Frame()
		select {
		case err := <-done:
			return err
		default:
		}
		if time.Now().After(deadline) {
			t.Fatal("timed out waiting for host action UI round-trip")
		}
		time.Sleep(time.Millisecond)
	}
}

func waitAdapterState(t *testing.T, tt *ui.Tester, a *Adapter, cond func(protocol.HostWindowState) bool, what string) protocol.HostWindowState {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for {
		tt.Frame()
		if st, ok := a.WindowState(); ok && cond(st) {
			return st
		}
		if time.Now().After(deadline) {
			st, ok := a.WindowState()
			t.Fatalf("timed out waiting for %s; state=%+v ok=%v", what, st, ok)
		}
		time.Sleep(time.Millisecond)
	}
}

func TestAdapterHostWindowStateHeadless(t *testing.T) {
	a := NewAdapter(Options{EnableHostActions: true})
	tt := ui.NewTester(func() { a.Render() }, 420, 320)
	defer tt.Close()

	state, ok := a.WindowState()
	if !ok || !state.Ready || !state.Active || state.Zoom != 1 {
		t.Fatalf("initial window state = %+v ok=%v", state, ok)
	}
	if state.Preferences.TextScale != 1 || state.Preferences.Accent != "" {
		t.Fatalf("initial preferences = %+v", state.Preferences)
	}

	tt.SetPreferences(ui.Preferences{
		ReduceMotion:         true,
		ReduceTransparency:   true,
		HighContrast:         true,
		AlwaysShowScrollbars: true,
		Accent:               s.RGB(219, 39, 119),
		TextScale:            1.5,
		Pointer:              ui.PointerCoarse,
		AnyPointer:           ui.PointerFine,
		NoHover:              true,
	})
	st := waitAdapterState(t, tt, a, func(st protocol.HostWindowState) bool {
		return st.Preferences.ReduceMotion && st.Preferences.HighContrast
	}, "preferences update")
	p := st.Preferences
	if !p.ReduceTransparency || !p.AlwaysShowScrollbars || p.Accent != "#db2777" || p.TextScale != 1.5 ||
		p.Pointer != "coarse" || p.AnyPointer != "fine" || !p.NoHover || p.NoAnyHover {
		t.Fatalf("preferences = %+v", p)
	}

	tt.SetWindowActive(false)
	st = waitAdapterState(t, tt, a, func(st protocol.HostWindowState) bool { return !st.Active }, "active false")
	if st.Active {
		t.Fatalf("active = true, want false")
	}
	tt.SetWindowActive(true)
	waitAdapterState(t, tt, a, func(st protocol.HostWindowState) bool { return st.Active }, "active true")

	tt.SetVibrancy(true)
	st = waitAdapterState(t, tt, a, func(st protocol.HostWindowState) bool { return st.Vibrancy }, "vibrancy true")
	if !st.Vibrancy {
		t.Fatalf("vibrancy = false, want true")
	}
	tt.SetVibrancy(false)
	waitAdapterState(t, tt, a, func(st protocol.HostWindowState) bool { return !st.Vibrancy }, "vibrancy false")

	tt.SetZoom(1.5)
	st = waitAdapterState(t, tt, a, func(st protocol.HostWindowState) bool { return st.Zoom > 1.49 && st.Zoom < 1.51 }, "zoom 1.5")
	if st.Zoom != 1.5 {
		t.Fatalf("zoom = %v, want 1.5", st.Zoom)
	}

	var applied float64
	err := waitHostCall(t, tt, func() error {
		var err error
		applied, err = a.SetWindowZoom(context.Background(), 9)
		return err
	})
	if err != nil {
		t.Fatalf("SetWindowZoom: %v", err)
	}
	if applied != 5 {
		t.Fatalf("SetWindowZoom(9) applied = %v, want clamped 5", applied)
	}
	waitAdapterState(t, tt, a, func(st protocol.HostWindowState) bool { return st.Zoom == 5 }, "zoom clamped 5")

	tt.SetWindowHidden(true)
	waitAdapterState(t, tt, a, func(st protocol.HostWindowState) bool { return st.Hidden }, "hidden true")
	tt.SetWindowHidden(false)
	waitAdapterState(t, tt, a, func(st protocol.HostWindowState) bool { return !st.Hidden }, "hidden false")

	// PushWindowState re-emits the current snapshot for a fresh Session.
	got := make(chan protocol.HostWindowState, 1)
	a.SetOnWindowState(func(st protocol.HostWindowState) {
		select {
		case got <- st:
		default:
		}
	})
	a.PushWindowState()
	select {
	case pushed := <-got:
		if !pushed.Ready || pushed.Zoom != 5 {
			t.Fatalf("pushed state = %+v", pushed)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("PushWindowState did not notify")
	}
}

func TestAdapterHostClipboardAndOpenURLHeadless(t *testing.T) {
	a := NewAdapter(Options{EnableHostActions: true})
	tt := ui.NewTester(func() { a.Render() }, 420, 320)
	defer tt.Close()
	ctx := context.Background()

	tt.SetClipboard("seed")
	var clip string
	if err := waitHostCall(t, tt, func() error {
		var err error
		clip, err = a.ClipboardReadText(ctx)
		return err
	}); err != nil {
		t.Fatalf("ClipboardReadText: %v", err)
	}
	if clip != "seed" {
		t.Fatalf("ReadText = %q, want seed", clip)
	}
	if err := waitHostCall(t, tt, func() error { return a.ClipboardWriteText(ctx, "copied") }); err != nil {
		t.Fatalf("ClipboardWriteText: %v", err)
	}
	if got := tt.Clipboard(); got != "copied" {
		t.Fatalf("Tester clipboard = %q, want copied", got)
	}

	denied := errors.New("clipboard denied")
	tt.FailClipboard(denied)
	err := waitHostCall(t, tt, func() error { return a.ClipboardWriteText(ctx, "nope") })
	if !errors.Is(err, denied) {
		t.Fatalf("ClipboardWriteText error = %v, want denied", err)
	}
	if got := tt.Clipboard(); got != "copied" {
		t.Fatalf("failed write changed clipboard to %q", got)
	}

	if err := waitHostCall(t, tt, func() error { return a.OpenURL(ctx, "https://example.com/a") }); err != nil {
		t.Fatalf("OpenURL: %v", err)
	}
	opened := tt.OpenedURLs()
	if len(opened) != 1 || opened[0] != "https://example.com/a" {
		t.Fatalf("OpenedURLs = %v", opened)
	}
	noBrowser := errors.New("no browser")
	tt.FailOpenURL(noBrowser)
	err = waitHostCall(t, tt, func() error { return a.OpenURL(ctx, "https://example.com/b") })
	if !errors.Is(err, noBrowser) {
		t.Fatalf("OpenURL error = %v, want no browser", err)
	}
}

func TestAdapterHostPickFilesUsesInjectedBackend(t *testing.T) {
	var seen []protocol.HostFilePickOptions
	a := NewAdapter(Options{
		EnableHostActions: true,
		PickFiles: func(ctx context.Context, opts protocol.HostFilePickOptions) ([]string, error) {
			seen = append(seen, opts)
			if opts.Title == "cancel" {
				return nil, nil
			}
			return []string{"/picked/a.txt", "/picked/b.txt"}, nil
		},
	})
	opts := protocol.HostFilePickOptions{
		Title:    "Pick",
		Multiple: true,
		Filters:  []protocol.HostFileFilter{{Name: "Text", Extensions: []string{"txt"}, MIMETypes: []string{"text/plain"}}},
	}
	paths, err := a.PickFiles(context.Background(), opts)
	if err != nil {
		t.Fatalf("PickFiles: %v", err)
	}
	if len(paths) != 2 || paths[0] != "/picked/a.txt" || paths[1] != "/picked/b.txt" {
		t.Fatalf("PickFiles paths = %v", paths)
	}
	if len(seen) != 1 || seen[0].Title != "Pick" || !seen[0].Multiple || len(seen[0].Filters) != 1 {
		t.Fatalf("PickFiles options passed = %+v", seen)
	}
	canceled, err := a.PickFiles(context.Background(), protocol.HostFilePickOptions{Title: "cancel"})
	if err != nil {
		t.Fatalf("PickFiles cancel: %v", err)
	}
	if canceled == nil || len(canceled) != 0 {
		t.Fatalf("PickFiles canceled = %#v, want empty non-nil slice", canceled)
	}
}

func TestAdapterHostFileDropHeadless(t *testing.T) {
	a := NewAdapter(Options{EnableHostActions: true})
	tt := ui.NewTester(func() { a.Render() }, 420, 320)
	defer tt.Close()

	drops := make(chan []string, 2)
	cancel, err := a.SubscribeFileDrop(func(paths []string) {
		drops <- append([]string(nil), paths...)
	})
	if err != nil {
		t.Fatalf("SubscribeFileDrop: %v", err)
	}
	point := ui.Point{X: 40, Y: 40}
	if !tt.DropFiles(point, "/tmp/a.txt", "/tmp/b.txt") {
		t.Fatal("DropFiles not accepted by adapter root")
	}
	select {
	case got := <-drops:
		if len(got) != 2 || got[0] != "/tmp/a.txt" || got[1] != "/tmp/b.txt" {
			t.Fatalf("drop paths = %v", got)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("file drop callback not called")
	}
	cancel()
	cancel()
	a.fileDropMu.Lock()
	subs := len(a.fileDropSubs)
	a.fileDropMu.Unlock()
	if subs != 0 {
		t.Fatalf("file drop subscriptions after cancel = %d, want 0", subs)
	}
	tt.DropFiles(point, "/tmp/after.txt")
	select {
	case got := <-drops:
		t.Fatalf("unsubscribed callback received %v", got)
	default:
	}
}

func TestAdapterHostActionsDisabledByDefault(t *testing.T) {
	a := NewAdapter(Options{})
	tt := ui.NewTester(func() { a.Render() }, 420, 320)
	defer tt.Close()
	if _, err := a.SubscribeFileDrop(func([]string) {}); !errors.Is(err, protocol.ErrHostActionsDisabled) {
		t.Fatalf("SubscribeFileDrop disabled error = %v", err)
	}
	if err := a.ClipboardWriteText(context.Background(), "x"); !errors.Is(err, protocol.ErrHostActionsDisabled) {
		t.Fatalf("ClipboardWriteText disabled error = %v", err)
	}
	if _, err := a.ClipboardReadText(context.Background()); !errors.Is(err, protocol.ErrHostActionsDisabled) {
		t.Fatalf("ClipboardReadText disabled error = %v", err)
	}
	if err := a.OpenURL(context.Background(), "https://example.com"); !errors.Is(err, protocol.ErrHostActionsDisabled) {
		t.Fatalf("OpenURL disabled error = %v", err)
	}
	if _, err := a.PickFiles(context.Background(), protocol.HostFilePickOptions{}); !errors.Is(err, protocol.ErrHostActionsDisabled) {
		t.Fatalf("PickFiles disabled error = %v", err)
	}
	if _, err := a.SetWindowZoom(context.Background(), 2); !errors.Is(err, protocol.ErrHostActionsDisabled) {
		t.Fatalf("SetWindowZoom disabled error = %v", err)
	}
	if tt.DropFiles(ui.Point{X: 20, Y: 20}, "/tmp/a.txt") {
		t.Fatal("disabled adapter accepted file drop")
	}
}
