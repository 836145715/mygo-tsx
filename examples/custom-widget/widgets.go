package main

import (
	"fmt"
	"time"

	"github.com/egoist/mygo/plugins/terminal"
	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// registerWidgets registers the custom native widgets used by this example:
//
//   - "StreamProbe": a headless-verifiable custom widget that subscribes to an
//     Engine-owned data-plane stream by integer streamId (WidgetContext.
//     SubscribeStream) and binds a reactive label prop (WidgetContext.
//     PropSignal). High-frequency payloads go from Go straight to the widget's
//     UI-thread signal; JS/moejs is not in the data path.
//   - "Terminal": wraps the real MyGo terminal plugin (terminal.New +
//     terminal.View). Its runtime loads libghostty-vt at New time; in a
//     headless/CI environment without that native library it returns an inline
//     error card (and the headless test keeps this widget gated behind
//     props.hasTerminal so the stream path is verified without it).
func registerWidgets(engine *mygotsx.Engine) error {
	if err := engine.RegisterWidget("StreamProbe", func(ctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
		label := ctx.PropSignal("label")
		count := ui.NewSignal(0)
		last := ui.NewSignal("")
		streamID := uint32(ctx.PropInt("streamId"))
		subscribed := ctx.SubscribeStream(streamID, func(data []byte) {
			count.Update(func(n int) int { return n + 1 })
			last.Set(string(data))
		})
		return func() mygotsx.Element {
			if !subscribed {
				return ui.Text("probe:no-stream")
			}
			return ui.Text(func() string {
				l, _ := label.Get().(string)
				return fmt.Sprintf("%s:%d:%s", l, count.Get(), last.Get())
			})
		}, nil
	}); err != nil {
		return err
	}
	return engine.RegisterWidget("Terminal", func(ctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
		term, err := terminal.New(terminal.Options{})
		if err != nil {
			return nil, err
		}
		ctx.OnDispose(func() { _ = term.Close() })
		if streamID := uint32(ctx.PropInt("streamId")); streamID != 0 {
			ctx.SubscribeStream(streamID, func(data []byte) {
				term.Feed(data)
			})
		}
		return func() mygotsx.Element {
			return terminal.View(term)
		}, nil
	})
}

// startStreamTicker pushes synthetic payloads to stream every 500ms until the
// returned stop function is called.
func startStreamTicker(stream *mygotsx.Stream) func() {
	stop := make(chan struct{})
	go func() {
		t := time.NewTicker(500 * time.Millisecond)
		defer t.Stop()
		n := 0
		for {
			select {
			case <-stop:
				return
			case <-t.C:
				n++
				stream.PushString(fmt.Sprintf("tick-%d", n))
			}
		}
	}()
	return func() { close(stop) }
}
