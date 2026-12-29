package reconciler

import "mygotsx/protocol"

func (s *Session) hostBatchCommit(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	raw, _ := argString(args, 0)
	if raw != "" {
		ops, err := protocol.DecodeOps([]byte(raw))
		if err != nil {
			return nil, err
		}
		s.handleMu.Lock()
		if s.closed.Load() {
			s.handleMu.Unlock()
			s.dropped.Add(uint64(len(ops)))
			return nil, nil
		}
		before := s.snapshotHandlesLocked()
		for _, op := range ops {
			if err := s.validateAndTrack(op); err != nil {
				s.restoreHandlesLocked(before)
				s.handleMu.Unlock()
				return nil, err
			}
			s.pending = append(s.pending, op)
		}
		s.handleMu.Unlock()
	}

	s.handleMu.Lock()
	if s.closed.Load() {
		s.pending = nil
		s.handleMu.Unlock()
		s.dropped.Add(1)
		return nil, nil
	}
	batch := s.pending
	s.pending = nil
	if s.hotStaging && len(batch) > 0 {
		s.hotStaged = append(s.hotStaged, splitBatchOps(batch)...)
		s.handleMu.Unlock()
		return nil, nil
	}
	s.handleMu.Unlock()
	if len(batch) == 0 {
		return nil, nil
	}
	for _, chunk := range splitBatchOps(batch) {
		s.postBatch(chunk)
	}
	return nil, nil
}

func (s *Session) postBatch(batch []protocol.Op) {
	if s.dispatch == nil {
		s.dropped.Add(uint64(len(batch)))
		return
	}
	s.batches.Add(1)
	s.dispatch.Post(func() {
		s.applyBatchOnUI(batch)
	})
}

func (s *Session) applyBatchOnUI(batch []protocol.Op) {
	if s.closed.Load() {
		s.dropped.Add(uint64(len(batch)))
		return
	}
	one := make([]protocol.Op, 1)
	for i, op := range batch {
		if s.closed.Load() {
			s.dropped.Add(uint64(len(batch) - i))
			return
		}
		var err error
		if s.applier != nil {
			one[0] = op
			err = s.applier.ApplyBatch(one)
		}
		if err != nil {
			if !isStructured(err) {
				err = &protocol.RenderError{Message: err.Error(), Err: err}
			}
			s.reportError(err)
			s.dropped.Add(uint64(len(batch) - i))
			return
		}
		s.applied.Add(1)
		s.updateUIMirror(op)
	}
}

// updateUIMirror mirrors ops applied on the UI thread into the UI-side
// event/child tables used to route native events to JS callbacks.
func (s *Session) updateUIMirror(op protocol.Op) {
	switch op.Op {
	case protocol.OpInsertChild, protocol.OpRemoveChild, protocol.OpAddEvent, protocol.OpRemoveEvent:
	default:
		// Other ops do not change the UI-thread event/child mirror.
		return
	}
	s.uiMu.Lock()
	defer s.uiMu.Unlock()
	switch op.Op {
	case protocol.OpInsertChild:
		if s.uiChildren[op.Parent] == nil {
			s.uiChildren[op.Parent] = make(map[uint32]bool)
		}
		s.uiChildren[op.Parent][op.Child] = true
	case protocol.OpRemoveChild:
		removed := map[uint32]bool{}
		var walk func(id uint32)
		walk = func(id uint32) {
			if removed[id] {
				return
			}
			removed[id] = true
			for ch := range s.uiChildren[id] {
				walk(ch)
			}
		}
		walk(op.Child)
		delete(s.uiChildren[op.Parent], op.Child)
		for id := range removed {
			delete(s.uiChildren, id)
			delete(s.uiEvents, id)
		}
	case protocol.OpAddEvent:
		if s.uiEvents[op.ID] == nil {
			s.uiEvents[op.ID] = make(map[string]uint32)
		}
		s.uiEvents[op.ID][op.Event] = op.CbID
	case protocol.OpRemoveEvent:
		if m := s.uiEvents[op.ID]; m != nil && m[op.Event] == op.CbID {
			delete(m, op.Event)
		}
	}
}
