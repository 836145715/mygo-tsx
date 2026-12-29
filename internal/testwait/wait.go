// Package testwait centralizes headless UI test polling helpers so examples and
// integration tests share identical timeout/error semantics.
package testwait

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"
)

// RunningInstance is the minimal instance surface the wait helpers require.
// Keeping it structural avoids importing the root runtime package and lets both
// internal and external test packages share these helpers.
type RunningInstance interface {
	Err() error
	Done() <-chan struct{}
}

// Wait polls tt.Frame until cond succeeds, failing on instance errors or
// timeout. Callers choose the timeout to preserve test-specific budgets.
func Wait(t *testing.T, tt *ui.Tester, ins RunningInstance, timeout time.Duration, cond func() bool, what string) {
	t.Helper()
	deadline := time.Now().Add(timeout)
	for {
		tt.Frame()
		if cond() {
			return
		}
		if err := ins.Err(); err != nil {
			t.Fatalf("waiting for %s: instance error: %v", what, err)
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; texts=%q", what, tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
}

// ClickAndWait clicks a label and then uses Wait.
func ClickAndWait(t *testing.T, tt *ui.Tester, ins RunningInstance, label string, timeout time.Duration, cond func() bool, what string) {
	t.Helper()
	if err := tt.Click(label); err != nil {
		t.Fatalf("Click %q: %v (texts=%q)", label, err, tt.Texts())
	}
	Wait(t, tt, ins, timeout, cond, what)
}

// WaitFrames is the frame-budget variant for latency metrics where sleeping
// between frames would distort measurements.
func WaitFrames(t *testing.T, tt *ui.Tester, ins RunningInstance, maxFrames int, cond func() bool, what string) {
	t.Helper()
	frames := 0
	for {
		tt.Frame()
		frames++
		if cond() {
			return
		}
		if err := ins.Err(); err != nil {
			t.Fatalf("waiting for %s: %v", what, err)
		}
		if frames > maxFrames {
			t.Fatalf("waiting for %s: too many frames; texts=%q", what, tt.Texts())
		}
	}
}

// WaitClose waits for Instance.Done with the shared close timeout.
func WaitClose(t *testing.T, ins RunningInstance) {
	t.Helper()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
}
