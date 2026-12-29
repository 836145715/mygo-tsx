// Package testutil provides small file helpers shared by Go tests.
package testutil

import "os"

// ReadFileMaybe returns the file contents, or "" when the file cannot be read.
// It is intended for diagnostic output in test failure messages.
func ReadFileMaybe(path string) string {
	b, err := os.ReadFile(path)
	if err != nil {
		return ""
	}
	return string(b)
}
