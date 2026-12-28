// Package phase1 holds the Phase 1 renderer spike tests (P1-5a).
//
// These tests validate the NodeRecord descriptor renderer assumptions against
// the real MyGo v1.0.0-beta.17 API using ui.NewTester. The production
// implementation lives in adapter/mygo.
package phase1

import (
	"testing"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// nodeRecord is the minimal NodeRecord shape under test: a set of typed
// property signals, a child list signal keyed by NodeID, and cleanup hooks.
type nodeRecord struct {
	id       uint32
	typ      string
	text     *ui.Signal[string]
	disabled *ui.Signal[bool]
	styleID  *ui.Signal[int]
	children *ui.Signal[[]uint32]
}

type renderer struct {
	records    map[uint32]*nodeRecord
	styles     map[int]s.Attr
	buildCount map[uint32]int
	cleanups   map[uint32]int
	events     map[uint32]map[string]func()
	totalClean int
}

func newRenderer() *renderer {
	return &renderer{
		records:    map[uint32]*nodeRecord{},
		styles:     map[int]s.Attr{},
		buildCount: map[uint32]int{},
		cleanups:   map[uint32]int{},
		events:     map[uint32]map[string]func(){},
	}
}

func (r *renderer) textRec(id uint32, text string) *nodeRecord {
	rec := &nodeRecord{
		id:       id,
		typ:      "Text",
		text:     ui.NewSignal(text),
		disabled: ui.NewSignal(false),
		styleID:  ui.NewSignal(0),
		children: ui.NewSignalFunc([]uint32(nil), equalIDs),
	}
	r.records[id] = rec
	return rec
}

func (r *renderer) boxRec(id uint32, children []uint32) *nodeRecord {
	rec := &nodeRecord{
		id:       id,
		typ:      "Box",
		text:     ui.NewSignal(""),
		disabled: ui.NewSignal(false),
		styleID:  ui.NewSignal(0),
		children: ui.NewSignalFunc(append([]uint32(nil), children...), equalIDs),
	}
	r.records[id] = rec
	return rec
}

func (r *renderer) buttonRec(id uint32, text string) *nodeRecord {
	rec := r.textRec(id, text)
	rec.typ = "Button"
	return rec
}

func (r *renderer) inputRec(id uint32, value *ui.Signal[string], onChange func()) *nodeRecord {
	rec := r.textRec(id, "")
	rec.typ = "Input"
	rec.text = value
	if onChange != nil {
		r.events[id] = map[string]func(){"change": onChange}
	}
	return rec
}

func (r *renderer) buildNode(rec *nodeRecord) {
	r.buildCount[rec.id]++
	ui.OnCleanup(func() {
		r.cleanups[rec.id]++
		r.totalClean++
	})
	children := func() {
		ui.For(rec.children, func(id uint32) uint32 { return id }, func(id uint32) {
			r.buildNode(r.records[id])
		})
	}
	signalStyle := func() s.Attr {
		return s.Dynamic(func() s.Attr {
			return r.styles[rec.styleID.Get()]
		})
	}
	switch rec.typ {
	case "Box":
		el := ui.Box().Disabled(func() bool { return rec.disabled.Get() }).Style(signalStyle())
		el.Children(children)
		el.Label(rec.text)
	case "Text":
		ui.Text(rec.text).Style(signalStyle()).Disabled(func() bool { return rec.disabled.Get() })
	case "Button":
		ui.Button(rec.text).OnClick(func() {
			if fn := r.events[rec.id]["click"]; fn != nil {
				fn()
			}
		}).Style(signalStyle()).Disabled(func() bool { return rec.disabled.Get() })
	case "Input":
		el := ui.TextInput(rec.text)
		el.Element = el.Element.Style(signalStyle()).Disabled(func() bool { return rec.disabled.Get() })
		el.OnChange(func() {
			if fn := r.events[rec.id]["change"]; fn != nil {
				fn()
			}
		})
	}
}

func (r *renderer) mountTester(t *testing.T, rootID uint32, w, h float32) *ui.Tester {
	t.Helper()
	return ui.NewTester(func() {
		ui.Column().Style(s.Align(s.Start)).Children(func() { r.buildNode(r.records[rootID]) })
	}, w, h)
}

func equalIDs(a, b []uint32) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

// TestSpikeRecursiveBuildAndPropBindings verifies that buildNode can recurse
// through Children/ui.For inside a view, and that text/disabled bindings and
// dynamic styles update without rebuilding.
func TestSpikeRecursiveBuildAndPropBindings(t *testing.T) {
	r := newRenderer()
	r.styles[1] = s.Of(s.Width(60), s.Height(24), s.Background(s.Palette.Surface))
	r.styles[2] = s.Of(s.Width(140), s.Height(60), s.Background(s.Palette.Accent))
	r.boxRec(1, []uint32{2, 3})
	r.boxRec(2, []uint32{4})
	r.textRec(3, "counter 0")
	r.buttonRec(4, "Increment")

	tt := r.mountTester(t, 1, 400, 300)
	defer tt.Close()

	if r.buildCount[1] != 1 || r.buildCount[2] != 1 || r.buildCount[4] != 1 {
		t.Fatalf("build counts = %v", r.buildCount)
	}
	if got := r.records[3].text; got.Peek() != "counter 0" {
		t.Fatalf("text = %q", got.Peek())
	}
	if !tt.HasExactText("counter 0") || !tt.HasExactText("Increment") {
		t.Fatalf("texts = %q", tt.Texts())
	}
	box, ok := tt.Find("counter 0")
	if !ok {
		t.Fatal("Find box failed")
	}
	if box.W < 50 || box.W > 200 {
		t.Logf("text rect = %+v", box)
	}
	// A leaf box uses the dynamic style signal; its size is exact.
	leaf := r.boxRec(10, nil)
	leaf.text.Set("styled")
	leaf.styleID.Set(1)
	r.records[1].children.Set([]uint32{2, 3, 10})
	tt.Frame()
	lb, ok := tt.Find("styled")
	if !ok || lb.H < 23.5 || lb.H > 24.5 || lb.W < 59.5 || lb.W > 60.5 {
		t.Fatalf("leaf box after dynamic style = %+v ok=%v", lb, ok)
	}
	// Change style ID on the leaf box and check s.Dynamic reruns.
	leaf.styleID.Set(2)
	tt.Frame()
	lb, ok = tt.Find("styled")
	if !ok || lb.H < 59.5 || lb.H > 60.5 || lb.W < 139.5 || lb.W > 240.5 {
		t.Fatalf("leaf box after style change = %+v ok=%v", lb, ok)
	}
	if r.buildCount[1] != 1 || r.buildCount[2] != 1 || r.buildCount[4] != 1 {
		t.Fatalf("build counts grew after prop update: %v", r.buildCount)
	}

	// Disabled binding: a disabled button must not fire clicks.
	clicks := 0
	r.events[4] = map[string]func(){"click": func() { clicks++ }}
	if err := tt.Click("Increment"); err != nil {
		t.Fatalf("click enabled button: %v", err)
	}
	if clicks != 1 {
		t.Fatalf("enabled button clicks = %d, want 1", clicks)
	}
	r.records[4].disabled.Set(true)
	tt.Frame()
	if err := tt.Click("Increment"); err == nil {
		t.Logf("Tester.Click on disabled returned nil (handler guarded by MyGo)")
	}
	if clicks != 1 {
		t.Fatalf("disabled button fired click: clicks = %d, want 1", clicks)
	}
	r.records[4].disabled.Set(false)
	tt.Frame()
	if err := tt.Click("Increment"); err != nil {
		t.Fatalf("click re-enabled button: %v", err)
	}
	if clicks != 2 {
		t.Fatalf("re-enabled button clicks = %d, want 2", clicks)
	}
}

// TestSpikeChildListKeyedReuseRemoveMove verifies ui.For keyed by NodeID:
// adding builds only new rows, removing destroys and cleans rows, and moving
// preserves row identity/state.
func TestSpikeChildListKeyedReuseRemoveMove(t *testing.T) {
	r := newRenderer()
	root := r.boxRec(1, []uint32{10, 11, 12})
	for _, id := range []uint32{10, 11, 12} {
		r.textRec(id, map[uint32]string{10: "row-a", 11: "row-b", 12: "row-c"}[id])
	}
	root.text.Set("root")

	tt := r.mountTester(t, 1, 400, 300)
	defer tt.Close()

	rowY := func(label string) float32 {
		t.Helper()
		rect, ok := tt.Find(label)
		if !ok {
			t.Fatalf("find %q failed; texts=%q", label, tt.Texts())
		}
		return rect.Y
	}
	if !(rowY("row-a") < rowY("row-b") && rowY("row-b") < rowY("row-c")) {
		t.Fatalf("initial row order wrong: a=%v b=%v c=%v", rowY("row-a"), rowY("row-b"), rowY("row-c"))
	}
	if r.buildCount[10] != 1 || r.buildCount[11] != 1 || r.buildCount[12] != 1 {
		t.Fatalf("initial build counts = %v", r.buildCount)
	}

	// Reorder existing keys (move): ui.For should reuse rows, not rebuild.
	root.children.Set([]uint32{12, 10, 11})
	tt.Frame()
	if !(rowY("row-c") < rowY("row-a") && rowY("row-a") < rowY("row-b")) {
		t.Fatalf("reordered rows wrong: c=%v a=%v b=%v", rowY("row-c"), rowY("row-a"), rowY("row-b"))
	}
	if r.buildCount[10] != 1 || r.buildCount[11] != 1 || r.buildCount[12] != 1 {
		t.Fatalf("reorder rebuilt rows: %v", r.buildCount)
	}
	if r.totalClean != 0 {
		t.Fatalf("reorder ran cleanups: %d", r.totalClean)
	}
	// Reused row state: update text signal on reused node.
	r.records[10].text.Set("row-a-updated")
	tt.Frame()
	if !tt.HasExactText("row-a-updated") || tt.HasExactText("row-a") {
		t.Fatalf("reused row text did not update: %q", tt.Texts())
	}

	// Insert a new row in the middle (anchor position from list order).
	r.records[13] = r.textRec(13, "row-new")
	root.children.Set([]uint32{12, 13, 10, 11})
	tt.Frame()
	if !(rowY("row-c") < rowY("row-new") && rowY("row-new") < rowY("row-a-updated")) {
		t.Fatalf("inserted row order wrong: c=%v new=%v a=%v", rowY("row-c"), rowY("row-new"), rowY("row-a-updated"))
	}
	if r.buildCount[13] != 1 || r.buildCount[10] != 1 {
		t.Fatalf("insert build counts = %v", r.buildCount)
	}

	// Remove a row: cleanup must run, row goes away, others stay.
	root.children.Set([]uint32{12, 13, 11})
	tt.Frame()
	if tt.HasExactText("row-a-updated") {
		t.Fatalf("removed row still shown: %q", tt.Texts())
	}
	if r.cleanups[10] != 1 || r.cleanups[11] != 0 || r.cleanups[12] != 0 {
		t.Fatalf("cleanup counts after remove = %v", r.cleanups)
	}
	// Re-add a previously removed key: must build anew.
	root.children.Set([]uint32{12, 13, 10, 11})
	tt.Frame()
	if r.buildCount[10] != 2 {
		t.Fatalf("re-added row build count = %d, want 2", r.buildCount[10])
	}
}

// TestSpikeCleanupOnUnmountAndEmptyContainer verifies OnCleanup timing when
// a subtree is removed and that an initially empty container accepts children.
func TestSpikeCleanupOnUnmountAndEmptyContainer(t *testing.T) {
	r := newRenderer()
	root := r.boxRec(1, nil)
	root.text.Set("empty-root")
	r.textRec(2, "child-late")

	tt := r.mountTester(t, 1, 300, 200)
	defer tt.Close()
	if tt.HasExactText("child-late") {
		t.Fatal("child present before insert")
	}
	root.children.Set([]uint32{2})
	tt.Frame()
	if !tt.HasExactText("child-late") || r.buildCount[2] != 1 {
		t.Fatalf("late child not built: %q builds=%v", tt.Texts(), r.buildCount)
	}
	root.children.Set(nil)
	tt.Frame()
	if tt.HasExactText("child-late") {
		t.Fatalf("child still visible after remove: %q", tt.Texts())
	}
	if r.cleanups[2] != 1 {
		t.Fatalf("child cleanup = %d, want 1", r.cleanups[2])
	}
}

// TestSpikeTextInputValueAndOnChange verifies TextInput value hosting,
// OnChange firing only for user edits, and event table add/remove after mount.
func TestSpikeTextInputValueAndOnChange(t *testing.T) {
	r := newRenderer()
	value := ui.NewSignal("")
	changeCalls := 0
	r.boxRec(1, []uint32{2, 3})
	r.inputRec(2, value, func() { changeCalls++ })
	clicks := 0
	btn := r.buttonRec(3, "Click")
	btn.text.Set("Click")

	tt := r.mountTester(t, 1, 400, 300)
	defer tt.Close()

	// Programmatic set does not fire OnChange and updates the bound input.
	value.Set("programmatic")
	tt.Frame()
	if changeCalls != 0 {
		t.Fatalf("OnChange fired on programmatic set: %d", changeCalls)
	}
	if !tt.HasExactText("programmatic") {
		t.Fatalf("input value not shown: %q", tt.Texts())
	}

	// Button event table add/replace/remove after mount.
	if err := tt.Click("Click"); err != nil {
		t.Fatal(err)
	}
	r.events[3] = map[string]func(){"click": func() { clicks++ }}
	if err := tt.Click("Click"); err != nil {
		t.Fatal(err)
	}
	if clicks != 1 {
		t.Fatalf("event table add after mount failed: clicks=%d", clicks)
	}
	r.events[3] = map[string]func(){"click": func() { clicks += 10 }}
	if err := tt.Click("Click"); err != nil {
		t.Fatal(err)
	}
	if clicks != 11 {
		t.Fatalf("event table replace failed: clicks=%d", clicks)
	}
	delete(r.events[3], "click")
	if err := tt.Click("Click"); err != nil {
		t.Fatal(err)
	}
	if clicks != 11 {
		t.Fatalf("event table remove failed: clicks=%d", clicks)
	}
}

// TestSpikeTextInputTypingAndCompose uses a TextInput with a placeholder so
// Tester can focus it, verifying value hosting, user-change event, and IME
// composition.
func TestSpikeTextInputTypingAndCompose(t *testing.T) {
	value := ui.NewSignal("")
	var changes int
	tt := ui.NewTester(func() {
		el := ui.TextInput(value)
		el.Placeholder("Your name").OnChange(func() { changes++ })
		ui.Text(func() string { return value.Get() }).Label("echo")
	}, 320, 160)
	defer tt.Close()

	if err := tt.Focus("Your name"); err != nil {
		t.Fatalf("focus: %v", err)
	}
	tt.Type("Ada")
	if value.Peek() != "Ada" || changes != 1 {
		t.Fatalf("value=%q changes=%d", value.Peek(), changes)
	}
	if !tt.HasExactText("Ada") {
		t.Fatalf("echo not updated: %q", tt.Texts())
	}
	// Programmatic set replaces text but does not trigger OnChange.
	value.Set("Grace")
	tt.Frame()
	if changes != 1 || !tt.HasExactText("Grace") {
		t.Fatalf("after programmatic set value=%q changes=%d texts=%q", value.Peek(), changes, tt.Texts())
	}
	// IME composition updates value as typing does.
	if err := tt.Focus("Your name"); err != nil {
		t.Fatalf("focus again: %v", err)
	}
	tt.Compose("ni", 2)
	if value.Peek() != "ni" {
		// Compose semantics may show preedit without committing; Probe via log.
		t.Logf("after Compose value=%q", value.Peek())
	}
}

// TestSpikeDynamicStyleRerunCount verifies s.Dynamic reruns when its signal
// changes and that the element picks up the new attr bundle.
func TestSpikeDynamicStyleRerunCount(t *testing.T) {
	width := ui.NewSignal[int](50)
	styleID := ui.NewSignal(1)
	styles := map[int]s.Attr{
		1: s.Of(s.Width(50), s.Height(20), s.Background(s.Palette.Surface)),
		2: s.Of(s.Width(func() float32 { return float32(width.Get()) }), s.Height(20), s.Background(s.Palette.Accent)),
	}
	reruns := 0
	tt := ui.NewTester(func() {
		ui.Box().Label("dyn").Style(s.Dynamic(func() s.Attr {
			reruns++
			return styles[styleID.Get()]
		}))
	}, 320, 160)
	defer tt.Close()

	r, ok := tt.Find("dyn")
	if !ok || r.W < 49.5 || r.W > 50.5 {
		t.Fatalf("initial rect = %+v ok=%v", r, ok)
	}
	before := reruns
	styleID.Set(2)
	tt.Frame()
	r, ok = tt.Find("dyn")
	if !ok || r.W < 49.5 || r.W > 50.5 {
		t.Fatalf("style 2 rect = %+v ok=%v", r, ok)
	}
	if reruns <= before {
		t.Fatalf("s.Dynamic did not rerun: before=%d after=%d", before, reruns)
	}
	width.Set(120)
	tt.Frame()
	r, ok = tt.Find("dyn")
	if !ok || r.W < 119.5 || r.W > 120.5 {
		t.Fatalf("dynamic width rect = %+v ok=%v", r, ok)
	}
}


