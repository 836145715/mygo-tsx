package mygotsx_test

import (
	"archive/zip"
	"bytes"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/internal/testwait"
	"mygotsx/protocol"
)

func waitCond(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
	t.Helper()
	testwait.Wait(t, tt, ins, 3*time.Second, cond, what)
}

func clickAndWait(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, label string, cond func() bool, what string) {
	t.Helper()
	testwait.ClickAndWait(t, tt, ins, label, 3*time.Second, cond, what)
}

func closeAndDone(t *testing.T, ins *mygotsx.Instance, tt *ui.Tester) {
	t.Helper()
	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
	if ins.Err() != nil {
		t.Fatalf("unexpected instance error: %v", ins.Err())
	}
	tt.Close()
}

// waitRenderError intentionally uses a custom loop instead of testwait.Wait:
// it waits for an instance error and asserts the typed RenderError payload,
// whereas testwait.Wait fails as soon as the instance reports an error.
func waitRenderError(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, want string) *protocol.RenderError {
	t.Helper()
	deadline := time.Now().Add(2 * time.Second)
	for {
		tt.Frame()
		err := ins.Err()
		if err != nil {
			var re *protocol.RenderError
			if !errors.As(err, &re) {
				t.Fatalf("err = %T (%v), want *RenderError", err, err)
			}
			if !strings.Contains(re.Message, want) {
				t.Fatalf("RenderError.Message = %q, want substring %q", re.Message, want)
			}
			return re
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for RenderError %q; texts=%q", want, tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func waitFind(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, label string) (ui.Rect, bool) {
	t.Helper()
	waitCond(t, tt, ins, func() bool {
		_, ok := tt.Find(label)
		return ok
	}, "find "+label)
	r, ok := tt.Find(label)
	return r, ok
}

func rewriteZipEntry(t *testing.T, data []byte, name string, fn func([]byte) []byte) []byte {
	t.Helper()
	zr, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		t.Fatal(err)
	}
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	for _, f := range zr.File {
		rc, err := f.Open()
		if err != nil {
			t.Fatal(err)
		}
		var b bytes.Buffer
		_, _ = b.ReadFrom(rc)
		rc.Close()
		if f.Name == name {
			b.Reset()
			b.Write(fn(b.Bytes()))
		}
		fw, err := zw.Create(f.Name)
		if err != nil {
			t.Fatal(err)
		}
		_, _ = fw.Write(b.Bytes())
	}
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}
