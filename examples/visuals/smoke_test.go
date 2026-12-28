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

// TestRealWindowVisuals launches the real examples/visuals binary (a real
// MyGo window with GPU rendering and the automation plugin), verifies the
// animation/SVG/Canvas/ShaderBox example renders and responds to clicks, and
// quits cleanly. It is opt-in: set MYGO_TSX_VISUALS_WINDOW=1 on a desktop.
func TestRealWindowVisuals(t *testing.T) {
	if os.Getenv("MYGO_TSX_VISUALS_WINDOW") != "1" {
		t.Skip("set MYGO_TSX_VISUALS_WINDOW=1 on a machine with a real display to run the real-window visuals smoke")
	}
	tmp := t.TempDir()
	uiPath := buildVisualsUI(t)
	root := repoRoot(t)
	binName := "visuals"
	if runtime.GOOS == "windows" {
		binName += ".exe"
	}
	binPath := filepath.Join(tmp, binName)
	build := exec.Command("go", "build", "-o", binPath, "./examples/visuals")
	build.Dir = root
	build.Env = withEnvV(os.Environ(), "CGO_ENABLED=0")
	if out, err := build.CombinedOutput(); err != nil {
		t.Fatalf("go build visuals: %v\n%s", err, out)
	}
	sockDir, err := os.MkdirTemp("", "vis")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(sockDir) })
	sockPath := filepath.Join(sockDir, "a.sock")
	logs := &lockedBuf{}
	cmd := exec.Command(binPath)
	cmd.Env = withEnvV(os.Environ(),
		"MYGO_TSX_UI", uiPath,
		"MYGO_AUTOMATION", sockPath,
		"MYGO_TSX_VISUALS_TIMEOUT_MS", "60000",
	)
	cmd.Stdout = logs
	cmd.Stderr = logs
	if err := cmd.Start(); err != nil {
		t.Fatalf("start visuals: %v", err)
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
	var client *visClient
	deadline := time.Now().Add(20 * time.Second)
	for {
		select {
		case <-doneCh:
			exitMu.Lock()
			err := exitErr
			exitMu.Unlock()
			t.Fatalf("visuals exited before automation ready: %v\nlogs:\n%s", err, logs.String())
		default:
		}
		c, derr := dialVis(sockPath)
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

	step("window discovery and initial visual tree", func() {
		var wins []visWindow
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
		if len(wins) != 1 || wins[0].Title != "mygo-tsx Visuals" || wins[0].Kind != "content" || !wins[0].Visible {
			t.Fatalf("unexpected windows: %+v", wins)
		}
		visWin = wins[0].ID
		client.waitTree(t, "initial visuals UI", func(tr *visTree) bool {
			return tr.hasExact("mygo-tsx Visuals") &&
				tr.hasExact("anim: on") &&
				tr.hasExact("detail: off") &&
				tr.hasExact("canvas: base") &&
				tr.hasExact("Motion panel") &&
				tr.hasExact("thumb")
		}, 10*time.Second)
	})

	step("GPU capture of initial visual frame", func() {
		time.Sleep(200 * time.Millisecond)
		png, w, h, err := client.capture(visWin)
		if err != nil {
			t.Fatalf("capture: %v", err)
		}
		if w < 600 || h < 400 || len(png) < 1000 || !bytes.HasPrefix(png, []byte{0x89, 'P', 'N', 'G'}) {
			t.Fatalf("capture looks wrong: %dx%d %d bytes", w, h, len(png))
		}
		t.Logf("initial capture %dx%d, %d bytes", w, h, len(png))
	})

	step("click animation toggle -> exit/enter transition settles", func() {
		client.click(t, "button", "Toggle animation")
		client.waitTree(t, "anim off", func(tr *visTree) bool { return tr.hasExact("anim: off") }, 5*time.Second)
		client.waitTree(t, "motion panel hidden after exit", func(tr *visTree) bool {
			return !tr.hasExact("Motion panel") && tr.hasExact("Motion panel hidden")
		}, 5*time.Second)
		client.click(t, "button", "Toggle animation")
		client.waitTree(t, "motion panel re-enters", func(tr *visTree) bool {
			return tr.hasExact("anim: on") && tr.hasExact("Motion panel")
		}, 5*time.Second)
	})

	step("click shared element and canvas update", func() {
		client.click(t, "button", "Toggle shared element")
		client.waitTree(t, "shared element detail", func(tr *visTree) bool {
			return tr.hasExact("detail: on") && tr.hasExact("Shared detail")
		}, 5*time.Second)
		client.click(t, "button", "Update canvas")
		client.waitTree(t, "canvas commands updated", func(tr *visTree) bool {
			return tr.hasExact("canvas: alt")
		}, 5*time.Second)
		time.Sleep(350 * time.Millisecond)
		if _, _, _, err := client.capture(visWin); err != nil {
			t.Fatalf("capture after interaction: %v", err)
		}
	})

	step("menu Quit exits cleanly", func() {
		client.menu(t, "Visuals", "Quit")
		select {
		case <-doneCh:
		case <-time.After(10 * time.Second):
			t.Fatalf("visuals did not exit after Quit\nlogs:\n%s", logs.String())
		}
		exitMu.Lock()
		err := exitErr
		exitMu.Unlock()
		if err != nil {
			t.Fatalf("visuals exit err: %v\nlogs:\n%s", err, logs.String())
		}
	})
}

// Minimal automation client (same JSON protocol as examples/launcher/smoke_test.go).
type visError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

func (e *visError) Error() string { return e.Code + ": " + e.Message }

type visClient struct {
	conn net.Conn
	r    *bufio.Reader
	mu   sync.Mutex
}

func dialVis(sock string) (*visClient, error) {
	conn, err := net.Dial("unix", sock)
	if err != nil {
		return nil, err
	}
	return &visClient{conn: conn, r: bufio.NewReader(conn)}, nil
}

func (c *visClient) Close() error { return c.conn.Close() }

func (c *visClient) call(method string, params any) (json.RawMessage, error) {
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
		Error  *visError       `json:"error"`
	}
	if err := json.Unmarshal(answer, &resp); err != nil {
		return nil, fmt.Errorf("decode automation answer %q: %w", answer, err)
	}
	if resp.Error != nil {
		return nil, resp.Error
	}
	return resp.Result, nil
}

type visRect struct {
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Width  float64 `json:"width"`
	Height float64 `json:"height"`
}

type visWindow struct {
	ID      int     `json:"id"`
	Title   string  `json:"title"`
	Kind    string  `json:"kind"`
	Visible bool    `json:"visible"`
	Bounds  visRect `json:"bounds"`
}

type visNode struct {
	ID     string  `json:"id"`
	Role   string  `json:"role"`
	Label  string  `json:"label"`
	Bounds visRect `json:"bounds"`
}

type visTree struct {
	Nodes []visNode `json:"nodes"`
}

func (tr *visTree) find(role, label string) *visNode {
	for i := range tr.Nodes {
		n := &tr.Nodes[i]
		if (role == "" || n.Role == role) && n.Label == label {
			return n
		}
	}
	return nil
}
func (tr *visTree) hasExact(label string) bool {
	for i := range tr.Nodes {
		if tr.Nodes[i].Label == label {
			return true
		}
	}
	return false
}
func (tr *visTree) labelsSummary() string {
	parts := make([]string, 0, len(tr.Nodes))
	for i := range tr.Nodes {
		if tr.Nodes[i].Label != "" {
			parts = append(parts, tr.Nodes[i].Role+":"+tr.Nodes[i].Label)
		}
	}
	return strings.Join(parts, ", ")
}

func (c *visClient) windows() ([]visWindow, error) {
	res, err := c.call("windows", nil)
	if err != nil {
		return nil, err
	}
	var r struct {
		Windows []visWindow `json:"windows"`
	}
	if err := json.Unmarshal(res, &r); err != nil {
		return nil, err
	}
	return r.Windows, nil
}
func (c *visClient) tree(win int) (*visTree, error) {
	res, err := c.call("tree", map[string]any{"window": win})
	if err != nil {
		return nil, err
	}
	var tr visTree
	if err := json.Unmarshal(res, &tr); err != nil {
		return nil, err
	}
	return &tr, nil
}
func (c *visClient) input(t *testing.T, events ...map[string]any) {
	t.Helper()
	if _, err := c.call("input", map[string]any{"window": visWin, "events": events}); err != nil {
		t.Fatalf("input: %v", err)
	}
}
func (c *visClient) menu(t *testing.T, path ...string) {
	t.Helper()
	if _, err := c.call("menu", map[string]any{"window": visWin, "path": path}); err != nil {
		t.Fatalf("menu %v: %v", path, err)
	}
}
func (c *visClient) capture(win int) ([]byte, int, int, error) {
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

var visWin int

func (c *visClient) waitTree(t *testing.T, what string, cond func(*visTree) bool, timeout time.Duration) *visTree {
	t.Helper()
	deadline := time.Now().Add(timeout)
	for {
		tr, err := c.tree(visWin)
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

func (c *visClient) click(t *testing.T, role, label string) *visNode {
	t.Helper()
	tr := c.waitTree(t, fmt.Sprintf("find %s %q", role, label), func(tr *visTree) bool {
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

type lockedBuf struct {
	mu  sync.Mutex
	buf bytes.Buffer
}

func (b *lockedBuf) Write(p []byte) (int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.Write(p)
}
func (b *lockedBuf) String() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.String()
}

func withEnvV(env []string, kvs ...string) []string {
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
