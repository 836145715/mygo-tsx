package mygo

import "github.com/egoist/mygo/ui"

// scrollEdgeThreshold is the DIP tolerance before a scroll edge counts as
// reachable, matching the headless reference ScrollEdges threshold (0.5 DIP).
const scrollEdgeThreshold = 0.5

// adapterScrollMetrics is the snapshot exposed to JS through ScrollView events
// and NodeHandle.getScrollMetrics(). Content size follows scrollHeight/
// scrollWidth semantics: max(content, viewport) = viewport + maxOffset.
type adapterScrollMetrics struct {
	X, Y           float64
	MaxX, MaxY     float64
	ViewportW      float64
	ViewportH      float64
	ContentW       float64
	ContentH       float64
	Top, Bottom    bool
	Left, Right    bool
	AtStart, AtEnd bool
	Scrolling      bool
}

func computeScrollMetrics(st *ui.ScrollState, size ui.Size) adapterScrollMetrics {
	if st == nil {
		return adapterScrollMetrics{AtStart: true, AtEnd: true}
	}
	x, y := float64(st.X()), float64(st.Y())
	maxX, maxY := float64(st.MaxX()), float64(st.MaxY())
	if maxX < 0 {
		maxX = 0
	}
	if maxY < 0 {
		maxY = 0
	}
	vw, vh := float64(size.Width), float64(size.Height)
	top := y > scrollEdgeThreshold
	bottom := maxY-y > scrollEdgeThreshold
	left := x > scrollEdgeThreshold
	right := maxX-x > scrollEdgeThreshold
	return adapterScrollMetrics{
		X:         x,
		Y:         y,
		MaxX:      maxX,
		MaxY:      maxY,
		ViewportW: vw,
		ViewportH: vh,
		ContentW:  vw + maxX,
		ContentH:  vh + maxY,
		Top:       top,
		Bottom:    bottom,
		Left:      left,
		Right:     right,
		AtStart:   !top && !left,
		AtEnd:     !bottom && !right,
		Scrolling: st.Scrolling(),
	}
}

func (m adapterScrollMetrics) ready() bool {
	return m.ViewportW > 0 && m.ViewportH > 0
}

func (m adapterScrollMetrics) toMap() map[string]any {
	return map[string]any{
		"offset":    map[string]any{"x": m.X, "y": m.Y},
		"maxOffset": map[string]any{"x": m.MaxX, "y": m.MaxY},
		"viewport":  map[string]any{"width": m.ViewportW, "height": m.ViewportH},
		"content":   map[string]any{"width": m.ContentW, "height": m.ContentH},
		"edges": map[string]any{
			"top":     m.Top,
			"bottom":  m.Bottom,
			"left":    m.Left,
			"right":   m.Right,
			"atStart": m.AtStart,
			"atEnd":   m.AtEnd,
		},
		"scrolling": m.Scrolling,
	}
}

type scrollMetricsDelta struct {
	offset, viewport, content, edges, scrolling bool
}

func scrollMetricsDeltaOf(prev, next adapterScrollMetrics) scrollMetricsDelta {
	return scrollMetricsDelta{
		offset:    prev.X != next.X || prev.Y != next.Y,
		viewport:  prev.ViewportW != next.ViewportW || prev.ViewportH != next.ViewportH,
		content:   prev.ContentW != next.ContentW || prev.ContentH != next.ContentH,
		edges:     prev.Top != next.Top || prev.Bottom != next.Bottom || prev.Left != next.Left || prev.Right != next.Right,
		scrolling: prev.Scrolling != next.Scrolling,
	}
}

func (d scrollMetricsDelta) any() bool {
	return d.offset || d.viewport || d.content || d.edges || d.scrolling
}

func (a *Adapter) setScrollMetrics(id uint32, m adapterScrollMetrics, ok bool) {
	a.scrollMu.Lock()
	if ok {
		a.scrollMetrics[id] = m
	} else {
		delete(a.scrollMetrics, id)
	}
	a.scrollMu.Unlock()
}

func (a *Adapter) clearScrollMetrics(id uint32) {
	a.scrollMu.Lock()
	delete(a.scrollMetrics, id)
	a.scrollMu.Unlock()
}

func (a *Adapter) cachedScrollMetrics(id uint32) (adapterScrollMetrics, bool) {
	a.scrollMu.Lock()
	defer a.scrollMu.Unlock()
	m, ok := a.scrollMetrics[id]
	return m, ok
}

func (a *Adapter) resetScrollMetrics() {
	a.scrollMu.Lock()
	a.scrollMetrics = make(map[uint32]adapterScrollMetrics)
	a.scrollMu.Unlock()
}

// ScrollMetricsNode implements reconciler.NodeActionHost: returns the cached
// last-frame ScrollView metrics in JS JSON shape, or ok=false before the first
// layout frame. Safe to call from the JS goroutine.
func (a *Adapter) ScrollMetricsNode(id uint32) (map[string]any, bool) {
	m, ok := a.cachedScrollMetrics(id)
	if !ok || !m.ready() {
		return nil, false
	}
	return m.toMap(), true
}
