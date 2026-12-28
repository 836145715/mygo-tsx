package mygophase0

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

// BenchmarkTesterSignalFrame measures applying a fine-grained text signal
// update and painting one headless frame. This is the UI-side cost of one
// JS batch applied on the main thread, not the JS or queue cost.
func BenchmarkTesterSignalFrame(b *testing.B) {
	text := ui.NewSignal("0")
	tt := ui.NewTester(func() {
		ui.Column().Children(func() {
			ui.Text(text).Label("text")
			ui.Button("Increment").OnClick(func() {})
		})
	}, 320, 240)
	b.Cleanup(tt.Close)
	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		text.Set("x")
		tt.Frame()
	}
}

// BenchmarkTesterClick measures a headless click (hit test, handler, frame).
func BenchmarkTesterClick(b *testing.B) {
	n := 0
	tt := ui.NewTester(func() {
		ui.Column().Children(func() {
			ui.Button("Increment").OnClick(func() { n++ })
		})
	}, 320, 240)
	b.Cleanup(tt.Close)
	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		if err := tt.Click("Increment"); err != nil {
			b.Fatal(err)
		}
	}
	if n != b.N {
		b.Fatalf("clicks=%d want %d", n, b.N)
	}
}
