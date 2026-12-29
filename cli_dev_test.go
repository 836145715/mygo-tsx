package mygotsx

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

	"mygotsx/internal/testutil"
)

func TestCLIDevWatchRebuildNotifyManifest(t *testing.T) {
	root, err := filepath.Abs(".")
	if err != nil {
		t.Fatal(err)
	}
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	dir := t.TempDir()
	entry := filepath.Join(dir, "ui.tsx")
	outfile := filepath.Join(dir, "dist", "ui.js")
	manifest := filepath.Join(dir, "manifest.json")
	marker := filepath.Join(dir, "marker.txt")
	callback := filepath.Join(dir, "callback.mjs")
	if err := os.WriteFile(entry, []byte(`import { Column, Text } from "@mygo-tsx/core"; export default function App(){ return <Column><Text>watch-v1</Text></Column>; }`), 0o644); err != nil {
		t.Fatal(err)
	}
	cb := fmt.Sprintf(`import fs from "node:fs";
fs.appendFileSync(%q, process.env.MYGO_TSX_RELOAD_GENERATION + ":" + process.env.MYGO_TSX_RELOAD_FILE + "\n");
`, marker)
	if err := os.WriteFile(callback, []byte(cb), 0o644); err != nil {
		t.Fatal(err)
	}
	onReload := fmt.Sprintf(`node "%s"`, callback)
	cmd := exec.Command("node", cli, "dev", entry, "--outfile", outfile, "--manifest", manifest, "--on-reload", onReload)
	cmd.Dir = root
	cmd.WaitDelay = 2 * time.Second
	logPath := filepath.Join(os.TempDir(), fmt.Sprintf("mygotsx-cli-dev-%d.log", time.Now().UnixNano()))
	logFile, _ := os.Create(logPath)
	if logFile != nil {
		cmd.Stdout = logFile
		cmd.Stderr = logFile
	}
	if err := cmd.Start(); err != nil {
		t.Fatalf("start CLI dev: %v", err)
	}
	defer func() {
		if cmd.Process != nil {
			_ = cmd.Process.Kill()
		}
	}()
	waitFile := func(what string, timeout time.Duration, cond func() bool) {
		t.Helper()
		deadline := time.Now().Add(timeout)
		for !cond() {
			if time.Now().After(deadline) {
				if logFile != nil {
					_ = logFile.Sync()
				}
				t.Fatalf("timed out waiting for %s; manifest=%q cli.log=%s", what, testutil.ReadFileMaybe(manifest), testutil.ReadFileMaybe(logPath))
			}
			time.Sleep(20 * time.Millisecond)
		}
	}
	readJSON := func() map[string]any {
		b, err := os.ReadFile(manifest)
		if err != nil {
			return nil
		}
		var m map[string]any
		if json.Unmarshal(b, &m) != nil {
			return nil
		}
		return m
	}
	waitFile("initial dev build", 30*time.Second, func() bool {
		m := readJSON()
		if m == nil {
			return false
		}
		gen, _ := m["generation"].(float64)
		ok, _ := m["ok"].(bool)
		mode, _ := m["mode"].(string)
		b, _ := os.ReadFile(outfile)
		return ok && gen >= 1 && mode == "reload" && strings.Contains(string(b), "watch-v1")
	})
	// Wait for the initial notification callback as an event boundary instead
	// of sleeping a fixed amount before touching the entry; this avoids racing
	// the rebuild/callback of the initial build on slow/race-instrumented runs.
	waitFile("initial on-reload callback", 30*time.Second, func() bool {
		b, err := os.ReadFile(marker)
		if err != nil || !strings.Contains(string(b), "ui.js") {
			return false
		}
		for _, line := range strings.Split(string(b), "\n") {
			if strings.HasPrefix(line, "1:") {
				return true
			}
		}
		return false
	})
	// Touch the entry: the watcher (plus the CLI's content poll) must rebuild
	// and notify both manifest and callback. A retry write is used only if the
	// first save was swallowed during startup on a slow/race machine.
	v2 := `import { Column, Text } from "@mygo-tsx/core"; export default function App(){ return <Column><Text>watch-v2-updated</Text></Column>; }`
	if err := os.WriteFile(entry, []byte(v2), 0o644); err != nil {
		t.Fatal(err)
	}
	rebuildStart := time.Now()
	retried := false
	waitFile("rebuild on change", 30*time.Second, func() bool {
		if !retried && time.Since(rebuildStart) > 5*time.Second {
			retried = true
			_ = os.WriteFile(entry, []byte(v2+"\n// retry\n"), 0o644)
		}
		m := readJSON()
		if m == nil {
			return false
		}
		gen, _ := m["generation"].(float64)
		ok, _ := m["ok"].(bool)
		mode, _ := m["mode"].(string)
		b, _ := os.ReadFile(outfile)
		return ok && gen >= 2 && mode == "reload" && strings.Contains(string(b), "watch-v2")
	})
	waitFile("on-reload generation 2 callback", 30*time.Second, func() bool {
		b, err := os.ReadFile(marker)
		if err != nil {
			return false
		}
		for _, line := range strings.Split(string(b), "\n") {
			if strings.HasPrefix(line, "2:") && strings.Contains(line, "ui.js") {
				return true
			}
		}
		return false
	})
	_ = cmd.Process.Kill()
	done := make(chan error, 1)
	go func() { done <- cmd.Wait() }()
	select {
	case <-done:
	case <-time.After(3 * time.Second):
		if runtime.GOOS == "windows" {
			_ = exec.Command("taskkill", "/F", "/T", "/PID", fmt.Sprint(cmd.Process.Pid)).Run()
		}
		select {
		case <-done:
		case <-time.After(2 * time.Second):
		}
	}
	if logFile != nil {
		_ = logFile.Close()
	}
	_ = os.Remove(logPath)
}
