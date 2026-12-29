//go:build !windows

package main

import "os/exec"

// shellCommand builds /bin/sh -c "<command>" like Node's child_process.exec
// with shell: true.
func shellCommand(command string) *exec.Cmd {
	return exec.Command("/bin/sh", "-c", command)
}
