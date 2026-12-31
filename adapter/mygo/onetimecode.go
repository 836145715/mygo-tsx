package mygo

import (
	"fmt"
	"strings"
	"unicode"

	"github.com/egoist/mygo/ui"
)

// oneTimeCodeSize is the comparable layout configuration watched by a
// OneTimeCodeInput node. groupsKey empty uses length.
type oneTimeCodeSize struct {
	length    int
	groupsKey string
}

func parseOneTimeCodeLength(v any) (int, bool) {
	f, ok := propFloatAny(v)
	if !ok || f < 1 || f != float64(int(f)) {
		return 0, false
	}
	return int(f), true
}

// parseOneTimeCodeGroups accepts a JSON-decoded array of positive integers.
// An empty array means no grouping (length applies).
func parseOneTimeCodeGroups(v any) ([]int, bool) {
	if v == nil {
		return nil, false
	}
	var items []any
	switch x := v.(type) {
	case []any:
		items = x
	case []int:
		out := make([]int, 0, len(x))
		for _, n := range x {
			if n < 1 {
				return nil, false
			}
			out = append(out, n)
		}
		return out, true
	default:
		return nil, false
	}
	out := make([]int, 0, len(items))
	for _, item := range items {
		f, ok := propFloatAny(item)
		if !ok || f < 1 || f != float64(int(f)) {
			return nil, false
		}
		out = append(out, int(f))
	}
	return out, true
}

func oneTimeCodeSizeKey(groups []int) string {
	if len(groups) == 0 {
		return ""
	}
	parts := make([]string, len(groups))
	for i, n := range groups {
		parts[i] = fmt.Sprintf("%d", n)
	}
	return strings.Join(parts, ",")
}

func oneTimeCodeSizeFromValues(lengthVal, groupsVal any) oneTimeCodeSize {
	state := oneTimeCodeSize{length: 6}
	if lengthVal != nil {
		if n, ok := parseOneTimeCodeLength(lengthVal); ok {
			state.length = n
		}
	}
	if groupsVal != nil {
		if g, ok := parseOneTimeCodeGroups(groupsVal); ok && len(g) > 0 {
			state.groupsKey = oneTimeCodeSizeKey(g)
		}
	}
	return state
}

func (a *Adapter) oneTimeCodeSizeState(rec *NodeRecord) oneTimeCodeSize {
	return oneTimeCodeSizeFromValues(
		a.propSignal(rec, "length").Peek(),
		a.propSignal(rec, "groups").Peek(),
	)
}

func (a *Adapter) applyOneTimeCodeSize(rec *NodeRecord, code *ui.OneTimeCodeElement) {
	if code == nil {
		return
	}
	if v := a.propSignal(rec, "groups").Peek(); v != nil {
		if g, ok := parseOneTimeCodeGroups(v); ok && len(g) > 0 {
			code.Groups(g...)
			return
		}
	}
	length := 6
	if v := a.propSignal(rec, "length").Peek(); v != nil {
		if n, ok := parseOneTimeCodeLength(v); ok {
			length = n
		}
	}
	code.Length(length)
}

func oneTimeCodeDigits(r rune) (rune, bool) { return r, r >= '0' && r <= '9' }

func oneTimeCodeAlpha(r rune) (rune, bool) {
	return r, (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z')
}

func oneTimeCodeAlphaNumeric(r rune) (rune, bool) {
	return r, (r >= '0' && r <= '9') || (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z')
}

func oneTimeCodeNone(r rune) (rune, bool) { return r, !unicode.IsSpace(r) }

func oneTimeCodeAcceptSet(chars string) func(rune) (rune, bool) {
	return func(r rune) (rune, bool) { return r, strings.ContainsRune(chars, r) }
}

// oneTimeCodeValidationKeyFromValues derives the effective input filter.
// Precedence: accept > validation > alphanumeric > numeric default.
func oneTimeCodeValidationKeyFromValues(acceptVal, validationVal, alnumVal any) string {
	if acceptVal != nil {
		if s, ok := acceptVal.(string); ok {
			return "accept:" + s
		}
	}
	if validationVal != nil {
		if s, ok := validationVal.(string); ok {
			switch s {
			case "numeric", "alpha", "alphanumeric", "none":
				return "mode:" + s
			}
		}
	}
	if propBoolAny(alnumVal) {
		return "mode:alphanumeric"
	}
	return "mode:numeric"
}

func (a *Adapter) oneTimeCodeValidationKey(rec *NodeRecord) string {
	return oneTimeCodeValidationKeyFromValues(
		a.propSignal(rec, "accept").Peek(),
		a.propSignal(rec, "validation").Peek(),
		a.propSignal(rec, "alphanumeric").Peek(),
	)
}

func applyOneTimeCodeValidation(code *ui.OneTimeCodeElement, key string) {
	if code == nil {
		return
	}
	switch {
	case key == "mode:numeric":
		// Keep MyGo's default digit filter and numeric keyboard when initially
		// numeric; explicit Accept is only needed when switching back
		// dynamically (keyboard stays default on that transition).
		code.Accept(oneTimeCodeDigits)
	case key == "mode:alpha":
		code.Accept(oneTimeCodeAlpha)
	case key == "mode:alphanumeric":
		code.Alphanumeric()
	case key == "mode:none":
		code.Accept(oneTimeCodeNone)
	case strings.HasPrefix(key, "accept:"):
		code.Accept(oneTimeCodeAcceptSet(strings.TrimPrefix(key, "accept:")))
	}
}

// buildOneTimeCodeInputNode maps the core OneTimeCodeInput host node to
// MyGo's native ui.OneTimeCodeInput: one RoleTextField editor with box
// drawing, native focus/keyboard/paste/IME, autofill and accessibility value.
func (a *Adapter) buildOneTimeCodeInputNode(rec *NodeRecord) ui.Element {
	code := ui.OneTimeCodeInput(rec.value())
	rec.oneTimeCode = code

	a.applyOneTimeCodeSize(rec, code)
	validationKey := a.oneTimeCodeValidationKey(rec)
	if validationKey != "mode:numeric" {
		applyOneTimeCodeValidation(code, validationKey)
	}

	maskSig := a.propSignal(rec, "masked")
	code.Masked(func() bool { return propBoolAny(maskSig.Get()) })

	rec.lastSelected = rec.value().Peek()
	watchNative(rec, a.gen.Load, rec.value(), &rec.lastSelected, func(v string, seq uint64) {
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type":      "change",
			"target":    rec.ID,
			"value":     v,
			"nativeSeq": seq,
		})
	})

	code.OnComplete(func(v string) {
		a.dispatchEvent(rec, nativeEventComplete, map[string]any{
			"type":   "complete",
			"target": rec.ID,
			"value":  v,
		})
	})
	code.OnSubmit(func() {
		a.dispatchEvent(rec, nativeEventSubmit, map[string]any{
			"type":   "submit",
			"target": rec.ID,
			"value":  rec.value().Peek(),
		})
	})
	el := code.Element

	// Dynamic length/groups/validation/masked updates. Prop signals exist even
	// when omitted now so a later reactive prop can update the same element.
	lengthSig := a.propSignal(rec, "length")
	groupsSig := a.propSignal(rec, "groups")
	state := a.oneTimeCodeSizeState(rec)
	ui.Watch(func() oneTimeCodeSize {
		return oneTimeCodeSizeFromValues(lengthSig.Get(), groupsSig.Get())
	}, func(next, _ oneTimeCodeSize) {
		if rec.Gen != a.gen.Load() || rec.disposed {
			return
		}
		if next == state {
			return
		}
		state = next
		a.applyOneTimeCodeSize(rec, rec.oneTimeCode)
	})

	acceptSig := a.propSignal(rec, "accept")
	validationSig := a.propSignal(rec, "validation")
	alnumSig := a.propSignal(rec, "alphanumeric")
	ui.Watch(func() string {
		return oneTimeCodeValidationKeyFromValues(acceptSig.Get(), validationSig.Get(), alnumSig.Get())
	}, func(next, _ string) {
		if rec.Gen != a.gen.Load() || rec.disposed {
			return
		}
		if next == validationKey {
			return
		}
		validationKey = next
		applyOneTimeCodeValidation(rec.oneTimeCode, validationKey)
	})

	return a.common(rec, el)
}
