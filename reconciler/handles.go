package reconciler

import "mygotsx/protocol"

// handleSnapshot is a complete copy of the JS-side handle tables and pending
// operation buffer used to make batch validation and HMR transactions atomic.
type handleSnapshot struct {
	nodeIDs   map[uint32]bool
	styleIDs  map[uint32]bool
	callbacks map[uint32]callbackRef
	parentOf  map[uint32]uint32
	children  map[uint32]map[uint32]bool
	pending   []protocol.Op
}

func (s *Session) snapshotHandlesLocked() handleSnapshot {
	snap := handleSnapshot{
		nodeIDs:   make(map[uint32]bool, len(s.nodeIDs)),
		styleIDs:  make(map[uint32]bool, len(s.styleIDs)),
		callbacks: make(map[uint32]callbackRef, len(s.callbacks)),
		parentOf:  make(map[uint32]uint32, len(s.parentOf)),
		children:  make(map[uint32]map[uint32]bool, len(s.children)),
		pending:   append([]protocol.Op(nil), s.pending...),
	}
	for id := range s.nodeIDs {
		snap.nodeIDs[id] = true
	}
	for id := range s.styleIDs {
		snap.styleIDs[id] = true
	}
	for id, ref := range s.callbacks {
		snap.callbacks[id] = ref
	}
	for id, parent := range s.parentOf {
		snap.parentOf[id] = parent
	}
	for parent, kids := range s.children {
		cp := make(map[uint32]bool, len(kids))
		for kid := range kids {
			cp[kid] = true
		}
		snap.children[parent] = cp
	}
	return snap
}

func (s *Session) restoreHandlesLocked(snap handleSnapshot) {
	s.nodeIDs = snap.nodeIDs
	s.styleIDs = snap.styleIDs
	s.callbacks = snap.callbacks
	s.parentOf = snap.parentOf
	s.children = snap.children
	s.pending = snap.pending
}

// beginHotUpdateBuffers snapshots Go-side handle tables/pending ops and stages
// UI batch posting until the hot update commits.
func (s *Session) beginHotUpdateBuffers() handleSnapshot {
	s.handleMu.Lock()
	snap := s.snapshotHandlesLocked()
	s.hotStaging = true
	s.hotStaged = nil
	s.handleMu.Unlock()
	return snap
}

// commitHotUpdateBuffers releases staged batches to the UI dispatcher.
func (s *Session) commitHotUpdateBuffers() {
	s.handleMu.Lock()
	staged := s.hotStaged
	s.hotStaged = nil
	s.hotStaging = false
	s.handleMu.Unlock()
	for _, batch := range staged {
		s.postBatch(batch)
	}
}

// rollbackHotUpdateBuffers discards staged batches and restores the handle
// tables/pending buffer captured before the failed hot update script ran.
func (s *Session) rollbackHotUpdateBuffers(snap handleSnapshot) {
	s.handleMu.Lock()
	if !s.closed.Load() {
		s.restoreHandlesLocked(snap)
	}
	s.hotStaged = nil
	s.hotStaging = false
	s.handleMu.Unlock()
}

func splitBatchOps(batch []protocol.Op) [][]protocol.Op {
	if len(batch) <= protocol.MaxOpsPerBatch {
		if len(batch) == 0 {
			return nil
		}
		return [][]protocol.Op{batch}
	}
	var chunks [][]protocol.Op
	for start := 0; start < len(batch); start += protocol.MaxOpsPerBatch {
		end := start + protocol.MaxOpsPerBatch
		if end > len(batch) {
			end = len(batch)
		}
		chunks = append(chunks, batch[start:end])
	}
	return chunks
}
