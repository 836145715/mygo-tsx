package reconciler

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"net/url"
	"strings"

	"mygotsx/protocol"
)

// HostActions backs the generic host capability bridge (clipboard, openURL,
// file picker/drop, window preferences/zoom/active). The adapter implements
// it without importing reconciler; calls arrive from async handler goroutines
// (never the JS event loop) with a Session-scoped context canceled on
// Close/Reload. A nil HostActions keeps every generic host action disabled.
type HostActions interface {
	ClipboardWriteText(ctx context.Context, text string) error
	ClipboardReadText(ctx context.Context) (string, error)
	OpenURL(ctx context.Context, url string) error
	PickFiles(ctx context.Context, options protocol.HostFilePickOptions) ([]string, error)
	// SubscribeFileDrop registers a UI-side OS file drop listener and returns
	// a cancel function that removes it. Safe to call from the JS goroutine.
	SubscribeFileDrop(fn func(paths []string)) (cancel func(), err error)
	// WindowState returns the last known window state snapshot (ready=false
	// before the UI context is bound).
	WindowState() (protocol.HostWindowState, bool)
	// SetWindowZoom sets content zoom on the UI thread and returns the
	// clamped factor the host applied.
	SetWindowZoom(ctx context.Context, zoom float64) (float64, error)
}

func hostActionsUnavailable(action string) error {
	return &protocol.BridgeError{Op: action, Reason: "host actions are disabled"}
}

func hostBridgeError(action string, err error) error {
	if err == nil {
		return nil
	}
	if _, ok := err.(*protocol.BridgeError); ok {
		return err
	}
	return &protocol.BridgeError{Op: action, Reason: err.Error(), Err: err}
}

func marshalHostJSON(action string, value any) (string, error) {
	data, err := json.Marshal(value)
	if err != nil {
		return "", &protocol.BridgeError{Op: action, Reason: "cannot marshal result", Err: err}
	}
	return string(data), nil
}

func (s *Session) hostCapabilities(args []any) (any, error) {
	caps := protocol.HostCapabilities{}
	if s.opts.HostActions != nil {
		caps = protocol.HostCapabilities{
			Available: true,
			Clipboard: true,
			OpenURL:   true,
			PickFiles: true,
			FileDrop:  true,
			Window:    true,
		}
	}
	return marshalHostJSON("host.capabilities", caps)
}

func (s *Session) hostWindowState(args []any) (any, error) {
	state := protocol.HostWindowState{}
	if s.opts.HostActions != nil {
		if st, ok := s.opts.HostActions.WindowState(); ok {
			state = st
			state.Ready = true
		}
	}
	return marshalHostJSON("host.window.state", state)
}

func (s *Session) hostSubscribeWindowState(args []any) (any, error) {
	if len(args) == 0 {
		return nil, &protocol.BridgeError{Op: "hostSubscribeWindowState", Reason: "missing callback id"}
	}
	cb, err := argUint32(args, 0)
	if err != nil || cb == 0 {
		return nil, &protocol.BridgeError{Op: "hostSubscribeWindowState", Reason: "invalid callback id"}
	}
	if s.opts.HostActions != nil {
		s.windowStateCb.Store(cb)
	}
	return nil, nil
}

// DispatchWindowState posts the current window state snapshot to the JS
// host.window reactive signals. Safe to call from any goroutine; never blocks.
func (s *Session) DispatchWindowState(state protocol.HostWindowState) bool {
	cb := s.windowStateCb.Load()
	if cb == 0 || s.closed.Load() {
		return false
	}
	data, err := json.Marshal(state)
	if err != nil {
		return false
	}
	script := s.script
	if script == nil {
		return false
	}
	return script.PostCall("__mygo_dispatch", []any{int64(cb), string(data)}, s.reportError)
}

func (s *Session) hostSubscribeFileDrop(args []any) (any, error) {
	if len(args) == 0 {
		return nil, &protocol.BridgeError{Op: "hostSubscribeFileDrop", Reason: "missing callback id"}
	}
	cb, err := argUint32(args, 0)
	if err != nil || cb == 0 {
		return nil, &protocol.BridgeError{Op: "hostSubscribeFileDrop", Reason: "invalid callback id"}
	}
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	if s.opts.HostActions == nil {
		return nil, hostActionsUnavailable("host.fileDrop")
	}
	s.fileDropMu.Lock()
	if old := s.fileDropCancels[cb]; old != nil {
		delete(s.fileDropCancels, cb)
		s.fileDropMu.Unlock()
		old()
		s.fileDropMu.Lock()
	}
	s.fileDropMu.Unlock()
	fn := func(paths []string) { s.dispatchFileDrop(cb, paths) }
	cancel, err := s.opts.HostActions.SubscribeFileDrop(fn)
	if err != nil {
		return nil, hostBridgeError("host.fileDrop", err)
	}
	s.fileDropMu.Lock()
	if s.closed.Load() {
		s.fileDropMu.Unlock()
		if cancel != nil {
			cancel()
		}
		return nil, nil
	}
	if s.fileDropCancels == nil {
		s.fileDropCancels = make(map[uint32]func())
	}
	s.fileDropCancels[cb] = cancel
	s.fileDropMu.Unlock()
	return nil, nil
}

func (s *Session) hostUnsubscribeFileDrop(args []any) (any, error) {
	if len(args) == 0 {
		return nil, &protocol.BridgeError{Op: "hostUnsubscribeFileDrop", Reason: "missing callback id"}
	}
	cb, err := argUint32(args, 0)
	if err != nil || cb == 0 {
		return nil, &protocol.BridgeError{Op: "hostUnsubscribeFileDrop", Reason: "invalid callback id"}
	}
	s.fileDropMu.Lock()
	cancel := s.fileDropCancels[cb]
	delete(s.fileDropCancels, cb)
	s.fileDropMu.Unlock()
	if cancel != nil {
		cancel()
	}
	return nil, nil
}

func (s *Session) dispatchFileDrop(cb uint32, paths []string) bool {
	if s.closed.Load() {
		s.dropped.Add(1)
		return false
	}
	data, err := json.Marshal(map[string]any{"paths": paths})
	if err != nil {
		return false
	}
	script := s.script
	if script == nil {
		return false
	}
	return script.PostCall("__mygo_dispatch", []any{int64(cb), string(data)}, s.reportError)
}

func (s *Session) closeFileDrops() {
	s.fileDropMu.Lock()
	cancels := s.fileDropCancels
	s.fileDropCancels = nil
	s.fileDropMu.Unlock()
	for _, cancel := range cancels {
		if cancel != nil {
			func() {
				defer func() { _ = recover() }()
				cancel()
			}()
		}
	}
}

// Async bridge host functions (called on dedicated goroutines by
// runtime.wrapAsyncHostFunc; JS receives a Promise).

func (s *Session) bridgeClipboardWriteText(ctx context.Context, args []any) (any, error) {
	if s.closed.Load() {
		return nil, protocol.ErrClosed
	}
	text, err := argString(args, 0)
	if err != nil {
		return nil, err
	}
	if s.opts.HostActions == nil {
		return nil, hostActionsUnavailable("host.clipboard.writeText")
	}
	if err := s.opts.HostActions.ClipboardWriteText(ctx, text); err != nil {
		return nil, hostBridgeError("host.clipboard.writeText", err)
	}
	return nil, nil
}

func (s *Session) bridgeClipboardReadText(ctx context.Context, args []any) (any, error) {
	if s.closed.Load() {
		return nil, protocol.ErrClosed
	}
	if s.opts.HostActions == nil {
		return nil, hostActionsUnavailable("host.clipboard.readText")
	}
	text, err := s.opts.HostActions.ClipboardReadText(ctx)
	if err != nil {
		return nil, hostBridgeError("host.clipboard.readText", err)
	}
	return text, nil
}

// validateHostURL restricts openURL to user-safe schemes (http, https,
// mailto, tel) and rejects control characters/backslashes that native shell
// openers interpret as other paths/commands.
func validateHostURL(raw string) error {
	if raw == "" {
		return fmt.Errorf("url is empty")
	}
	for i := 0; i < len(raw); i++ {
		c := raw[i]
		if c < 0x20 || c == 0x7f || c == '\\' {
			return fmt.Errorf("url contains invalid characters")
		}
	}
	u, err := url.Parse(raw)
	if err != nil {
		return fmt.Errorf("invalid url: %v", err)
	}
	scheme := strings.ToLower(u.Scheme)
	switch scheme {
	case "http", "https":
		if u.Host == "" {
			return fmt.Errorf("url must include a host")
		}
	case "mailto":
		if u.Opaque == "" && u.Path == "" && u.Host == "" {
			return fmt.Errorf("mailto url is empty")
		}
	case "tel":
		if u.Opaque == "" && u.Path == "" {
			return fmt.Errorf("tel url is empty")
		}
	default:
		return fmt.Errorf("unsupported url scheme %q (allowed: http, https, mailto, tel)", u.Scheme)
	}
	return nil
}

func (s *Session) bridgeOpenURL(ctx context.Context, args []any) (any, error) {
	if s.closed.Load() {
		return nil, protocol.ErrClosed
	}
	raw, err := argString(args, 0)
	if err != nil {
		return nil, err
	}
	if err := validateHostURL(raw); err != nil {
		return nil, &protocol.BridgeError{Op: "host.openURL", Reason: err.Error(), Err: err}
	}
	if s.opts.HostActions == nil {
		return nil, hostActionsUnavailable("host.openURL")
	}
	if err := s.opts.HostActions.OpenURL(ctx, raw); err != nil {
		return nil, hostBridgeError("host.openURL", err)
	}
	return nil, nil
}

func (s *Session) bridgePickFiles(ctx context.Context, args []any) (any, error) {
	if s.closed.Load() {
		return nil, protocol.ErrClosed
	}
	var opts protocol.HostFilePickOptions
	if len(args) > 0 && args[0] != nil {
		raw, err := argString(args, 0)
		if err != nil {
			return nil, err
		}
		if raw != "" {
			if err := json.Unmarshal([]byte(raw), &opts); err != nil {
				return nil, &protocol.BridgeError{Op: "host.pickFiles", Reason: "invalid options JSON", Err: err}
			}
		}
	}
	if s.opts.HostActions == nil {
		return nil, hostActionsUnavailable("host.pickFiles")
	}
	paths, err := s.opts.HostActions.PickFiles(ctx, opts)
	if err != nil {
		return nil, hostBridgeError("host.pickFiles", err)
	}
	if paths == nil {
		paths = []string{}
	}
	return marshalHostJSON("host.pickFiles", paths)
}

func (s *Session) bridgeWindowStateQuery(ctx context.Context, args []any) (any, error) {
	if s.closed.Load() {
		return nil, protocol.ErrClosed
	}
	if s.opts.HostActions == nil {
		return nil, hostActionsUnavailable("host.window.state")
	}
	state := protocol.HostWindowState{}
	if st, ok := s.opts.HostActions.WindowState(); ok {
		state = st
		state.Ready = true
	}
	return marshalHostJSON("host.window.state", state)
}

func (s *Session) bridgeSetWindowZoom(ctx context.Context, args []any) (any, error) {
	if s.closed.Load() {
		return nil, protocol.ErrClosed
	}
	if len(args) == 0 || args[0] == nil {
		return nil, &protocol.BridgeError{Op: "host.window.setZoom", Reason: "missing zoom argument"}
	}
	var zoom float64
	switch x := args[0].(type) {
	case float64:
		zoom = x
	case int64:
		zoom = float64(x)
	case int:
		zoom = float64(x)
	default:
		return nil, &protocol.BridgeError{Op: "host.window.setZoom", Reason: fmt.Sprintf("expected number, got %T", args[0])}
	}
	if math.IsNaN(zoom) || math.IsInf(zoom, 0) || zoom <= 0 {
		return nil, &protocol.BridgeError{Op: "host.window.setZoom", Reason: "zoom must be a finite positive number"}
	}
	if s.opts.HostActions == nil {
		return nil, hostActionsUnavailable("host.window.setZoom")
	}
	applied, err := s.opts.HostActions.SetWindowZoom(ctx, zoom)
	if err != nil {
		return nil, hostBridgeError("host.window.setZoom", err)
	}
	return applied, nil
}
