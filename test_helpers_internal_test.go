package mygotsx

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	"mygotsx/internal/testwait"
)

func waitCondInternal(t *testing.T, tt *ui.Tester, ins *Instance, cond func() bool, what string) {
	t.Helper()
	testwait.Wait(t, tt, ins, 3*time.Second, cond, what)
}

func clickWaitInternal(t *testing.T, tt *ui.Tester, ins *Instance, label string, cond func() bool, what string) {
	t.Helper()
	testwait.ClickAndWait(t, tt, ins, label, 3*time.Second, cond, what)
}
