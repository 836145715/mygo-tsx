package mygo

import "github.com/egoist/mygo/ui"

// Bounds queries are cached from the last laid-out frame for node handles that
// asked for them. Element.Bounds is UI-thread state, so JS reads the cache
// through NodeActionHost.BoundsNode instead of touching the UI engine from the
// JS goroutine.

func (a *Adapter) installBoundsHook() {
	if a.boundsHook {
		return
	}
	a.boundsHook = true
	ui.AfterFrame(func() {
		a.snapshotBounds()
		a.snapshotInputSelection()
	})
}

func (a *Adapter) snapshotBounds() {
	a.boundsMu.Lock()
	if len(a.boundsWatch) == 0 {
		a.boundsMu.Unlock()
		return
	}
	ids := make([]uint32, 0, len(a.boundsWatch))
	for id := range a.boundsWatch {
		ids = append(ids, id)
	}
	a.boundsMu.Unlock()

	updates := make(map[uint32]adapterBounds, len(ids))
	for _, id := range ids {
		rec := a.nodes[id]
		if rec == nil || rec.disposed || rec.Gen != a.gen.Load() || !rec.element.Valid() {
			updates[id] = adapterBounds{}
			continue
		}
		r := rec.element.Bounds()
		updates[id] = adapterBounds{
			X:     float64(r.X),
			Y:     float64(r.Y),
			W:     float64(r.W),
			H:     float64(r.H),
			Valid: true,
		}
	}

	a.boundsMu.Lock()
	for id, b := range updates {
		a.bounds[id] = b
	}
	// Drop watches for nodes that no longer exist so the per-frame snapshot
	// stays proportional to live queried handles.
	for id := range a.boundsWatch {
		rec := a.nodes[id]
		if rec == nil || rec.disposed {
			delete(a.boundsWatch, id)
			delete(a.bounds, id)
		}
	}
	a.boundsMu.Unlock()
}

// BoundsNode returns the cached bounds of node id in window DIPs. The first
// call marks the node for measurement; its result is available after the next
// frame. Safe to call from the JS goroutine.
func (a *Adapter) BoundsNode(id uint32) (x, y, w, h float64, ok bool) {
	a.boundsMu.Lock()
	newlyWatched := !a.boundsWatch[id]
	a.boundsWatch[id] = true
	b, exists := a.bounds[id]
	a.boundsMu.Unlock()
	if newlyWatched {
		// AfterFrame runs only after a frame presents; repaint the node so the
		// window schedules one and snapshots its bounds at the end of it.
		a.Post(func() {
			rec := a.nodes[id]
			if rec != nil && !rec.disposed && rec.element.Valid() {
				rec.element.Repaint()
			}
		})
	}
	if !exists || !b.Valid {
		return 0, 0, 0, 0, false
	}
	return b.X, b.Y, b.W, b.H, true
}

func (a *Adapter) resetBounds() {
	a.boundsMu.Lock()
	a.bounds = make(map[uint32]adapterBounds)
	a.boundsWatch = make(map[uint32]bool)
	a.boundsMu.Unlock()
}
