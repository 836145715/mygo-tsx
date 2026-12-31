package mygo

import (
	"fmt"
	"math"
)

const defaultTextAreaMinLines = 3

// parseTextAreaLines resolves the generic multiline line-growth props:
//   - rows only (n): fixed n lines -> TextArea.Lines(n, n) (backward compatible)
//   - maxRows only (max): auto-grow from the native 3-line minimum -> Lines(3, max)
//   - rows (min) + maxRows (max): auto-grow from min to max -> Lines(min, max)
//   - neither: ok=false -> MyGo default line behavior (lines(0,0))
//
// maxRows must be >= min; both values are positive integers.
func parseTextAreaLines(props map[string]any) (minLines, maxLines int, ok bool, err error) {
	hasRows := false
	rowsVal := 0
	if raw, exists := props["rows"]; exists {
		f, valid := propFloatAny(raw)
		if !valid || f < 1 || f != math.Trunc(f) {
			return 0, 0, false, fmt.Errorf("rows: expected positive integer, got %v", raw)
		}
		rowsVal = int(f)
		hasRows = true
	}
	hasMax := false
	maxVal := 0
	if raw, exists := props["maxRows"]; exists {
		f, valid := propFloatAny(raw)
		if !valid || f < 1 || f != math.Trunc(f) {
			return 0, 0, false, fmt.Errorf("maxRows: expected positive integer, got %v", raw)
		}
		maxVal = int(f)
		hasMax = true
	}
	if hasMax {
		min := defaultTextAreaMinLines
		if hasRows {
			min = rowsVal
		}
		if maxVal < min {
			return 0, 0, false, fmt.Errorf("maxRows (%d) must be >= rows (%d)", maxVal, min)
		}
		return min, maxVal, true, nil
	}
	if hasRows {
		return rowsVal, rowsVal, true, nil
	}
	return 0, 0, false, nil
}

// recomputeInputLines applies the current rows/maxRows props to a built
// TextArea (dynamic prop updates and resets included).
func (a *Adapter) recomputeInputLines(rec *NodeRecord) {
	if rec == nil || rec.inputSetLines == nil {
		return
	}
	min, max, ok, err := parseTextAreaLines(rec.props)
	if err != nil || !ok {
		rec.inputSetLines(0, 0)
		return
	}
	rec.inputSetLines(min, max)
}
