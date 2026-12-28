package runtime

import (
	"bytes"
	"runtime"
	"strconv"
)

// goroutineID returns the numeric id of the current goroutine. It is used
// only to detect Close() called re-entrantly from inside a JS callback on the
// Session's event-loop goroutine, which would otherwise deadlock waiting for
// the loop to terminate. It is not used for scheduling decisions.
func goroutineID() uint64 {
	var buf [64]byte
	n := runtime.Stack(buf[:], false)
	// Format: "goroutine 123 [running]: ..."
	line := buf[:n]
	const prefix = "goroutine "
	if !bytes.HasPrefix(line, []byte(prefix)) {
		return 0
	}
	rest := line[len(prefix):]
	space := bytes.IndexByte(rest, ' ')
	if space < 0 {
		return 0
	}
	id, err := strconv.ParseUint(string(rest[:space]), 10, 64)
	if err != nil {
		return 0
	}
	return id
}
