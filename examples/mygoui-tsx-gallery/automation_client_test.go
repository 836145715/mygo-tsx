package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"net"
	"strings"
	"sync"
	"testing"
	"time"
)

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
