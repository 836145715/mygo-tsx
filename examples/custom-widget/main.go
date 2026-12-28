package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"time"

	"github.com/egoist/mygo"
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

func findUI() (string, error) {
	if p := os.Getenv("MYGO_TSX_UI"); p != "" {
		return p, nil
	}
	candidates := []string{
		filepath.Join("examples", "custom-widget", "dist", "ui.js"),
		filepath.Join("dist", "ui.js"),
	}
	if exe, err := os.Executable(); err == nil {
		dir := filepath.Dir(exe)
		candidates = append(candidates,
			filepath.Join(dir, "dist", "ui.js"),
			filepath.Join(dir, "examples", "custom-widget", "dist", "ui.js"),
		)
	}
	for _, c := range candidates {
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			abs, _ := filepath.Abs(c)
			return abs, nil
		}
	}
	return "", fmt.Errorf("dist/ui.js not found; run `node packages/cli/bin/mygo-tsx.mjs build examples/custom-widget/src/ui.tsx` or set MYGO_TSX_UI")
}

func main() {
	uiPath, err := findUI()
	if err != nil {
		log.Fatal(err)
	}
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		log.Fatal(err)
	}
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{})
	if err := registerWidgets(engine); err != nil {
		log.Fatal(err)
	}
	stream := engine.NewStream()
	inst, err := engine.Load(context.Background(), src, mygotsx.MountOptions{
		ID:    "custom-widget",
		Props: map[string]any{"streamId": float64(stream.ID()), "hasTerminal": true},
	})
	if err != nil {
		log.Fatal(err)
	}
	defer func() { _ = inst.Close() }()

	stop := make(chan struct{})
	defer close(stop)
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

	mygo.App.WhenReady(func() {
		mygo.NewWindow(mygo.WindowOptions{
			Title:   "mygo-tsx custom widget",
			Width:   720,
			Height:  480,
			Content: inst.Content(),
		})
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
