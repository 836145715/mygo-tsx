// Package visualaccept provides the shared headless state/motion comparison
// harness for strict component acceptance against mygoui v0.6.0 reference
// snapshots. It captures PNG frames plus accessibility/text metadata, loads
// reference evidence from an external baseline directory, computes image/text/
// ARIA metrics, writes side-by-side comparison images and gates missing or
// indistinguishable states.
package visualaccept

import (
	"image"
	"time"

	"github.com/egoist/mygo/ui"
)

// Schema identifies the on-disk snapshot metadata format.
const Schema = "mygotsx.visualaccept.v1"

// Motion ticks required by the acceptance protocol: 0/50/100/200/300ms plus
// the settled end frame at 1200ms (long enough for MyGo spring presets such as
// Snappy to finish). The end frame must also report Animating=false.
var MotionTicks = []FrameTick{
	{Label: "0ms", After: 0},
	{Label: "50ms", After: 50 * time.Millisecond},
	{Label: "100ms", After: 100 * time.Millisecond},
	{Label: "200ms", After: 200 * time.Millisecond},
	{Label: "300ms", After: 300 * time.Millisecond},
	{Label: "end", After: 1200 * time.Millisecond},
}

// FrameTick is one deterministic Tester clock sample after a motion trigger.
type FrameTick struct {
	Label string
	After time.Duration
}

// Access is the serialized subset of ui.AccessInfo used for ARIA comparison.
type Access struct {
	Role      string     `json:"role"`
	Name      string     `json:"name"`
	Value     string     `json:"value,omitempty"`
	Desc      string     `json:"desc,omitempty"`
	Bounds    [4]float32 `json:"bounds"`
	Checked   bool       `json:"checked,omitempty"`
	Mixed     bool       `json:"mixed,omitempty"`
	Expanded  bool       `json:"expanded,omitempty"`
	Selected  bool       `json:"selected,omitempty"`
	Disabled  bool       `json:"disabled,omitempty"`
	Invalid   bool       `json:"invalid,omitempty"`
	Focused   bool       `json:"focused,omitempty"`
	Focusable bool       `json:"focusable,omitempty"`
	Offscreen bool       `json:"offscreen,omitempty"`
	Min       float64    `json:"min,omitempty"`
	Max       float64    `json:"max,omitempty"`
	Now       float64    `json:"now,omitempty"`
	Step      float64    `json:"step,omitempty"`
	Vertical  bool       `json:"vertical,omitempty"`
}

// Meta is the snapshot sidecar JSON stored next to each PNG.
type Meta struct {
	Schema    string   `json:"schema"`
	Component string   `json:"component"`
	Theme     string   `json:"theme"`
	State     string   `json:"state"`
	File      string   `json:"file"`
	Width     int      `json:"width"`
	Height    int      `json:"height"`
	Animating bool     `json:"animating,omitempty"`
	Texts     []string `json:"texts"`
	Access    []Access `json:"access"`
}

// Snapshot is one captured frame and its metadata.
type Snapshot struct {
	Meta  Meta
	Image *image.RGBA
}

// MotionState builds the canonical state name for a motion frame.
func MotionState(prefix, label string) string {
	return prefix + "-" + label
}

// AccessFromTester converts the current headless accessibility tree.
func AccessFromTester(tt *ui.Tester) []Access {
	all := tt.AccessAll()
	out := make([]Access, 0, len(all))
	for _, a := range all {
		b := a.Bounds
		out = append(out, Access{
			Role:      roleString(a.Role),
			Name:      a.Name,
			Value:     a.Value,
			Desc:      a.Description,
			Bounds:    [4]float32{b.X, b.Y, b.W, b.H},
			Checked:   a.Checked,
			Mixed:     a.Mixed,
			Expanded:  a.Expanded,
			Selected:  a.Selected,
			Disabled:  a.Disabled,
			Invalid:   a.Invalid,
			Focused:   a.Focused,
			Focusable: a.Focusable,
			Offscreen: a.Offscreen,
			Min:       a.Min,
			Max:       a.Max,
			Now:       a.Now,
			Step:      a.Step,
			Vertical:  a.Vertical,
		})
	}
	return out
}
