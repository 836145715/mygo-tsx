package mygo

import "math"

// Input selection/caret snapshot cache for NodeHandle.getSelection(). MyGo's
// editor state is UI-thread owned, so queries read a last-frame cache like
// NodeHandle.bounds(); the first query marks the node for measurement.

type adapterInputSelection struct {
	Start, End int
	Valid      bool
}

func (a *Adapter) snapshotInputSelection() {
	a.inputMu.Lock()
	if len(a.inputSelWatch) == 0 {
		a.inputMu.Unlock()
		return
	}
	ids := make([]uint32, 0, len(a.inputSelWatch))
	for id := range a.inputSelWatch {
		ids = append(ids, id)
	}
	a.inputMu.Unlock()

	updates := make(map[uint32]adapterInputSelection, len(ids))
	for _, id := range ids {
		rec := a.nodes[id]
		if rec == nil || rec.disposed || rec.Gen != a.gen.Load() || rec.inputSel == nil {
			updates[id] = adapterInputSelection{}
			continue
		}
		start, end := rec.inputSel()
		updates[id] = adapterInputSelection{Start: start, End: end, Valid: true}
	}

	a.inputMu.Lock()
	for id, sel := range updates {
		a.inputSel[id] = sel
	}
	for id := range a.inputSelWatch {
		rec := a.nodes[id]
		if rec == nil || rec.disposed {
			delete(a.inputSelWatch, id)
			delete(a.inputSel, id)
		}
	}
	a.inputMu.Unlock()
}

func (a *Adapter) InputSelectionNode(id uint32) (start, end int, ok bool) {
	a.inputMu.Lock()
	newlyWatched := !a.inputSelWatch[id]
	a.inputSelWatch[id] = true
	sel, exists := a.inputSel[id]
	a.inputMu.Unlock()
	if newlyWatched {
		a.Post(func() {
			rec := a.nodes[id]
			if rec != nil && !rec.disposed && rec.element.Valid() {
				rec.element.Repaint()
			}
		})
	}
	if !exists || !sel.Valid {
		return 0, 0, false
	}
	return sel.Start, sel.End, true
}

func (a *Adapter) SetInputSelectionNode(id uint32, start, end int) {
	a.Post(func() {
		rec := a.nodes[id]
		if rec == nil || rec.disposed || rec.Gen != a.gen.Load() || rec.inputSetSel == nil {
			return
		}
		rec.inputSetSel(start, end)
	})
}

func (a *Adapter) SelectAllInputNode(id uint32) {
	a.Post(func() {
		rec := a.nodes[id]
		if rec == nil || rec.disposed || rec.Gen != a.gen.Load() || rec.inputSetSel == nil {
			return
		}
		rec.inputSetSel(0, math.MaxInt32)
	})
}

func (a *Adapter) ReplaceInputTextNode(id uint32, start, end int, text string) {
	a.Post(func() {
		rec := a.nodes[id]
		if rec == nil || rec.disposed || rec.Gen != a.gen.Load() || rec.inputReplace == nil {
			return
		}
		rec.inputReplace(start, end, text)
	})
}

func (a *Adapter) InsertInputTextNode(id uint32, text string) {
	a.Post(func() {
		rec := a.nodes[id]
		if rec == nil || rec.disposed || rec.Gen != a.gen.Load() || rec.inputReplace == nil {
			return
		}
		start, end := 0, 0
		if rec.inputSel != nil {
			start, end = rec.inputSel()
		}
		rec.inputReplace(start, end, text)
	})
}

func (a *Adapter) resetInputSelection() {
	a.inputMu.Lock()
	a.inputSel = make(map[uint32]adapterInputSelection)
	a.inputSelWatch = make(map[uint32]bool)
	a.inputMu.Unlock()
}
