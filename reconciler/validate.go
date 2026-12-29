package reconciler

import (
	"encoding/json"
	"fmt"
	"sort"

	"mygotsx/protocol"
)

// validateAndTrack validates one protocol operation and updates the JS-side
// handle tables / parent-child bookkeeping. Callers hold handleMu.
func (s *Session) validateAndTrack(op protocol.Op) error {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil
	}
	if !protocol.IsKnownOp(op.Op) {
		return &protocol.BridgeError{Op: op.Op, Reason: "unknown op"}
	}
	switch op.Op {
	case protocol.OpRegisterStyles:
		if len(op.Styles) == 0 {
			return &protocol.BridgeError{Op: op.Op, Reason: "empty styles"}
		}
		ids := make([]uint32, 0, len(op.Styles))
		for id := range op.Styles {
			ids = append(ids, id)
		}
		sort.Slice(ids, func(i, j int) bool { return ids[i] < ids[j] })
		if len(s.styleIDs)+len(ids) > protocol.MaxStylesPerSession {
			return &protocol.BridgeError{Op: op.Op, Reason: "style handle limit exceeded"}
		}
		tracked := make([]uint32, 0, len(ids))
		for _, id := range ids {
			if id == 0 {
				return &protocol.BridgeError{Op: op.Op, Handle: id, Reason: "style ID 0 is reserved"}
			}
			if s.styleIDs[id] {
				return &protocol.BridgeError{Op: op.Op, Handle: id, Reason: "style ID already registered"}
			}
			if err := validateValueDepth(map[string]any(op.Styles[id]), 0); err != nil {
				return &protocol.BridgeError{Op: op.Op, Handle: id, Reason: err.Error(), Err: err}
			}
			tracked = append(tracked, id)
		}
		for _, id := range tracked {
			s.styleIDs[id] = true
		}
	case protocol.OpCreateNode:
		if op.ID == 0 {
			return &protocol.BridgeError{Op: op.Op, Reason: "node ID 0 is reserved"}
		}
		if s.nodeIDs[op.ID] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "duplicate node ID"}
		}
		if op.Type == "" {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "empty node type"}
		}
		if len(s.nodeIDs) >= protocol.MaxNodesPerSession {
			return &protocol.BridgeError{Op: op.Op, Reason: "node handle limit exceeded"}
		}
		if err := validateValueDepth(map[string]any(op.Props), 0); err != nil {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: err.Error(), Err: err}
		}
		s.nodeIDs[op.ID] = true
	case protocol.OpCreateText:
		if op.ID == 0 {
			return &protocol.BridgeError{Op: op.Op, Reason: "node ID 0 is reserved"}
		}
		if s.nodeIDs[op.ID] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "duplicate node ID"}
		}
		if len(s.nodeIDs) >= protocol.MaxNodesPerSession {
			return &protocol.BridgeError{Op: op.Op, Reason: "node handle limit exceeded"}
		}
		s.nodeIDs[op.ID] = true
	case protocol.OpSetProp:
		if !s.nodeIDs[op.ID] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "invalid node handle"}
		}
		if op.Key == "" {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "empty property key"}
		}
		if err := validateValueDepth(op.Value, 0); err != nil {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: err.Error(), Err: err}
		}
	case protocol.OpInsertChild:
		if !s.nodeIDs[op.Parent] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.Parent, Reason: "invalid parent handle"}
		}
		if !s.nodeIDs[op.Child] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.Child, Reason: "invalid child handle"}
		}
		if op.Parent == op.Child {
			return &protocol.BridgeError{Op: op.Op, Handle: op.Child, Reason: "cannot insert node into itself"}
		}
		if op.Anchor != 0 {
			if !s.nodeIDs[op.Anchor] {
				return &protocol.BridgeError{Op: op.Op, Handle: op.Anchor, Reason: "invalid anchor handle"}
			}
			if s.parentOf[op.Anchor] != op.Parent {
				return &protocol.BridgeError{Op: op.Op, Handle: op.Anchor, Reason: "anchor is not a child of parent"}
			}
			if op.Anchor == op.Child {
				return &protocol.BridgeError{Op: op.Op, Handle: op.Anchor, Reason: "cannot insert child before itself"}
			}
		}
		if cur, ok := s.parentOf[op.Child]; ok && cur != op.Parent {
			return &protocol.BridgeError{Op: op.Op, Handle: op.Child, Reason: "child already has a parent"}
		}
		// Reject cycles: walking up from parent must not reach child.
		for p := op.Parent; p != 0; {
			if p == op.Child {
				return &protocol.BridgeError{Op: op.Op, Handle: op.Child, Reason: "insertChild would create a cycle"}
			}
			p = s.parentOf[p]
		}
		if oldParent, ok := s.parentOf[op.Child]; ok {
			if m := s.children[oldParent]; m != nil {
				delete(m, op.Child)
			}
		}
		s.parentOf[op.Child] = op.Parent
		if s.children[op.Parent] == nil {
			s.children[op.Parent] = make(map[uint32]bool)
		}
		s.children[op.Parent][op.Child] = true
	case protocol.OpRemoveChild:
		if !s.nodeIDs[op.Parent] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.Parent, Reason: "invalid parent handle"}
		}
		if !s.nodeIDs[op.Child] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.Child, Reason: "invalid child handle"}
		}
		if s.parentOf[op.Child] != op.Parent || !s.children[op.Parent][op.Child] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.Child, Reason: "child is not a child of parent"}
		}
		removed := s.collectSubtree(op.Child)
		for id := range removed {
			delete(s.nodeIDs, id)
			delete(s.parentOf, id)
			delete(s.children, id)
		}
		if m := s.children[op.Parent]; m != nil {
			delete(m, op.Child)
		}
		for cbID, ref := range s.callbacks {
			if removed[ref.node] {
				delete(s.callbacks, cbID)
			}
		}
	case protocol.OpAddEvent:
		if !s.nodeIDs[op.ID] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "invalid node handle"}
		}
		if op.Event == "" {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "empty event name"}
		}
		if op.CbID == 0 {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "callback ID 0 is reserved"}
		}
		if _, exists := s.callbacks[op.CbID]; exists {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "duplicate callback ID"}
		}
		s.callbacks[op.CbID] = callbackRef{node: op.ID, event: op.Event}
	case protocol.OpRemoveEvent:
		if !s.nodeIDs[op.ID] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "invalid node handle"}
		}
		ref, ok := s.callbacks[op.CbID]
		if !ok {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "unknown callback ID"}
		}
		if ref.node != op.ID || ref.event != op.Event {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "callback does not match node/event"}
		}
		delete(s.callbacks, op.CbID)
	}
	return nil
}

func (s *Session) collectSubtree(root uint32) map[uint32]bool {
	out := map[uint32]bool{}
	var walk func(id uint32)
	walk = func(id uint32) {
		if out[id] {
			return
		}
		out[id] = true
		for child := range s.children[id] {
			walk(child)
		}
	}
	walk(root)
	return out
}

func validateValueDepth(v any, depth int) error {
	if depth > protocol.MaxValueDepth {
		return fmt.Errorf("value nesting exceeds %d levels", protocol.MaxValueDepth)
	}
	switch x := v.(type) {
	case nil, bool, string, float64, float32, int, int64, uint32, json.Number:
		return nil
	case []any:
		for _, item := range x {
			if err := validateValueDepth(item, depth+1); err != nil {
				return err
			}
		}
		return nil
	case map[string]any:
		for _, item := range x {
			if err := validateValueDepth(item, depth+1); err != nil {
				return err
			}
		}
		return nil
	default:
		return fmt.Errorf("unsupported value type %T", v)
	}
}
