package main

import (
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	runtimepkg "runtime"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/devbridge"
	"mygotsx/internal/testwait"
)

var cliBinary string

func TestMain(m *testing.M) {
	if os.Getenv("GO_CLI_TEST_HELPER") == "1" {
		os.Exit(m.Run())
	}
	dir, err := os.MkdirTemp("", "mygotsx-cli-test-")
	if err != nil {
		fmt.Fprintf(os.Stderr, "create temp dir: %v\n", err)
		os.Exit(1)
	}
	name := "mygotsx"
	if runtimepkg.GOOS == "windows" {
		name += ".exe"
	}
	cliBinary = filepath.Join(dir, name)
	cmd := exec.Command("go", "build", "-o", cliBinary, ".")
	cmd.Env = append(os.Environ(), "CGO_ENABLED=0")
	if out, err := cmd.CombinedOutput(); err != nil {
		fmt.Fprintf(os.Stderr, "build cmd/mygotsx: %v\n%s", err, out)
		_ = os.RemoveAll(dir)
		os.Exit(1)
	}
	code := m.Run()
	_ = os.RemoveAll(dir)
	os.Exit(code)
}

func readFileMaybe(path string) string {
	b, err := os.ReadFile(path)
	if err != nil {
		return ""
	}
	return string(b)
}

type callbackEnvRecord struct {
	Schema         string `json:"schema"`
	OK             string `json:"ok"`
	Generation     string `json:"generation"`
	Entry          string `json:"entry"`
	File           string `json:"file"`
	BuiltAt        string `json:"builtAt"`
	Mode           string `json:"mode"`
	HMR            string `json:"hmr"`
	HMRGeneration  string `json:"hmrGeneration"`
	UpdateFile     string `json:"updateFile"`
	UpdateManifest string `json:"updateManifest"`
	SourceMaps     string `json:"sourceMaps"`
	Error          string `json:"error"`
	ModuleID       string `json:"moduleId"`
}

func TestCLICallbackHelperBuild(t *testing.T) {
	recordCallbackEnv(t, ".build")
}

func TestCLICallbackHelperReload(t *testing.T) {
	recordCallbackEnv(t, ".reload")
}

func recordCallbackEnv(t *testing.T, suffix string) {
	if os.Getenv("GO_CLI_TEST_HELPER") != "1" {
		t.Skip("callback helper process only")
	}
	logPath := os.Getenv("GO_CLI_TEST_CALLBACK_LOG")
	if logPath == "" {
		t.Fatal("missing GO_CLI_TEST_CALLBACK_LOG")
	}
	rec := callbackEnvRecord{
		Schema:         os.Getenv("MYGO_TSX_RELOAD_SCHEMA"),
		OK:             os.Getenv("MYGO_TSX_RELOAD_OK"),
		Generation:     os.Getenv("MYGO_TSX_RELOAD_GENERATION"),
		Entry:          os.Getenv("MYGO_TSX_RELOAD_ENTRY"),
		File:           os.Getenv("MYGO_TSX_RELOAD_FILE"),
		BuiltAt:        os.Getenv("MYGO_TSX_RELOAD_BUILT_AT"),
		Mode:           os.Getenv("MYGO_TSX_RELOAD_MODE"),
		HMR:            os.Getenv("MYGO_TSX_RELOAD_HMR"),
		HMRGeneration:  os.Getenv("MYGO_TSX_RELOAD_HMR_GENERATION"),
		UpdateFile:     os.Getenv("MYGO_TSX_RELOAD_UPDATE_FILE"),
		UpdateManifest: os.Getenv("MYGO_TSX_RELOAD_UPDATE_MANIFEST"),
		SourceMaps:     os.Getenv("MYGO_TSX_RELOAD_SOURCE_MAPS"),
		Error:          os.Getenv("MYGO_TSX_RELOAD_ERROR"),
		ModuleID:       os.Getenv("MYGO_TSX_RELOAD_MODULE_ID"),
	}
	data, err := json.Marshal(rec)
	if err != nil {
		t.Fatal(err)
	}
	f, err := os.OpenFile(logPath+suffix, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o644)
	if err != nil {
		t.Fatal(err)
	}
	_, _ = f.Write(append(data, '\n'))
	_ = f.Close()
}

func callbackCommand(testName string) (string, error) {
	exe, err := os.Executable()
	if err != nil {
		return "", err
	}
	return fmt.Sprintf(`"%s" -test.run=%s`, exe, testName), nil
}

type devProcess struct {
	cmd     *exec.Cmd
	logPath string
	logFile *os.File
}

func startCLI(t *testing.T, dir string, extraEnv []string, args ...string) *devProcess {
	t.Helper()
	return startProgram(t, dir, extraEnv, cliBinary, args...)
}

func startProgram(t *testing.T, dir string, extraEnv []string, program string, args ...string) *devProcess {
	t.Helper()
	logDir := t.TempDir()
	logPath := filepath.Join(logDir, "cli.log")
	logFile, err := os.Create(logPath)
	if err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command(program, args...)
	cmd.Dir = dir
	cmd.Env = append(os.Environ(), extraEnv...)
	cmd.Stdout = logFile
	cmd.Stderr = logFile
	cmd.WaitDelay = 2 * time.Second
	if err := cmd.Start(); err != nil {
		_ = logFile.Close()
		t.Fatalf("start CLI: %v", err)
	}
	p := &devProcess{cmd: cmd, logPath: logPath, logFile: logFile}
	t.Cleanup(func() { p.kill() })
	return p
}

func (p *devProcess) kill() {
	if p == nil || p.cmd == nil || p.cmd.Process == nil {
		return
	}
	_ = p.cmd.Process.Kill()
	done := make(chan struct{})
	go func() {
		_ = p.cmd.Wait()
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(3 * time.Second):
		if runtimepkg.GOOS == "windows" {
			_ = exec.Command("taskkill", "/F", "/T", "/PID", fmt.Sprint(p.cmd.Process.Pid)).Run()
		}
		<-done
	}
	if p.logFile != nil {
		_ = p.logFile.Close()
		p.logFile = nil
	}
}

func waitManifestEvent(t *testing.T, path, logPath, what string, pred func(devbridge.Event) bool) devbridge.Event {
	t.Helper()
	deadline := time.Now().Add(30 * time.Second)
	var lastErr error
	for {
		data, err := os.ReadFile(path)
		if err == nil {
			ev, derr := devbridge.Decode(data)
			if derr == nil {
				if pred(ev) {
					return ev
				}
				lastErr = nil
			} else {
				lastErr = derr
			}
		} else {
			lastErr = err
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; manifest=%q lastErr=%v cli.log=%s", what, readFileMaybe(path), lastErr, readFileMaybe(logPath))
		}
		time.Sleep(20 * time.Millisecond)
	}
}

func waitForFile(t *testing.T, path, logPath, what string, pred func(string) bool) {
	t.Helper()
	deadline := time.Now().Add(30 * time.Second)
	for {
		if pred(readFileMaybe(path)) {
			return
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; file=%q cli.log=%s", what, readFileMaybe(path), readFileMaybe(logPath))
		}
		time.Sleep(20 * time.Millisecond)
	}
}

func readCallbackRecords(path string) []callbackEnvRecord {
	data := readFileMaybe(path)
	var out []callbackEnvRecord
	for _, line := range strings.Split(data, "\n") {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}
		var rec callbackEnvRecord
		if err := json.Unmarshal([]byte(line), &rec); err != nil {
			continue
		}
		out = append(out, rec)
	}
	return out
}

func waitCallback(t *testing.T, basePath, suffix, logPath, what string, pred func(callbackEnvRecord) bool) callbackEnvRecord {
	t.Helper()
	deadline := time.Now().Add(30 * time.Second)
	for {
		for _, rec := range readCallbackRecords(basePath + suffix) {
			if pred(rec) {
				return rec
			}
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; records=%+v cli.log=%s", what, readCallbackRecords(basePath+suffix), readFileMaybe(logPath))
		}
		time.Sleep(20 * time.Millisecond)
	}
}

func loadArtifact(t *testing.T, artifact []byte, devMode bool, id string) (*mygotsx.Instance, *ui.Tester) {
	t.Helper()
	// The gallery HMR artifact bundles the whole reference library, which can
	// take far longer than 2s to evaluate under the race detector (especially
	// while other package race binaries run concurrently) and exceeds the
	// default 32 MiB footprint while parsing the bundled modules.
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{
		DevMode:        devMode,
		ExecTimeout:    60 * time.Second,
		MaxMemoryBytes: 64 << 20,
	})
	ins, err := eng.Load(t.Context(), mygotsx.FromBytesNamed("ui.js", artifact), mygotsx.MountOptions{ID: id})
	if err != nil {
		t.Fatalf("Load artifact: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 640, 400)
	return ins, tt
}

func closeArtifact(t *testing.T, ins *mygotsx.Instance, tt *ui.Tester) {
	t.Helper()
	if err := ins.Close(); err != nil {
		t.Errorf("Close: %v", err)
		tt.Close()
		return
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Errorf("Done timeout")
	}
	tt.Close()
}

func repoRootDir(t *testing.T) string {
	t.Helper()
	dir, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	for {
		if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
			if _, err := os.Stat(filepath.Join(dir, "packages", "core", "src", "index.ts")); err == nil {
				return dir
			}
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			t.Fatalf("repository root not found from %q", dir)
		}
		dir = parent
	}
}

func waitText(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, substr, what string) {
	t.Helper()
	testwait.Wait(t, tt, ins, 5*time.Second, func() bool {
		return strings.Contains(strings.Join(tt.Texts(), " | "), substr)
	}, what)
}
