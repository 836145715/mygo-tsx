package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"testing"
	"time"
)

// TestRealWindowGallery launches the real examples/mygoui-tsx-gallery binary
// (a real MyGo window with GPU rendering and the automation plugin), verifies
// the gallery renders and responds to clicks/theme switches, captures frames,
// and quits cleanly. It is opt-in: set MYGO_TSX_GALLERY_WINDOW=1 on a desktop.
func TestRealWindowGallery(t *testing.T) {
	if os.Getenv("MYGO_TSX_GALLERY_WINDOW") != "1" {
		t.Skip("set MYGO_TSX_GALLERY_WINDOW=1 on a machine with a real display to run the real-window gallery smoke")
	}
	tmp := t.TempDir()
	uiPath := buildGalleryUI(t)
	root := repoRoot(t)
	binName := "mygoui-tsx-gallery"
	if runtime.GOOS == "windows" {
		binName += ".exe"
	}
	binPath := filepath.Join(tmp, binName)
	build := exec.Command("go", "build", "-o", binPath, "./examples/mygoui-tsx-gallery")
	build.Dir = root
	build.Env = galleryEnv(os.Environ(), "CGO_ENABLED=0")
	if out, err := build.CombinedOutput(); err != nil {
		t.Fatalf("go build gallery: %v\n%s", err, out)
	}
	sockDir, err := os.MkdirTemp("", "gal")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(sockDir) })
	sockPath := filepath.Join(sockDir, "a.sock")
	logs := &galleryLogs{}
	cmd := exec.Command(binPath)
	cmd.Env = galleryEnv(os.Environ(),
		"MYGO_TSX_UI", uiPath,
		"MYGO_AUTOMATION", sockPath,
		"MYGO_TSX_GALLERY_TIMEOUT_MS", "60000",
		"MYGO_TSX_GALLERY_WINDOW_RESIZE", "1",
	)
	cmd.Stdout = logs
	cmd.Stderr = logs
	if err := cmd.Start(); err != nil {
		t.Fatalf("start gallery: %v", err)
	}
	doneCh := make(chan struct{})
	var exitMu sync.Mutex
	var exitErr error
	go func() {
		err := cmd.Wait()
		exitMu.Lock()
		exitErr = err
		exitMu.Unlock()
		close(doneCh)
	}()
	t.Cleanup(func() {
		select {
		case <-doneCh:
			return
		default:
		}
		_ = cmd.Process.Kill()
		select {
		case <-doneCh:
		case <-time.After(2 * time.Second):
		}
	})
	var client *galleryClient
	deadline := time.Now().Add(20 * time.Second)
	for {
		select {
		case <-doneCh:
			exitMu.Lock()
			err := exitErr
			exitMu.Unlock()
			t.Fatalf("gallery exited before automation ready: %v\nlogs:\n%s", err, logs.String())
		default:
		}
		c, derr := dialGallery(sockPath)
		if derr == nil {
			client = c
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("automation socket not ready: %v\nlogs:\n%s", derr, logs.String())
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Cleanup(func() { _ = client.Close() })

	step := func(name string, fn func()) {
		t.Helper()
		start := time.Now()
		fn()
		t.Logf("PASS %s (%.1f ms)", name, float64(time.Since(start).Microseconds())/1000)
	}

	step("window discovery and initial gallery tree", func() {
		var wins []galleryWindow
		deadline := time.Now().Add(10 * time.Second)
		for {
			w, werr := client.windows()
			if werr == nil && len(w) > 0 {
				wins = w
				break
			}
			if time.Now().After(deadline) {
				t.Fatalf("windows: %v\nlogs:\n%s", werr, logs.String())
			}
			time.Sleep(25 * time.Millisecond)
		}
		if len(wins) != 1 || wins[0].Title != "mygoui-tsx Gallery" || wins[0].Kind != "content" || !wins[0].Visible {
			t.Fatalf("unexpected windows: %+v", wins)
		}
		galleryWin = wins[0].ID
		client.waitTree(t, "initial gallery UI", func(tr *galleryTree) bool {
			return tr.hasExact("mygoui-tsx Gallery") &&
				tr.hasExact("theme: light / accent: Violet / reduce-motion: off") &&
				tr.hasExact("saved: no") &&
				tr.hasExact("nav-group-Controls") &&
				tr.hasExact("nav-group-Motion") &&
				tr.find("tab", "tab-Headless") != nil &&
				tr.find("tab", "tab-UIArc") != nil &&
				tr.find("tab", "tab-Blocks") != nil &&
				tr.find("tab", "tab-Screens") != nil &&
				tr.find("tab", "tab-Icons") != nil
		}, 10*time.Second)
		client.click(t, "tab", "tab-UIArc")
		client.waitTree(t, "UIArc navigation dataset", func(tr *galleryTree) bool {
			return tr.hasExact("nav-group-Charts") &&
				tr.hasExact("nav-group-Inputs & Form") &&
				tr.hasExact("nav-foundations")
		}, 10*time.Second)
		client.click(t, "button", "nav-foundations")
		client.waitTree(t, "foundations UI", func(tr *galleryTree) bool {
			return tr.hasExact("UIArc Foundations") &&
				tr.hasExact("badge-success") &&
				tr.hasExact("sep-h") &&
				tr.hasExact("kbd-ctrl") &&
				tr.hasExact("spinner-medium") &&
				tr.hasExact("btn-primary") &&
				tr.hasExact("clicks: 0") &&
				tr.hasExact("loading: no")
		}, 10*time.Second)
	})

	step("GPU capture of initial gallery frame", func() {
		time.Sleep(200 * time.Millisecond)
		png, w, h, err := client.capture(galleryWin)
		if err != nil {
			t.Fatalf("capture: %v", err)
		}
		if w < 800 || h < 600 || len(png) < 1000 || !bytes.HasPrefix(png, []byte{0x89, 'P', 'N', 'G'}) {
			t.Fatalf("capture looks wrong: %dx%d %d bytes", w, h, len(png))
		}
		t.Logf("initial capture %dx%d, %d bytes", w, h, len(png))
	})

	step("click increment and theme/accent toggles", func() {
		client.click(t, "button", "btn-increment")
		client.waitTree(t, "clicks 1", func(tr *galleryTree) bool { return tr.hasExact("clicks: 1") }, 5*time.Second)
		client.click(t, "button", "Toggle theme")
		client.waitTree(t, "dark theme", func(tr *galleryTree) bool {
			return tr.hasExact("theme: dark / accent: Violet / reduce-motion: off")
		}, 5*time.Second)
		client.click(t, "button", "Next accent")
		client.waitTree(t, "blue accent", func(tr *galleryTree) bool {
			return tr.hasExact("theme: dark / accent: Blue / reduce-motion: off")
		}, 5*time.Second)
		time.Sleep(450 * time.Millisecond)
		png, _, _, err := client.capture(galleryWin)
		if err != nil {
			t.Fatalf("capture after interaction: %v", err)
		}
		if len(png) < 1000 {
			t.Fatalf("post-interaction capture too small: %d bytes", len(png))
		}
	})

	step("click loading action -> disabled spinner state", func() {
		client.click(t, "button", "btn-start-load")
		client.waitTree(t, "loading yes", func(tr *galleryTree) bool { return tr.hasExact("loading: yes") }, 5*time.Second)
		client.click(t, "button", "btn-stop-load")
		client.waitTree(t, "loading no", func(tr *galleryTree) bool { return tr.hasExact("loading: no") }, 5*time.Second)
	})

	step("real window resize compact -> drawer nav -> desktop", func() {
		client.menu(t, "Gallery", "Resize compact")
		client.waitTree(t, "compact responsive layout at 640x480", func(tr *galleryTree) bool {
			return tr.hasExact("UIArc Foundations") &&
				tr.hasExact("gallery-mobile-tabs") &&
				tr.find("group", "gallery-nav") == nil &&
				tr.find("group", "sidebar-divider") == nil &&
				tr.find("scroll", "gallery-main") != nil
		}, 8*time.Second)
		client.click(t, "button", "Toggle sidebar")
		client.waitTree(t, "compact sidebar drawer", func(tr *galleryTree) bool {
			return tr.find("group", "sidebar-drawer") != nil &&
				tr.hasExact("nav-group-Controls") &&
				tr.hasExact("nav-checkbox")
		}, 5*time.Second)
		client.click(t, "button", "nav-checkbox")
		client.waitTree(t, "compact drawer navigation", func(tr *galleryTree) bool {
			return tr.hasExact("checkbox: on") &&
				tr.find("group", "sidebar-drawer") == nil &&
				tr.find("group", "gallery-nav") == nil
		}, 5*time.Second)
		client.menu(t, "Gallery", "Resize desktop")
		client.waitTree(t, "wide desktop layout at 1040x720", func(tr *galleryTree) bool {
			return tr.hasExact("checkbox: on") &&
				tr.find("group", "gallery-nav") != nil &&
				tr.find("group", "sidebar-divider") != nil &&
				tr.find("group", "gallery-mobile-tabs") == nil
		}, 8*time.Second)
	})

	step("new components, scroll, dialog and text input in real window", func() {
		client.click(t, "tab", "tab-Headless")
		client.waitTree(t, "Headless navigation restored", func(tr *galleryTree) bool {
			return tr.find("button", "nav-input") != nil || tr.find("button", "nav-button") != nil
		}, 8*time.Second)
		// Wheel-scroll the main gallery region; the page title moves while the
		// sidebar stays put and the main viewport stays bounded by the window.
		tr := client.waitTree(t, "initial page title", func(tr *galleryTree) bool {
			return tr.find("heading", "page-title") != nil || tr.find("text", "page-title") != nil ||
				tr.findAny("page-title") != nil
		}, 5*time.Second)
		main := tr.find("scroll", "gallery-main")
		title := tr.findAny("page-title")
		if main == nil || title == nil {
			t.Fatalf("main scroll or page title missing: %s", tr.labelsSummary())
		}
		if main.Bounds.Height > 720 {
			t.Fatalf("main scroll viewport not constrained: %+v", main.Bounds)
		}
		beforeY := title.Bounds.Y
		client.wheel(t, main.Bounds.X+main.Bounds.Width/2, main.Bounds.Y+main.Bounds.Height/2, 240)
		client.waitTree(t, "main gallery scrolled", func(tr *galleryTree) bool {
			nt := tr.findAny("page-title")
			return nt != nil && nt.Bounds.Y < beforeY-30
		}, 5*time.Second)

		// Filter sidebar -> Accordion page -> expand a different section.
		client.click(t, "textField", "Filter Headless")
		client.typeText(t, "Accordion")
		client.waitTree(t, "accordion filtered", func(tr *galleryTree) bool {
			return tr.find("button", "nav-accordion") != nil
		}, 5*time.Second)
		client.click(t, "button", "nav-accordion")
		client.waitTree(t, "accordion page", func(tr *galleryTree) bool {
			return tr.hasExact("Expand related sections using a shared selection model.")
		}, 5*time.Second)
		client.click(t, "button", "Returns")
		client.waitTree(t, "accordion Returns expanded", func(tr *galleryTree) bool {
			return tr.hasExact("Send unused items back within 30 days for a full refund.")
		}, 5*time.Second)
		client.click(t, "button", "Clear filter")
		client.waitTree(t, "filter cleared after accordion", func(tr *galleryTree) bool {
			return tr.find("button", "nav-input") != nil
		}, 5*time.Second)

		// Dialog page via filter: open modal and dismiss with Escape.
		client.click(t, "textField", "Filter Headless")
		client.typeText(t, "Dialog")
		client.waitTree(t, "dialog filtered", func(tr *galleryTree) bool {
			return tr.find("button", "nav-dialog") != nil && tr.find("button", "nav-button") == nil
		}, 5*time.Second)
		client.click(t, "button", "nav-dialog")
		client.waitTree(t, "dialog page", func(tr *galleryTree) bool {
			return tr.hasExact("Open a modal surface with a backdrop and focus management.")
		}, 5*time.Second)
		client.click(t, "button", "Open dialog")
		client.waitTree(t, "dialog modal open", func(tr *galleryTree) bool {
			return tr.find("dialog", "Rename workspace") != nil
		}, 5*time.Second)
		client.key(t, "Escape")
		client.waitTree(t, "dialog modal Escape close", func(tr *galleryTree) bool {
			return tr.find("dialog", "Rename workspace") == nil
		}, 5*time.Second)
		client.click(t, "button", "Clear filter")
		client.waitTree(t, "filter cleared after dialog", func(tr *galleryTree) bool {
			return tr.find("button", "nav-input") != nil
		}, 5*time.Second)

		// Input page: clear and type real text into the native editor.
		client.click(t, "button", "nav-input")
		client.waitTree(t, "input page", func(tr *galleryTree) bool {
			return tr.hasExact("input: Coastal trails")
		}, 5*time.Second)
		client.click(t, "button", "Clear name")
		client.waitTree(t, "input cleared", func(tr *galleryTree) bool {
			return tr.hasExact("input: ")
		}, 5*time.Second)
		client.click(t, "textField", "Playlist name")
		client.typeText(t, "Lofi")
		client.waitTree(t, "input typed", func(tr *galleryTree) bool {
			return tr.hasExact("input: Lofi")
		}, 5*time.Second)
	})

	step("menu Quit exits cleanly", func() {
		client.menu(t, "Gallery", "Quit")
		select {
		case <-doneCh:
		case <-time.After(10 * time.Second):
			t.Fatalf("gallery did not exit after Quit\nlogs:\n%s", logs.String())
		}
		exitMu.Lock()
		err := exitErr
		exitMu.Unlock()
		if err != nil {
			t.Fatalf("gallery exit err: %v\nlogs:\n%s", err, logs.String())
		}
	})
}

// Minimal automation client (same JSON protocol as examples/visuals).
type galleryError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

func (e *galleryError) Error() string { return e.Code + ": " + e.Message }

type galleryClient struct {
	conn net.Conn
	r    *bufio.Reader
	mu   sync.Mutex
}

func dialGallery(sock string) (*galleryClient, error) {
	conn, err := net.Dial("unix", sock)
	if err != nil {
		return nil, err
	}
	return &galleryClient{conn: conn, r: bufio.NewReader(conn)}, nil
}

func (c *galleryClient) Close() error { return c.conn.Close() }

func (c *galleryClient) call(method string, params any) (json.RawMessage, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	req := map[string]any{"id": 1, "method": method}
	if params != nil {
		req["params"] = params
	}
	line, err := json.Marshal(req)
	if err != nil {
		return nil, err
	}
	if _, err := c.conn.Write(append(line, '\n')); err != nil {
		return nil, err
	}
	answer, err := c.r.ReadBytes('\n')
	if err != nil {
		return nil, err
	}
	var resp struct {
		Result json.RawMessage `json:"result"`
		Error  *galleryError   `json:"error"`
	}
	if err := json.Unmarshal(answer, &resp); err != nil {
		return nil, fmt.Errorf("decode automation answer %q: %w", answer, err)
	}
	if resp.Error != nil {
		return nil, resp.Error
	}
	return resp.Result, nil
}

type galleryRect struct {
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Width  float64 `json:"width"`
	Height float64 `json:"height"`
}

type galleryWindow struct {
	ID      int         `json:"id"`
	Title   string      `json:"title"`
	Kind    string      `json:"kind"`
	Visible bool        `json:"visible"`
	Bounds  galleryRect `json:"bounds"`
}

type galleryNode struct {
	ID     string      `json:"id"`
	Role   string      `json:"role"`
	Label  string      `json:"label"`
	Bounds galleryRect `json:"bounds"`
}

type galleryTree struct {
	Nodes []galleryNode `json:"nodes"`
}

func (tr *galleryTree) find(role, label string) *galleryNode {
	for i := range tr.Nodes {
		n := &tr.Nodes[i]
		if (role == "" || n.Role == role) && n.Label == label {
			return n
		}
	}
	return nil
}

func (tr *galleryTree) findAny(label string) *galleryNode {
	for i := range tr.Nodes {
		if tr.Nodes[i].Label == label {
			return &tr.Nodes[i]
		}
	}
	return nil
}

func (tr *galleryTree) hasExact(label string) bool {
	for i := range tr.Nodes {
		if tr.Nodes[i].Label == label {
			return true
		}
	}
	return false
}

func (tr *galleryTree) labelsSummary() string {
	parts := make([]string, 0, len(tr.Nodes))
	for i := range tr.Nodes {
		if tr.Nodes[i].Label != "" {
			parts = append(parts, tr.Nodes[i].Role+":"+tr.Nodes[i].Label)
		}
	}
	return strings.Join(parts, ", ")
}

func (c *galleryClient) windows() ([]galleryWindow, error) {
	res, err := c.call("windows", nil)
	if err != nil {
		return nil, err
	}
	var r struct {
		Windows []galleryWindow `json:"windows"`
	}
	if err := json.Unmarshal(res, &r); err != nil {
		return nil, err
	}
	return r.Windows, nil
}

func (c *galleryClient) tree(win int) (*galleryTree, error) {
	res, err := c.call("tree", map[string]any{"window": win})
	if err != nil {
		return nil, err
	}
	var tr galleryTree
	if err := json.Unmarshal(res, &tr); err != nil {
		return nil, err
	}
	return &tr, nil
}

func (c *galleryClient) input(t *testing.T, events ...map[string]any) {
	t.Helper()
	if _, err := c.call("input", map[string]any{"window": galleryWin, "events": events}); err != nil {
		t.Fatalf("input: %v", err)
	}
}

func (c *galleryClient) wheel(t *testing.T, x, y, dy float64) {
	t.Helper()
	c.input(t, map[string]any{"type": "wheel", "x": x, "y": y, "dy": dy, "precise": true})
}

func (c *galleryClient) typeText(t *testing.T, text string) {
	t.Helper()
	c.input(t, map[string]any{"type": "text", "text": text})
}

func (c *galleryClient) key(t *testing.T, key string) {
	t.Helper()
	c.input(t, map[string]any{"type": "key", "key": key})
}

func (c *galleryClient) menu(t *testing.T, path ...string) {
	t.Helper()
	if _, err := c.call("menu", map[string]any{"window": galleryWin, "path": path}); err != nil {
		t.Fatalf("menu %v: %v", path, err)
	}
}

func (c *galleryClient) capture(win int) ([]byte, int, int, error) {
	res, err := c.call("capture", map[string]any{"window": win})
	if err != nil {
		return nil, 0, 0, err
	}
	var r struct {
		PNG    []byte `json:"png"`
		Width  int    `json:"width"`
		Height int    `json:"height"`
	}
	if err := json.Unmarshal(res, &r); err != nil {
		return nil, 0, 0, err
	}
	return r.PNG, r.Width, r.Height, nil
}

var galleryWin int

func (c *galleryClient) waitTree(t *testing.T, what string, cond func(*galleryTree) bool, timeout time.Duration) *galleryTree {
	t.Helper()
	deadline := time.Now().Add(timeout)
	for {
		tr, err := c.tree(galleryWin)
		if err != nil {
			t.Fatalf("waiting for %s: tree: %v", what, err)
		}
		if cond(tr) {
			return tr
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; nodes: %s", what, tr.labelsSummary())
		}
		time.Sleep(20 * time.Millisecond)
	}
}

func (c *galleryClient) click(t *testing.T, role, label string) *galleryNode {
	t.Helper()
	tr := c.waitTree(t, fmt.Sprintf("find %s %q", role, label), func(tr *galleryTree) bool {
		return tr.find(role, label) != nil
	}, 5*time.Second)
	n := tr.find(role, label)
	if n == nil {
		t.Fatalf("node %s %q not found", role, label)
	}
	x, y := n.Bounds.X+n.Bounds.Width/2, n.Bounds.Y+n.Bounds.Height/2
	c.input(t, map[string]any{"type": "click", "x": x, "y": y})
	return n
}

type galleryLogs struct {
	mu  sync.Mutex
	buf bytes.Buffer
}

func (b *galleryLogs) Write(p []byte) (int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.Write(p)
}

func (b *galleryLogs) String() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.String()
}

func galleryEnv(env []string, kvs ...string) []string {
	drop := map[string]bool{}
	for i := 0; i+1 < len(kvs); i += 2 {
		drop[strings.ToUpper(kvs[i])] = true
	}
	out := make([]string, 0, len(env)+len(kvs)/2)
	for _, kv := range env {
		eq := strings.IndexByte(kv, '=')
		if eq > 0 && drop[strings.ToUpper(kv[:eq])] {
			continue
		}
		out = append(out, kv)
	}
	for i := 0; i+1 < len(kvs); i += 2 {
		out = append(out, kvs[i]+"="+kvs[i+1])
	}
	return out
}
