package main

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// These measurement tests are opt-in because they allocate many Sessions and
// force GC. Run them with:
//
//	MYGO_TSX_LAUNCHER_METRICS=1 go test ./examples/launcher -run TestLauncherMetrics -count=1 -v -timeout 180s
//
// Default `go test ./...` skips them immediately.

func requireLauncherMetrics(t *testing.T) {
	t.Helper()
	if os.Getenv("MYGO_TSX_LAUNCHER_METRICS") != "1" {
		t.Skip("set MYGO_TSX_LAUNCHER_METRICS=1 to run launcher memory/latency/stability measurements")
	}
}

func buildTSXSource(t *testing.T, name, source string) string {
	t.Helper()
	root := repoRoot(t)
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	dir := t.TempDir()
	entry := filepath.Join(dir, name+".tsx")
	out := filepath.Join(dir, name+".js")
	if err := os.WriteFile(entry, []byte(source), 0o644); err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command("node", cli, "build", entry, "--outfile", out)
	cmd.Dir = root
	output, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("CLI build %s failed: %v\n%s", name, err, output)
	}
	return out
}

func stressLauncherTSX() string {
	var b strings.Builder
	b.WriteString(`import { signal, For, Column, Row, Text, Button, List, Shortcut } from "@mygo-tsx/core";
const rows = [
`)
	for i := 0; i < 40; i++ {
		fmt.Fprintf(&b, "  { key: \"r%d\", text: \"row %d\", detail: \"detail %d\" },\n", i, i, i)
	}
	b.WriteString(`];
export default function App() {
  const count = signal(0);
  return (
    <Column style={{ p: 8, gap: 2, w: 520, h: 640, bg: "background" }}>
      <Shortcut keyName="down" onTrigger={() => count.update((n) => n + 1)} />
      <Button label="bump" onClick={() => count.update((n) => n + 1)}>bump</Button>
      <Text>{() => "stress:" + count.get()}</Text>
      <For each={rows} key={(it: any) => it.key}>
        {(it: any) => (
          <Row style={{ gap: 4 }}>
            <Text>{it.text}</Text>
            <Text style={{ fg: "muted" }}>{it.detail}</Text>
          </Row>
        )}
      </For>
      <List style={{ w: 500, h: 220 }} items={rows} selected="r0" rowHeight={22} />
    </Column>
  );
}
`)
	return b.String()
}

func liveHeapBytes() uint64 {
	runtime.GC()
	runtime.GC()
	var m runtime.MemStats
	runtime.ReadMemStats(&m)
	return m.HeapAlloc
}

func measureEmptyTesterHeap(t *testing.T) uint64 {
	t.Helper()
	// Warm up MyGo font shaping / Tester allocations before the baseline.
	for i := 0; i < 2; i++ {
		tt := ui.NewTester(func() {
			ui.Column().Children(func() {
				ui.Text("warmup baseline text")
				ui.Button("warmup button")
			})
		}, 1200, 700)
		tt.Frame()
		if i == 1 {
			h := liveHeapBytes()
			tt.Close()
			runtime.GC()
			return h
		}
		tt.Close()
		runtime.GC()
	}
	return 0
}

type instanceLoader func(eng *mygotsx.Engine, src mygotsx.ModuleSource, idx int, streams *[]*mygotsx.Stream) (*mygotsx.Instance, error)

func measureInstancesHeap(t *testing.T, src mygotsx.ModuleSource, n int, setup func(*mygotsx.Engine) error, load instanceLoader, ready func(*ui.Tester) bool) uint64 {
	t.Helper()
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	if setup != nil {
		if err := setup(eng); err != nil {
			t.Fatal(err)
		}
	}
	var streams []*mygotsx.Stream
	instances := make([]*mygotsx.Instance, 0, n)
	for i := 0; i < n; i++ {
		ins, err := load(eng, src, i, &streams)
		if err != nil {
			t.Fatalf("load %d: %v", i, err)
		}
		instances = append(instances, ins)
	}
	tt := ui.NewTester(func() {
		ui.Row().Children(func() {
			for _, ins := range instances {
				ins.Render()
			}
		})
	}, 1200, 700)
	defer tt.Close()
	deadline := time.Now().Add(5 * time.Second)
	for {
		tt.Frame()
		if ready(tt) {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %d instances to render; texts=%q", n, tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
	h := liveHeapBytes()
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
	for _, s := range streams {
		s.Close()
	}
	tt.Close()
	runtime.GC()
	return h
}

func countExactText(tt *ui.Tester, want string) int {
	n := 0
	for _, s := range tt.Texts() {
		if s == want {
			n++
		}
	}
	return n
}

func TestLauncherMetricsSessionMemory(t *testing.T) {
	requireLauncherMetrics(t)
	uiPath := buildLauncherUI(t)
	launcherSrc, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	stressUI := buildTSXSource(t, "stress", stressLauncherTSX())
	stressSrc, err := mygotsx.FromFile(stressUI)
	if err != nil {
		t.Fatal(err)
	}

	base := measureEmptyTesterHeap(t)

	setupLauncher := func(eng *mygotsx.Engine) error {
		host := newLauncherHost()
		if err := registerWidgets(eng, host); err != nil {
			return err
		}
		return registerHostModule(eng, host)
	}
	loadLauncher := func(eng *mygotsx.Engine, src mygotsx.ModuleSource, idx int, streams *[]*mygotsx.Stream) (*mygotsx.Instance, error) {
		plugin, title := "commands", "Commands"
		if idx%2 == 1 {
			plugin, title = "files", "Files"
		}
		stream := eng.NewStream()
		*streams = append(*streams, stream)
		return eng.Load(context.Background(), src, mygotsx.MountOptions{
			ID: plugin,
			Props: map[string]any{
				"plugin": plugin, "title": title, "streamId": float64(stream.ID()),
			},
		})
	}
	launcherReady := func(n int) func(*ui.Tester) bool {
		return func(tt *ui.Tester) bool {
			headings := countExactText(tt, "Commands") + countExactText(tt, "Files")
			widgets := 0
			for _, s := range tt.Texts() {
				if strings.HasSuffix(s, "[0] idle") && (strings.HasPrefix(s, "commands/") || strings.HasPrefix(s, "files/")) {
					widgets++
				}
			}
			return headings >= n && widgets >= n
		}
	}
	stressReady := func(n int) func(*ui.Tester) bool {
		return func(tt *ui.Tester) bool { return countExactText(tt, "stress:0") >= n }
	}
	stressLoader := func(eng *mygotsx.Engine, src mygotsx.ModuleSource, idx int, _ *[]*mygotsx.Stream) (*mygotsx.Instance, error) {
		return eng.Load(context.Background(), src, mygotsx.MountOptions{ID: fmt.Sprintf("stress-%d", idx)})
	}

	t.Logf("baseline empty Tester heap = %d bytes (%.1f KiB)", base, float64(base)/1024)
	for _, tc := range []struct {
		name  string
		n     []int
		src   mygotsx.ModuleSource
		setup func(*mygotsx.Engine) error
		load  instanceLoader
		ready func(int) func(*ui.Tester) bool
	}{
		{"launcher-ui", []int{1, 2, 4}, launcherSrc, setupLauncher, loadLauncher, launcherReady},
		{"stress-ui-40rows+List40", []int{1, 4}, stressSrc, nil, stressLoader, stressReady},
	} {
		delta := map[int]int64{}
		for _, n := range tc.n {
			h := measureInstancesHeap(t, tc.src, n, tc.setup, tc.load, tc.ready(n))
			delta[n] = int64(h) - int64(base)
			t.Logf("%s N=%d: live heap %d, delta over empty Tester %d bytes (%.1f KiB / %.2f MiB)",
				tc.name, n, h, delta[n], float64(delta[n])/1024, float64(delta[n])/(1024*1024))
		}
		maxN := tc.n[len(tc.n)-1]
		minN := tc.n[0]
		marginal := float64(delta[maxN]-delta[minN]) / float64(maxN-minN)
		fixed := float64(delta[minN]) - marginal
		t.Logf("%s summary: marginal %.0f bytes/instance (%.1f KiB), fixed (Engine+module cache+MyGo Tester delta) %.0f bytes (%.1f KiB), NFR-P4 target 2 MiB/instance -> %s",
			tc.name, marginal, marginal/1024, fixed, fixed/1024, map[bool]string{true: "PASS", false: "OVER"}[marginal < 2*1024*1024])
	}
}

func percentileDur(ds []time.Duration, p float64) time.Duration {
	if len(ds) == 0 {
		return 0
	}
	idx := int(float64(len(ds)-1) * p)
	return ds[idx]
}

func avgDur(ds []time.Duration) time.Duration {
	var sum time.Duration
	for _, d := range ds {
		sum += d
	}
	if len(ds) == 0 {
		return 0
	}
	return sum / time.Duration(len(ds))
}

func TestLauncherMetricsUpdateLatency(t *testing.T) {
	requireLauncherMetrics(t)
	uiPath := buildLauncherUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	host := newLauncherHost()
	if err := registerWidgets(engine, host); err != nil {
		t.Fatal(err)
	}
	if err := registerHostModule(engine, host); err != nil {
		t.Fatal(err)
	}
	plugins, err := loadLauncherPlugins(engine, host, src)
	if err != nil {
		t.Fatal(err)
	}
	commands, files := plugins[0], plugins[1]
	tt := ui.NewTester(func() {
		ui.Row().Children(func() {
			commands.instance.Render()
			files.instance.Render()
		})
	}, 1120, 700)
	defer tt.Close()
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("Commands") && tt.HasExactText("Files") &&
			tt.HasExactText("commands/open-docs [0] idle")
	}, "latency mount", commands.instance, files.instance)

	// Warm up both paths.
	for i := 0; i < 10; i++ {
		commands.stream.PushString(fmt.Sprintf("warm-%d", i))
		waitLauncher(t, tt, func() bool { return tt.HasExactText(fmt.Sprintf("commands/open-docs [%d] warm-%d", i+1, i)) }, "stream warmup")
	}
	// Keep selection on open-docs (first item) while pushing stream updates.

	const samples = 200
	streamSamples := make([]time.Duration, 0, samples)
	for i := 0; i < samples; i++ {
		payload := fmt.Sprintf("p-%d", i)
		want := fmt.Sprintf("commands/open-docs [%d] %s", i+11, payload)
		start := time.Now()
		commands.stream.PushString(payload)
		frames := 0
		for {
			tt.Frame()
			frames++
			if tt.HasExactText(want) {
				break
			}
			if frames > 100000 {
				t.Fatalf("stream latency never observed %q", want)
			}
		}
		streamSamples = append(streamSamples, time.Since(start))
	}

	// Native TextInput typing -> change event -> JS applyQuery/query/results
	// signals -> bridge commit -> UI apply (filtered results + List items).
	if err := tt.Focus("Search commands"); err != nil {
		t.Fatalf("focus commands search: %v", err)
	}
	countMatches := func(q string) int {
		q = strings.ToLower(q)
		n := 0
		for _, it := range host.itemsFor("commands") {
			if strings.Contains(strings.ToLower(it.Text+" "+it.Detail+" "+it.Path+" "+it.Kind), q) {
				n++
			}
		}
		return n
	}
	wantSummary := func(q string) string {
		return fmt.Sprintf(`%d/5 results · query "%s"`, countMatches(q), q)
	}
	// Warm up search typing: 10 add/remove cycles.
	for i := 0; i < 10; i++ {
		tt.Type("a")
		deadline := time.Now().Add(2 * time.Second)
		for {
			tt.Frame()
			if tt.HasExactText(wantSummary("a")) {
				break
			}
			if time.Now().After(deadline) {
				t.Fatalf("search warmup type did not show %q; texts=%q", wantSummary("a"), tt.Texts())
			}
		}
		tt.Key(0, ui.KeyBackspace)
		deadline = time.Now().Add(2 * time.Second)
		for {
			tt.Frame()
			if tt.HasExactText(wantSummary("")) {
				break
			}
			if time.Now().After(deadline) {
				t.Fatalf("search warmup backspace did not show %q; texts=%q", wantSummary(""), tt.Texts())
			}
		}
	}
	searchSamples := make([]time.Duration, 0, samples)
	for i := 0; i < samples; i++ {
		start := time.Now()
		tt.Type("a")
		frames := 0
		for {
			tt.Frame()
			frames++
			if tt.HasExactText(wantSummary("a")) {
				break
			}
			if frames > 100000 {
				t.Fatalf("search type latency never observed %q", wantSummary("a"))
			}
		}
		searchSamples = append(searchSamples, time.Since(start))
		start = time.Now()
		tt.Key(0, ui.KeyBackspace)
		frames = 0
		for {
			tt.Frame()
			frames++
			if tt.HasExactText(wantSummary("")) {
				break
			}
			if frames > 100000 {
				t.Fatalf("search backspace latency never observed %q", wantSummary(""))
			}
		}
		searchSamples = append(searchSamples, time.Since(start))
	}
	// Each loop above appends two samples; trim to the requested count.
	if len(searchSamples) > samples {
		searchSamples = searchSamples[:samples]
	}

	report := func(name string, ds []time.Duration) {
		sort.Slice(ds, func(i, j int) bool { return ds[i] < ds[j] })
		t.Logf("%s latency over %d samples: avg=%v p50=%v p95=%v p99=%v max=%v (NFR-P3 target p95 < 5ms)",
			name, len(ds), avgDur(ds), percentileDur(ds, 0.50), percentileDur(ds, 0.95), percentileDur(ds, 0.99), ds[len(ds)-1])
		if percentileDur(ds, 0.95) >= 5*time.Millisecond {
			t.Errorf("%s p95 %v >= NFR-P3 target 5ms", name, percentileDur(ds, 0.95))
		}
	}
	report("stream push -> widget UI applied (headless)", streamSamples)
	report("Input typing -> onChange -> JS signals -> bridge -> UI applied (headless, launcher)", searchSamples)

	if err := commands.instance.Close(); err != nil {
		t.Fatal(err)
	}
	if err := files.instance.Close(); err != nil {
		t.Fatal(err)
	}
	tt.Frame()
	<-commands.instance.Done()
	<-files.instance.Done()
}

func TestLauncherMetricsReloadAndLoadCloseStability(t *testing.T) {
	requireLauncherMetrics(t)
	uiPath := buildLauncherUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	host := newLauncherHost()
	if err := registerWidgets(engine, host); err != nil {
		t.Fatal(err)
	}
	if err := registerHostModule(engine, host); err != nil {
		t.Fatal(err)
	}
	plugins, err := loadLauncherPlugins(engine, host, src)
	if err != nil {
		t.Fatal(err)
	}
	commands, files := plugins[0], plugins[1]
	tt := ui.NewTester(func() {
		ui.Row().Children(func() {
			commands.instance.Render()
			files.instance.Render()
		})
	}, 1120, 700)
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("Commands") && tt.HasExactText("Files") &&
			tt.HasExactText("commands/open-docs [0] idle") &&
			tt.HasExactText("files/ui-tsx [0] idle")
	}, "stability mount", commands.instance, files.instance)

	initialStats := commands.instance.Stats()
	initialGoroutines := runtime.NumGoroutine()
	initialHeap := liveHeapBytes()
	t.Logf("reload baseline: goroutines=%d heap=%d bytes stats=%+v streamSubscribers=%d/%d",
		initialGoroutines, initialHeap, initialStats, commands.stream.Subscribers(), files.stream.Subscribers())
	if initialStats.Nodes <= 0 || initialStats.Styles <= 0 || initialStats.Callbacks <= 0 {
		t.Fatalf("initial session stats not populated: %+v", initialStats)
	}

	const reloads = 100
	reloadDurations := make([]time.Duration, 0, reloads)
	ctx := context.Background()
	for i := 1; i <= reloads; i++ {
		start := time.Now()
		if err := commands.instance.Reload(ctx, src); err != nil {
			t.Fatalf("reload %d: %v", i, err)
		}
		tt.Frame()
		tt.Frame()
		deadline := time.Now().Add(2 * time.Second)
		for {
			tt.Frame()
			if tt.HasExactText(`5/5 results · query ""`) && tt.HasExactText("commands/open-docs [0] idle") {
				break
			}
			if time.Now().After(deadline) {
				t.Fatalf("reload %d UI not ready; err=%v texts=%q", i, commands.instance.Err(), tt.Texts())
			}
			time.Sleep(time.Millisecond)
		}
		reloadDurations = append(reloadDurations, time.Since(start))
		if i%20 == 0 {
			runtime.GC()
			st := commands.instance.Stats()
			t.Logf("reload round %3d: heap=%d bytes goroutines=%d stats=%+v subscribers=%d/%d hostCleanups=%d/%d widgetDisposals=%d",
				i, liveHeapBytes(), runtime.NumGoroutine(), st,
				commands.stream.Subscribers(), files.stream.Subscribers(),
				host.cleanupCount("commands"), host.cleanupCount("files"), host.widgetDisposeCount())
		}
		if commands.stream.Subscribers() != 1 || files.stream.Subscribers() != 1 {
			t.Fatalf("reload %d subscribers = %d/%d, want 1/1", i, commands.stream.Subscribers(), files.stream.Subscribers())
		}
	}
	endStats := commands.instance.Stats()
	endGoroutines := runtime.NumGoroutine()
	endHeap := liveHeapBytes()
	sort.Slice(reloadDurations, func(i, j int) bool { return reloadDurations[i] < reloadDurations[j] })
	t.Logf("after %d reloads: heap=%d bytes (delta %+d) goroutines=%d (delta %+d) stats=%+v streamSubscribers=%d/%d hostCleanups=%d/%d widgetDisposals=%d reloadAvg=%v reloadP95=%v",
		reloads, endHeap, int64(endHeap)-int64(initialHeap), endGoroutines, endGoroutines-initialGoroutines,
		endStats, commands.stream.Subscribers(), files.stream.Subscribers(),
		host.cleanupCount("commands"), host.cleanupCount("files"), host.widgetDisposeCount(),
		avgDur(reloadDurations), percentileDur(reloadDurations, 0.95))

	if endStats.Nodes != initialStats.Nodes || endStats.Styles != initialStats.Styles || endStats.Callbacks != initialStats.Callbacks || endStats.PendingOps != 0 {
		t.Fatalf("handle counts drifted after reloads: start=%+v end=%+v", initialStats, endStats)
	}
	if commands.stream.Subscribers() != 1 || files.stream.Subscribers() != 1 {
		t.Fatalf("final subscribers = %d/%d, want 1/1", commands.stream.Subscribers(), files.stream.Subscribers())
	}
	if host.cleanupCount("commands") != reloads || host.cleanupCount("files") != 0 {
		t.Fatalf("host cleanups commands=%d files=%d, want %d/0", host.cleanupCount("commands"), host.cleanupCount("files"), reloads)
	}
	if host.widgetDisposeCount() != reloads {
		t.Fatalf("widget disposals = %d, want %d", host.widgetDisposeCount(), reloads)
	}
	// The non-reloaded plugin kept its state.
	if !tt.HasExactText(`6/6 results · query ""`) {
		t.Fatalf("files plugin state lost; texts=%q", tt.Texts())
	}
	// New Session's widget still receives data-plane pushes exactly once.
	commands.stream.PushString("after-reload")
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("commands/open-docs [1] after-reload")
	}, "stream after reloads", commands.instance, files.instance)
	if err := commands.instance.Close(); err != nil {
		t.Fatal(err)
	}
	if err := files.instance.Close(); err != nil {
		t.Fatal(err)
	}
	tt.Frame()
	<-commands.instance.Done()
	<-files.instance.Done()
	tt.Close()

	// Multi-instance Load/Close cycles on the same Engine: stream subscriptions,
	// handles, host module cleanups and goroutines must return to baseline.
	cycles := 50
	runtime.GC()
	cycleBaseGoroutines := runtime.NumGoroutine()
	cycleBaseHeap := liveHeapBytes()
	t.Logf("load/close baseline: goroutines=%d heap=%d bytes", cycleBaseGoroutines, cycleBaseHeap)
	for cycle := 1; cycle <= cycles; cycle++ {
		cyclePlugins, err := loadLauncherPlugins(engine, host, src)
		if err != nil {
			t.Fatalf("cycle %d load: %v", cycle, err)
		}
		ctt := ui.NewTester(func() {
			ui.Row().Children(func() {
				for _, p := range cyclePlugins {
					p.instance.Render()
				}
			})
		}, 1120, 700)
		waitLauncher(t, ctt, func() bool {
			return ctt.HasExactText("Commands") && ctt.HasExactText("Files") &&
				ctt.HasExactText("commands/open-docs [0] idle")
		}, fmt.Sprintf("cycle %d mount", cycle), cyclePlugins[0].instance, cyclePlugins[1].instance)
		for _, p := range cyclePlugins {
			if st := p.instance.Stats(); st.Nodes <= 0 || st.Styles <= 0 {
				t.Fatalf("cycle %d %s stats after load = %+v", cycle, p.id, st)
			}
			if p.stream.Subscribers() != 1 {
				t.Fatalf("cycle %d %s subscribers after load = %d", cycle, p.id, p.stream.Subscribers())
			}
			if err := p.instance.Close(); err != nil {
				t.Fatalf("cycle %d close %s: %v", cycle, p.id, err)
			}
		}
		ctt.Frame()
		for _, p := range cyclePlugins {
			select {
			case <-p.instance.Done():
			case <-time.After(2 * time.Second):
				t.Fatalf("cycle %d %s Done timeout", cycle, p.id)
			}
			if st := p.instance.Stats(); st != (mygotsx.InstanceStats{}) {
				t.Fatalf("cycle %d %s stats after Close = %+v", cycle, p.id, st)
			}
			if p.stream.Subscribers() != 0 {
				t.Fatalf("cycle %d %s subscribers after Close = %d", cycle, p.id, p.stream.Subscribers())
			}
			p.stream.Close()
		}
		ctt.Close()
		if cycle%10 == 0 {
			runtime.GC()
			t.Logf("load/close cycle %2d: heap=%d bytes goroutines=%d hostCleanups=%d/%d widgetDisposals=%d",
				cycle, liveHeapBytes(), runtime.NumGoroutine(),
				host.cleanupCount("commands"), host.cleanupCount("files"), host.widgetDisposeCount())
		}
	}
	runtime.GC()
	cycleEndGoroutines := runtime.NumGoroutine()
	cycleEndHeap := liveHeapBytes()
	t.Logf("after %d load/close cycles: heap=%d bytes (delta %+d) goroutines=%d (delta %+d) hostCleanups=%d/%d widgetDisposals=%d",
		cycles, cycleEndHeap, int64(cycleEndHeap)-int64(cycleBaseHeap), cycleEndGoroutines, cycleEndGoroutines-cycleBaseGoroutines,
		host.cleanupCount("commands"), host.cleanupCount("files"), host.widgetDisposeCount())
	if host.cleanupCount("commands") != reloads+1+cycles || host.cleanupCount("files") != 1+cycles {
		t.Fatalf("host cleanups after cycles = %d/%d, want %d/%d",
			host.cleanupCount("commands"), host.cleanupCount("files"), reloads+1+cycles, 1+cycles)
	}
	if cycleEndGoroutines > cycleBaseGoroutines+2 {
		t.Fatalf("goroutine leak after Load/Close cycles: base=%d end=%d", cycleBaseGoroutines, cycleEndGoroutines)
	}
}
