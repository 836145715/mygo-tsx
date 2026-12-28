package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	_ "image/png"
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

// TestRealWindowLauncher launches the real examples/launcher binary (a real
// MyGo window with two embedded mygo-tsx instances side by side), drives it
// through MyGo's automation plugin over a Unix domain socket, and verifies
// searches, list selection, the Details popover, RegisterModule host calls,
// the RegisterWidget stream data plane, menu-driven Instance.Reload and clean
// quit. It is opt-in so headless `go test ./...` skips quickly: set
// MYGO_TSX_LAUNCHER_WINDOW=1 on a machine with a desktop session.
func TestRealWindowLauncher(t *testing.T) {
	if os.Getenv("MYGO_TSX_LAUNCHER_WINDOW") != "1" {
		t.Skip("set MYGO_TSX_LAUNCHER_WINDOW=1 on a machine with a real display to run the real-window launcher smoke")
	}
	tmp := t.TempDir()
	uiPath := buildLauncherUI(t)
	root := repoRoot(t)
	binName := "launcher"
	if runtime.GOOS == "windows" {
		binName += ".exe"
	}
	binPath := filepath.Join(tmp, binName)
	build := exec.Command("go", "build", "-o", binPath, "./examples/launcher")
	build.Dir = root
	build.Env = withEnv(os.Environ(), "CGO_ENABLED=0")
	if out, err := build.CombinedOutput(); err != nil {
		t.Fatalf("go build launcher: %v\n%s", err, out)
	}

	sockDir, err := os.MkdirTemp("", "lch")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(sockDir) })
	sockPath := filepath.Join(sockDir, "a.sock")

	logs := &lockedBuffer{}
	cmd := exec.Command(binPath)
	cmd.Env = withEnv(os.Environ(),
		"MYGO_TSX_UI", uiPath,
		"MYGO_AUTOMATION", sockPath,
		"MYGO_TSX_LAUNCHER_TIMEOUT_MS", "60000",
	)
	cmd.Stdout = logs
	cmd.Stderr = logs
	if err := cmd.Start(); err != nil {
		t.Fatalf("start launcher: %v", err)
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

	var client *autoClient
	deadline := time.Now().Add(20 * time.Second)
	for {
		select {
		case <-doneCh:
			exitMu.Lock()
			err := exitErr
			exitMu.Unlock()
			t.Fatalf("launcher exited before automation was ready: %v\nlogs:\n%s", err, logs.String())
		default:
		}
		c, derr := dialAuto(sockPath)
		if derr == nil {
			client = c
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("launcher automation socket not ready: %v\nlogs:\n%s", derr, logs.String())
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

	step("window discovery and initial render of two instances", func() {
		var wins []autoWindow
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
		if len(wins) != 1 || wins[0].Title != "mygo-tsx Launcher" || wins[0].Kind != "content" || !wins[0].Visible {
			t.Fatalf("unexpected windows: %+v", wins)
		}
		launcherWin = wins[0].ID
		client.waitTree(t, "initial two-plugin UI", func(tr *autoTree) bool {
			return tr.hasExact("Commands") && tr.hasExact("Files") &&
				tr.hasExact(`5/5 results · query ""`) && tr.hasExact(`6/6 results · query ""`) &&
				tr.containsSubstring("tick-")
		}, 10*time.Second)
	})

	step("GPU capture of the real launcher window", func() {
		png, width, height, err := client.capture(launcherWin)
		if err != nil {
			t.Fatalf("capture: %v", err)
		}
		colors, err := pngDistinctColors(png)
		if err != nil {
			t.Fatalf("decode capture: %v", err)
		}
		t.Logf("capture %dx%d, %d sampled colors, %d bytes", width, height, colors, len(png))
		if width < 800 || height < 400 || colors < 5 {
			t.Fatalf("capture looks blank: %dx%d colors=%d", width, height, colors)
		}
	})

	step("click list result + RegisterModule openPath + stream event", func() {
		client.click(t, "listItem", "Inspect CI workflow")
		client.waitTree(t, "commands selection", func(tr *autoTree) bool {
			return tr.hasExact("Selected: Inspect CI workflow")
		}, 5*time.Second)
		client.click(t, "button", "Open commands")
		client.waitTree(t, "commands host open result and stream update", func(tr *autoTree) bool {
			return tr.hasExact("Opened: opened .github/workflows/ci.yml (commands #1)") &&
				tr.hasExact("status: opened #1") &&
				tr.containsSubstring("commands/inspect-ci") &&
				tr.containsSubstring("open:inspect-ci")
		}, 5*time.Second)
		if tr, err := client.tree(launcherWin); err == nil && tr.hasExact("Opened: opened .github/workflows/ci.yml (files #1)") {
			t.Fatalf("files instance was affected by commands open: %s", tr.labelsSummary())
		}
	})

	step("filter Input + List keyboard navigation + popover + click open", func() {
		tr := client.waitTree(t, "files search input", func(tr *autoTree) bool {
			return tr.find("textField", "Search files") != nil
		}, 3*time.Second)
		input := tr.find("textField", "Search files")
		client.clickNode(t, input)
		client.waitTree(t, "files search focused", func(tr *autoTree) bool {
			return tr.Focus == input.ID
		}, 3*time.Second)
		client.input(t, map[string]any{"type": "text", "text": "src"})
		client.waitTree(t, "files filtered to src results", func(tr *autoTree) bool {
			return tr.hasExact(`2/6 results · query "src"`) &&
				tr.hasExact("Selected: src/ui.tsx") &&
				tr.hasExact("src/host-launcher.d.ts")
		}, 5*time.Second)
		// Click the List row to focus the native List; Down selects the second
		// result and Up returns to the first (native List keyboard navigation
		// reports onChange -> JS selected signal -> controlled prop).
		client.click(t, "listItem", "src/ui.tsx")
		client.waitTree(t, "list row focused by click", func(tr *autoTree) bool {
			return tr.hasExact("Selected: src/ui.tsx")
		}, 3*time.Second)
		client.input(t, map[string]any{"type": "key", "key": "Down"})
		client.waitTree(t, "List Down selects second result", func(tr *autoTree) bool {
			return tr.hasExact("Selected: src/host-launcher.d.ts")
		}, 5*time.Second)
		client.input(t, map[string]any{"type": "key", "key": "Up"})
		client.waitTree(t, "List Up selects first result", func(tr *autoTree) bool {
			return tr.hasExact("Selected: src/ui.tsx")
		}, 5*time.Second)
		client.click(t, "button", "Open files")
		client.waitTree(t, "files host open result", func(tr *autoTree) bool {
			return tr.hasExact("Opened: opened examples/launcher/src/ui.tsx (files #1)") &&
				tr.containsSubstring("open:ui-tsx")
		}, 5*time.Second)
		client.click(t, "button", "Details files")
		tr = client.waitTree(t, "details popover shows path", func(tr *autoTree) bool {
			return tr.hasExact("examples/launcher/src/ui.tsx")
		}, 5*time.Second)
		client.click(t, "button", "Open result files")
		client.waitTree(t, "popover host open updates files", func(tr *autoTree) bool {
			return tr.hasExact("Opened: opened examples/launcher/src/ui.tsx (files #2)")
		}, 5*time.Second)
		client.input(t, map[string]any{"type": "key", "key": "Escape"})
		client.waitTree(t, "popover Escape close", func(tr *autoTree) bool {
			return !tr.hasExact("examples/launcher/src/ui.tsx")
		}, 5*time.Second)
	})

	step("menu Reload Commands resets only the commands instance", func() {
		client.menu(t, "Launcher", "Reload Commands")
		client.waitTree(t, "commands reloaded, files preserved", func(tr *autoTree) bool {
			return tr.hasExact(`5/5 results · query ""`) &&
				tr.hasExact("Opened: -") &&
				tr.hasExact("Opened: opened examples/launcher/src/ui.tsx (files #2)") &&
				tr.hasExact(`2/6 results · query "src"`)
		}, 5*time.Second)
		// New Session host module still works after reload.
		client.click(t, "button", "Open commands")
		client.waitTree(t, "host module works after reload", func(tr *autoTree) bool {
			return tr.hasExact("Opened: opened docs/01-requirements.md (commands #2)")
		}, 5*time.Second)
	})

	step("menu Quit exits cleanly", func() {
		client.menu(t, "Launcher", "Quit")
		select {
		case <-doneCh:
		case <-time.After(10 * time.Second):
			t.Fatalf("launcher did not exit after Quit\nlogs:\n%s", logs.String())
		}
		exitMu.Lock()
		err := exitErr
		exitMu.Unlock()
		if err != nil {
			t.Fatalf("launcher exit err: %v\nlogs:\n%s", err, logs.String())
		}
	})
}

func pngDistinctColors(data []byte) (int, error) {
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return 0, err
	}
	counts := map[uint32]bool{}
	b := img.Bounds()
	for y := b.Min.Y; y < b.Max.Y; y += 4 {
		for x := b.Min.X; x < b.Max.X; x += 4 {
			c := color.RGBAModel.Convert(img.At(x, y)).(color.RGBA)
			counts[uint32(c.R)<<16|uint32(c.G)<<8|uint32(c.B)] = true
		}
	}
	return len(counts), nil
}

type autoError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

func (e *autoError) Error() string { return e.Code + ": " + e.Message }

type autoClient struct {
	conn net.Conn
	r    *bufio.Reader
	mu   sync.Mutex
}

func dialAuto(sock string) (*autoClient, error) {
	conn, err := net.Dial("unix", sock)
	if err != nil {
		return nil, err
	}
	return &autoClient{conn: conn, r: bufio.NewReader(conn)}, nil
}

func (c *autoClient) Close() error { return c.conn.Close() }

func (c *autoClient) call(method string, params any) (json.RawMessage, error) {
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
		Error  *autoError      `json:"error"`
	}
	if err := json.Unmarshal(answer, &resp); err != nil {
		return nil, fmt.Errorf("decode automation answer %q: %w", answer, err)
	}
	if resp.Error != nil {
		return nil, resp.Error
	}
	return resp.Result, nil
}

type autoRect struct {
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Width  float64 `json:"width"`
	Height float64 `json:"height"`
}

type autoWindow struct {
	ID            int      `json:"id"`
	Title         string   `json:"title"`
	Kind          string   `json:"kind"`
	Bounds        autoRect `json:"bounds"`
	ContentBounds autoRect `json:"contentBounds"`
	Focused       bool     `json:"focused"`
	Visible       bool     `json:"visible"`
}

type autoNode struct {
	ID          string   `json:"id"`
	Parent      string   `json:"parent"`
	Role        string   `json:"role"`
	Key         any      `json:"key"`
	Label       string   `json:"label"`
	Value       string   `json:"value"`
	Placeholder string   `json:"placeholder"`
	Bounds      autoRect `json:"bounds"`
	States      []string `json:"states"`
	Actions     []string `json:"actions"`
}

type autoTree struct {
	Window        int        `json:"window"`
	Focus         string     `json:"focus"`
	Nodes         []autoNode `json:"nodes"`
	Announcements []string   `json:"announcements"`
}

func (tr *autoTree) find(role, label string) *autoNode {
	for i := range tr.Nodes {
		n := &tr.Nodes[i]
		if (role == "" || n.Role == role) && n.Label == label {
			return n
		}
	}
	return nil
}

func (tr *autoTree) hasExact(label string) bool {
	for i := range tr.Nodes {
		if tr.Nodes[i].Label == label {
			return true
		}
	}
	return false
}

func (tr *autoTree) containsSubstring(s string) bool {
	for i := range tr.Nodes {
		n := &tr.Nodes[i]
		if strings.Contains(n.Label, s) || strings.Contains(n.Value, s) || strings.Contains(n.Placeholder, s) {
			return true
		}
	}
	return false
}

func (tr *autoTree) labelsSummary() string {
	parts := make([]string, 0, len(tr.Nodes))
	for i := range tr.Nodes {
		if tr.Nodes[i].Label != "" {
			parts = append(parts, tr.Nodes[i].Role+":"+tr.Nodes[i].Label)
		}
	}
	return strings.Join(parts, ", ")
}

func (c *autoClient) windows() ([]autoWindow, error) {
	res, err := c.call("windows", nil)
	if err != nil {
		return nil, err
	}
	var r struct {
		Windows []autoWindow `json:"windows"`
	}
	if err := json.Unmarshal(res, &r); err != nil {
		return nil, err
	}
	return r.Windows, nil
}

func (c *autoClient) tree(win int) (*autoTree, error) {
	res, err := c.call("tree", map[string]any{"window": win})
	if err != nil {
		return nil, err
	}
	var tr autoTree
	if err := json.Unmarshal(res, &tr); err != nil {
		return nil, err
	}
	return &tr, nil
}

func (c *autoClient) idle(win int, timeoutMs int) error {
	_, err := c.call("idle", map[string]any{"window": win, "timeout": timeoutMs})
	return err
}

func (c *autoClient) input(t *testing.T, events ...map[string]any) {
	t.Helper()
	if _, err := c.call("input", map[string]any{"window": launcherWin, "events": events}); err != nil {
		t.Fatalf("input: %v", err)
	}
}

func (c *autoClient) menu(t *testing.T, path ...string) {
	t.Helper()
	if _, err := c.call("menu", map[string]any{"window": launcherWin, "path": path}); err != nil {
		t.Fatalf("menu %v: %v", path, err)
	}
}

func (c *autoClient) capture(win int) ([]byte, int, int, error) {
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

var launcherWin int

func (c *autoClient) waitTree(t *testing.T, what string, cond func(*autoTree) bool, timeout time.Duration) *autoTree {
	t.Helper()
	deadline := time.Now().Add(timeout)
	for {
		tr, err := c.tree(launcherWin)
		if err != nil {
			t.Fatalf("waiting for %s: tree: %v", what, err)
		}
		if cond(tr) {
			if err := c.idle(launcherWin, 3000); err != nil {
				t.Fatalf("waiting for %s: idle: %v (nodes: %s)", what, err, tr.labelsSummary())
			}
			tr2, err := c.tree(launcherWin)
			if err == nil && cond(tr2) {
				return tr2
			}
			if err != nil {
				t.Fatalf("waiting for %s: tree after idle: %v", what, err)
			}
			tr = tr2
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; nodes: %s", what, tr.labelsSummary())
		}
		time.Sleep(15 * time.Millisecond)
	}
}

func (c *autoClient) clickNode(t *testing.T, n *autoNode) {
	t.Helper()
	if n == nil {
		t.Fatal("clickNode: nil node")
	}
	x, y := n.Bounds.X+n.Bounds.Width/2, n.Bounds.Y+n.Bounds.Height/2
	c.input(t, map[string]any{"type": "click", "x": x, "y": y})
}

func (c *autoClient) click(t *testing.T, role, label string) *autoNode {
	t.Helper()
	tr := c.waitTree(t, fmt.Sprintf("find %s %q", role, label), func(tr *autoTree) bool {
		return tr.find(role, label) != nil
	}, 5*time.Second)
	n := tr.find(role, label)
	c.clickNode(t, n)
	return n
}

type lockedBuffer struct {
	mu  sync.Mutex
	buf bytes.Buffer
}

func (b *lockedBuffer) Write(p []byte) (int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.Write(p)
}

func (b *lockedBuffer) String() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.String()
}

func withEnv(env []string, kvs ...string) []string {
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
