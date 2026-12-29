package main

import (
	"context"
	"fmt"
	"os"
	"runtime"
	"runtime/pprof"
	"sort"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// Opt-in Gallery performance/memory measurements. Run with:
//
//	MYGO_TSX_GALLERY_METRICS=1 CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestGalleryMetrics -count=1 -v -timeout 300s
//
// Optional heap attribution:
//
//	MYGO_TSX_GALLERY_PPROF=<temp file> ... (writes an inuse_space heap profile at the largest N)
//
// Default `go test ./...` skips these immediately.

func requireGalleryMetrics(t *testing.T) {
	t.Helper()
	if os.Getenv("MYGO_TSX_GALLERY_METRICS") != "1" {
		t.Skip("set MYGO_TSX_GALLERY_METRICS=1 to run gallery memory/latency/page measurements")
	}
}

const (
	galleryThemeLight = "theme: light / accent: Violet / reduce-motion: off"
	galleryButtonSum  = "Style a single action and respond to activation with OnClick."
	galleryInputSum   = "Edit a single line of text using a native editor."
)

func galleryHeapBytes() uint64 {
	runtime.GC()
	runtime.GC()
	var m runtime.MemStats
	runtime.ReadMemStats(&m)
	return m.HeapAlloc
}

func galleryEmptyTesterHeap(t *testing.T) uint64 {
	t.Helper()
	for i := 0; i < 2; i++ {
		tt := ui.NewTester(func() {
			ui.Column().Children(func() {
				ui.Text("warmup baseline text")
				ui.Button("warmup button")
			})
		}, 1200, 700)
		tt.Frame()
		if i == 1 {
			h := galleryHeapBytes()
			tt.Close()
			runtime.GC()
			return h
		}
		tt.Close()
		runtime.GC()
	}
	return 0
}

func galleryReady(tt *ui.Tester) bool {
	return tt.HasExactText(galleryThemeLight) && tt.HasExactText(galleryButtonSum)
}

func loadGalleryInstance(t *testing.T, eng *mygotsx.Engine, src mygotsx.ModuleSource, idx int) *mygotsx.Instance {
	t.Helper()
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: fmt.Sprintf("gallery-metrics-%d", idx)})
	if err != nil {
		t.Fatalf("load gallery %d: %v", idx, err)
	}
	return ins
}

func waitGalleryReady(t *testing.T, tt *ui.Tester, ins []*mygotsx.Instance) {
	t.Helper()
	deadline := time.Now().Add(10 * time.Second)
	for {
		tt.Frame()
		if galleryReady(tt) {
			for _, in := range ins {
				if err := in.Err(); err != nil {
					t.Fatalf("gallery instance error: %v", err)
				}
			}
			return
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for gallery render; texts=%q", tt.Texts())
		}
		time.Sleep(2 * time.Millisecond)
	}
}

func measureGalleryInstancesHeap(t *testing.T, src mygotsx.ModuleSource, n int, profilePath string) uint64 {
	t.Helper()
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	instances := make([]*mygotsx.Instance, 0, n)
	for i := 0; i < n; i++ {
		instances = append(instances, loadGalleryInstance(t, eng, src, i))
	}
	tt := ui.NewTester(func() {
		ui.Row().Children(func() {
			for _, ins := range instances {
				ins.Render()
			}
		})
	}, 1200, 700)
	waitGalleryReady(t, tt, instances)
	st := instances[0].Stats()
	t.Logf("N=%d first instance stats: Nodes=%d Styles=%d Callbacks=%d Batches=%d AppliedOps=%d PendingOps=%d",
		n, st.Nodes, st.Styles, st.Callbacks, st.Batches, st.AppliedOps, st.PendingOps)
	h := galleryHeapBytes()
	if profilePath != "" {
		if f, err := os.Create(profilePath); err == nil {
			if err := pprof.Lookup("heap").WriteTo(f, 0); err != nil {
				t.Logf("heap profile error: %v", err)
			}
			f.Close()
			t.Logf("wrote heap profile (inuse_space) to %s", profilePath)
		} else {
			t.Logf("cannot create heap profile %s: %v", profilePath, err)
		}
	}
	for _, ins := range instances {
		if err := ins.Close(); err != nil {
			t.Fatalf("close: %v", err)
		}
	}
	tt.Frame()
	for _, ins := range instances {
		select {
		case <-ins.Done():
		case <-time.After(3 * time.Second):
			t.Fatalf("Done timeout")
		}
	}
	tt.Close()
	runtime.GC()
	return h
}

// TestGalleryMetricsMemoryBreakdown attributes the marginal Session memory
// into the JS Session tree (load without rendering), adapter/session state
// after UI application (Tester closed) and the headless MyGo UI tree itself.
func TestGalleryMetricsMemoryBreakdown(t *testing.T) {
	requireGalleryMetrics(t)
	uiPath := buildGalleryUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	base := galleryEmptyTesterHeap(t)
	run := func(mode string, n int) int64 {
		eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
		instances := make([]*mygotsx.Instance, 0, n)
		for i := 0; i < n; i++ {
			instances = append(instances, loadGalleryInstance(t, eng, src, i))
		}
		var tt *ui.Tester
		if mode != "no-ui" {
			tt = ui.NewTester(func() {
				ui.Row().Children(func() {
					for _, ins := range instances {
						ins.Render()
					}
				})
			}, 1200, 700)
			deadline := time.Now().Add(10 * time.Second)
			for !galleryReady(tt) {
				tt.Frame()
				for _, ins := range instances {
					if err := ins.Err(); err != nil {
						t.Fatalf("%s: %v", mode, err)
					}
				}
				if time.Now().After(deadline) {
					t.Fatalf("%s: timed out waiting for render", mode)
				}
			}
			if mode == "no-tester-tree" {
				tt.Close()
				tt = nil
			}
		}
		h := galleryHeapBytes()
		if tt != nil {
			tt.Close()
		}
		for _, ins := range instances {
			_ = ins.Close()
		}
		instances = nil
		runtime.GC()
		return int64(h) - int64(base)
	}
	for _, mode := range []string{"no-ui", "full", "no-tester-tree"} {
		h1 := run(mode, 1)
		h4 := run(mode, 4)
		marginal := float64(h4-h1) / 3
		t.Logf("breakdown %-15s N=1 delta %d B (%.2f MiB), N=4 delta %d B, marginal %.0f B (%.2f MiB)",
			mode, h1, float64(h1)/(1024*1024), h4, marginal, marginal/(1024*1024))
	}
}

func TestGalleryMetricsMemory(t *testing.T) {
	requireGalleryMetrics(t)
	uiPath := buildGalleryUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	base := galleryEmptyTesterHeap(t)
	t.Logf("baseline empty Tester heap = %d bytes (%.1f KiB)", base, float64(base)/1024)
	profilePath := os.Getenv("MYGO_TSX_GALLERY_PPROF")
	ns := []int{1, 2, 4}
	delta := map[int]int64{}
	for _, n := range ns {
		p := ""
		if n == ns[len(ns)-1] {
			p = profilePath
		}
		h := measureGalleryInstancesHeap(t, src, n, p)
		delta[n] = int64(h) - int64(base)
		t.Logf("gallery N=%d: live heap %d, delta over empty Tester %d bytes (%.1f KiB / %.2f MiB)",
			n, h, delta[n], float64(delta[n])/1024, float64(delta[n])/(1024*1024))
	}
	maxN, minN := ns[len(ns)-1], ns[0]
	marginal := float64(delta[maxN]-delta[minN]) / float64(maxN-minN)
	fixed := float64(delta[minN]) - marginal
	t.Logf("gallery summary: marginal %.0f bytes/instance (%.2f MiB), fixed %.0f bytes (%.2f MiB), NFR-P4 target 2 MiB/instance -> %s",
		marginal, marginal/(1024*1024), fixed, fixed/(1024*1024),
		map[bool]string{true: "PASS", false: "OVER"}[marginal < 2*1024*1024])
}

func galleryPercentile(ds []time.Duration, p float64) time.Duration {
	if len(ds) == 0 {
		return 0
	}
	idx := int(float64(len(ds)-1) * p)
	return ds[idx]
}

func galleryAvg(ds []time.Duration) time.Duration {
	if len(ds) == 0 {
		return 0
	}
	var sum time.Duration
	for _, d := range ds {
		sum += d
	}
	return sum / time.Duration(len(ds))
}

func reportGalleryLatency(t *testing.T, name string, ds []time.Duration) {
	t.Helper()
	sort.Slice(ds, func(i, j int) bool { return ds[i] < ds[j] })
	p95 := galleryPercentile(ds, 0.95)
	t.Logf("%s over %d samples: avg=%v p50=%v p95=%v p99=%v max=%v (NFR-P3 target p95 < 5ms)",
		name, len(ds), galleryAvg(ds), galleryPercentile(ds, 0.50), p95, galleryPercentile(ds, 0.99), ds[len(ds)-1])
}

func waitGalleryLatency(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
	t.Helper()
	frames := 0
	for {
		tt.Frame()
		frames++
		if cond() {
			return
		}
		if err := ins.Err(); err != nil {
			t.Fatalf("waiting for %s: %v", what, err)
		}
		if frames > 10000 {
			t.Fatalf("waiting for %s: too many frames; texts=%q", what, tt.Texts())
		}
	}
}

func TestGalleryMetricsLatency(t *testing.T) {
	requireGalleryMetrics(t)
	uiPath := buildGalleryUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins := loadGalleryInstance(t, eng, src, 0)
	tt := ui.NewTester(func() { ins.Render() }, 920, 700)
	defer tt.Close()
	waitGallery(t, tt, ins, func() bool { return galleryReady(tt) }, "gallery mount")
	initialStats := ins.Stats()
	t.Logf("initial stats: Nodes=%d Styles=%d Callbacks=%d Batches=%d AppliedOps=%d",
		initialStats.Nodes, initialStats.Styles, initialStats.Callbacks, initialStats.Batches, initialStats.AppliedOps)

	// Warm up render paths.
	for i := 0; i < 6; i++ {
		if err := tt.Click("Toggle theme"); err != nil {
			t.Fatalf("warmup click theme: %v", err)
		}
		dark := i%2 == 0
		want := "theme: "
		if dark {
			want += "dark"
		} else {
			want += "light"
		}
		want += " / accent: Violet / reduce-motion: off"
		waitGalleryLatency(t, tt, ins, func() bool { return tt.HasExactText(want) }, "warmup theme")
	}
	// Ensure light theme at start.
	if !tt.HasExactText(galleryThemeLight) {
		if err := tt.Click("Toggle theme"); err != nil {
			t.Fatal(err)
		}
		waitGalleryLatency(t, tt, ins, func() bool { return tt.HasExactText(galleryThemeLight) }, "restore light")
	}

	const themeSamples = 60
	themeDurations := make([]time.Duration, 0, themeSamples)
	dark := false
	for i := 0; i < themeSamples; i++ {
		dark = !dark
		want := "theme: light / accent: Violet / reduce-motion: off"
		if dark {
			want = "theme: dark / accent: Violet / reduce-motion: off"
		}
		start := time.Now()
		if err := tt.Click("Toggle theme"); err != nil {
			t.Fatalf("click Toggle theme: %v", err)
		}
		waitGalleryLatency(t, tt, ins, func() bool { return tt.HasExactText(want) }, "theme toggle")
		themeDurations = append(themeDurations, time.Since(start))
	}
	// Return to light/Violet before accent/page measurements.
	if dark {
		if err := tt.Click("Toggle theme"); err != nil {
			t.Fatal(err)
		}
		waitGalleryLatency(t, tt, ins, func() bool { return tt.HasExactText(galleryThemeLight) }, "restore light after samples")
	}
	reportGalleryLatency(t, "theme toggle", themeDurations)

	accents := []string{"Neutral", "Violet", "Blue", "Green", "Amber", "Orange", "Coral", "Rose"}
	// Current accent is Violet (index 1). Warm up two full accent cycles.
	accentIdx := 1
	for i := 0; i < len(accents)*2; i++ {
		accentIdx = (accentIdx + 1) % len(accents)
		want := "theme: light / accent: " + accents[accentIdx] + " / reduce-motion: off"
		if err := tt.Click("Next accent"); err != nil {
			t.Fatalf("warmup click accent: %v", err)
		}
		waitGalleryLatency(t, tt, ins, func() bool {
			return tt.HasExactText(want)
		}, "warmup accent cycle")
	}

	const accentSamples = 60
	accentDurations := make([]time.Duration, 0, accentSamples)
	for i := 0; i < accentSamples; i++ {
		accentIdx = (accentIdx + 1) % len(accents)
		want := "theme: light / accent: " + accents[accentIdx] + " / reduce-motion: off"
		start := time.Now()
		if err := tt.Click("Next accent"); err != nil {
			t.Fatalf("click Next accent: %v", err)
		}
		waitGalleryLatency(t, tt, ins, func() bool { return tt.HasExactText(want) }, "accent toggle")
		accentDurations = append(accentDurations, time.Since(start))
	}
	reportGalleryLatency(t, "accent toggle", accentDurations)
	statsAfterToggles := ins.Stats()
	t.Logf("after %d theme + %d accent toggles: Nodes=%d Styles=%d Callbacks=%d (initial Styles=%d)",
		themeSamples, accentSamples, statsAfterToggles.Nodes, statsAfterToggles.Styles,
		statsAfterToggles.Callbacks, initialStats.Styles)

	// Page switches: alternate Button <-> Input pages (nav-button/nav-input).
	for i := 0; i < 4; i++ {
		if err := tt.Click("nav-input"); err != nil {
			t.Fatalf("warmup nav-input: %v", err)
		}
		waitGalleryLatency(t, tt, ins, func() bool { return tt.HasExactText(galleryInputSum) }, "warmup nav-input")
		if err := tt.Click("nav-button"); err != nil {
			t.Fatalf("warmup nav-button: %v", err)
		}
		waitGalleryLatency(t, tt, ins, func() bool { return tt.HasExactText(galleryButtonSum) }, "warmup nav-button")
	}
	const pageSamples = 40
	pageDurations := make([]time.Duration, 0, pageSamples)
	for i := 0; i < pageSamples; i++ {
		wantNav, wantText := "nav-input", galleryInputSum
		if i%2 == 1 {
			wantNav, wantText = "nav-button", galleryButtonSum
		}
		start := time.Now()
		if err := tt.Click(wantNav); err != nil {
			t.Fatalf("click %s: %v", wantNav, err)
		}
		waitGalleryLatency(t, tt, ins, func() bool { return tt.HasExactText(wantText) }, "page switch")
		pageDurations = append(pageDurations, time.Since(start))
	}
	reportGalleryLatency(t, "page switch Button<->Input", pageDurations)
	statsAfterPages := ins.Stats()
	t.Logf("after page switches: Nodes=%d Styles=%d Callbacks=%d",
		statsAfterPages.Nodes, statsAfterPages.Styles, statsAfterPages.Callbacks)

	if err := ins.Close(); err != nil {
		t.Fatalf("close: %v", err)
	}
	tt.Frame()
	waitGalleryClose(t, ins)
}

// TestGalleryMetricsPageCost measures the per-control-page preview tree in
// isolation via lab.tsx (without the Gallery shell). The "unknown" lab page
// provides the fixed shell/session baseline; every other page's delta is the
// incremental heap cost of that page's preview tree (Session handles, JS
// runtime, MyGO tester nodes/text).
func TestGalleryMetricsPageCost(t *testing.T) {
	requireGalleryMetrics(t)
	labPath := buildLabUI(t)
	src, err := mygotsx.FromFile(labPath)
	if err != nil {
		t.Fatal(err)
	}
	base := galleryEmptyTesterHeap(t)
	t.Logf("baseline empty Tester heap = %d bytes (%.1f KiB)", base, float64(base)/1024)

	measurePage := func(page string) (uint64, mygotsx.InstanceStats, time.Duration) {
		eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
		start := time.Now()
		ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{
			ID:    "page-cost-" + page,
			Props: map[string]any{"page": page},
		})
		if err != nil {
			t.Fatalf("load page %s: %v", page, err)
		}
		tt := ui.NewTester(func() { ins.Render() }, 600, 420)
		for i := 0; i < 4; i++ {
			tt.Frame()
		}
		loadDur := time.Since(start)
		if err := ins.Err(); err != nil {
			t.Fatalf("page %s error: %v", page, err)
		}
		st := ins.Stats()
		h := galleryHeapBytes()
		if err := ins.Close(); err != nil {
			t.Fatalf("close page %s: %v", page, err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
		tt.Close()
		runtime.GC()
		return h, st, loadDur
	}

	fixedHeap, fixedStats, fixedDur := measurePage("__unknown_page__")
	fixedDelta := int64(fixedHeap) - int64(base)
	t.Logf("lab fixed page: heap delta %d bytes (%.1f KiB), stats=%+v, load=%v",
		fixedDelta, float64(fixedDelta)/1024, fixedStats, fixedDur)

	pages := []string{
		"button", "checkbox", "checkbox-group", "switch", "toggle", "toggle-group",
		"radio-group", "slider", "toolbar", "input", "field", "fieldset", "form",
		"number-field", "otp-field", "password-field", "select", "listbox", "combobox",
		"autocomplete", "accordion", "collapsible", "tabs", "navigation-menu", "dialog",
		"alert-dialog", "drawer", "popover", "preview-card", "tooltip", "toast", "menu",
		"context-menu", "menubar", "avatar", "meter", "progress", "scroll-area", "separator",
	}
	var maxNodes, maxStyles, maxCallbacks int
	for _, page := range pages {
		h, st, dur := measurePage(page)
		delta := int64(h) - int64(base) - fixedDelta
		t.Logf("page %-16s nodes=%-3d styles=%-3d callbacks=%-3d heap_delta=%7d B (%6.1f KiB) load=%v",
			page, st.Nodes, st.Styles, st.Callbacks, delta, float64(delta)/1024, dur)
		if st.Nodes > maxNodes {
			maxNodes = st.Nodes
		}
		if st.Styles > maxStyles {
			maxStyles = st.Styles
		}
		if st.Callbacks > maxCallbacks {
			maxCallbacks = st.Callbacks
		}
	}
	t.Logf("page cost maxima: nodes=%d styles=%d callbacks=%d", maxNodes, maxStyles, maxCallbacks)
}
