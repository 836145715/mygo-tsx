package visualaccept

import (
	"fmt"
	"strings"
)

// GateResult is one self-consistency or evidence-presence gate.
type GateResult struct {
	Name   string `json:"name"`
	Pass   bool   `json:"pass"`
	Detail string `json:"detail,omitempty"`
}

// MotionFrameDelta records each frame's visual distance from the trigger frame
// and the settled end frame.
type MotionFrameDelta struct {
	Label         string  `json:"label"`
	VsStartDiff   float64 `json:"vsStartDiff"`
	VsStartMean   float64 `json:"vsStartMean"`
	VsEndDiff     float64 `json:"vsEndDiff"`
	VsEndMean     float64 `json:"vsEndMean"`
	Animating     bool    `json:"animating"`
	ChangedPixels int     `json:"changedPixelsVsStart"`
}

// MotionResult summarizes one 0/50/100/200/300ms/end motion sequence.
type MotionResult struct {
	Component string             `json:"component"`
	Theme     string             `json:"theme"`
	Prefix    string             `json:"prefix"`
	Animated  bool               `json:"animated"`
	Changed   bool               `json:"changed"`
	Settled   bool               `json:"settled"`
	Frames    []MotionFrameDelta `json:"frames"`
	Problems  []string           `json:"problems,omitempty"`
}

const (
	minMotionDiff = 0.0005
	// Subtle spring lifts (e.g. a 1-2px thumb size change) can move very few
	// pixels per frame; any deterministic non-zero mean delta counts as motion.
	minMotionMean = 1e-6
)

func distinctRatio(a, b Snapshot) (diffRatio, meanDiff float64, changed int) {
	m := ImageDiff(a.Image, b.Image)
	return m.DiffRatio, m.MeanDiff, m.ChangedPixels
}

// StateDistinctGate requires a variant state to be visually distinguishable
// from its base state (e.g. hover vs default, disabled vs default).
func StateDistinctGate(name string, base, variant Snapshot) GateResult {
	diffRatio, meanDiff, changed := distinctRatio(base, variant)
	pass := diffRatio > minMotionDiff || meanDiff > minMotionDiff
	detail := fmt.Sprintf("diffRatio=%.4f meanDiff=%.4f changedPixels=%d", diffRatio, meanDiff, changed)
	if !pass {
		// Allow tiny but real pixel changes (e.g. a thin focus ring).
		pass = changed >= 8
		if pass {
			detail += " (pixel-distinct)"
		}
	}
	return GateResult{Name: name, Pass: pass, Detail: detail}
}

// MotionGateOptions adjusts MotionGate for documented reference cases.
type MotionGateOptions struct {
	// AllowAnimatingEnd skips only the end-frame settled assertion. Use it
	// when the reference view itself keeps an independent continuous loop
	// mounted (for example Skeleton's native Keyframes Repeat:10, whose
	// reference meta reports Animating=true in every state) while the sampled
	// transition still has to animate and change. Intermediate-frame and
	// changed-vs-start validation remain enforced, and other components keep
	// the strict default.
	AllowAnimatingEnd bool
}

// MotionGate evaluates a complete motion frame sequence. When requireAnimated
// is true at least one intermediate frame must differ from both the trigger
// frame and the settled end frame; the end frame must also report !Animating
// unless AllowAnimatingEnd is set for a reference continuous-loop case.
func MotionGate(component, theme, prefix string, frames map[string]Snapshot, requireAnimated bool, opts ...MotionGateOptions) (GateResult, MotionResult) {
	var optsValue MotionGateOptions
	if len(opts) > 0 {
		optsValue = opts[0]
	}
	res := MotionResult{Component: component, Theme: theme, Prefix: prefix}
	var missing []string
	for _, tick := range MotionTicks {
		key := MotionState(prefix, tick.Label)
		if _, ok := frames[key]; !ok {
			missing = append(missing, key)
		}
	}
	gateName := fmt.Sprintf("motion:%s:%s:%s", component, theme, prefix)
	if len(missing) > 0 {
		res.Problems = append(res.Problems, "missing frames: "+strings.Join(missing, ", "))
		return GateResult{Name: gateName, Pass: false, Detail: res.Problems[0]}, res
	}
	start := frames[MotionState(prefix, MotionTicks[0].Label)]
	end := frames[MotionState(prefix, MotionTicks[len(MotionTicks)-1].Label)]
	var interAnimated bool
	for _, tick := range MotionTicks {
		key := MotionState(prefix, tick.Label)
		f := frames[key]
		vsStartD, vsStartM, changed := distinctRatio(start, f)
		vsEndD, vsEndM, _ := distinctRatio(end, f)
		res.Frames = append(res.Frames, MotionFrameDelta{
			Label: tick.Label, VsStartDiff: vsStartD, VsStartMean: vsStartM,
			VsEndDiff: vsEndD, VsEndMean: vsEndM, Animating: f.Meta.Animating,
			ChangedPixels: changed,
		})
		if tick.Label != "0ms" && tick.Label != "end" {
			fromStart := vsStartD > minMotionDiff || vsStartM > minMotionMean
			fromEnd := vsEndD > minMotionDiff || vsEndM > minMotionMean
			if fromStart && fromEnd {
				interAnimated = true
			}
		}
	}
	startD, startM, _ := distinctRatio(start, end)
	res.Changed = startD > minMotionDiff || startM > minMotionMean
	res.Animated = interAnimated
	res.Settled = !end.Meta.Animating
	if requireAnimated && !res.Animated {
		res.Problems = append(res.Problems, "no intermediate frame differs from both start and end")
	}
	if requireAnimated && !res.Changed {
		res.Problems = append(res.Problems, "end frame equals trigger frame")
	}
	if !res.Settled && !optsValue.AllowAnimatingEnd {
		res.Problems = append(res.Problems, "end frame still reports Animating=true")
	}
	gate := GateResult{Name: gateName, Pass: len(res.Problems) == 0}
	if !gate.Pass {
		gate.Detail = strings.Join(res.Problems, "; ")
	}
	return gate, res
}

// MissingGate reports missing required snapshots.
func MissingGate(name string, missing []string) GateResult {
	if len(missing) == 0 {
		return GateResult{Name: name, Pass: true}
	}
	return GateResult{Name: name, Pass: false, Detail: "missing: " + strings.Join(missing, ", ")}
}
