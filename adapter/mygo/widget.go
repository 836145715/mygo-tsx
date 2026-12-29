package mygo

import (
	"github.com/egoist/mygo/ui"

	"mygotsx/registry"
)

// widgetContext implements registry.WidgetContext for a custom widget.
type widgetContext struct {
	a   *Adapter
	rec *NodeRecord
}

func (w *widgetContext) NodeID() uint32 { return w.rec.ID }

func (w *widgetContext) Prop(key string) any { return w.rec.props[key] }

func (w *widgetContext) PropString(key string) string {
	return propStringAny(w.rec.props[key])
}

func (w *widgetContext) PropInt(key string) int {
	f, ok := propFloatAny(w.rec.props[key])
	if !ok {
		return 0
	}
	return int(f)
}

func (w *widgetContext) PropSignal(key string) *ui.Signal[any] {
	return w.a.propSignal(w.rec, key)
}

func (w *widgetContext) OnProp(key string, fn func(value any)) {
	if fn == nil {
		return
	}
	if w.rec.propWatchers == nil {
		w.rec.propWatchers = make(map[string][]func(any))
	}
	w.rec.propWatchers[key] = append(w.rec.propWatchers[key], fn)
	// Deliver the current value once so widgets can initialise without
	// reading Prop separately.
	if v, ok := w.rec.props[key]; ok {
		func() {
			defer func() { _ = recover() }()
			fn(v)
		}()
	}
}

func (w *widgetContext) Emit(event string, payload map[string]any) {
	if payload == nil {
		payload = map[string]any{}
	}
	if _, ok := payload["type"]; !ok {
		payload["type"] = event
	}
	if _, ok := payload["target"]; !ok {
		payload["target"] = w.rec.ID
	}
	w.a.dispatchEvent(w.rec, event, payload)
}

func (w *widgetContext) OnDispose(fn func()) {
	if fn != nil {
		w.rec.disposers = append(w.rec.disposers, fn)
	}
}

func (w *widgetContext) Stream(id uint32) (*registry.Stream, bool) {
	if w.a.opts.Streams == nil || id == 0 {
		return nil, false
	}
	return w.a.opts.Streams.LookupStream(id)
}

func (w *widgetContext) SubscribeStream(id uint32, fn func(data []byte)) bool {
	stream, ok := w.Stream(id)
	if !ok || stream == nil || fn == nil {
		return false
	}
	a := w.a
	rec := w.rec
	unsub := stream.Subscribe(func(data []byte) {
		payload := append([]byte(nil), data...)
		a.Post(func() {
			if rec.disposed || rec.Gen != a.gen.Load() {
				return
			}
			func() {
				defer func() { _ = recover() }()
				fn(payload)
			}()
		})
	})
	w.OnDispose(unsub)
	return true
}

func (a *Adapter) buildWidget(rec *NodeRecord, children func()) ui.Element {
	factory := a.opts.Widgets[rec.Type]
	wc := &widgetContext{a: a, rec: rec}
	builder, err := factory(wc)
	if err != nil {
		return a.buildInlineError("widget " + rec.Type + " failed: " + err.Error())
	}
	if builder == nil {
		return a.buildInlineError("widget " + rec.Type + " returned nil builder")
	}
	var el ui.Element
	func() {
		defer func() {
			if r := recover(); r != nil {
				el = a.buildInlineError("widget " + rec.Type + " panic: " + r2s(r))
			}
		}()
		el = builder()
	}()
	if !el.Valid() {
		return a.buildInlineError("widget " + rec.Type + " returned invalid element")
	}
	el = a.widgetCommon(rec, el)
	if len(rec.children().Peek()) > 0 {
		el.Children(children)
	}
	return el
}
