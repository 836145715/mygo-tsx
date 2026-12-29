package testcli

import (
	"encoding/json"
	"fmt"
	"os"
	"strings"
)

// CallbackRecord captures the MYGO_TSX_RELOAD_* environment delivered to
// --on-build and --on-reload commands by the Go CLI dev server.
type CallbackRecord struct {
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

// CallbackEnv is the environment variable that names the callback log file the
// helper process appends its JSON record to.
const CallbackEnv = "MYGO_TSX_TEST_CALLBACK_LOG"

// CallbackCommand returns a shell command line that runs testName in the
// current test binary as a dev callback helper process.
func CallbackCommand(testName string) (string, error) {
	exe, err := os.Executable()
	if err != nil {
		return "", err
	}
	return fmt.Sprintf(`"%s" -test.run=^%s$`, exe, testName), nil
}

// RunCallback appends one JSON record of the current MYGO_TSX_RELOAD_* env to
// the file named by CallbackEnv. Tests use it from a helper test function run
// as a subprocess.
func RunCallback() error {
	logPath := os.Getenv(CallbackEnv)
	if logPath == "" {
		return fmt.Errorf("missing %s", CallbackEnv)
	}
	rec := CallbackRecord{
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
		return err
	}
	f, err := os.OpenFile(logPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o644)
	if err != nil {
		return err
	}
	if _, err := f.Write(append(data, '\n')); err != nil {
		_ = f.Close()
		return err
	}
	return f.Close()
}

// ReadCallbackRecords parses JSON lines previously appended by RunCallback.
func ReadCallbackRecords(path string) []CallbackRecord {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil
	}
	var out []CallbackRecord
	for _, line := range strings.Split(string(data), "\n") {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}
		var rec CallbackRecord
		if err := json.Unmarshal([]byte(line), &rec); err != nil {
			continue
		}
		out = append(out, rec)
	}
	return out
}
