package main

import (
	"context"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func repoRoot(t *testing.T) string {
	t.Helper()
	_, file, _, ok := runtime.Caller(0)
	if !ok {
		t.Fatal("cannot locate test file")
	}
	return filepath.Clean(filepath.Join(filepath.Dir(file), "..", ".."))
}

func buildLauncherUI(t *testing.T) string {
	t.Helper()
	root := repoRoot(t)
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	entry := filepath.Join(root, "examples", "launcher", "src", "ui.tsx")
	out := filepath.Join(t.TempDir(), "ui.js")
	cmd := exec.Command("node", cli, "build", entry, "--outfile", out)
	cmd.Dir = root
	output, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("CLI build failed (run `npm install` first): %v\n%s", err, output)
	}
	return out
}

func waitLauncher(t *testing.T, tt *ui.Tester, cond func() bool, what string, instances ...*mygotsx.Instance) {
	t.Helper()
	deadline := time.Now().Add(4 * time.Second)
	for {
		tt.Frame()
		if cond() {
			return
		}
		for _, ins := range instances {
			if err := ins.Err(); err != nil {
				t.Fatalf("waiting for %s: instance %s error: %v", what, ins.ID(), err)
			}
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; texts=%q", what, tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func TestLauncherHeadlessMultiInstanceInteractions(t *testing.T) {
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
	if len(plugins) != 2 || plugins[0].id != "commands" || plugins[1].id != "files" {
		t.Fatalf("unexpected plugins: %+v", plugins)
	}
	commands, files := plugins[0], plugins[1]
	if commands.stream.ID() == files.stream.ID() {
		t.Fatalf("plugin streams must have distinct IDs: %d/%d", commands.stream.ID(), files.stream.ID())
	}

	// Mount both instances side by side in one MyGo UI tree, like the real
	// launcher window: two Sessions, two Adapters, one UI thread/dispatcher.
	tt := ui.NewTester(func() {
		ui.Row().Children(func() {
			for _, p := range plugins {
				p.instance.Render()
			}
		})
	}, 1120, 700)
	defer tt.Close()

	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("Commands") &&
			tt.HasExactText("Files") &&
			tt.HasExactText(`5/5 results · query ""`) &&
			tt.HasExactText(`6/6 results · query ""`) &&
			tt.HasExactText("commands/open-docs [0] idle") &&
			tt.HasExactText("files/ui-tsx [0] idle")
	}, "initial multi-instance mount", commands.instance, files.instance)

	// Data plane: pushing to one plugin's stream only reaches that plugin's
	// custom widget (and only through Go -> UI signal, not moejs).
	commands.stream.PushString("alpha")
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("commands/open-docs [1] alpha")
	}, "commands stream update", commands.instance, files.instance)
	if !tt.HasExactText("files/ui-tsx [0] idle") {
		t.Fatalf("files stream widget changed after commands push; texts=%q", tt.Texts())
	}
	files.stream.PushString("beta")
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("files/ui-tsx [1] beta")
	}, "files stream update", commands.instance, files.instance)
	if commands.stream.Subscribers() != 1 || files.stream.Subscribers() != 1 {
		t.Fatalf("stream subscribers commands=%d files=%d, want 1/1", commands.stream.Subscribers(), files.stream.Subscribers())
	}

	// List selection is controlled and isolated per plugin instance.
	if err := tt.Click("Inspect CI workflow"); err != nil {
		t.Fatalf("click commands result: %v", err)
	}
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("Selected: Inspect CI workflow") &&
			tt.HasExactText("commands/inspect-ci [1] alpha")
	}, "commands list selection and reactive widget prop", commands.instance, files.instance)

	// Host module: openPath returns a structured result and pushes a status
	// event into the same plugin's stream; the other plugin is untouched.
	if err := tt.Click("Open commands"); err != nil {
		t.Fatalf("click open commands: %v", err)
	}
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("Opened: opened .github/workflows/ci.yml (commands #1)") &&
			tt.HasExactText("status: opened #1") &&
			tt.HasExactText("commands/inspect-ci [2] open:inspect-ci")
	}, "host openPath result and data-plane event", commands.instance, files.instance)
	if host.openCount("commands") != 1 || host.openCount("files") != 0 {
		t.Fatalf("open counts commands=%d files=%d, want 1/0", host.openCount("commands"), host.openCount("files"))
	}
	if !tt.HasExactText("Opened: -") {
		t.Fatalf("files plugin Opened state leaked from commands; texts=%q", tt.Texts())
	}

	// Search/filter: Input onChange filters the List, selection moves to the
	// first match; the other plugin keeps its own query and results.
	if err := tt.Focus("Search commands"); err != nil {
		t.Fatalf("focus commands search: %v", err)
	}
	tt.Type("docs")
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText(`1/5 results · query "docs"`) &&
			tt.HasExactText("Selected: Open documentation") &&
			tt.HasExactText("commands/open-docs [2] open:inspect-ci")
	}, "commands filtering", commands.instance, files.instance)
	if !tt.HasExactText(`6/6 results · query ""`) {
		t.Fatalf("files plugin query changed from commands typing; texts=%q", tt.Texts())
	}

	// No-match fallback, then backspace back to the matching list.
	tt.Type("zzz")
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText(`No matches for "docszzz"`)
	}, "no-match fallback", commands.instance, files.instance)
	for i := 0; i < 3; i++ {
		tt.Key(0, ui.KeyBackspace)
		tt.Frame()
	}
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText(`1/5 results · query "docs"`) && tt.HasExactText("Open documentation")
	}, "backspace restores filtered list", commands.instance, files.instance)

	// Keyboard navigation: clicking a List row focuses the native List; the
	// MyGo List then handles Up/Down natively and reports selection via
	// onChange -> JS signal -> controlled selected prop. (We intentionally do
	// not register global Shortcut Down/Up in each plugin instance: MyGo's
	// window shortcut dispatch picks only the last matching shortcut, so two
	// coexisting instances would shadow each other.)
	if err := tt.Focus("Search files"); err != nil {
		t.Fatalf("focus files search: %v", err)
	}
	tt.Type("src")
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText(`2/6 results · query "src"`) &&
			tt.HasExactText("Selected: src/ui.tsx") &&
			tt.HasExactText("files/ui-tsx [1] beta")
	}, "files filtering", commands.instance, files.instance)
	if err := tt.Click("src/ui.tsx"); err != nil {
		t.Fatalf("focus files list row: %v", err)
	}
	tt.Key(0, ui.KeyDown)
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("Selected: src/host-launcher.d.ts") &&
			tt.HasExactText("files/host-dts [1] beta")
	}, "List Down selects next result", commands.instance, files.instance)
	tt.Key(0, ui.KeyUp)
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("Selected: src/ui.tsx") &&
			tt.HasExactText("files/ui-tsx [1] beta")
	}, "List Up selects previous result", commands.instance, files.instance)

	// Open selected from the files plugin only updates the files instance.
	if err := tt.Click("Open files"); err != nil {
		t.Fatalf("click open files: %v", err)
	}
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("Opened: opened examples/launcher/src/ui.tsx (files #1)") &&
			tt.HasExactText("files/ui-tsx [2] open:ui-tsx")
	}, "files host open", commands.instance, files.instance)
	if host.openCount("files") != 1 || host.openCount("commands") != 1 {
		t.Fatalf("open counts after files open commands=%d files=%d, want 1/1", host.openCount("commands"), host.openCount("files"))
	}

	// Popover details: click anchor to open, show current item detail, call the
	// host module from inside the popover, then close via Escape.
	if err := tt.Click("Details files"); err != nil {
		t.Fatalf("click details anchor: %v", err)
	}
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("Launcher TSX plugin source") &&
			tt.HasExactText("examples/launcher/src/ui.tsx")
	}, "details popover content", commands.instance, files.instance)
	if err := tt.Click("Open result files"); err != nil {
		t.Fatalf("click open result in popover: %v", err)
	}
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("Opened: opened examples/launcher/src/ui.tsx (files #2)") &&
			tt.HasExactText("files/ui-tsx [3] open:ui-tsx") &&
			tt.HasExactText("opened examples/launcher/src/ui.tsx (files #1)") &&
			tt.HasExactText("opened examples/launcher/src/ui.tsx (files #2)")
	}, "popover open result and keyed recent rows", commands.instance, files.instance)
	tt.Key(0, ui.KeyEscape)
	waitLauncher(t, tt, func() bool {
		return !tt.HasExactText("examples/launcher/src/ui.tsx")
	}, "popover escape close", commands.instance, files.instance)

	// Input submit opens the details popover for the selected result; newest
	// recent-open rows are keyed with <For key={...}> without duplicate errors.
	if err := tt.Focus("Search files"); err != nil {
		t.Fatalf("refocus files search: %v", err)
	}
	for i := 0; i < 3; i++ {
		tt.Key(0, ui.KeyBackspace)
		tt.Frame()
	}
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText(`6/6 results · query ""`)
	}, "clear files filter", commands.instance, files.instance)
	if err := tt.Click("README.md"); err != nil {
		t.Fatalf("click files result README.md: %v", err)
	}
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("Selected: README.md") &&
			tt.HasExactText("files/launcher-readme [3] open:ui-tsx")
	}, "files list click selection", commands.instance, files.instance)
	if err := tt.Focus("Search files"); err != nil {
		t.Fatalf("focus files search again: %v", err)
	}
	tt.Key(0, ui.KeyEnter)
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("examples/launcher/README.md")
	}, "Input submit opens details", commands.instance, files.instance)
	tt.Key(0, ui.KeyEscape)
	waitLauncher(t, tt, func() bool {
		return !tt.HasExactText("examples/launcher/README.md")
	}, "details closed after submit", commands.instance, files.instance)
	if err := files.instance.Err(); err != nil {
		t.Fatalf("files instance error: %v", err)
	}

	// Reload one plugin: only its Session/UI state resets, old widget stream
	// subscription is disposed (still exactly one subscriber after reload),
	// host module OnCleanup ran, and the other plugin keeps its state.
	beforeDispose := host.widgetDisposeCount()
	if err := commands.instance.Reload(context.Background(), src); err != nil {
		t.Fatalf("reload commands: %v", err)
	}
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText(`5/5 results · query ""`) &&
			tt.HasExactText("Selected: Open documentation") &&
			tt.HasExactText("Opened: -") &&
			tt.HasExactText("commands/open-docs [0] idle")
	}, "commands reload resets state", commands.instance, files.instance)
	if commands.stream.Subscribers() != 1 {
		t.Fatalf("commands subscribers after reload = %d, want 1", commands.stream.Subscribers())
	}
	if host.cleanupCount("commands") != 1 || host.cleanupCount("files") != 0 {
		t.Fatalf("host cleanups after commands reload: commands=%d files=%d, want 1/0", host.cleanupCount("commands"), host.cleanupCount("files"))
	}
	if host.widgetDisposeCount() <= beforeDispose {
		t.Fatalf("widget OnDispose did not run on reload (before=%d after=%d)", beforeDispose, host.widgetDisposeCount())
	}
	if !tt.HasExactText(`6/6 results · query ""`) || !tt.HasExactText("Opened: opened examples/launcher/src/ui.tsx (files #2)") {
		t.Fatalf("files state lost after commands reload; texts=%q", tt.Texts())
	}
	// Pushing after reload reaches the new widget exactly once (count restarts
	// from 0 and increments by 1, not 2 from a leaked old subscription).
	commands.stream.PushString("gamma")
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("commands/open-docs [1] gamma")
	}, "commands stream after reload", commands.instance, files.instance)

	// Reload the second plugin too; then open from commands again to confirm
	// the new Session's host module functions work.
	if err := files.instance.Reload(context.Background(), src); err != nil {
		t.Fatalf("reload files: %v", err)
	}
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText(`6/6 results · query ""`) &&
			tt.HasExactText("Opened: -") &&
			tt.HasExactText("files/ui-tsx [0] idle")
	}, "files reload resets state", commands.instance, files.instance)
	if files.stream.Subscribers() != 1 || host.cleanupCount("files") != 1 {
		t.Fatalf("after files reload: subscribers=%d cleanups=%d, want 1/1", files.stream.Subscribers(), host.cleanupCount("files"))
	}
	if err := tt.Click("Open commands"); err != nil {
		t.Fatalf("click open commands after reload: %v", err)
	}
	waitLauncher(t, tt, func() bool {
		return tt.HasExactText("Opened: opened docs/01-requirements.md (commands #2)") &&
			tt.HasExactText("commands/open-docs [2] open:open-docs")
	}, "host module after reload", commands.instance, files.instance)

	// Close both: streams unsubscribe, module cleanups run, Done completes.
	if err := commands.instance.Close(); err != nil {
		t.Fatal(err)
	}
	if err := files.instance.Close(); err != nil {
		t.Fatal(err)
	}
	tt.Frame()
	for _, p := range plugins {
		select {
		case <-p.instance.Done():
		case <-time.After(2 * time.Second):
			t.Fatalf("%s Done timeout", p.id)
		}
	}
	if commands.stream.Subscribers() != 0 || files.stream.Subscribers() != 0 {
		t.Fatalf("subscribers after Close: commands=%d files=%d, want 0/0", commands.stream.Subscribers(), files.stream.Subscribers())
	}
	if host.cleanupCount("commands") != 2 || host.cleanupCount("files") != 2 {
		t.Fatalf("cleanups after Close: commands=%d files=%d, want 2/2", host.cleanupCount("commands"), host.cleanupCount("files"))
	}
	if err := commands.instance.Err(); err != nil {
		t.Fatalf("commands instance error: %v", err)
	}
	if err := files.instance.Err(); err != nil {
		t.Fatalf("files instance error: %v", err)
	}
	// Host text helper sanity: no leftover error card text in the UI tree.
	if strings.Contains(strings.Join(tt.Texts(), "\n"), "界面渲染错误") {
		t.Fatalf("unexpected error card in UI tree: %q", tt.Texts())
	}
}
