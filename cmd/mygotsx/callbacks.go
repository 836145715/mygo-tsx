package main

import (
	"bytes"
	"fmt"
	"io"
	"os"
	"runtime"
	"strings"
)

// runShellCommand runs command through the platform shell asynchronously,
// merging overrides into the current process environment. It mirrors the Node
// CLI's child_process.exec callback behavior: success output is forwarded to
// stdout/stderr, while a non-zero exit is reported as
// "mygo-tsx: <failurePrefix>: ...".
func runShellCommand(command string, overrides map[string]string, failurePrefix string, stdout, stderr io.Writer) {
	if command == "" {
		return
	}
	env := mergedEnv(overrides)
	go func() {
		cmd := shellCommand(command)
		cmd.Env = env
		var outBuf, errBuf bytes.Buffer
		cmd.Stdout = &outBuf
		cmd.Stderr = &errBuf
		if err := cmd.Run(); err != nil {
			msg := err.Error()
			if errBuf.Len() > 0 {
				msg = fmt.Sprintf("Command failed: %s\n%s", command, strings.TrimRight(errBuf.String(), "\r\n"))
			}
			_, _ = fmt.Fprintf(stderr, "mygo-tsx: %s: %s\n", failurePrefix, msg)
			return
		}
		if outBuf.Len() > 0 {
			_, _ = stdout.Write(outBuf.Bytes())
		}
		if errBuf.Len() > 0 {
			_, _ = stderr.Write(errBuf.Bytes())
		}
	}()
}

// mergedEnv returns os.Environ() with overrides applied. Environment variable
// names are case-insensitive on Windows.
func mergedEnv(overrides map[string]string) []string {
	normalize := func(k string) string {
		if runtime.GOOS == "windows" {
			return strings.ToUpper(k)
		}
		return k
	}
	values := make(map[string]string, len(overrides))
	names := make(map[string]string, len(overrides))
	for k, v := range overrides {
		nk := normalize(k)
		values[nk] = v
		names[nk] = k
	}
	out := make([]string, 0, len(os.Environ())+len(overrides))
	applied := make(map[string]bool, len(overrides))
	for _, kv := range os.Environ() {
		idx := strings.IndexByte(kv, '=')
		if idx <= 0 {
			out = append(out, kv)
			continue
		}
		key := kv[:idx]
		nk := normalize(key)
		if v, ok := values[nk]; ok {
			out = append(out, names[nk]+"="+v)
			applied[nk] = true
			continue
		}
		out = append(out, kv)
	}
	for nk, v := range values {
		if !applied[nk] {
			out = append(out, names[nk]+"="+v)
		}
	}
	return out
}
