package protocol

import (
	"encoding/json"
	"fmt"
)

// Handle aliases. NodeID, StyleID and CallbackID share one monotonically
// increasing uint32 sequence per Session (distinct namespaces by kind are
// still validated separately).
type (
	NodeID     = uint32
	StyleID    = uint32
	CallbackID = uint32
)

// Operation kinds in bridge protocol v1.
const (
	OpRegisterStyles = "registerStyles"
	OpCreateNode     = "createNode"
	OpCreateText     = "createText"
	OpSetProp        = "setProp"
	OpInsertChild    = "insertChild"
	OpRemoveChild    = "removeChild"
	OpAddEvent       = "addEvent"
	OpRemoveEvent    = "removeEvent"
)

// Op is one bridge instruction. The object form is used in Phase 1 for
// debuggability; the field set is shared by Go and TS.
type Op struct {
	Op string `json:"op"`

	// registerStyles
	Styles map[uint32]map[string]any `json:"styles,omitempty"`

	// createNode / createText / setProp / addEvent / removeEvent
	ID    uint32         `json:"id,omitempty"`
	Type  string         `json:"type,omitempty"`
	Props map[string]any `json:"props,omitempty"`
	Text  string         `json:"text,omitempty"`
	Key   string         `json:"key,omitempty"`
	Value any            `json:"value,omitempty"`
	// Dynamic lists the props (and the virtual "children" entry) whose value
	// can change via later setProp/child ops, so the UI adapter only creates
	// reactive bindings for them and can apply static values directly.
	Dynamic []string `json:"dynamic,omitempty"`

	// Rev is the optional native-change revision a controlled prop write is
	// answering (0 = initial or external write). The UI adapter drops stale
	// controlled writes whose Rev is older than the latest native edit on the
	// node, so late JS writeback cannot roll back newer native input.
	Rev uint64 `json:"rev,omitempty"`

	// insertChild / removeChild
	Parent uint32 `json:"parent,omitempty"`
	Child  uint32 `json:"child,omitempty"`
	Anchor uint32 `json:"anchor,omitempty"` // 0 = append; otherwise insert before this sibling

	// addEvent / removeEvent
	Event string `json:"event,omitempty"`
	CbID  uint32 `json:"cbId,omitempty"`
}

// IsKnownOp reports whether kind is a protocol v1 op.
func IsKnownOp(kind string) bool {
	switch kind {
	case OpRegisterStyles, OpCreateNode, OpCreateText, OpSetProp,
		OpInsertChild, OpRemoveChild, OpAddEvent, OpRemoveEvent:
		return true
	}
	return false
}

// DecodeOps parses a JSON array of ops (as sent by batchCommit) into typed
// ops. Invalid JSON yields a *BridgeError.
func DecodeOps(data []byte) ([]Op, error) {
	if len(data) == 0 {
		return nil, nil
	}
	var raw []json.RawMessage
	if err := json.Unmarshal(data, &raw); err != nil {
		return nil, &BridgeError{Op: "batchCommit", Reason: "invalid ops JSON", Err: err}
	}
	if len(raw) > MaxOpsPerBatch {
		return nil, &BridgeError{Op: "batchCommit", Reason: fmt.Sprintf("too many ops in batch (%d > %d)", len(raw), MaxOpsPerBatch)}
	}
	ops := make([]Op, 0, len(raw))
	for i, msg := range raw {
		var op Op
		if err := json.Unmarshal(msg, &op); err != nil {
			return nil, &BridgeError{Op: "batchCommit", Reason: fmt.Sprintf("invalid op at index %d", i), Err: err}
		}
		ops = append(ops, op)
	}
	return ops, nil
}

// DecodeProps decodes a JSON object into props (nil object -> nil).
func DecodeProps(data []byte) (map[string]any, error) {
	if len(data) == 0 {
		return nil, nil
	}
	var props map[string]any
	if err := json.Unmarshal(data, &props); err != nil {
		return nil, &BridgeError{Op: "props", Reason: "invalid props JSON", Err: err}
	}
	return props, nil
}

// DecodeStyles decodes a JSON object keyed by numeric style ID into style
// specs.
func DecodeStyles(data []byte) (map[uint32]map[string]any, error) {
	if len(data) == 0 {
		return nil, nil
	}
	var styles map[uint32]map[string]any
	if err := json.Unmarshal(data, &styles); err != nil {
		return nil, &BridgeError{Op: OpRegisterStyles, Reason: "invalid styles JSON", Err: err}
	}
	return styles, nil
}
