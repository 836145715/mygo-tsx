package mygo

import (
	"fmt"
	"math"

	"github.com/egoist/mygo/ui"
)

// Generic accessibility bindings mapped onto MyGo's Element accessibility
// APIs: range/value/step, description/error/invalid, and LabelledBy/DescribedBy
// element associations (by node handle/ref or text fallback).

// applyAriaProp handles the common accessibility props before the
// primitive/collection dispatch. It validates values and stores reactive
// signals for the build-time bindings in applyAriaBindings.
func (a *Adapter) applyAriaProp(rec *NodeRecord, key string, value any, fail func(string) error) (bool, error) {
	if spec, ok := ariaStateProps[key]; ok {
		return a.applyAriaStateProp(rec, key, spec, value, fail)
	}
	kind, ok := ariaPropKinds[key]
	if !ok {
		return false, nil
	}
	switch kind {
	case ariaKindString:
		str, ok := value.(string)
		if !ok {
			return true, fail(fmt.Sprintf("expected string, got %T", value))
		}
		existed := rec.propSignals[key] != nil
		a.propSignal(rec, key).Set(str)
		if rec.built && !existed {
			a.epoch.Set(a.epoch.Peek() + 1)
		}
		return true, nil
	case ariaKindBool:
		b, ok := value.(bool)
		if !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		existed := rec.propSignals[key] != nil
		a.propSignal(rec, key).Set(b)
		if rec.built && !existed {
			a.epoch.Set(a.epoch.Peek() + 1)
		}
		return true, nil
	case ariaKindRange:
		minV, maxV, _, err := decodeRangeSpec(value)
		if err != nil {
			return true, fail(err.Error())
		}
		existed := rec.propSignals[key] != nil
		a.propSignal(rec, key).Set(value)
		minMaxChanged := !rec.built || !rec.lastRangeSet || rec.lastRangeMin != minV || rec.lastRangeMax != maxV
		rec.lastRangeMin, rec.lastRangeMax, rec.lastRangeSet = minV, maxV, true
		if rec.built && (minMaxChanged || !existed) {
			a.epoch.Set(a.epoch.Peek() + 1)
		}
		return true, nil
	case ariaKindPositiveNumber:
		if rec.Type == "Slider" || rec.Type == "RangeSlider" {
			return false, nil // sliders handle their own step prop
		}
		f, ok := propFloatAny(value)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f <= 0 {
			return true, fail(fmt.Sprintf("step expects a positive finite number, got %v", value))
		}
		a.propSignal(rec, key).Set(f)
		if rec.built {
			// MyGo Step takes a constant float64; rebuild on change/add.
			a.epoch.Set(a.epoch.Peek() + 1)
		}
		return true, nil
	case ariaKindNodeRefSingle:
		if key == "activeDescendant" {
			id, err := decodeActiveDescendantRef(value)
			if err != nil {
				return true, fail(err.Error())
			}
			a.propSignal(rec, key).Set(value)
			if rec.built {
				a.applyActiveDescendantID(rec, id)
			} else {
				rec.activeDescendantID = id
			}
			return true, nil
		}
		if _, ok := value.(string); !ok {
			ids, err := decodeNodeRefList(value)
			if err != nil {
				return true, fail("labelledBy: " + err.Error())
			}
			if len(ids) > 1 {
				return true, fail("labelledBy expects a single node reference")
			}
		}
		existed := rec.propSignals[key] != nil
		a.propSignal(rec, key).Set(value)
		if rec.built && !existed {
			a.epoch.Set(a.epoch.Peek() + 1)
			return true, nil
		}
		if rec.built {
			if s, isStr := value.(string); isStr {
				sig := a.propSignal(rec, key)
				rec.element.Label(func() string {
					if v, ok := sig.Get().(string); ok {
						return v
					}
					return s
				})
			} else {
				a.applyRelationRef(rec, rec.element, "labelledBy", value)
			}
		}
		return true, nil
	case ariaKindNodeRefList:
		if _, ok := value.(string); !ok {
			if _, err := decodeNodeRefList(value); err != nil {
				return true, fail("describedBy: " + err.Error())
			}
		}
		existed := rec.propSignals[key] != nil
		a.propSignal(rec, key).Set(value)
		if rec.built && !existed {
			a.epoch.Set(a.epoch.Peek() + 1)
			return true, nil
		}
		if rec.built {
			if s, isStr := value.(string); isStr {
				sig := a.propSignal(rec, key)
				rec.element.Description(func() string {
					if v, ok := sig.Get().(string); ok {
						return v
					}
					return s
				})
			} else {
				a.applyRelationRef(rec, rec.element, "describedBy", value)
			}
		}
		return true, nil
	}
	return false, nil
}

// applyAriaStateProp validates and applies the generated ariaStateProps table:
// role, checked-state modifiers (mixed/access*), focusability/group presence
// and orientation/focusGroup hints.
func (a *Adapter) applyAriaStateProp(rec *NodeRecord, key string, spec ariaStateSpec, value any, fail func(string) error) (bool, error) {
	var str string
	var b bool
	switch spec.Kind {
	case ariaStateValueString:
		var ok bool
		str, ok = value.(string)
		if !ok {
			if spec.Target == ariaTargetRole {
				return true, fail(fmt.Sprintf("expected role string, got %T", value))
			}
			return true, fail(fmt.Sprintf("expected string, got %T", value))
		}
	case ariaStateValueBool:
		var ok bool
		b, ok = value.(bool)
		if !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
	case ariaStateValueOrientation:
		var ok bool
		str, ok = value.(string)
		if !ok || (str != "horizontal" && str != "vertical") {
			if spec.Target == ariaTargetFocusGroup {
				return true, fail("focusGroup expects horizontal or vertical")
			}
			return true, fail("orientation expects horizontal or vertical")
		}
	default:
		return false, nil
	}
	switch spec.Target {
	case ariaTargetRole:
		if _, ok := parseAccessRole(str); !ok {
			return true, fail(fmt.Sprintf("unknown role %q", str))
		}
	case ariaTargetMixed:
		rec.mixed().Set(b)
	case ariaTargetAccessSelected:
		rec.accessSel().Set(b)
	case ariaTargetAccessExpanded:
		rec.accessExp().Set(b)
	case ariaTargetAccessHidden:
		rec.accessHide().Set(b)
	case ariaTargetFocusable, ariaTargetGroup, ariaTargetFocusGroup, ariaTargetOrientation:
		// Validated presence hints; builder reads the stored props.
	}
	return true, nil
}

// applyAriaBindings wires the common accessibility props present at build time
// onto the element.
func (a *Adapter) applyAriaBindings(rec *NodeRecord, el ui.Element) ui.Element {
	if _, ok := rec.props["description"]; ok {
		sig := a.propSignal(rec, "description")
		el = el.Description(func() string { return propStringAny(sig.Get()) })
	}
	if _, ok := rec.props["error"]; ok {
		sig := a.propSignal(rec, "error")
		el = el.Error(func() string { return propStringAny(sig.Get()) })
	}
	if _, ok := rec.props["invalid"]; ok {
		sig := a.propSignal(rec, "invalid")
		el = el.Invalid(func() bool { return propBoolAny(sig.Get()) })
	}
	if _, ok := rec.props["valueText"]; ok {
		sig := a.propSignal(rec, "valueText")
		el = el.Value(func() string { return propStringAny(sig.Get()) })
	}
	if _, ok := rec.props["step"]; ok && rec.Type != "Slider" && rec.Type != "RangeSlider" {
		if f, ok := propFloatAny(rec.props["step"]); ok {
			el = el.Step(f)
		}
	}
	if raw, ok := rec.props["range"]; ok {
		if minV, maxV, nowV, err := decodeRangeSpec(raw); err == nil {
			sig := a.propSignal(rec, "range")
			el = el.Range(minV, maxV, func() float64 {
				if _, _, now, err := decodeRangeSpec(sig.Get()); err == nil {
					return now
				}
				return nowV
			})
		}
	}
	if raw, ok := rec.props["labelledBy"]; ok {
		if str, isStr := raw.(string); isStr {
			sig := a.propSignal(rec, "labelledBy")
			el = el.Label(func() string {
				if v, ok := sig.Get().(string); ok {
					return v
				}
				return str
			})
		} else if ids, err := decodeNodeRefList(raw); err == nil && len(ids) == 1 {
			if target, ok := a.resolveElement(ids[0]); ok {
				el = el.LabelledBy(target)
			} else {
				a.queueRelation(ids[0], rec.ID, "labelledBy")
			}
		}
	}
	if raw, ok := rec.props["describedBy"]; ok {
		if str, isStr := raw.(string); isStr {
			sig := a.propSignal(rec, "describedBy")
			el = el.Description(func() string {
				if v, ok := sig.Get().(string); ok {
					return v
				}
				return str
			})
		} else if ids, err := decodeNodeRefList(raw); err == nil {
			for _, id := range ids {
				if target, ok := a.resolveElement(id); ok {
					el = el.DescribedBy(target)
				} else {
					a.queueRelation(id, rec.ID, "describedBy")
				}
			}
		}
	}
	if rec.activeDescendantID != 0 {
		if target, ok := a.resolveElement(rec.activeDescendantID); ok {
			el = el.ActiveDescendant(target)
		} else if a.nodes[rec.activeDescendantID] != nil {
			a.queueActiveDescendant(rec.activeDescendantID, rec.ID)
		} else {
			rec.activeDescendantID = 0
		}
	}
	return el
}

func (a *Adapter) applyRelationRef(rec *NodeRecord, el ui.Element, kind string, raw any) {
	ids, err := decodeNodeRefList(raw)
	if err != nil {
		return
	}
	for _, id := range ids {
		if id == 0 {
			continue
		}
		if target, ok := a.resolveElement(id); ok {
			if kind == "labelledBy" {
				el.LabelledBy(target)
			} else {
				el.DescribedBy(target)
			}
		} else {
			a.queueRelation(id, rec.ID, kind)
		}
	}
}

func (a *Adapter) resolveElement(id uint32) (ui.Element, bool) {
	rec := a.nodes[id]
	if rec == nil || rec.disposed || !rec.element.Valid() {
		return ui.Element{}, false
	}
	return rec.element, true
}

func (a *Adapter) queueRelation(targetID, sourceID uint32, kind string) {
	if targetID == 0 || sourceID == 0 {
		return
	}
	if a.pendingRelations == nil {
		a.pendingRelations = make(map[uint32][]pendingRelation)
	}
	list := a.pendingRelations[targetID]
	for _, pr := range list {
		if pr.sourceID == sourceID && pr.kind == kind {
			return
		}
	}
	a.pendingRelations[targetID] = append(list, pendingRelation{sourceID: sourceID, kind: kind})
}

// flushRelations applies associations whose source and target elements have
// both been built. Called after each element is stored on its record.
func (a *Adapter) flushRelations() {
	if len(a.pendingRelations) == 0 {
		return
	}
	for targetID, list := range a.pendingRelations {
		target, ok := a.resolveElement(targetID)
		if !ok {
			continue
		}
		kept := make([]pendingRelation, 0, len(list))
		for _, pr := range list {
			source := a.nodes[pr.sourceID]
			if source == nil || source.disposed {
				continue
			}
			if !source.element.Valid() {
				kept = append(kept, pr)
				continue
			}
			switch pr.kind {
			case "labelledBy":
				source.element.LabelledBy(target)
			case "describedBy":
				source.element.DescribedBy(target)
			case "activeDescendant":
				if source.activeDescendantID == targetID {
					source.element.ActiveDescendant(target)
				}
			}
		}
		if len(kept) == 0 {
			delete(a.pendingRelations, targetID)
		} else if len(kept) != len(list) {
			a.pendingRelations[targetID] = kept
		}
	}
}

func decodeActiveDescendantRef(v any) (uint32, error) {
	if _, isStr := v.(string); isStr {
		return 0, fmt.Errorf("activeDescendant expects a node reference, got string")
	}
	ids, err := decodeNodeRefList(v)
	if err != nil {
		return 0, fmt.Errorf("activeDescendant: %w", err)
	}
	if len(ids) != 1 {
		return 0, fmt.Errorf("activeDescendant expects a single node reference")
	}
	return ids[0], nil
}

// applyActiveDescendantID applies the desired aria-activedescendant target to
// a built element. A target that is not built yet is queued so flushRelations
// applies it once the target element exists; an unmounted or unknown target
// clears the active descendant.
func (a *Adapter) applyActiveDescendantID(rec *NodeRecord, targetID uint32) {
	if rec == nil || rec.disposed {
		return
	}
	a.clearPendingActiveDescendant(rec.ID)
	rec.activeDescendantID = targetID
	if targetID == 0 {
		if rec.element.Valid() {
			rec.element.ActiveDescendant(ui.Element{})
		}
		return
	}
	if target, ok := a.resolveElement(targetID); ok {
		if rec.element.Valid() {
			rec.element.ActiveDescendant(target)
		}
		return
	}
	if rec.element.Valid() {
		rec.element.ActiveDescendant(ui.Element{})
	}
	a.queueActiveDescendant(targetID, rec.ID)
}

func (a *Adapter) queueActiveDescendant(targetID, sourceID uint32) {
	if targetID == 0 || sourceID == 0 {
		return
	}
	a.clearPendingActiveDescendant(sourceID)
	if a.pendingRelations == nil {
		a.pendingRelations = make(map[uint32][]pendingRelation)
	}
	a.pendingRelations[targetID] = append(a.pendingRelations[targetID], pendingRelation{sourceID: sourceID, kind: "activeDescendant"})
}

func (a *Adapter) clearPendingActiveDescendant(sourceID uint32) {
	if len(a.pendingRelations) == 0 {
		return
	}
	for targetID, list := range a.pendingRelations {
		kept := list[:0]
		for _, pr := range list {
			if pr.kind == "activeDescendant" && pr.sourceID == sourceID {
				continue
			}
			kept = append(kept, pr)
		}
		if len(kept) == 0 {
			delete(a.pendingRelations, targetID)
		} else if len(kept) != len(list) {
			a.pendingRelations[targetID] = kept
		}
	}
}

// clearActiveDescendantsTarget clears variant relations when targetID leaves
// the tree and drops queued relations that name it as target or source.
func (a *Adapter) clearActiveDescendantsTarget(targetID uint32) {
	if targetID == 0 {
		return
	}
	for _, rec := range a.nodes {
		if rec == nil || rec.ID == targetID {
			continue
		}
		if rec.activeDescendantID == targetID {
			rec.activeDescendantID = 0
			if rec.element.Valid() {
				rec.element.ActiveDescendant(ui.Element{})
			}
		}
	}
	if len(a.pendingRelations) == 0 {
		return
	}
	for tid, list := range a.pendingRelations {
		kept := list[:0]
		for _, pr := range list {
			if tid == targetID || pr.sourceID == targetID {
				continue
			}
			kept = append(kept, pr)
		}
		if len(kept) == 0 {
			delete(a.pendingRelations, tid)
		} else if len(kept) != len(list) {
			a.pendingRelations[tid] = kept
		}
	}
}

func decodeRangeSpec(v any) (minV, maxV, nowV float64, err error) {
	m, ok := v.(map[string]any)
	if !ok {
		return 0, 0, 0, fmt.Errorf("range expects an object { min, max, now }, got %T", v)
	}
	for key := range m {
		switch key {
		case "min", "max", "now":
		default:
			return 0, 0, 0, fmt.Errorf("range: unknown field %q", key)
		}
	}
	read := func(key string) (float64, error) {
		raw, ok := m[key]
		if !ok {
			return 0, fmt.Errorf("range.%s is required", key)
		}
		f, ok := propFloatAny(raw)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) {
			return 0, fmt.Errorf("range.%s expects a finite number, got %v", key, raw)
		}
		return f, nil
	}
	if minV, err = read("min"); err != nil {
		return 0, 0, 0, err
	}
	if maxV, err = read("max"); err != nil {
		return 0, 0, 0, err
	}
	if nowV, err = read("now"); err != nil {
		return 0, 0, 0, err
	}
	if minV > maxV {
		return 0, 0, 0, fmt.Errorf("range.min (%v) must not exceed range.max (%v)", minV, maxV)
	}
	return minV, maxV, nowV, nil
}

// decodeNodeRefList accepts a positive node handle ID, a NodeHandle ({id}), a
// RefObject ({current: ...}), or an array of those (JS JSON shapes).
func decodeNodeRefList(v any) ([]uint32, error) {
	if v == nil {
		return nil, nil
	}
	if arr, ok := v.([]any); ok {
		out := make([]uint32, 0, len(arr))
		for i, item := range arr {
			ids, err := decodeNodeRefList(item)
			if err != nil {
				return nil, fmt.Errorf("[%d]: %w", i, err)
			}
			out = append(out, ids...)
		}
		return out, nil
	}
	if m, ok := v.(map[string]any); ok {
		if raw, has := m["current"]; has && raw == nil {
			return nil, nil
		}
	}
	id, err := decodeNodeRefID(v)
	if err != nil {
		return nil, err
	}
	return []uint32{id}, nil
}

func decodeNodeRefID(v any) (uint32, error) {
	switch x := v.(type) {
	case map[string]any:
		if raw, ok := x["current"]; ok {
			if raw == nil {
				return 0, nil
			}
			return decodeNodeRefID(raw)
		}
		if raw, ok := x["id"]; ok {
			return decodeNodeRefID(raw)
		}
		return 0, fmt.Errorf("expected a node handle/ref, got object")
	default:
		id, err := toHandle(v)
		if err != nil {
			return 0, fmt.Errorf("expected a node handle/ref, got %T", v)
		}
		if id == 0 {
			return 0, fmt.Errorf("node handle 0 is invalid")
		}
		return id, nil
	}
}
