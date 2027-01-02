package mygo

import (
	"errors"
	"testing"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

func TestWindowThemeProviderSurvivesEpochRebuild(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	rec := newRecord(1, "ThemeProvider", a.gen.Load())
	rec.props["windowTheme"] = true
	rec.props["theme"] = "dark"
	rec.props["palette"] = map[string]any{"surfaceHover": "#123456"}
	if err := a.recomputeTheme(rec, func(msg string) error { return errors.New(msg) }); err != nil {
		t.Fatal(err)
	}
	want, _ := s.ParseHex("#123456")
	epoch := ui.NewSignal(uint64(1))
	var ctx *ui.Context
	tt := ui.NewTester(func() {
		ui.DynamicOn(func() uint64 { return epoch.Get() }, func(uint64) {
			ctx = ui.Current()
			a.buildWindowThemeProviderNode(rec, func() {})
		})
	}, 40, 40)
	defer tt.Close()
	tt.Frame()
	if ctx == nil || ctx.Theme() == nil || ctx.Theme().SurfaceHover != want {
		t.Fatalf("initial window theme = %+v, want surfaceHover %+v", ctx.Theme(), want)
	}
	epoch.Set(2)
	tt.Frame()
	if ctx.Theme() == nil || ctx.Theme().SurfaceHover != want {
		t.Fatalf("after epoch rebuild = %+v, want surfaceHover %+v", ctx.Theme(), want)
	}
}
