//go:build !windows

package main

import "os/exec"

// shellCommand builds /bin/sh -c "<command>" for dev callback commands.
func shellCommand(command string) *exec.Cmd {
	return exec.Command("/bin/sh", "-c", command)
}
