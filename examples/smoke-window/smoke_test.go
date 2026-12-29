package main

import (
	"bufio"
	"bytes"
	"crypto/sha256"
	"encoding/hex"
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

// TestRealWindowSmoke launches the real examples/smoke-window binary (a real
// MyGo window with GPU rendering and its real main loop), loads TSX built by
// @mygo-tsx/cli, and drives it from outside through MyGo's automation plugin
// (github.com/egoist/mygo/plugins/automation) over a Unix domain socket.
//
// It is opt-in so `go test ./...` in a headless CI stays green and does not
// hang: set MYGO_TSX_SMOKE_WINDOW=1 (and a desktop session) to run it.
// MYGO_TSX_SMOKE_EVIDENCE_DIR=<dir> also keeps the report and PNG captures.
func TestRealWindowSmoke(t *testing.T) {
	if os.Getenv("MYGO_TSX_SMOKE_WINDOW") != "1" {
		t.Skip("set MYGO_TSX_SMOKE_WINDOW=1 on a machine with a real display to run the real-window smoke")
	}

	tmp := t.TempDir()
	evidenceDir := os.Getenv("MYGO_TSX_SMOKE_EVIDENCE_DIR")
	if evidenceDir != "" {
		if err := os.MkdirAll(evidenceDir, 0o755); err != nil {
			t.Fatalf("evidence dir: %v", err)
		}
	}
	uiPath, binPath := buildSmokeArtifacts(t, tmp)

	// Keep the Unix domain socket path short (Windows has a path length cap).
	sockDir, err := os.MkdirTemp("", "mtsx")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(sockDir) })
	sockPath := filepath.Join(sockDir, "a.sock")
	appReportPath := filepath.Join(tmp, "app-report.json")

	logs := &lockedBuffer{}
	cmd := exec.Command(binPath)
	cmd.Env = withEnv(os.Environ(),
		"MYGO_TSX_UI", uiPath,
		"MYGO_AUTOMATION", sockPath,
		"MYGO_TSX_SMOKE_REPORT", appReportPath,
		"MYGO_TSX_SMOKE_TIMEOUT_MS", "90000",
	)
	cmd.Stdout = logs
	cmd.Stderr = logs
	start := time.Now()
	if err := cmd.Start(); err != nil {
		t.Fatalf("start smoke-window: %v", err)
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
	processExited := func() bool {
		select {
		case <-doneCh:
			return true
		default:
			return false
		}
	}
	waitExit := func(d time.Duration) (bool, error) {
		select {
		case <-doneCh:
			exitMu.Lock()
			defer exitMu.Unlock()
			return true, exitErr
		case <-time.After(d):
			return false, nil
		}
	}
	t.Cleanup(func() {
		if processExited() {
			return
		}
		_ = cmd.Process.Kill()
		select {
		case <-doneCh:
		case <-time.After(2 * time.Second):
		}
	})
	dumpLogs := func() {
		t.Logf("app logs:\n%s", logs.String())
	}

	// Connect to the app's automation socket.
	var client *autoClient
	deadline := time.Now().Add(20 * time.Second)
	for {
		if processExited() {
			_, _ = waitExit(time.Second)
			exitMu.Lock()
			err := exitErr
			exitMu.Unlock()
			dumpLogs()
			t.Fatalf("smoke-window exited before automation socket was ready: %v", err)
		}
		c, derr := dialAuto(sockPath)
		if derr == nil {
			client = c
			break
		}
		if time.Now().After(deadline) {
			dumpLogs()
			t.Fatalf("automation socket %s not ready: %v", sockPath, derr)
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Cleanup(func() { _ = client.Close() })
	socketReadyMs := msSince(start)

	var steps []smokeStep
	step := func(name string, fn func()) {
		t.Helper()
		st := time.Now()
		fn()
		steps = append(steps, smokeStep{Name: name, DurationMs: msSince(st)})
		t.Logf("PASS %s (%.1f ms)", name, msSince(st))
	}

	report := &smokeReport{
		Platform:   runtime.GOOS + "/" + runtime.GOARCH,
		StartedAt:  time.Now().Format(time.RFC3339Nano),
		UIArtifact: uiPath,
		Binary:     binPath,
	}
	report.Metrics.SocketReadyMs = socketReadyMs
	report.Metrics.SmokeBinaryBytes = fileSize(binPath)
	uiBytes, _ := os.ReadFile(uiPath)
	report.Metrics.TSXArtifactBytes = len(uiBytes)

	captures := map[string]capturedPNG{}
	capture := func(name string, expectDifferentFrom string) capturedPNG {
		t.Helper()
		data, width, height, err := client.capture(report.Window.ID)
		if err != nil {
			t.Fatalf("capture %s: %v", name, err)
		}
		info, err := analyzePNG(data)
		if err != nil {
			t.Fatalf("capture %s decode: %v", name, err)
		}
		if width == 0 || height == 0 {
			t.Fatalf("capture %s: empty dimensions", name)
		}
		if info.Width != width || info.Height != height {
			t.Fatalf("capture %s: png %dx%d != %dx%d", name, info.Width, info.Height, width, height)
		}
		if info.DistinctColors < 5 || info.DominantFraction > 0.995 {
			t.Fatalf("capture %s looks blank: %+v", name, info)
		}
		if expectDifferentFrom != "" {
			prev, ok := captures[expectDifferentFrom]
			if !ok {
				t.Fatalf("capture %s: missing baseline %s", name, expectDifferentFrom)
			}
			if info.Width == prev.Info.Width && info.Height == prev.Info.Height {
				if diff := pngDiffFraction(data, prev.Data); diff < 0.001 {
					t.Fatalf("capture %s did not change vs %s (diff %.4f)", name, expectDifferentFrom, diff)
				}
			}
		}
		cp := capturedPNG{Name: name, Data: data, Info: info}
		if evidenceDir != "" {
			p := filepath.Join(evidenceDir, name+".png")
			if err := os.WriteFile(p, data, 0o644); err != nil {
				t.Fatalf("save screenshot %s: %v", name, err)
			}
			cp.Path = p
		}
		captures[name] = cp
		report.Screenshots = append(report.Screenshots, screenshotRecord{
			Name:             name,
			Path:             cp.Path,
			Bytes:            len(data),
			Width:            width,
			Height:           height,
			SHA256:           sha256Hex(data),
			DistinctColors:   info.DistinctColors,
			DominantFraction: info.DominantFraction,
		})
		return cp
	}

	// --- Window discovery -------------------------------------------------
	step("windows: real content window listed", func() {
		var wins []autoWindow
		var werr error
		deadline := time.Now().Add(5 * time.Second)
		for {
			wins, werr = client.windows()
			if werr == nil && len(wins) > 0 {
				break
			}
			if time.Now().After(deadline) {
				dumpLogs()
				t.Fatalf("windows: %v", werr)
			}
			time.Sleep(20 * time.Millisecond)
		}
		if len(wins) != 1 {
			t.Fatalf("want 1 window, got %d: %+v", len(wins), wins)
		}
		w := wins[0]
		if w.Title != "mygo-tsx Smoke Window" || w.Kind != "content" || !w.Visible {
			t.Fatalf("unexpected window: %+v", w)
		}
		if w.ContentBounds.Width < 800 || w.ContentBounds.Height < 600 {
			t.Fatalf("content bounds too small: %+v", w.ContentBounds)
		}
		if w.Bounds.Width <= w.ContentBounds.Width || w.Bounds.Height <= w.ContentBounds.Height {
			t.Fatalf("window frame %+v does not include content %+v", w.Bounds, w.ContentBounds)
		}
		report.Window = w
		t.Logf("window: id=%d title=%q bounds=%+v content=%+v focused=%v",
			w.ID, w.Title, w.Bounds, w.ContentBounds, w.Focused)
	})
	winID := report.Window.ID
	smokeWin = winID

	// --- Initial render ---------------------------------------------------
	step("initial render: tree + screenshot", func() {
		tr := client.waitTree(t, "initial smoke UI", func(tr *autoTree) bool {
			return tr.hasExact("mygo-tsx Real Window Smoke") &&
				tr.hasExact("Count: 0") &&
				tr.hasExact("还没有点击") &&
				tr.hasExact("Rows: 1") &&
				tr.hasExact("item-0") &&
				tr.hasExact("Hello, world") &&
				tr.hasExact("Submitted: -") &&
				tr.hasExact("Flag: off") &&
				tr.hasExact("Shortcut: 0") &&
				tr.hasExact("Menu: none") &&
				tr.hasExact("Scroll list (20)") &&
				tr.hasExact("scroll-00") &&
				tr.hasExact("End of scroll")
		}, 10*time.Second)
		report.Metrics.InitialReadyMs = msSince(start)
		report.InitialNodeCount = len(tr.Nodes)
		capture("01-initial", "")
		t.Logf("initial tree: %d nodes, ready %.1f ms after process start", len(tr.Nodes), report.Metrics.InitialReadyMs)
	})

	// --- Button click, Context.Post batch update, Show branch -------------
	step("click Increment: JS->Context.Post batch updates real window", func() {
		client.click(t, "button", "Increment")
		tr := client.waitTree(t, "Count: 1 + Show branch", func(tr *autoTree) bool {
			return tr.hasExact("Count: 1") &&
				tr.hasExact("条件显示: 计数大于 0（1）") &&
				!tr.hasExact("还没有点击")
		}, 5*time.Second)
		if tr.find("text", "Count: 1") == nil {
			t.Fatalf("missing Count: 1")
		}
	})
	step("click Reset: Show returns to fallback", func() {
		client.click(t, "button", "Reset")
		client.waitTree(t, "Count: 0 + fallback", func(tr *autoTree) bool {
			return tr.hasExact("Count: 0") && tr.hasExact("还没有点击") &&
				!tr.hasExact("条件显示: 计数大于 0（0）")
		}, 5*time.Second)
	})

	// --- For keyed rows + Show toggle ------------------------------------
	step("Show/For: add/remove rows and hide/restore panel", func() {
		client.click(t, "button", "Add item")
		client.waitTree(t, "item-1 added", func(tr *autoTree) bool {
			return tr.hasExact("Rows: 2") && tr.hasExact("item-0") && tr.hasExact("item-1")
		}, 5*time.Second)
		client.click(t, "button", "Add item")
		client.waitTree(t, "item-2 added", func(tr *autoTree) bool {
			return tr.hasExact("Rows: 3") && tr.hasExact("item-2")
		}, 5*time.Second)
		client.click(t, "button", "Remove item")
		client.waitTree(t, "item-2 removed", func(tr *autoTree) bool {
			return tr.hasExact("Rows: 2") && !tr.hasExact("item-2") && tr.hasExact("item-1")
		}, 5*time.Second)
		client.click(t, "button", "Toggle panel")
		client.waitTree(t, "panel hidden", func(tr *autoTree) bool {
			return tr.hasExact("面板已隐藏") && !tr.hasExact("Rows: 2") && !tr.hasExact("item-0")
		}, 5*time.Second)
		client.click(t, "button", "Toggle panel")
		client.waitTree(t, "panel restored", func(tr *autoTree) bool {
			return tr.hasExact("Rows: 2") && tr.hasExact("item-0") && tr.hasExact("item-1") &&
				!tr.hasExact("面板已隐藏")
		}, 5*time.Second)
	})

	// --- Focus, text input (Chinese), Enter submit ------------------------
	step("focus + Chinese text input (committed IME/text path) + submit", func() {
		tr := client.waitTree(t, "find Name input", func(tr *autoTree) bool {
			return tr.find("textField", "Name input") != nil
		}, 3*time.Second)
		inputNode := tr.find("textField", "Name input")
		client.clickNode(t, inputNode)
		tr = client.waitTree(t, "Name input focused", func(tr *autoTree) bool {
			return tr.Focus == inputNode.ID
		}, 3*time.Second)
		if tr.find("textField", "Name input").Placeholder != "输入名字" {
			t.Fatalf("placeholder missing: %+v", tr.find("textField", "Name input"))
		}
		client.input(t, map[string]any{"type": "text", "text": "你好，世界"})
		tr = client.waitTree(t, "Chinese text roundtrip", func(tr *autoTree) bool {
			n := tr.find("textField", "Name input")
			return n != nil && n.Value == "你好，世界" &&
				tr.hasExact("Hello, 你好，世界")
		}, 5*time.Second)
		if got := tr.find("textField", "Name input").Value; got != "你好，世界" {
			t.Fatalf("input value = %q", got)
		}
		client.input(t, map[string]any{"type": "key", "key": "Enter"})
		client.waitTree(t, "Enter submit event", func(tr *autoTree) bool {
			return tr.hasExact("Submitted: 你好，世界")
		}, 5*time.Second)
	})

	// --- Checkbox native toggle ------------------------------------------
	step("checkbox click toggles controlled checked state", func() {
		tr := client.waitTree(t, "find Enable flag", func(tr *autoTree) bool {
			return tr.find("checkBox", "Enable flag") != nil
		}, 3*time.Second)
		client.clickNode(t, tr.find("checkBox", "Enable flag"))
		tr = client.waitTree(t, "Flag on", func(tr *autoTree) bool {
			n := tr.find("checkBox", "Enable flag")
			return tr.hasExact("Flag: on") && n != nil && hasState(n, "checked")
		}, 5*time.Second)
		client.clickNode(t, tr.find("checkBox", "Enable flag"))
		client.waitTree(t, "Flag off", func(tr *autoTree) bool {
			n := tr.find("checkBox", "Enable flag")
			return tr.hasExact("Flag: off") && n != nil && !hasState(n, "checked")
		}, 5*time.Second)
	})

	// --- Shortcut ---------------------------------------------------------
	step("Shortcut Ctrl+Shift+K fires from real key event", func() {
		client.input(t, map[string]any{"type": "key", "key": "Ctrl+Shift+K"})
		client.waitTree(t, "Shortcut: 1", func(tr *autoTree) bool {
			return tr.hasExact("Shortcut: 1")
		}, 5*time.Second)
	})

	// --- ScrollView wheel -------------------------------------------------
	step("ScrollView wheel scroll moves rows and updates offscreen state", func() {
		tr := client.waitTree(t, "scroll area ready", func(tr *autoTree) bool {
			return tr.find("scroll", "") != nil && tr.hasExact("scroll-00")
		}, 3*time.Second)
		scroll := tr.find("scroll", "")
		rowBefore := tr.find("text", "scroll-00")
		if scroll == nil || rowBefore == nil {
			t.Fatalf("missing scroll components")
		}
		beforeY := rowBefore.Bounds.Y
		beforeOff := hasState(rowBefore, "offscreen")
		cx, cy := center(scroll)
		client.input(t, map[string]any{"type": "wheel", "x": cx, "y": cy, "dx": 0, "dy": 100, "precise": true})
		tr = client.waitTree(t, "scroll moved", func(tr *autoTree) bool {
			n := tr.find("text", "scroll-00")
			return n != nil && absf(n.Bounds.Y-beforeY) > 5
		}, 5*time.Second)
		rowAfter := tr.find("text", "scroll-00")
		delta := rowAfter.Bounds.Y - beforeY
		t.Logf("scroll-00 Y: %.1f -> %.1f (delta %.1f), offscreen %v -> %v",
			beforeY, rowAfter.Bounds.Y, delta, beforeOff, hasState(rowAfter, "offscreen"))
		if delta >= 0 {
			t.Fatalf("wheel dy=100 did not scroll content upward: delta %.1f", delta)
		}
	})

	// --- Popover ----------------------------------------------------------
	step("Popover open/content/close/Escape", func() {
		client.click(t, "button", "Open popover")
		tr := client.waitTree(t, "Popover content shown", func(tr *autoTree) bool {
			return tr.hasExact("Popover content") && tr.find("button", "Close popover") != nil
		}, 5*time.Second)
		capture("02-popover", "01-initial")
		client.clickNode(t, tr.find("button", "Close popover"))
		client.waitTree(t, "Popover closed by button", func(tr *autoTree) bool {
			return !tr.hasExact("Popover content")
		}, 5*time.Second)
		client.click(t, "button", "Open popover")
		client.waitTree(t, "Popover reopened", func(tr *autoTree) bool {
			return tr.hasExact("Popover content")
		}, 5*time.Second)
		client.input(t, map[string]any{"type": "key", "key": "Escape"})
		client.waitTree(t, "Popover closed by Escape", func(tr *autoTree) bool {
			return !tr.hasExact("Popover content")
		}, 5*time.Second)
	})

	// --- Dialog -----------------------------------------------------------
	step("Dialog open/content/close/Escape", func() {
		client.click(t, "button", "Open dialog")
		tr := client.waitTree(t, "Dialog content shown", func(tr *autoTree) bool {
			return tr.hasExact("Dialog content") && tr.find("button", "Close dialog") != nil
		}, 5*time.Second)
		if dlg := tr.find("dialog", "Smoke dialog"); dlg != nil || tr.hasExact("Smoke dialog") {
			t.Logf("dialog labelled node present")
		} else {
			t.Logf("note: dialog label not exposed as an accessible node label; content nodes are present")
		}
		capture("03-dialog", "01-initial")
		client.clickNode(t, tr.find("button", "Close dialog"))
		client.waitTree(t, "Dialog closed by button", func(tr *autoTree) bool {
			return !tr.hasExact("Dialog content")
		}, 5*time.Second)
		client.click(t, "button", "Open dialog")
		client.waitTree(t, "Dialog reopened", func(tr *autoTree) bool {
			return tr.hasExact("Dialog content")
		}, 5*time.Second)
		client.input(t, map[string]any{"type": "key", "key": "Escape"})
		client.waitTree(t, "Dialog closed by Escape", func(tr *autoTree) bool {
			return !tr.hasExact("Dialog content")
		}, 5*time.Second)
	})

	// --- Menu -------------------------------------------------------------
	step("Menu open/select", func() {
		client.click(t, "menuButton", "File menu")
		tr := client.waitTree(t, "Menu items shown", func(tr *autoTree) bool {
			return tr.hasExact("Menu Alpha") || tr.hasExact("Menu Beta")
		}, 5*time.Second)
		capture("04-menu", "01-initial")
		item := tr.find("", "Menu Alpha")
		if item == nil {
			t.Fatalf("Menu Alpha node missing: %s", tr.labelsSummary())
		}
		client.clickNode(t, item)
		client.waitTree(t, "Menu selection applied", func(tr *autoTree) bool {
			return tr.hasExact("Menu: a") && !tr.hasExact("Menu Alpha")
		}, 5*time.Second)
	})

	// --- Optional real OS keyboard input (Windows SendInput) -------------
	step("real OS keyboard input (Windows SendInput Unicode Chinese)", func() {
		if !osInputAvailable() {
			report.OSInput.Status = "unsupported"
			t.Log("OS input skipped: not Windows")
			return
		}
		hwnd, err := findWindowByTitle("mygo-tsx Smoke Window")
		if err != nil {
			report.OSInput.Status = "window-not-found"
			report.OSInput.Detail = err.Error()
			t.Logf("OS input skipped: %v", err)
			return
		}
		report.OSInput.WindowFound = true
		// First ask the app itself to focus its window (MyGo Window.Focus),
		// then fall back to Win32 foreground activation from the driver.
		client.menu(t, "Smoke", "Focus Window")
		focused := false
		for i := 0; i < 40; i++ {
			wins, werr := client.windows()
			if werr == nil && len(wins) > 0 && wins[0].Focused {
				focused = true
				break
			}
			time.Sleep(25 * time.Millisecond)
		}
		if !focused {
			focused = focusWindow(hwnd)
		}
		report.OSInput.Foreground = focused
		if !focused {
			report.OSInput.Status = "not-foreground"
			report.OSInput.Detail = "could not bring window to foreground in this session"
			t.Logf("OS input skipped: could not focus window (another window holds OS foreground)")
			return
		}
		// Focus the field through the app's UI event path, then let Windows
		// deliver real keyboard input to the foreground window.
		client.click(t, "textField", "Name input")
		client.waitTree(t, "input focused for OS input", func(tr *autoTree) bool {
			n := tr.find("textField", "Name input")
			return n != nil && tr.Focus == n.ID
		}, 3*time.Second)
		n, err := sendUnicodeText("系统输入")
		if err != nil {
			report.OSInput.Status = "sendinput-failed"
			report.OSInput.Detail = err.Error()
			t.Fatalf("SendInput: %v", err)
		}
		report.OSInput.Status = "sent"
		report.OSInput.InputsSent = n
		tr := client.waitTree(t, "OS keyboard text reached input and JS", func(tr *autoTree) bool {
			node := tr.find("textField", "Name input")
			return node != nil && strings.Contains(node.Value, "系统输入") &&
				tr.hasPrefixLabel("Hello, ")
		}, 5*time.Second)
		t.Logf("OS input value=%q", tr.find("textField", "Name input").Value)
	})

	// --- Best-effort real Chinese IME composition -------------------------
	step("real Chinese IME composition attempt (SendInput pinyin)", func() {
		if !osInputAvailable() || !report.OSInput.Foreground {
			report.IME.Status = "skipped-no-os-focus"
			t.Log("IME composition skipped: OS keyboard focus unavailable")
			return
		}
		hwnd, err := findWindowByTitle("mygo-tsx Smoke Window")
		if err != nil {
			report.IME.Status = "window-not-found"
			report.IME.Detail = err.Error()
			return
		}
		layout, isIME, open := imeInfo(hwnd)
		report.IME.Layout = fmt.Sprintf("%08x", layout)
		report.IME.IsIME = isIME
		report.IME.Open = open
		t.Logf("IME state: layout=%08x isIME=%v open=%v (low lang=%04x)", layout, isIME, open, layout&0xffff)
		if !isIME {
			report.IME.Status = "no-ime-for-window"
			t.Log("IME composition skipped: active input language for the window is not an IME")
			return
		}
		// Put the caret at the end of the input and type pinyin with real
		// virtual-key events, then Space to choose the first candidate.
		tr := client.waitTree(t, "Name input before IME", func(tr *autoTree) bool {
			return tr.find("textField", "Name input") != nil
		}, 3*time.Second)
		beforeToggle := tr.find("textField", "Name input").Value
		readValue := func() string {
			tr, err := client.tree(smokeWin)
			if err != nil {
				return ""
			}
			if n := tr.find("textField", "Name input"); n != nil {
				return n.Value
			}
			return ""
		}
		waitValue := func(cond func() bool, timeout time.Duration) bool {
			deadline := time.Now().Add(timeout)
			for {
				if cond() {
					return true
				}
				if time.Now().After(deadline) {
					return false
				}
				time.Sleep(80 * time.Millisecond)
			}
		}
		if !open {
			// Ctrl+Space toggles the Chinese IME's Chinese/English mode. On
			// Windows a key no handler acts on still types (the platform's
			// WM_CHAR of Space follows Ctrl+Space), so an extra space can
			// appear in the field; remove that one space before composing.
			// This is MyGo/Windows behavior, not a TSX bug.
			if err := sendKeyChord([]uint16{0x11}, 0x20); err == nil {
				report.IME.ToggleAttempted = true
				// Wait until the unhandled Ctrl+Space's space reaches the field
				// (it can trail the key event by a frame or more) so the IME
				// mode switch has settled before composing.
				waitValue(func() bool { return readValue() != beforeToggle }, 1500*time.Millisecond)
				t.Logf("after Ctrl+Space: value=%q", readValue())
				if readValue() != beforeToggle {
					_ = sendVirtualKey(0x08) // Backspace: drop the typed space
					waitValue(func() bool { return readValue() == beforeToggle }, 1000*time.Millisecond)
					t.Logf("after cleanup Backspace: value=%q", readValue())
				}
				time.Sleep(300 * time.Millisecond)
				_, isIME, open = imeInfo(hwnd)
				report.IME.Open = open
				t.Logf("after Ctrl+Space: isIME=%v open=%v", isIME, open)
			}
		}
		in := tr.find("textField", "Name input")
		cx := in.Bounds.X + in.Bounds.Width - 12
		cy := in.Bounds.Y + in.Bounds.Height/2
		client.input(t, map[string]any{"type": "click", "x": cx, "y": cy})
		client.input(t, map[string]any{"type": "key", "key": "End"})
		tr = client.waitTree(t, "Name input focused for IME", func(tr *autoTree) bool {
			n := tr.find("textField", "Name input")
			return n != nil && tr.Focus == n.ID
		}, 3*time.Second)
		report.IME.Attempted = true
		before := tr.find("textField", "Name input").Value
		waitComposed := func(d time.Duration) (string, bool) {
			deadline := time.Now().Add(d)
			for {
				v := readValue()
				if strings.Contains(v, "测试") {
					return v, true
				}
				if time.Now().After(deadline) {
					return v, false
				}
				time.Sleep(80 * time.Millisecond)
			}
		}
		for _, r := range "ceshi" {
			vk := uint16(r)
			if vk >= 'a' && vk <= 'z' {
				vk -= 32 // VK for letters is uppercase ASCII
			}
			if err := sendVirtualKey(vk); err != nil {
				report.IME.Status = "sendinput-failed"
				report.IME.Detail = err.Error()
				t.Fatalf("SendInput pinyin: %v", err)
			}
			time.Sleep(140 * time.Millisecond)
		}
		preSpace := readValue()
		t.Logf("preedit/value after pinyin: %q", preSpace)
		time.Sleep(400 * time.Millisecond)
		_ = sendVirtualKey(0x20) // Space selects/commits the first candidate
		after, composed := waitComposed(1500 * time.Millisecond)
		t.Logf("after Space: %q composed=%v", after, composed)
		if !composed {
			// Cancel any unfinished composition so it cannot affect later
			// steps or idle CPU measurement.
			_ = sendVirtualKey(0x1B) // Escape
			time.Sleep(250 * time.Millisecond)
			after = readValue()
		}
		report.IME.Composed = composed
		report.IME.Before = before
		report.IME.After = after
		if composed {
			report.IME.Status = "composed"
			t.Logf("IME composition committed: %q -> %q", before, after)
			capture("07-ime-composed", "")
		} else {
			report.IME.Status = "not-composed"
			report.IME.Detail = fmt.Sprintf("value stayed/ended as %q after pinyin ceshi+Space (layout=%08x open=%v)", after, layout, open)
			t.Logf("IME composition not verified automatically: %s", report.IME.Detail)
		}
	})

	// --- Reload Good via host menu ---------------------------------------
	step("Reload Good via host menu resets state and rebuilds session", func() {
		// Make the state unmistakably non-default before reloading.
		client.click(t, "button", "Increment")
		client.click(t, "button", "Add item")
		client.waitTree(t, "pre-reload state", func(tr *autoTree) bool {
			return tr.hasExact("Count: 1") && tr.hasExact("Rows: 3")
		}, 5*time.Second)
		client.menu(t, "Smoke", "Reload Good")
		client.waitTree(t, "post-reload initial state", func(tr *autoTree) bool {
			return tr.hasExact("Count: 0") && tr.hasExact("还没有点击") &&
				tr.hasExact("Rows: 1") && tr.hasExact("item-0") &&
				tr.hasExact("Hello, world") && tr.hasExact("Flag: off") &&
				tr.hasExact("Menu: none") && !tr.hasExact("Count: 1") &&
				!tr.hasExact("item-2")
		}, 5*time.Second)
		if err := logs.waitContains("reload-good", 3*time.Second); err != nil {
			dumpLogs()
			t.Fatal(err)
		}
		if strings.Contains(logs.String(), "reload-good ms=") {
			line := firstLineContaining(logs.String(), "reload-good")
			if !strings.Contains(line, "err=<nil>") {
				t.Fatalf("reload-good returned an error: %s", line)
			}
		}
		capture("05-after-reload", "")
	})

	// --- Reload Broken via host menu must keep old view -------------------
	step("Reload Broken (compile error) keeps old session and UI intact", func() {
		client.click(t, "button", "Increment")
		client.waitTree(t, "count 1 before broken reload", func(tr *autoTree) bool {
			return tr.hasExact("Count: 1")
		}, 5*time.Second)
		client.menu(t, "Smoke", "Reload Broken")
		if err := logs.waitContains("reload-broken", 3*time.Second); err != nil {
			dumpLogs()
			t.Fatal(err)
		}
		line := firstLineContaining(logs.String(), "reload-broken")
		if strings.Contains(line, "err=<nil>") {
			t.Fatalf("broken reload unexpectedly succeeded: %s", line)
		}
		tr := client.waitTree(t, "old view intact after broken reload", func(tr *autoTree) bool {
			return tr.hasExact("mygo-tsx Real Window Smoke") &&
				tr.hasExact("Count: 1") && !tr.hasExact("界面渲染错误")
		}, 5*time.Second)
		_ = tr
		t.Logf("broken reload error: %s", line)
	})

	// --- Reload Fail Mount via host menu rolls back ----------------------
	step("Reload Fail Mount (mount error) rolls back and keeps old session/UI", func() {
		client.click(t, "button", "Reset")
		client.waitTree(t, "count 0 before mount-fail reload", func(tr *autoTree) bool {
			return tr.hasExact("Count: 0")
		}, 5*time.Second)
		client.click(t, "button", "Increment")
		client.waitTree(t, "count 1 before mount-fail reload", func(tr *autoTree) bool {
			return tr.hasExact("Count: 1")
		}, 5*time.Second)
		client.menu(t, "Smoke", "Reload Fail Mount")
		if err := logs.waitContains("reload-broken-mount", 3*time.Second); err != nil {
			dumpLogs()
			t.Fatal(err)
		}
		line := firstLineContaining(logs.String(), "reload-broken-mount")
		if strings.Contains(line, "err=<nil>") {
			t.Fatalf("mount-fail reload unexpectedly succeeded: %s", line)
		}
		if !strings.Contains(line, "real-window mount boom") {
			t.Logf("mount-fail reload error line: %s", line)
		}
		client.waitTree(t, "old view intact after mount-fail rollback", func(tr *autoTree) bool {
			return tr.hasExact("mygo-tsx Real Window Smoke") &&
				tr.hasExact("Count: 1") && !tr.hasExact("界面渲染错误")
		}, 5*time.Second)
		// Interaction continues on the preserved old Session.
		client.click(t, "button", "Reset")
		client.waitTree(t, "old session still interactive after rollback", func(tr *autoTree) bool {
			return tr.hasExact("Count: 0") && tr.hasExact("还没有点击")
		}, 5*time.Second)
	})

	// --- Repeated Reload Good ---------------------------------------------
	step("Repeated Reload Good succeeds with reset state each time", func() {
		for i := 0; i < 3; i++ {
			client.click(t, "button", "Increment")
			client.waitTree(t, fmt.Sprintf("count 1 before repeated reload %d", i), func(tr *autoTree) bool {
				return tr.hasExact("Count: 1")
			}, 5*time.Second)
			client.menu(t, "Smoke", "Reload Good")
			client.waitTree(t, fmt.Sprintf("reset after repeated reload %d", i), func(tr *autoTree) bool {
				return tr.hasExact("Count: 0") && tr.hasExact("还没有点击") && !tr.hasExact("Count: 1")
			}, 5*time.Second)
			if !strings.Contains(logs.String(), "reload-good") {
				t.Fatal("reload-good log missing")
			}
		}
		// Post-reload interaction still works.
		client.click(t, "button", "Increment")
		client.waitTree(t, "interaction after repeated reload", func(tr *autoTree) bool {
			return tr.hasExact("Count: 1")
		}, 5*time.Second)
		client.click(t, "button", "Reset")
		client.waitTree(t, "reset after interaction check", func(tr *autoTree) bool {
			return tr.hasExact("Count: 0")
		}, 5*time.Second)
	})

	// --- Error card + reload button ---------------------------------------
	step("runtime error card shown with dev overlay context and 重新加载 recovers", func() {
		client.click(t, "button", "Throw error")
		tr := client.waitTree(t, "error card shown", func(tr *autoTree) bool {
			return tr.hasExact("界面渲染错误") &&
				tr.find("button", "重新加载") != nil &&
				tr.containsSubstring("real-window smoke boom")
		}, 5*time.Second)
		// DevMode overlay includes structured context and reload generation /
		// attempt metadata while preserving accessible names.
		waitOverlay := time.Now().Add(3 * time.Second)
		for {
			tr, _ = client.tree(smokeWin)
			if tr != nil &&
				tr.containsSubstring("错误类型: runtime") &&
				tr.containsSubstring("重载: 世代") &&
				tr.containsSubstring("最近成功重载:") &&
				tr.containsSubstring("最近失败重载:") {
				break
			}
			if time.Now().After(waitOverlay) {
				s := ""
				if tr != nil {
					s = tr.labelsSummary()
				}
				t.Fatalf("dev error overlay context missing; nodes=%s", s)
			}
			time.Sleep(20 * time.Millisecond)
		}
		capture("06-error-card", "01-initial")
		if tr.find("button", "重新加载") == nil {
			t.Fatalf("reload button missing on error card")
		}
		client.clickNode(t, tr.find("button", "重新加载"))
		client.waitTree(t, "recovered after reload button", func(tr *autoTree) bool {
			return tr.hasExact("mygo-tsx Real Window Smoke") &&
				tr.hasExact("Count: 0") && tr.hasExact("还没有点击") &&
				!tr.hasExact("界面渲染错误") && tr.find("button", "重新加载") == nil
		}, 8*time.Second)
	})

	// --- Idle CPU / memory metrics ---------------------------------------
	step("sample idle memory and CPU over 1.5s", func() {
		if err := client.idle(winID, 3000); err != nil {
			t.Logf("idle before metrics: %v", err)
		}
		time.Sleep(300 * time.Millisecond)
		m0, err := sampleProcessMetrics(cmd.Process.Pid)
		if err != nil || !m0.Available {
			report.Metrics.ProcessMetricsError = fmt.Sprint(err)
			t.Logf("process metrics unavailable: %v", err)
			return
		}
		t0 := time.Now()
		time.Sleep(1500 * time.Millisecond)
		m1, err := sampleProcessMetrics(cmd.Process.Pid)
		if err != nil {
			report.Metrics.ProcessMetricsError = err.Error()
			t.Logf("process metrics sample 2 failed: %v", err)
			return
		}
		wall := time.Since(t0)
		cpuDelta := m1.CPUTime - m0.CPUTime
		cpuPct := 100 * float64(cpuDelta) / float64(wall)
		report.Metrics.IdleWorkingSetBytes = m1.WorkingSetBytes
		report.Metrics.IdlePrivateBytes = m1.PrivateBytes
		report.Metrics.IdleCPUTimeDeltaMs = float64(cpuDelta.Microseconds()) / 1000
		report.Metrics.IdleSampleWallMs = float64(wall.Microseconds()) / 1000
		report.Metrics.IdleCPUPercent = cpuPct
		t.Logf("idle metrics: working set %.1f MiB, private %.1f MiB, CPU %.2f%% over %.0f ms",
			mib(m1.WorkingSetBytes), mib(m1.PrivateBytes), cpuPct, float64(wall.Microseconds())/1000)
		if cpuPct > 25 {
			t.Errorf("idle CPU %.1f%% seems high for a static view", cpuPct)
		}
	})

	// --- Close Instance ---------------------------------------------------
	step("Close Instance via host menu drains real UI cleanup (Wait)", func() {
		client.menu(t, "Smoke", "Close Instance")
		if err := logs.waitContains("instance-closed", 6*time.Second); err != nil {
			dumpLogs()
			t.Fatal(err)
		}
		line := firstLineContaining(logs.String(), "instance-closed")
		if !strings.Contains(line, "err=<nil>") || !strings.Contains(line, "wait=<nil>") {
			t.Fatalf("Instance.Close/Wait failed: %s", line)
		}
		client.waitTree(t, "root removed after Instance.Close", func(tr *autoTree) bool {
			return !tr.hasExact("mygo-tsx Real Window Smoke") && !tr.hasExact("Count: 0")
		}, 5*time.Second)
		wins, err := client.windows()
		if err != nil || len(wins) != 1 || !wins[0].Visible {
			t.Fatalf("window should remain open after Instance.Close: wins=%+v err=%v", wins, err)
		}
	})

	// --- Close Window / app exit -----------------------------------------
	step("Close Window via host menu exits app cleanly and removes socket", func() {
		client.menu(t, "Smoke", "Close Window")
		exited, werr := waitExit(8 * time.Second)
		if !exited {
			dumpLogs()
			t.Fatal("smoke-window did not exit after Close Window")
		}
		if werr != nil {
			dumpLogs()
			t.Fatalf("smoke-window exited with error: %v", werr)
		}
		if err := logs.waitContains("window-closed", time.Second); err != nil {
			dumpLogs()
			t.Fatal(err)
		}
		if err := logs.waitContains("app-run-exit err=<nil>", time.Second); err != nil {
			dumpLogs()
			t.Fatal(err)
		}
		// The app unlinks its Unix domain socket on quit; allow a short grace.
		sockGone := false
		for i := 0; i < 20; i++ {
			if _, err := os.Stat(sockPath); os.IsNotExist(err) {
				sockGone = true
				break
			}
			time.Sleep(25 * time.Millisecond)
		}
		report.SocketRemoved = sockGone
		if !sockGone {
			t.Errorf("automation socket %s was not removed on quit", sockPath)
		}
	})

	// --- App report verification -----------------------------------------
	step("app report confirms stable reload/close metrics", func() {
		data, err := os.ReadFile(appReportPath)
		if err != nil {
			dumpLogs()
			t.Fatalf("app report: %v", err)
		}
		var ar appReport
		if err := json.Unmarshal(data, &ar); err != nil {
			t.Fatalf("decode app report: %v\n%s", err, data)
		}
		report.AppReport = &ar
		report.Metrics.TSXLoadMs = ar.LoadMs
		report.Metrics.WindowCreatedMs = ar.WindowMs
		report.Metrics.ReloadGoodMs = ar.ReloadGoodMs
		if ar.TimedOut {
			t.Fatal("app watchdog timed out")
		}
		if ar.AppRunErr != "" {
			t.Fatalf("App.Run error: %s", ar.AppRunErr)
		}
		if !ar.WindowClosed {
			t.Fatal("OnClosed did not fire")
		}
		if ar.ReloadGoodErr != "" {
			t.Fatalf("Reload Good error: %s", ar.ReloadGoodErr)
		}
		if ar.ReloadBrokenErr == "" {
			t.Fatal("Reload Broken did not report an error")
		}
		if ar.ReloadBrokenMountErr == "" || !strings.Contains(ar.ReloadBrokenMountErr, "mount") {
			t.Fatalf("Reload Fail Mount did not report a structured mount error: %q", ar.ReloadBrokenMountErr)
		}
		if ar.InstanceCloseErr != "" || ar.InstanceWaitErr != "" {
			t.Fatalf("Instance.Close/Wait reported errors: close=%q wait=%q", ar.InstanceCloseErr, ar.InstanceWaitErr)
		}
		if ar.FinalInstanceErr != "" {
			t.Fatalf("instance Err not cleared after recovery: %q", ar.FinalInstanceErr)
		}
		if ar.PostRunCloseErr != "" || ar.PostRunCloseMs > 2000 {
			t.Fatalf("post-run Instance.Close failed or hung: err=%q ms=%.1f", ar.PostRunCloseErr, ar.PostRunCloseMs)
		}
		if !ar.ReloadGoodMsMeasured() {
			t.Logf("note: reloadGoodMs=0 (menu Reload Good may not have run synchronously)")
		}
	})

	report.Steps = steps
	report.OK = !t.Failed()
	if report.OK {
		// Capture a final clean state screenshot after recovery? The window is
		// closed by now, so the earlier "05-after-reload" is the post-reload one.
		report.Metrics.TotalMs = msSince(start)
		if evidenceDir != "" {
			rp := filepath.Join(evidenceDir, "report.json")
			b, _ := json.MarshalIndent(report, "", "  ")
			if err := os.WriteFile(rp, b, 0o644); err != nil {
				t.Fatalf("write report: %v", err)
			}
			t.Logf("evidence written to %s (report.json + %d PNG captures)", evidenceDir, len(report.Screenshots))
		} else {
			b, _ := json.MarshalIndent(report, "", "  ")
			t.Logf("report (set MYGO_TSX_SMOKE_EVIDENCE_DIR to keep files):\n%s", b)
		}
		t.Logf("summary: startup %.0f ms visible/ready (internal load %.2f ms, window created %.1f ms); reload %.2f ms; idle %.1f MiB working set / %.1f MiB private / %.2f%% CPU",
			report.Metrics.InitialReadyMs, report.Metrics.TSXLoadMs, report.Metrics.WindowCreatedMs,
			report.Metrics.ReloadGoodMs, mib(report.Metrics.IdleWorkingSetBytes),
			mib(report.Metrics.IdlePrivateBytes), report.Metrics.IdleCPUPercent)
	}
}

// buildSmokeArtifacts compiles the smoke TSX with @mygo-tsx/cli into tmp/ui.js
// and builds the real smoke-window binary with CGO_ENABLED=0 into
// tmp/smoke-window.exe.
func buildSmokeArtifacts(t *testing.T, tmp string) (uiPath, binPath string) {
	t.Helper()
	repoRoot, err := filepath.Abs(filepath.Join("..", ".."))
	if err != nil {
		t.Fatal(err)
	}
	uiPath = filepath.Join(tmp, "ui.js")
	buildTSX := exec.Command("node",
		filepath.Join(repoRoot, "packages", "cli", "bin", "mygo-tsx.mjs"),
		"build", filepath.Join(repoRoot, "examples", "smoke-window", "src", "ui.tsx"),
		"--outfile", uiPath,
	)
	buildTSX.Dir = repoRoot
	if out, err := buildTSX.CombinedOutput(); err != nil {
		t.Fatalf("CLI build failed (run `npm install` first): %v\n%s", err, out)
	}
	binPath = filepath.Join(tmp, "smoke-window.exe")
	buildBin := exec.Command("go", "build", "-o", binPath, ".")
	buildBin.Dir = filepath.Join(repoRoot, "examples", "smoke-window")
	buildBin.Env = withEnv(os.Environ(), "CGO_ENABLED", "0")
	if out, err := buildBin.CombinedOutput(); err != nil {
		t.Fatalf("go build smoke-window: %v\n%s", err, out)
	}
	return uiPath, binPath
}

// TestRealWindowCloseWindowWithLiveInstance covers the other real-window Close
// path: closing the last window while the Instance is still alive must dispose
// the view, quit the app cleanly, and Instance.Close after App.Run must not
// hang. (TestRealWindowSmoke tests Instance.Close/Done while the window stays
// open, then closes the window.)
func TestRealWindowCloseWindowWithLiveInstance(t *testing.T) {
	if os.Getenv("MYGO_TSX_SMOKE_WINDOW") != "1" {
		t.Skip("set MYGO_TSX_SMOKE_WINDOW=1 on a machine with a real display to run the real-window smoke")
	}
	tmp := t.TempDir()
	uiPath, binPath := buildSmokeArtifacts(t, tmp)
	sockDir, err := os.MkdirTemp("", "mtsx")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(sockDir) })
	sockPath := filepath.Join(sockDir, "b.sock")
	appReportPath := filepath.Join(tmp, "app-report-live-close.json")

	logs := &lockedBuffer{}
	cmd := exec.Command(binPath)
	cmd.Env = withEnv(os.Environ(),
		"MYGO_TSX_UI", uiPath,
		"MYGO_AUTOMATION", sockPath,
		"MYGO_TSX_SMOKE_REPORT", appReportPath,
		"MYGO_TSX_SMOKE_TIMEOUT_MS", "60000",
	)
	cmd.Stdout = logs
	cmd.Stderr = logs
	start := time.Now()
	if err := cmd.Start(); err != nil {
		t.Fatalf("start smoke-window: %v", err)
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
			t.Fatalf("smoke-window exited before automation socket was ready\n%s", logs.String())
		default:
		}
		c, derr := dialAuto(sockPath)
		if derr == nil {
			client = c
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("automation socket not ready: %v\n%s", derr, logs.String())
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Cleanup(func() { _ = client.Close() })
	var wins []autoWindow
	var werr error
	deadline = time.Now().Add(8 * time.Second)
	for {
		wins, werr = client.windows()
		if werr == nil && len(wins) == 1 && wins[0].Kind == "content" {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("windows: %+v err=%v\n%s", wins, werr, logs.String())
		}
		time.Sleep(20 * time.Millisecond)
	}
	smokeWin = wins[0].ID
	client.waitTree(t, "initial smoke UI", func(tr *autoTree) bool {
		return tr.hasExact("mygo-tsx Real Window Smoke") && tr.hasExact("Count: 0")
	}, 8*time.Second)
	startupMs := msSince(start)
	client.menu(t, "Smoke", "Close Window")
	select {
	case <-doneCh:
	case <-time.After(8 * time.Second):
		t.Fatalf("smoke-window did not exit after Close Window with live instance\n%s", logs.String())
	}
	exitMu.Lock()
	werr = exitErr
	exitMu.Unlock()
	if werr != nil {
		t.Fatalf("exit error: %v\n%s", werr, logs.String())
	}
	logText := logs.String()
	for _, want := range []string{"window-closed", "post-run-close", "err=<nil>", "app-run-exit err=<nil>"} {
		if !strings.Contains(logText, want) {
			t.Fatalf("missing %q in logs:\n%s", want, logText)
		}
	}
	line := firstLineContaining(logText, "post-run-close")
	if !strings.Contains(line, "err=<nil>") {
		t.Fatalf("post-run close error: %s", line)
	}
	// Give the socket a short grace to be unlinked by OnQuit.
	sockGone := false
	for i := 0; i < 20; i++ {
		if _, err := os.Stat(sockPath); os.IsNotExist(err) {
			sockGone = true
			break
		}
		time.Sleep(25 * time.Millisecond)
	}
	if !sockGone {
		t.Errorf("automation socket %s was not removed on quit", sockPath)
	}
	data, err := os.ReadFile(appReportPath)
	if err != nil {
		t.Fatalf("app report: %v\n%s", err, logText)
	}
	var ar appReport
	if err := json.Unmarshal(data, &ar); err != nil {
		t.Fatalf("decode app report: %v\n%s", err, data)
	}
	if ar.TimedOut || !ar.WindowClosed || ar.AppRunErr != "" || ar.PostRunCloseErr != "" {
		t.Fatalf("unexpected app report: %+v", ar)
	}
	t.Logf("PASS close window with live instance: startup %.0f ms, exit clean, post-run close %s",
		startupMs, line)
}

// ---------------------------------------------------------------------------
// Automation protocol client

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
		return nil, fmt.Errorf("decode answer %q: %w", answer, err)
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
	Selection   *[2]int  `json:"selection"`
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

func (tr *autoTree) hasPrefixLabel(prefix string) bool {
	for i := range tr.Nodes {
		if strings.HasPrefix(tr.Nodes[i].Label, prefix) {
			return true
		}
	}
	return false
}

func (tr *autoTree) containsSubstring(s string) bool {
	for i := range tr.Nodes {
		if strings.Contains(tr.Nodes[i].Label, s) ||
			strings.Contains(tr.Nodes[i].Value, s) ||
			strings.Contains(tr.Nodes[i].Placeholder, s) {
			return true
		}
	}
	return false
}

func (tr *autoTree) labelsSummary() string {
	var parts []string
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

func (c *autoClient) act(win int, id, action string) error {
	_, err := c.call("act", map[string]any{"window": win, "id": id, "action": action})
	return err
}

func (c *autoClient) input(t *testing.T, events ...map[string]any) {
	t.Helper()
	if _, err := c.call("input", map[string]any{"window": smokeWin, "events": events}); err != nil {
		t.Fatalf("input: %v", err)
	}
}

func (c *autoClient) menu(t *testing.T, path ...string) {
	t.Helper()
	if _, err := c.call("menu", map[string]any{"window": smokeWin, "path": path}); err != nil {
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

var smokeWin int

func (c *autoClient) waitTree(t *testing.T, what string, cond func(*autoTree) bool, timeout time.Duration) *autoTree {
	t.Helper()
	deadline := time.Now().Add(timeout)
	for {
		tr, err := c.tree(smokeWin)
		if err != nil {
			t.Fatalf("waiting for %s: tree: %v", what, err)
		}
		if cond(tr) {
			if err := c.idle(smokeWin, 3000); err != nil {
				t.Fatalf("waiting for %s: idle: %v (nodes: %s)", what, err, tr.labelsSummary())
			}
			tr2, err := c.tree(smokeWin)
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
	x, y := center(n)
	c.input(t, map[string]any{"type": "click", "x": x, "y": y})
}

func (c *autoClient) click(t *testing.T, role, label string) *autoNode {
	t.Helper()
	tr := c.waitTree(t, fmt.Sprintf("find %s %q", role, label), func(tr *autoTree) bool {
		return tr.find(role, label) != nil
	}, 3*time.Second)
	n := tr.find(role, label)
	c.clickNode(t, n)
	return n
}

func center(n *autoNode) (float64, float64) {
	return n.Bounds.X + n.Bounds.Width/2, n.Bounds.Y + n.Bounds.Height/2
}

func hasState(n *autoNode, state string) bool {
	if n == nil {
		return false
	}
	for _, s := range n.States {
		if s == state {
			return true
		}
	}
	return false
}

// ---------------------------------------------------------------------------
// Test helpers and report types

type smokeStep struct {
	Name       string  `json:"name"`
	DurationMs float64 `json:"durationMs"`
}

type screenshotRecord struct {
	Name             string  `json:"name"`
	Path             string  `json:"path,omitempty"`
	Bytes            int     `json:"bytes"`
	Width            int     `json:"width"`
	Height           int     `json:"height"`
	SHA256           string  `json:"sha256"`
	DistinctColors   int     `json:"distinctColors"`
	DominantFraction float64 `json:"dominantFraction"`
}

type osInputReport struct {
	Status      string `json:"status"`
	Detail      string `json:"detail,omitempty"`
	WindowFound bool   `json:"windowFound"`
	Foreground  bool   `json:"foreground"`
	InputsSent  int    `json:"inputsSent"`
}

type imeReport struct {
	Status          string `json:"status"`
	Detail          string `json:"detail,omitempty"`
	Layout          string `json:"layout,omitempty"`
	IsIME           bool   `json:"isIme"`
	Open            bool   `json:"open"`
	ToggleAttempted bool   `json:"toggleAttempted"`
	Attempted       bool   `json:"attempted"`
	Composed        bool   `json:"composed"`
	Before          string `json:"before,omitempty"`
	After           string `json:"after,omitempty"`
}

type metricsReport struct {
	SocketReadyMs       float64 `json:"socketReadyMs"`
	InitialReadyMs      float64 `json:"initialReadyMs"`
	TSXLoadMs           float64 `json:"tsxLoadMs"`
	WindowCreatedMs     float64 `json:"windowCreatedMs"`
	ReloadGoodMs        float64 `json:"reloadGoodMs"`
	SmokeBinaryBytes    int64   `json:"smokeBinaryBytes"`
	TSXArtifactBytes    int     `json:"tsxArtifactBytes"`
	IdleWorkingSetBytes uint64  `json:"idleWorkingSetBytes"`
	IdlePrivateBytes    uint64  `json:"idlePrivateBytes"`
	IdleCPUTimeDeltaMs  float64 `json:"idleCpuTimeDeltaMs"`
	IdleSampleWallMs    float64 `json:"idleSampleWallMs"`
	IdleCPUPercent      float64 `json:"idleCpuPercent"`
	ProcessMetricsError string  `json:"processMetricsError,omitempty"`
	TotalMs             float64 `json:"totalMs"`
}

type smokeReport struct {
	OK               bool               `json:"ok"`
	Platform         string             `json:"platform"`
	StartedAt        string             `json:"startedAt"`
	Binary           string             `json:"binary"`
	UIArtifact       string             `json:"uiArtifact"`
	Window           autoWindow         `json:"window"`
	InitialNodeCount int                `json:"initialNodeCount"`
	SocketRemoved    bool               `json:"socketRemoved"`
	Steps            []smokeStep        `json:"steps"`
	Screenshots      []screenshotRecord `json:"screenshots"`
	Metrics          metricsReport      `json:"metrics"`
	OSInput          osInputReport      `json:"osInput"`
	IME              imeReport          `json:"ime"`
	AppReport        *appReport         `json:"appReport,omitempty"`
}

type appReport struct {
	StartedAt            string   `json:"startedAt"`
	UI                   string   `json:"ui"`
	LoadMs               float64  `json:"loadMs"`
	WindowMs             float64  `json:"windowMs"`
	ReloadGoodMs         float64  `json:"reloadGoodMs"`
	ReloadGoodErr        string   `json:"reloadGoodErr"`
	ReloadBrokenErr      string   `json:"reloadBrokenErr"`
	ReloadBrokenMountErr string   `json:"reloadBrokenMountErr"`
	InstanceCloseErr     string   `json:"instanceCloseErr"`
	InstanceWaitErr      string   `json:"instanceWaitErr"`
	PostRunCloseMs       float64  `json:"postRunCloseMs"`
	PostRunCloseErr      string   `json:"postRunCloseErr"`
	WindowClosed         bool     `json:"windowClosed"`
	TimedOut             bool     `json:"timedOut"`
	AppRunErr            string   `json:"appRunErr"`
	FinalInstanceErr     string   `json:"finalInstanceErr"`
	EventLog             []string `json:"eventLog"`
}

func (a *appReport) ReloadGoodMsMeasured() bool { return a.ReloadGoodMs > 0 }

type capturedPNG struct {
	Name string
	Path string
	Data []byte
	Info pngInfo
}

type pngInfo struct {
	Width            int
	Height           int
	DistinctColors   int
	DominantFraction float64
}

func analyzePNG(data []byte) (pngInfo, error) {
	cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil {
		return pngInfo{}, err
	}
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return pngInfo{}, err
	}
	counts := map[uint32]int{}
	total := 0
	b := img.Bounds()
	step := 3
	for y := b.Min.Y; y < b.Max.Y; y += step {
		for x := b.Min.X; x < b.Max.X; x += step {
			c := color.RGBAModel.Convert(img.At(x, y)).(color.RGBA)
			key := uint32(c.R)<<16 | uint32(c.G)<<8 | uint32(c.B)
			counts[key]++
			total++
		}
	}
	dom := 0
	for _, n := range counts {
		if n > dom {
			dom = n
		}
	}
	frac := 0.0
	if total > 0 {
		frac = float64(dom) / float64(total)
	}
	return pngInfo{
		Width:            cfg.Width,
		Height:           cfg.Height,
		DistinctColors:   len(counts),
		DominantFraction: frac,
	}, nil
}

func pngDiffFraction(a, b []byte) float64 {
	ia, _, err := image.Decode(bytes.NewReader(a))
	if err != nil {
		return 0
	}
	ib, _, err := image.Decode(bytes.NewReader(b))
	if err != nil {
		return 0
	}
	if ia.Bounds().Size() != ib.Bounds().Size() {
		return 1
	}
	bnd := ia.Bounds()
	total, diff := 0, 0
	step := 4
	for y := bnd.Min.Y; y < bnd.Max.Y; y += step {
		for x := bnd.Min.X; x < bnd.Max.X; x += step {
			ca := color.RGBAModel.Convert(ia.At(x, y)).(color.RGBA)
			cb := color.RGBAModel.Convert(ib.At(x, y)).(color.RGBA)
			total++
			if ca != cb {
				diff++
			}
		}
	}
	if total == 0 {
		return 0
	}
	return float64(diff) / float64(total)
}

func sha256Hex(b []byte) string {
	h := sha256.Sum256(b)
	return hex.EncodeToString(h[:])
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

func (b *lockedBuffer) waitContains(substr string, timeout time.Duration) error {
	deadline := time.Now().Add(timeout)
	for {
		if strings.Contains(b.String(), substr) {
			return nil
		}
		if time.Now().After(deadline) {
			return fmt.Errorf("log %q not found within %v; logs:\n%s", substr, timeout, b.String())
		}
		time.Sleep(15 * time.Millisecond)
	}
}

func firstLineContaining(s, substr string) string {
	for _, line := range strings.Split(s, "\n") {
		if strings.Contains(line, substr) {
			return strings.TrimSpace(line)
		}
	}
	return ""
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

func msSince(t time.Time) float64 {
	return float64(time.Since(t).Microseconds()) / 1000
}

func mib(n uint64) float64 { return float64(n) / (1024 * 1024) }

func fileSize(path string) int64 {
	st, err := os.Stat(path)
	if err != nil {
		return 0
	}
	return st.Size()
}

func absf(v float64) float64 {
	if v < 0 {
		return -v
	}
	return v
}
