package mygo

import "github.com/egoist/mygo/ui"

// attachScrollView wires a ScrollView's native ui.ScrollState into the adapter:
// it caches last-frame metrics for NodeHandle.getScrollMetrics(), applies
// edge-fade masks, and dispatches coalesced metrics events to JS. All work is
// driven by MyGo's reactive Watch after presented frames (no JS frame loop).
func (a *Adapter) attachScrollView(rec *NodeRecord, el ui.Element, st *ui.ScrollState) {
	rec.scrollState = st
	gen := rec.Gen
	size := el.Size()
	var lastDepths scrollFadeDepths
	hasMask := false

	type snapshot struct {
		metrics adapterScrollMetrics
		fade    scrollFadeConfig
	}
	ui.Watch(
		func() snapshot {
			return snapshot{
				metrics: computeScrollMetrics(st, size.Get()),
				fade:    rec.scrollFade().Get(),
			}
		},
		func(next, _ snapshot) {
			if rec.disposed || rec.Gen != gen {
				return
			}
			m := next.metrics
			a.setScrollMetrics(rec.ID, m, m.ready())
			if !m.ready() || !next.fade.Enabled {
				if hasMask {
					el.Mask()
					hasMask = false
					lastDepths = scrollFadeDepths{}
				}
			} else {
				depths := scrollFadeDepthsFor(next.fade, m)
				if !depths.any() {
					if hasMask {
						el.Mask()
						hasMask = false
						lastDepths = scrollFadeDepths{}
					}
				} else if !hasMask || depths != lastDepths {
					el.Mask(scrollFadeLayers(depths, m)...)
					hasMask = true
					lastDepths = depths
				}
			}
			if !m.ready() || !scrollEventsRegistered(rec) || rec.scrollEmitScheduled {
				return
			}
			rec.scrollEmitScheduled = true
			id := rec.ID
			a.Post(func() {
				r := a.nodes[id]
				if r == nil || r.disposed || r.Gen != gen || r.Gen != a.gen.Load() {
					return
				}
				r.scrollEmitScheduled = false
				m, ok := a.cachedScrollMetrics(id)
				if !ok || !m.ready() {
					return
				}
				a.emitScrollEvents(r, m)
			})
		},
	)
}

var scrollEventNames = [...]string{
	"scroll", "scrollmetrics", "edgeschange", "viewportchange", "contentchange",
}

func scrollEventsRegistered(rec *NodeRecord) bool {
	if rec == nil || len(rec.events) == 0 {
		return false
	}
	for _, event := range scrollEventNames {
		if _, ok := rec.events[event]; ok {
			return true
		}
	}
	return false
}

// emitScrollEvents dispatches at most one payload per event type for the
// latest coalesced metrics snapshot, skipping unchanged fields.
func (a *Adapter) emitScrollEvents(rec *NodeRecord, m adapterScrollMetrics) {
	if !scrollEventsRegistered(rec) {
		return
	}
	had := rec.scrollEmittedValid
	var delta scrollMetricsDelta
	if had {
		delta = scrollMetricsDeltaOf(rec.scrollEmitted, m)
	} else {
		delta = scrollMetricsDelta{offset: true, viewport: true, content: true, edges: true, scrolling: true}
	}
	if !delta.any() {
		return
	}
	rec.scrollEmitted = m
	rec.scrollEmittedValid = true
	if delta.offset {
		a.dispatchScrollEvent(rec, "scroll", m)
	}
	if delta.viewport {
		a.dispatchScrollEvent(rec, "viewportchange", m)
	}
	if delta.content {
		a.dispatchScrollEvent(rec, "contentchange", m)
	}
	if delta.edges {
		a.dispatchScrollEvent(rec, "edgeschange", m)
	}
	a.dispatchScrollEvent(rec, "scrollmetrics", m)
}

func (a *Adapter) dispatchScrollEvent(rec *NodeRecord, event string, m adapterScrollMetrics) {
	if _, ok := rec.events[event]; !ok {
		return
	}
	payload := m.toMap()
	payload["type"] = event
	payload["target"] = rec.ID
	a.dispatchEvent(rec, event, payload)
}
