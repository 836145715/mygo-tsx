package main

import (
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

const smokeHMRFX = `import {
  signal,
  Column,
  Row,
  Text,
  Button,
  Input,
  ScrollView,
  For,
} from "@mygo-tsx/core";

export const count = signal(0);
export const name = signal("");
const rows: string[] = [];
for (let i = 0; i < 20; i++) {
  rows.push("scroll-" + String(i).padStart(2, "0"));
}

export default function App() {
  return (
    <Column style={{ p: 10, gap: 8 }}>
      <Text style={{ fontSize: 18 }}>HMR Smoke %s</Text>
      <Row style={{ gap: 8 }}>
        <Button onClick={() => count.update((n: number) => n + 1)}>Inc</Button>
        <Text>{() => "count=" + count.get()}</Text>
      </Row>
      <Input
        label="Name input"
        value={() => name.get()}
        onChange={(e: any) => name.set(String(e.value ?? ""))}
        placeholder="type here"
        style={{ w: 260 }}
      />
      <Text>{() => "Hello, " + (name.get() || "world")}</Text>
      <ScrollView style={{ w: 300, h: 130, borderWidth: 1, borderColor: "border" }}>
        <Column style={{ gap: 2 }}>
          {For({
            each: rows,
            key: (row: string) => row,
            children: (row: string) => <Text>{row}</Text>,
          })}
        </Column>
      </ScrollView>
    </Column>
  );
}
`

func smokeHMRSRC(version string) string {
	return fmt.Sprintf(smokeHMRFX, version)
}

func waitSmokeHMRManifest(t *testing.T, manifest string, what string, pred func(map[string]any) bool) map[string]any {
	t.Helper()
	deadline := time.Now().Add(30 * time.Second)
	for {
		b, err := os.ReadFile(manifest)
		if err == nil {
			var m map[string]any
			if json.Unmarshal(b, &m) == nil && pred(m) {
				return m
			}
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s (manifest=%q)", what, string(b))
		}
		time.Sleep(20 * time.Millisecond)
	}
}

func waitSmokeLogs(t *testing.T, logs *lockedBuffer, substr string, timeout time.Duration) string {
	t.Helper()
	if err := logs.waitContains(substr, timeout); err != nil {
		t.Fatalf("timed out waiting for log %q\n%s", substr, logs.String())
	}
	return firstLineContaining(logs.String(), substr)
}

func writeSmokeHMRFile(t *testing.T, path, content string) {
	t.Helper()
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

// TestRealWindowHMRSmoke is the opt-in real-window HMR smoke test: it drives a
// real MyGo window through a real `mygo-tsx dev --hmr` process and the
// devbridge manifest watcher, covering successful HMR, failure rollback,
// focus/scroll/Chinese text input regression, and optional long-run/memory
// metrics.
func TestRealWindowHMRSmoke(t *testing.T) {
	if os.Getenv("MYGO_TSX_HMR_WINDOW") != "1" {
		t.Skip("set MYGO_TSX_HMR_WINDOW=1 on a machine with a real display to run the real-window HMR smoke")
	}

	tmp := t.TempDir()
	repoRoot, err := filepath.Abs(filepath.Join("..", ".."))
	if err != nil {
		t.Fatal(err)
	}
	_, binPath := buildSmokeArtifacts(t, tmp)

	fixtureDir := filepath.Join(tmp, "fixture")
	entryPath := filepath.Join(fixtureDir, "src", "ui.tsx")
	if err := os.MkdirAll(filepath.Dir(entryPath), 0o755); err != nil {
		t.Fatal(err)
	}
	writeSmokeHMRFile(t, entryPath, smokeHMRSRC("v1"))
	outfile := filepath.Join(fixtureDir, "dist", "ui.js")
	manifest := filepath.Join(fixtureDir, "manifest.json")

	cli := exec.Command("node", filepath.Join(repoRoot, "packages", "cli", "bin", "mygo-tsx.mjs"),
		"dev", "src/ui.tsx", "--hmr", "--outfile", outfile, "--manifest", manifest)
	cli.Dir = fixtureDir
	cli.WaitDelay = 2 * time.Second
	cliLogs := &lockedBuffer{}
	cli.Stdout = cliLogs
	cli.Stderr = cliLogs
	if err := cli.Start(); err != nil {
		t.Fatalf("start CLI dev --hmr: %v", err)
	}
	t.Cleanup(func() {
		if cli.Process != nil {
			_ = cli.Process.Kill()
		}
		done := make(chan struct{})
		go func() { _ = cli.Wait(); close(done) }()
		select {
		case <-done:
		case <-time.After(3 * time.Second):
			if runtime.GOOS == "windows" {
				_ = exec.Command("taskkill", "/F", "/T", "/PID", fmt.Sprint(cli.Process.Pid)).Run()
			}
		}
	})
	initial := waitSmokeHMRManifest(t, manifest, "initial dev --hmr build", func(m map[string]any) bool {
		ok, _ := m["ok"].(bool)
		gen, _ := m["generation"].(float64)
		return ok && gen >= 1 && m["mode"] == "hmr"
	})
	if initial["outfile"] != outfile {
		t.Fatalf("initial manifest outfile = %v, want %s", initial["outfile"], outfile)
	}
	if _, err := os.Stat(outfile); err != nil {
		t.Fatalf("initial HMR outfile missing: %v\ncli logs:\n%s", err, cliLogs.String())
	}

	sockDir, err := os.MkdirTemp("", "mtsx")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(sockDir) })
	sockPath := filepath.Join(sockDir, "h.sock")
	logs := &lockedBuffer{}
	timeoutMs := os.Getenv("MYGO_TSX_HMR_TIMEOUT_MS")
	if timeoutMs == "" {
		timeoutMs = "120000"
	}
	cmd := exec.Command(binPath)
	cmd.Env = withEnv(os.Environ(),
		"MYGO_TSX_UI", outfile,
		"MYGO_TSX_HMR_MANIFEST", manifest,
		"MYGO_AUTOMATION", sockPath,
		"MYGO_TSX_SMOKE_TIMEOUT_MS", timeoutMs,
	)
	cmd.Stdout = logs
	cmd.Stderr = logs
	if err := cmd.Start(); err != nil {
		t.Fatalf("start smoke-window HMR: %v", err)
	}
	doneCh := make(chan struct{})
	go func() { _ = cmd.Wait(); close(doneCh) }()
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
		if c, err := dialAuto(sockPath); err == nil {
			client = c
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("automation socket not ready\napp logs:\n%s\ncli logs:\n%s", logs.String(), cliLogs.String())
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Cleanup(func() { _ = client.Close() })
	var winID int
	deadline = time.Now().Add(10 * time.Second)
	for {
		wins, werr := client.windows()
		if werr == nil && len(wins) == 1 && wins[0].Kind == "content" {
			winID = wins[0].ID
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("window not ready: %v\napp logs:\n%s", werr, logs.String())
		}
		time.Sleep(20 * time.Millisecond)
	}
	client.waitTree(t, "HMR initial UI", func(tr *autoTree) bool {
		return tr.hasExact("HMR Smoke v1") && tr.hasExact("count=0") && tr.hasExact("Hello, world") && tr.hasExact("scroll-00")
	}, 10*time.Second)

	// Local state, focus, text input and scroll before the first HMR update.
	client.click(t, "button", "Inc")
	client.waitTree(t, "HMR count=1", func(tr *autoTree) bool { return tr.hasExact("count=1") }, 5*time.Second)
	tr := client.waitTree(t, "find HMR input", func(tr *autoTree) bool { return tr.find("textField", "Name input") != nil }, 3*time.Second)
	inputID := tr.find("textField", "Name input").ID
	client.clickNode(t, tr.find("textField", "Name input"))
	client.waitTree(t, "HMR input focused", func(tr *autoTree) bool { return tr.Focus == inputID }, 3*time.Second)
	client.input(t, map[string]any{"type": "text", "text": "你好"})
	tr = client.waitTree(t, "HMR Chinese text input", func(tr *autoTree) bool {
		n := tr.find("textField", "Name input")
		return n != nil && n.Value == "你好" && tr.hasExact("Hello, 你好")
	}, 5*time.Second)
	scroll := tr.find("scroll", "")
	rowBefore := tr.find("text", "scroll-00")
	if scroll == nil || rowBefore == nil {
		t.Fatalf("missing scroll nodes\n%s", tr.labelsSummary())
	}
	beforeY := rowBefore.Bounds.Y
	cx, cy := center(scroll)
	client.input(t, map[string]any{"type": "wheel", "x": cx, "y": cy, "dx": 0, "dy": 100, "precise": true})
	tr = client.waitTree(t, "HMR scroll moved", func(tr *autoTree) bool {
		n := tr.find("text", "scroll-00")
		return n != nil && absf(n.Bounds.Y-beforeY) > 5
	}, 5*time.Second)
	scrolledY := tr.find("text", "scroll-00").Bounds.Y
	if tr.Focus != inputID {
		t.Fatalf("focus lost before HMR: %q != %q", tr.Focus, inputID)
	}

	// Successful HMR: edit the component body; top-level state cells and
	// native nodes must survive, keeping text/focus/scroll and count.
	writeSmokeHMRFile(t, entryPath, smokeHMRSRC("v2"))
	waitSmokeHMRManifest(t, manifest, "HMR v2 update manifest", func(m map[string]any) bool {
		ok, _ := m["ok"].(bool)
		gen, _ := m["generation"].(float64)
		return ok && gen >= 2 && m["updateFile"] != "" && m["updateManifest"] != nil
	})
	tr = client.waitTree(t, "HMR v2 applied", func(tr *autoTree) bool {
		n := tr.find("textField", "Name input")
		return tr.hasExact("HMR Smoke v2") && tr.hasExact("count=1") &&
			tr.hasExact("Hello, 你好") && n != nil && n.Value == "你好"
	}, 10*time.Second)
	if tr.Focus != inputID {
		t.Fatalf("focus regressed across HMR: %q != %q", tr.Focus, inputID)
	}
	rowAfter := tr.find("text", "scroll-00")
	if rowAfter == nil || absf(rowAfter.Bounds.Y-scrolledY) > 5 {
		t.Fatalf("scroll position regressed across HMR: before %.1f after %+v", scrolledY, rowAfter)
	}
	hmrLog := waitSmokeLogs(t, logs, "hotUpdated=true", 5*time.Second)
	if strings.Contains(hmrLog, "fallback=true") {
		t.Fatalf("successful HMR unexpectedly fell back: %s", hmrLog)
	}

	// Failure rollback: top-level module factory throws; HotUpdate rolls back
	// and the Reload fallback also fails, preserving the last good UI/state.
	writeSmokeHMRFile(t, entryPath, `throw new Error("real-window-hmr-boom");`+"\n"+smokeHMRSRC("v3"))
	waitSmokeHMRManifest(t, manifest, "HMR failure update manifest", func(m map[string]any) bool {
		ok, _ := m["ok"].(bool)
		if !ok || m["updateFile"] == "" {
			return false
		}
		um, _ := m["updateManifest"].(map[string]any)
		gen, _ := um["generation"].(float64)
		return gen >= 2
	})
	fallbackLog := waitSmokeLogs(t, logs, "fallback=true", 10*time.Second)
	if !strings.Contains(fallbackLog, "err=") || strings.Contains(fallbackLog, "err=<nil>") {
		t.Fatalf("failure rollback log should include reload error: %s", fallbackLog)
	}
	tr, _ = client.tree(winID)
	if tr == nil || !tr.hasExact("HMR Smoke v2") || !tr.hasExact("count=1") || tr.hasExact("HMR Smoke v3") {
		t.Fatalf("failed HMR did not preserve last good UI: %v", tr.labelsSummary())
	}

	// Recovery after failure: a fixed build applies via HMR and keeps state.
	writeSmokeHMRFile(t, entryPath, smokeHMRSRC("v4"))
	waitSmokeHMRManifest(t, manifest, "HMR recovery manifest", func(m map[string]any) bool {
		ok, _ := m["ok"].(bool)
		gen, _ := m["generation"].(float64)
		return ok && gen >= 4 && m["updateFile"] != ""
	})
	client.waitTree(t, "HMR v4 recovered", func(tr *autoTree) bool {
		return tr.hasExact("HMR Smoke v4") && tr.hasExact("count=1") && tr.hasExact("Hello, 你好")
	}, 10*time.Second)

	// Optional long-run / memory metrics: repeated successful HMR updates.
	if os.Getenv("MYGO_TSX_HMR_METRICS") == "1" {
		cycles := 20
		if s := os.Getenv("MYGO_TSX_HMR_LONG"); s != "" {
			if n, err := fmt.Sscanf(s, "%d", &cycles); err != nil || n != 1 || cycles <= 0 {
				cycles = 20
			}
		}
		m0, _ := sampleProcessMetrics(cmd.Process.Pid)
		startLong := time.Now()
		for i := 1; i <= cycles; i++ {
			label := fmt.Sprintf("long-%d", i)
			writeSmokeHMRFile(t, entryPath, smokeHMRSRC(label))
			client.waitTree(t, "long-run HMR "+label, func(tr *autoTree) bool {
				return tr.hasExact("HMR Smoke "+label) && tr.hasExact("count=1")
			}, 15*time.Second)
		}
		elapsed := time.Since(startLong)
		m1, _ := sampleProcessMetrics(cmd.Process.Pid)
		var memLine string
		if m1.Available && m0.Available {
			memLine = fmt.Sprintf("working=%0.1f->%0.1f MiB private=%0.1f->%0.1f MiB",
				mib(m0.WorkingSetBytes), mib(m1.WorkingSetBytes), mib(m0.PrivateBytes), mib(m1.PrivateBytes))
		}
		t.Logf("HMR long-run metrics: cycles=%d elapsed=%s avg=%s %s", cycles, elapsed, elapsed/time.Duration(cycles), memLine)
	}

	// Close window cleanly via the host menu.
	client.menu(t, "Smoke", "Close Window")
	select {
	case <-doneCh:
	case <-time.After(8 * time.Second):
		t.Fatalf("smoke-window did not exit after Close Window\napp logs:\n%s", logs.String())
	}
}
