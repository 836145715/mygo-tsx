//go:build windows

package main

import (
	"os"
	"os/exec"
	"syscall"
)

// shellCommand builds cmd.exe /d /s /c "<command>" for dev callback commands.
func shellCommand(command string) *exec.Cmd {
	comspec := os.Getenv("ComSpec")
	if comspec == "" {
		comspec = "cmd.exe"
	}
	cmd := exec.Command(comspec)
	cmd.SysProcAttr = &syscall.SysProcAttr{
		CmdLine: `"` + comspec + `" /d /s /c "` + command + `"`,
	}
	return cmd
}
