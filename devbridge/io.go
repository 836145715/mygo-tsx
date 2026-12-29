package devbridge

import (
	"os"
	"path/filepath"
	"time"
)

func readFile(path string) ([]byte, error) {
	return os.ReadFile(path)
}

// writeFileAtomic writes data to path using a temp file + rename with a
// direct-write fallback for Windows rename-over-existing failures.
func writeFileAtomic(path string, data []byte) error {
	if dir := filepath.Dir(path); dir != "" {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return err
		}
	}
	tmp := path + ".tmp-" + time.Now().Format("150405.000000000")
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return err
	}
	if err := os.Rename(tmp, path); err != nil {
		if werr := os.WriteFile(path, data, 0o644); werr != nil {
			_ = os.Remove(tmp)
			return werr
		}
		_ = os.Remove(tmp)
	}
	return nil
}
