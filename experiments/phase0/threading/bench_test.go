package threadingphase0

import (
	"testing"

	"github.com/MoeForge/moejs"
	"github.com/egoist/mygo/ui"
)

// BenchmarkJSBridgeRoundTrip measures one synchronous call from Go to the
// event-loop JS goroutine that batches two op + commit, then one Tester frame
// on the UI thread. It is an upper bound for the JS -> UI bridge path (it
// includes the Go->JS wait and full frame paint), useful as a Phase 0
// baseline against NFR-P3.
func BenchmarkJSBridgeRoundTrip(b *testing.B) {
	var (
		text  *ui.Signal[string]
		count *ui.Signal[int]
		ctx   *ui.Context
	)
	tt := ui.NewTester(func() {
		ctx = ui.Current()
		text = ui.NewSignal("initial")
		count = ui.NewSignal(0)
		ui.Column().Children(func() {
			ui.Text(text).Label("js-text")
			ui.Textf("count: %d", count).Label("js-count")
		})
	}, 320, 160)
	b.Cleanup(tt.Close)

	dispatcher := &contextDispatcher{c: ctx}
	session := newSession(b, dispatcher, func(ops []op) {
		for _, o := range ops {
			switch o.kind {
			case "text":
				text.Set(o.text)
			case "increment":
				count.Update(func(n int) int { return n + 1 })
			}
		}
	}, func() {})
	if err := session.Start(); err != nil {
		b.Fatal(err)
	}
	b.Cleanup(func() { _ = session.Close() })

	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		if _, err := session.CallOnLoop(session.runHook, moejs.String("a"), moejs.String("b")); err != nil {
			b.Fatal(err)
		}
		tt.Frame()
	}
}
