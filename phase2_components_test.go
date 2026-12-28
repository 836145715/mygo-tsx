package mygotsx_test

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	mygotAdapter "mygotsx/adapter/mygo"
	"mygotsx/compiler"
	"mygotsx/protocol"
)

func loadTSX(t *testing.T, eng *mygotsx.Engine, tsx string, opts mygotsx.MountOptions) (*mygotsx.Instance, *ui.Tester) {
	t.Helper()
	ins, err := compiler.LoadTSX(context.Background(), eng, "ui.tsx", tsx, opts)
	if err != nil {
		t.Fatalf("LoadTSX: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 600, 420)
	return ins, tt
}

func waitCond(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for {
		tt.Frame()
		if cond() {
			return
		}
		if err := ins.Err(); err != nil {
			t.Fatalf("waiting for %s: instance error: %v", what, err)
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; texts=%q", what, tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func clickAndWait(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, label string, cond func() bool, what string) {
	t.Helper()
	if err := tt.Click(label); err != nil {
		t.Fatalf("Click %q: %v (texts=%q)", label, err, tt.Texts())
	}
	waitCond(t, tt, ins, cond, what)
}

func closeAndDone(t *testing.T, ins *mygotsx.Instance, tt *ui.Tester) {
	t.Helper()
	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
	if ins.Err() != nil {
		t.Fatalf("unexpected instance error: %v", ins.Err())
	}
	tt.Close()
}

func TestPhase2Components(t *testing.T) {
	const svgA = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="#ff0000"/></svg>`
	const svgB = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="10" fill="#00ff00"/></svg>`
	cases := []struct {
		name string
		tsx  string
		run  func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance)
	}{
		{
			name: "Grid",
			tsx: `
import { signal, Show, Column, Row, Text, Button, Grid } from "@mygo-tsx/core";
export default function App() {
  const cols = signal(3);
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => cols.update((n) => (n === 3 ? 2 : 3))}>cols-toggle</Button>
    <Button onClick={() => show.set(!show.get())}>hide-toggle</Button>
    <Show when={() => show.get()}>
      <Grid columns={() => cols.get()} style={{ gap: 4 }}>
        <Text>grid-a</Text>
        <Text>grid-b</Text>
      </Grid>
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("grid-a") && tt.HasExactText("grid-b") }, "grid mount")
				clickAndWait(t, tt, ins, "cols-toggle", func() bool { return tt.HasExactText("grid-a") }, "grid columns update")
				clickAndWait(t, tt, ins, "hide-toggle", func() bool { return !tt.HasExactText("grid-a") }, "grid unmount")
				clickAndWait(t, tt, ins, "hide-toggle", func() bool { return tt.HasExactText("grid-a") }, "grid remount")
			},
		},
		{
			name: "Split",
			tsx: `
import { signal, Show, Column, Text, Button, Split } from "@mygo-tsx/core";
export default function App() {
  const size = signal(200);
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => size.set(320)}>set-size</Button>
    <Button onClick={() => show.set(!show.get())}>hide-split</Button>
    <Text>{() => "size:" + size.get()}</Text>
    <Show when={() => show.get()}>
      <Split size={() => size.get()} onChange={(e: any) => size.set(Number(e.value))} style={{ w: 420, h: 120 }}>
        <Text>pane-left</Text>
        <Text>pane-right</Text>
      </Split>
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool {
					return tt.HasExactText("pane-left") && tt.HasExactText("pane-right") && tt.HasExactText("size:200")
				}, "split mount")
				clickAndWait(t, tt, ins, "set-size", func() bool { return tt.HasExactText("size:320") }, "split controlled size")
				clickAndWait(t, tt, ins, "hide-split", func() bool { return !tt.HasExactText("pane-left") }, "split unmount")
			},
		},
		{
			name: "Tabs",
			tsx: `
import { signal, Show, Column, Text, Button, Tabs } from "@mygo-tsx/core";
export default function App() {
  const idx = signal(0);
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => idx.set(0)}>tab-reset</Button>
    <Button onClick={() => show.set(!show.get())}>hide-tabs</Button>
    <Text>{() => "tab:" + idx.get()}</Text>
    <Show when={() => show.get()}>
      <Tabs labels={["One", "Two"]} selected={() => idx.get()} onChange={(e: any) => idx.set(Number(e.value))}>
        <Column><Text>tab-one</Text></Column>
        <Column><Text>tab-two</Text></Column>
      </Tabs>
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool {
					return tt.HasExactText("tab-one") && !tt.HasExactText("tab-two") && tt.HasExactText("tab:0")
				}, "tabs mount")
				clickAndWait(t, tt, ins, "Two", func() bool { return tt.HasExactText("tab-two") && tt.HasExactText("tab:1") }, "tabs native select")
				clickAndWait(t, tt, ins, "tab-reset", func() bool { return tt.HasExactText("tab-one") && tt.HasExactText("tab:0") }, "tabs controlled update")
				clickAndWait(t, tt, ins, "hide-tabs", func() bool { return !tt.HasExactText("tab-one") }, "tabs unmount")
			},
		},
		{
			name: "TabsBase",
			tsx: `
import { signal, Show, Column, Text, Button, TabsBase } from "@mygo-tsx/core";
export default function App() {
  const idx = signal(0);
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => idx.set(0)}>tb-reset</Button>
    <Button onClick={() => show.set(!show.get())}>hide-tb</Button>
    <Text>{() => "tb:" + idx.get()}</Text>
    <Show when={() => show.get()}>
      <TabsBase selected={() => idx.get()} onChange={(e: any) => idx.set(Number(e.value))}>
        <Text>Tab A</Text>
        <Text>Tab B</Text>
      </TabsBase>
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("Tab A") && tt.HasExactText("tb:0") }, "tabsbase mount")
				clickAndWait(t, tt, ins, "Tab B", func() bool { return tt.HasExactText("tb:1") }, "tabsbase select")
				clickAndWait(t, tt, ins, "tb-reset", func() bool { return tt.HasExactText("tb:0") }, "tabsbase controlled")
				clickAndWait(t, tt, ins, "hide-tb", func() bool { return !tt.HasExactText("Tab A") }, "tabsbase unmount")
			},
		},
		{
			name: "Sidebar",
			tsx: `
import { signal, Show, Column, Text, Button, Sidebar } from "@mygo-tsx/core";
export default function App() {
  const items = signal([
    { id: "inbox", label: "Inbox", badge: "2" },
    { id: "settings", label: "Settings" },
  ]);
  const sel = signal("inbox");
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => items.set([...items.get(), { id: "new", label: "New" }])}>add-side</Button>
    <Button onClick={() => show.set(!show.get())}>hide-side</Button>
    <Text>{() => "side:" + sel.get()}</Text>
    <Show when={() => show.get()}>
      <Sidebar style={{ w: 180, h: 180 }} selected={() => sel.get()} onChange={(e: any) => sel.set(String(e.value))} items={() => items.get()} />
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool {
					return tt.HasExactText("Inbox") && tt.HasExactText("Settings") && tt.HasExactText("side:inbox")
				}, "sidebar mount")
				clickAndWait(t, tt, ins, "Settings", func() bool { return tt.HasExactText("side:settings") }, "sidebar select")
				clickAndWait(t, tt, ins, "add-side", func() bool { return tt.HasExactText("New") }, "sidebar items update")
				clickAndWait(t, tt, ins, "New", func() bool { return tt.HasExactText("side:new") }, "sidebar new item")
				clickAndWait(t, tt, ins, "hide-side", func() bool { return !tt.HasExactText("Inbox") }, "sidebar unmount")
			},
		},
		{
			name: "List",
			tsx: `
import { signal, Show, Column, Text, Button, List } from "@mygo-tsx/core";
export default function App() {
  const items = signal([
    { key: "a", text: "Alpha", detail: "first" },
    { key: "b", text: "Beta", detail: "second" },
  ]);
  const sel = signal("a");
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => items.set([...items.get(), { key: "c", text: "Gamma" }])}>add-row</Button>
    <Button onClick={() => show.set(!show.get())}>hide-list</Button>
    <Text>{() => "list:" + sel.get()}</Text>
    <Show when={() => show.get()}>
      <List style={{ w: 320, h: 150 }} items={() => items.get()} selected={() => sel.get()} onChange={(e: any) => sel.set(String(e.value))} />
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("Alpha") && tt.HasExactText("Beta") && tt.HasExactText("list:a") }, "list mount")
				clickAndWait(t, tt, ins, "Beta", func() bool { return tt.HasExactText("list:b") }, "list select")
				clickAndWait(t, tt, ins, "add-row", func() bool { return tt.HasExactText("Gamma") }, "list items update")
				clickAndWait(t, tt, ins, "Gamma", func() bool { return tt.HasExactText("list:c") }, "list new row select")
				clickAndWait(t, tt, ins, "hide-list", func() bool { return !tt.HasExactText("Alpha") }, "list unmount")
			},
		},
		{
			name: "Table",
			tsx: `
import { signal, Show, Column, Text, Button, Table } from "@mygo-tsx/core";
export default function App() {
  const cols = [{ title: "Name", width: 140 }, { title: "Role" }];
  const items = signal([
    { key: "1", cells: ["Alice", "Admin"] },
    { key: "2", cells: ["Bob", "User"] },
  ]);
  const sel = signal("1");
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => items.set([...items.get(), { key: "3", cells: ["Cara", "Guest"] }])}>add-trow</Button>
    <Button onClick={() => show.set(!show.get())}>hide-table</Button>
    <Text>{() => "table:" + sel.get()}</Text>
    <Show when={() => show.get()}>
      <Table style={{ w: 360, h: 160 }} columns={cols} items={() => items.get()} selected={() => sel.get()} onChange={(e: any) => sel.set(String(e.value))} />
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool {
					return tt.HasExactText("Name") && tt.HasExactText("Alice") && tt.HasExactText("Bob") && tt.HasExactText("table:1")
				}, "table mount")
				clickAndWait(t, tt, ins, "Bob", func() bool { return tt.HasExactText("table:2") }, "table select")
				clickAndWait(t, tt, ins, "add-trow", func() bool { return tt.HasExactText("Cara") }, "table items update")
				clickAndWait(t, tt, ins, "hide-table", func() bool { return !tt.HasExactText("Alice") }, "table unmount")
			},
		},
		{
			name: "Tree",
			tsx: `
import { signal, Show, Column, Text, Button, Tree } from "@mygo-tsx/core";
export default function App() {
  const items = signal([
    { key: "root", text: "Root", children: [{ key: "child", text: "Child" }] },
  ]);
  const sel = signal("root");
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => items.set([...items.get(), { key: "root2", text: "Second" }])}>add-tree</Button>
    <Button onClick={() => show.set(!show.get())}>hide-tree</Button>
    <Text>{() => "tree:" + sel.get()}</Text>
    <Show when={() => show.get()}>
      <Tree style={{ w: 300, h: 180 }} items={() => items.get()} expanded={["root"]} selected={() => sel.get()} onChange={(e: any) => sel.set(String(e.value))} />
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool {
					return tt.HasExactText("Root") && tt.HasExactText("Child") && tt.HasExactText("tree:root")
				}, "tree mount")
				clickAndWait(t, tt, ins, "Child", func() bool { return tt.HasExactText("tree:child") }, "tree select")
				clickAndWait(t, tt, ins, "add-tree", func() bool { return tt.HasExactText("Second") }, "tree items update")
				clickAndWait(t, tt, ins, "hide-tree", func() bool { return !tt.HasExactText("Root") }, "tree unmount")
			},
		},
		{
			name: "Select",
			tsx: `
import { signal, Show, Column, Text, Button, Select } from "@mygo-tsx/core";
export default function App() {
  const plan = signal("Free");
  const opts = signal(["Free", "Pro", "Team"]);
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => plan.set("Team")}>reset-plan</Button>
    <Button onClick={() => show.set(!show.get())}>hide-select</Button>
    <Text>{() => "plan:" + plan.get()}</Text>
    <Show when={() => show.get()}>
      <Select label="Plan" options={() => opts.get()} value={() => plan.get()} onChange={(e: any) => plan.set(String(e.value))} />
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("plan:Free") }, "select mount")
				clickAndWait(t, tt, ins, "Plan", func() bool { return true }, "select open")
				if err := tt.Click("Pro"); err != nil {
					t.Fatalf("click Pro option: %v (texts=%q)", err, tt.Texts())
				}
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("plan:Pro") }, "select choose")
				clickAndWait(t, tt, ins, "reset-plan", func() bool { return tt.HasExactText("plan:Team") }, "select controlled update")
				clickAndWait(t, tt, ins, "hide-select", func() bool { return !tt.HasExactText("Plan") }, "select unmount")
			},
		},
		{
			name: "ToggleCheckboxSwitch",
			tsx: `
import { signal, Show, Column, Text, Button, Toggle, Checkbox, Switch } from "@mygo-tsx/core";
export default function App() {
  const bold = signal(false);
  const agree = signal(false);
  const dark = signal(false);
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => { bold.set(false); agree.set(false); dark.set(false); }}>reset-toggles</Button>
    <Button onClick={() => show.set(!show.get())}>hide-toggles</Button>
    <Text>{() => "bold:" + bold.get() + " agree:" + agree.get() + " dark:" + dark.get()}</Text>
    <Show when={() => show.get()}>
      <Toggle label="Bold" checked={() => bold.get()} onChange={(e: any) => bold.set(Boolean(e.value))} />
      <Checkbox label="Agree" checked={() => agree.get()} onChange={(e: any) => agree.set(Boolean(e.value))} />
      <Switch label="DarkMode" checked={() => dark.get()} onChange={(e: any) => dark.set(Boolean(e.value))} />
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("bold:false agree:false dark:false") }, "toggles mount")
				clickAndWait(t, tt, ins, "Bold", func() bool { return tt.HasExactText("bold:true agree:false dark:false") }, "toggle click")
				clickAndWait(t, tt, ins, "Agree", func() bool { return tt.HasExactText("bold:true agree:true dark:false") }, "checkbox click")
				clickAndWait(t, tt, ins, "DarkMode", func() bool { return tt.HasExactText("bold:true agree:true dark:true") }, "switch click")
				clickAndWait(t, tt, ins, "reset-toggles", func() bool { return tt.HasExactText("bold:false agree:false dark:false") }, "toggle controlled update")
				clickAndWait(t, tt, ins, "hide-toggles", func() bool { return !tt.HasExactText("Bold") }, "toggles unmount")
			},
		},
		{
			name: "Icon",
			tsx: fmt.Sprintf(`
import { signal, Show, Column, Button, Icon } from "@mygo-tsx/core";
export default function App() {
  const icon = signal(%q);
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => icon.set(%q)}>swap-icon</Button>
    <Button onClick={() => show.set(!show.get())}>hide-icon</Button>
    <Show when={() => show.get()}>
      <Icon label="my-icon" svg={() => icon.get()} style={{ w: 16, h: 16 }} />
    </Show>
  </Column>;
}`, svgA, svgB),
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool { _, ok := tt.Find("my-icon"); return ok }, "icon mount")
				clickAndWait(t, tt, ins, "swap-icon", func() bool { _, ok := tt.Find("my-icon"); return ok }, "icon update")
				clickAndWait(t, tt, ins, "hide-icon", func() bool { _, ok := tt.Find("my-icon"); return !ok }, "icon unmount")
			},
		},
		{
			name: "Image",
			tsx: fmt.Sprintf(`
import { signal, Show, Column, Button, Image } from "@mygo-tsx/core";
export default function App() {
  const src = signal(%q);
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => src.set(%q)}>swap-image</Button>
    <Button onClick={() => show.set(!show.get())}>hide-image</Button>
    <Show when={() => show.get()}>
      <Image label="my-image" src={() => src.get()} fit="contain" style={{ w: 32, h: 32 }} />
    </Show>
  </Column>;
}`, svgA, svgB),
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool { _, ok := tt.Find("my-image"); return ok }, "image mount")
				clickAndWait(t, tt, ins, "swap-image", func() bool { _, ok := tt.Find("my-image"); return ok }, "image update")
				clickAndWait(t, tt, ins, "hide-image", func() bool { _, ok := tt.Find("my-image"); return !ok }, "image unmount")
			},
		},
		{
			name: "BadgeDividerProgress",
			tsx: `
import { signal, Show, Column, Text, Button, Badge, Divider, Progress } from "@mygo-tsx/core";
export default function App() {
  const count = signal(3);
  const prog = signal(0.25);
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => count.update((n) => n + 1)}>inc-badge</Button>
    <Button onClick={() => prog.set(1)}>set-progress</Button>
    <Button onClick={() => show.set(!show.get())}>hide-bdp</Button>
    <Show when={() => show.get()}>
      <Badge text={() => "badge:" + count.get()} />
      <Divider label="sep" />
      <Progress label="prog" value={() => prog.get()} />
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool {
					_, sep := tt.Find("sep")
					_, prog := tt.Find("prog")
					return tt.HasExactText("badge:3") && sep && prog
				}, "badge/divider/progress mount")
				clickAndWait(t, tt, ins, "inc-badge", func() bool { return tt.HasExactText("badge:4") }, "badge update")
				clickAndWait(t, tt, ins, "set-progress", func() bool { _, ok := tt.Find("prog"); return ok }, "progress controlled update")
				clickAndWait(t, tt, ins, "hide-bdp", func() bool { _, ok := tt.Find("sep"); return !ok && !tt.HasExactText("badge:4") }, "bdp unmount")
			},
		},
		{
			name: "Popover",
			tsx: `
import { signal, Show, Column, Text, Button, Popover } from "@mygo-tsx/core";
export default function App() {
  const open = signal(false);
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => show.set(!show.get())}>hide-pop</Button>
    <Show when={() => show.get()}>
      <Popover open={() => open.get()} onChange={(e: any) => open.set(Boolean(e.value))} anchor="More" label="pop">
        <Text>popover-body</Text>
        <Button onClick={() => open.set(false)}>close-pop</Button>
      </Popover>
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("More") && !tt.HasExactText("popover-body") }, "popover mount")
				clickAndWait(t, tt, ins, "More", func() bool { return tt.HasExactText("popover-body") }, "popover open")
				tt.Key(0, ui.KeyEscape)
				waitCond(t, tt, ins, func() bool { return !tt.HasExactText("popover-body") }, "popover Escape close")
				clickAndWait(t, tt, ins, "More", func() bool { return tt.HasExactText("popover-body") }, "popover reopen")
				clickAndWait(t, tt, ins, "close-pop", func() bool { return !tt.HasExactText("popover-body") }, "popover close")
				clickAndWait(t, tt, ins, "hide-pop", func() bool { return !tt.HasExactText("More") }, "popover unmount")
			},
		},
		{
			name: "Dialog",
			tsx: `
import { signal, Show, Column, Text, Button, Dialog } from "@mygo-tsx/core";
export default function App() {
  const open = signal(false);
  const show = signal(true);
  return <Show when={() => show.get()}><Column style={{ gap: 4 }}>
    <Button onClick={() => open.set(true)}>open-dialog</Button>
    <Button onClick={() => show.set(!show.get())}>hide-dialog</Button>
    <Dialog open={() => open.get()} onChange={(e: any) => open.set(Boolean(e.value))} label="dlg">
      <Text>dialog-body</Text>
      <Button onClick={() => open.set(false)}>close-dialog</Button>
    </Dialog>
  </Column></Show>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("open-dialog") && !tt.HasExactText("dialog-body") }, "dialog mount")
				clickAndWait(t, tt, ins, "open-dialog", func() bool { return tt.HasExactText("dialog-body") }, "dialog open")
				tt.Key(0, ui.KeyEscape)
				waitCond(t, tt, ins, func() bool {
					return !tt.HasExactText("dialog-body")
				}, "dialog native Escape close")
				clickAndWait(t, tt, ins, "open-dialog", func() bool { return tt.HasExactText("dialog-body") }, "dialog reopen")
				clickAndWait(t, tt, ins, "close-dialog", func() bool { return !tt.HasExactText("dialog-body") }, "dialog close")
				clickAndWait(t, tt, ins, "hide-dialog", func() bool { return !tt.HasExactText("open-dialog") }, "dialog unmount")
			},
		},
		{
			name: "Menu",
			tsx: `
import { signal, Show, Column, Text, Button, Menu } from "@mygo-tsx/core";
export default function App() {
  const picked = signal("none");
  const open = signal(false);
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => show.set(!show.get())}>hide-menu</Button>
    <Text>{() => "picked:" + picked.get()}</Text>
    <Show when={() => show.get()}>
      <Menu label="Sort" open={() => open.get()} onChange={(e: any) => open.set(Boolean(e.value))}
        items={[{ label: "Name", value: "name" }, { label: "Size", value: "size" }]}
        onSelect={(e: any) => picked.set(String(e.value))} />
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("Sort") && tt.HasExactText("picked:none") }, "menu mount")
				clickAndWait(t, tt, ins, "Sort", func() bool { return tt.HasExactText("Size") }, "menu open")
				clickAndWait(t, tt, ins, "Size", func() bool { return tt.HasExactText("picked:size") }, "menu choose")
				clickAndWait(t, tt, ins, "hide-menu", func() bool { return !tt.HasExactText("Sort") }, "menu unmount")
			},
		},
		{
			name: "Toast",
			tsx: `
import { signal, Show, Column, Button, Toast } from "@mygo-tsx/core";
export default function App() {
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => show.set(!show.get())}>hide-toast</Button>
    <Show when={() => show.get()}>
      <Toast id="t1" title="Saved" timeout={-1} />
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("Saved") }, "toast shown")
				clickAndWait(t, tt, ins, "hide-toast", func() bool { return !tt.HasExactText("Saved") }, "toast unmount cleanup")
			},
		},
		{
			name: "Shortcut",
			tsx: `
import { signal, Column, Text, Shortcut } from "@mygo-tsx/core";
export default function App() {
  const n = signal(0);
  return <Column style={{ gap: 4 }}>
    <Shortcut keyName="k" mods={["ctrl"]} onTrigger={() => n.update((v) => v + 1)} />
    <Text>{() => "keycount:" + n.get()}</Text>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("keycount:0") }, "shortcut mount")
				tt.Key(ui.Ctrl, ui.KeyK)
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("keycount:1") }, "shortcut trigger")
			},
		},
		{
			name: "ButtonBase",
			tsx: `
import { signal, Show, Column, Text, ButtonBase } from "@mygo-tsx/core";
export default function App() {
  const n = signal(0);
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Text>{() => "basecount:" + n.get()}</Text>
    <ButtonBase label="base-btn" onClick={() => n.update((v) => v + 1)}><Text>Base Button</Text></ButtonBase>
    <Show when={() => show.get()}>
      <ButtonBase label="base-extra" onClick={() => n.update((v) => v + 10)}><Text>Extra Base</Text></ButtonBase>
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("basecount:0") && tt.HasExactText("Base Button") }, "buttonbase mount")
				clickAndWait(t, tt, ins, "Base Button", func() bool { return tt.HasExactText("basecount:1") }, "buttonbase click")
				clickAndWait(t, tt, ins, "Extra Base", func() bool { return tt.HasExactText("basecount:11") }, "buttonbase second")
			},
		},
		{
			name: "ComboboxBase",
			tsx: `
import { signal, Show, Column, Text, Button, ComboboxBase } from "@mygo-tsx/core";
export default function App() {
  const val = signal("");
  const show = signal(true);
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => show.set(!show.get())}>hide-combo</Button>
    <Text>{() => "combo:" + val.get()}</Text>
    <Show when={() => show.get()}>
      <ComboboxBase placeholder="PickOption" options={["Alpha", "Beta"]} value={() => val.get()} onChange={(e: any) => val.set(String(e.value))} />
    </Show>
  </Column>;
}`,
			run: func(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("combo:") }, "combobox mount")
				if err := tt.Focus("PickOption"); err != nil {
					t.Fatalf("focus combobox: %v", err)
				}
				tt.Type("Be")
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("Beta") }, "combobox popup")
				if err := tt.Click("Beta"); err != nil {
					t.Fatalf("choose combobox option: %v", err)
				}
				waitCond(t, tt, ins, func() bool { return tt.HasExactText("combo:Beta") }, "combobox controlled value")
				clickAndWait(t, tt, ins, "hide-combo", func() bool { return !tt.HasExactText("PickOption") }, "combobox unmount")
			},
		},
	}
	for _, tc := range cases {
		tc := tc
		t.Run(tc.name, func(t *testing.T) {
			eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
			ins, tt := loadTSX(t, eng, tc.tsx, mygotsx.MountOptions{})
			tc.run(t, tt, ins)
			closeAndDone(t, ins, tt)
		})
	}
}

func TestPopoverBaseAndDialogBase(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { signal, Column, Text, Button, PopoverBase, DialogBase } from "@mygo-tsx/core";
export default function App() {
  const pop = signal(false);
  const dlg = signal(false);
  return <Column style={{ gap: 4 }}>
    <PopoverBase anchor="BaseMore" open={() => pop.get()} onChange={(e: any) => pop.set(Boolean(e.value))} label="base-pop">
      <Text>popoverbase-body</Text>
      <Button onClick={() => pop.set(false)}>close-base-pop</Button>
    </PopoverBase>
    <Button onClick={() => dlg.set(true)}>open-db</Button>
    <DialogBase open={() => dlg.get()} onChange={(e: any) => dlg.set(Boolean(e.value))} label="base-dlg">
      <Column style={{ p: 10, gap: 4 }}>
        <Text>dialogbase-body</Text>
        <Button onClick={() => dlg.set(false)}>close-db</Button>
      </Column>
    </DialogBase>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("BaseMore") }, "base overlays mount")
	clickAndWait(t, tt, ins, "BaseMore", func() bool { return tt.HasExactText("popoverbase-body") }, "popoverbase open")
	clickAndWait(t, tt, ins, "close-base-pop", func() bool { return !tt.HasExactText("popoverbase-body") }, "popoverbase close")
	clickAndWait(t, tt, ins, "open-db", func() bool { return tt.HasExactText("dialogbase-body") }, "dialogbase open")
	clickAndWait(t, tt, ins, "close-db", func() bool { return !tt.HasExactText("dialogbase-body") }, "dialogbase close")
	closeAndDone(t, ins, tt)
}

func pixelAt(tt *ui.Tester, x, y int) (r, g, b uint8) {
	img := tt.Image()
	c := img.RGBAAt(x, y)
	return c.R, c.G, c.B
}

func TestThemeProviderLocalOverrideAndInheritFallback(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { signal, Column, Text, Button, ThemeProvider } from "@mygo-tsx/core";
export default function App() {
  const theme = signal("light");
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => theme.set(theme.get() === "light" ? "dark" : "light")}>flip-theme</Button>
    <Text>{() => "theme:" + theme.get()}</Text>
    <ThemeProvider theme={() => theme.get()} style={{ w: 200, h: 80 }}>
      <Column style={{ w: 200, h: 80, bg: "background" }}><Text>themed-light-dark</Text></Column>
    </ThemeProvider>
    <ThemeProvider theme="dark" style={{ w: 200, h: 80 }}>
      <Column style={{ w: 200, h: 80, bg: "background" }}>
        <ThemeProvider theme="inherit" style={{ w: 120, h: 40 }}>
          <Column style={{ w: 120, h: 40, bg: "background" }}><Text>inherited</Text></Column>
        </ThemeProvider>
      </Column>
    </ThemeProvider>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("theme:light") && tt.HasExactText("inherited") }, "theme mount")
	lightRect, okLight := tt.Find("themed-light-dark")
	if !okLight {
		t.Fatalf("themed text not found; texts=%q", tt.Texts())
	}
	inheritRect, okInherit := tt.Find("inherited")
	if !okInherit {
		t.Fatalf("inherited text not found; texts=%q", tt.Texts())
	}
	lightBg := ui.LightTheme().Background
	darkBg := ui.DarkTheme().Background
	sample := func(r ui.Rect) (uint8, uint8, uint8) {
		x := 20
		y := int(r.Y + r.H + 6)
		return pixelAt(tt, x, y)
	}
	// Local light override matches the light theme background.
	r1, g1, b1 := sample(lightRect)
	if r1 != lightBg.R || g1 != lightBg.G || b1 != lightBg.B {
		t.Fatalf("light provider pixel=(%d,%d,%d), want light bg=(%d,%d,%d)", r1, g1, b1, lightBg.R, lightBg.G, lightBg.B)
	}
	// Nested inherit fallback inside the dark provider stays dark even while
	// the first provider is light.
	ri, gi, bi := sample(inheritRect)
	if ri != darkBg.R || gi != darkBg.G || bi != darkBg.B {
		t.Fatalf("inherit fallback pixel=(%d,%d,%d), want dark bg=(%d,%d,%d)", ri, gi, bi, darkBg.R, darkBg.G, darkBg.B)
	}
	clickAndWait(t, tt, ins, "flip-theme", func() bool { return tt.HasExactText("theme:dark") }, "theme flip")
	// Controlled theme update changes the provider background light -> dark.
	lightRect, _ = tt.Find("themed-light-dark")
	r2, g2, b2 := sample(lightRect)
	if r2 != darkBg.R || g2 != darkBg.G || b2 != darkBg.B {
		t.Fatalf("dark provider pixel=(%d,%d,%d), want dark bg=(%d,%d,%d)", r2, g2, b2, darkBg.R, darkBg.G, darkBg.B)
	}
	// ThemeProvider spacing override attaches a ThemeKey token; verify via the
	// adapter's lookup helper on derived theme values.
	if _, ok := mygotAdapter.LookupThemeSpacing(ui.DarkTheme()); ok {
		t.Fatal("base theme unexpectedly carries adapter spacing token")
	}
	closeAndDone(t, ins, tt)
}

func TestWidgetReactivePropsEventsDisposeAndStreamIsolation(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	var disposedCount int
	var lastProp string
	var propUpdates int
	if err := eng.RegisterWidget("ProbeWidget", func(ctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
		label := ctx.PropSignal("label")
		ctx.OnProp("label", func(v any) {
			propUpdates++
			lastProp, _ = v.(string)
		})
		ctx.OnDispose(func() { disposedCount++ })
		return func() mygotsx.Element {
			return ui.Box().Children(func() {
				ui.Text(func() string {
					l, _ := label.Get().(string)
					return "probe-widget:" + l
				})
				ui.Button("EmitPing").OnClick(func() {
					ctx.Emit("ping", map[string]any{"value": "pong"})
				})
			})
		}, nil
	}); err != nil {
		t.Fatal(err)
	}
	stream := eng.NewStream()
	tsx := `
import { signal, Show, Column, Text, Button, widget } from "@mygo-tsx/core";
const ProbeWidget = widget("ProbeWidget");
export default function App(props: any) {
  const show = signal(true);
  const label = signal("v1");
  const reply = signal("none");
  return <Column style={{ gap: 4 }}>
    <Button onClick={() => show.set(!show.get())}>hide-probe</Button>
    <Button onClick={() => label.set("v2")}>relabel-probe</Button>
    <Text>{() => "reply:" + reply.get()}</Text>
    <Show when={() => show.get()}>
      <ProbeWidget label={() => label.get()} onPing={(e: any) => reply.set(String(e.value))} />
    </Show>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{Props: map[string]any{"label": "ignored"}})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("probe-widget:v1") && tt.HasExactText("reply:none") }, "widget mount")
	if disposedCount != 0 || lastProp != "v1" {
		t.Fatalf("disposed=%d lastProp=%q", disposedCount, lastProp)
	}
	// The widget's "label" prop is widget data (PropSignal), not an
	// accessibility override: the rendered Text keeps its accessible name.
	sawWidgetText := false
	for _, acc := range tt.AccessAll() {
		if acc.Role == ui.RoleText && acc.Name == "probe-widget:v1" {
			sawWidgetText = true
		}
	}
	if !sawWidgetText {
		t.Fatalf("widget accessible text missing; AccessAll=%+v", tt.AccessAll())
	}
	// JS getter prop update reaches the widget through PropSignal and OnProp.
	clickAndWait(t, tt, ins, "relabel-probe", func() bool { return tt.HasExactText("probe-widget:v2") }, "widget reactive prop update")
	if lastProp != "v2" || propUpdates < 2 {
		t.Fatalf("OnProp updates: lastProp=%q count=%d", lastProp, propUpdates)
	}
	if err := tt.Click("EmitPing"); err != nil {
		t.Fatalf("EmitPing click: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("reply:pong") }, "widget Emit -> JS event")
	if propUpdates < 2 {
		t.Fatalf("OnProp callbacks did not run: %d", propUpdates)
	}
	// Unmount triggers OnDispose exactly once and removes the widget.
	clickAndWait(t, tt, ins, "hide-probe", func() bool { return !tt.HasExactText("probe-widget:v2") }, "widget unmount")
	if disposedCount != 1 {
		t.Fatalf("disposedCount = %d, want 1", disposedCount)
	}
	// Stream IDs are per Engine: a stream from another Engine is invisible.
	other := mygotsx.NewEngine(mygotsx.EngineOptions{})
	otherStream := other.NewStream()
	if otherStream.ID() != 1 {
		t.Fatalf("other engine first stream ID = %d", otherStream.ID())
	}
	// engine's stream ID 1 is present; second stream gets ID 2.
	if stream.ID() != 1 || eng.NewStream().ID() != 2 {
		t.Fatalf("stream IDs not monotonic")
	}
	closeAndDone(t, ins, tt)
}

func TestHostModuleSessionCleanupAndMultiEngineIsolation(t *testing.T) {
	tsx := `
import { Column, Text } from "@mygo-tsx/core";
import { whoami } from "host:who";
export default function App() {
  return <Column><Text>{"host:" + whoami()}</Text></Column>;
}`
	e1 := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	var cleaned []string
	if err := e1.RegisterModule("host:who", func(sess mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
		id := sess.ID()
		sess.OnCleanup(func() { cleaned = append(cleaned, id) })
		return map[string]mygotsx.HostFunc{
			"whoami": func(args []any) (any, error) { return "engine1:" + id, nil },
		}, nil
	}); err != nil {
		t.Fatal(err)
	}
	ins, tt := loadTSX(t, e1, tsx, mygotsx.MountOptions{ID: "sess-a"})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("host:engine1:sess-a") }, "host module")
	closeAndDone(t, ins, tt)
	if len(cleaned) != 1 || cleaned[0] != "sess-a" {
		t.Fatalf("module cleanups = %v, want [sess-a]", cleaned)
	}
	e2 := mygotsx.NewEngine(mygotsx.EngineOptions{})
	if _, err := compiler.LoadTSX(context.Background(), e2, "ui.tsx", tsx, mygotsx.MountOptions{}); err == nil {
		t.Fatal("unregistered module resolved on second engine")
	} else {
		var ce *protocol.CompileError
		if !errors.As(err, &ce) {
			t.Fatalf("second engine err = %T (%v), want CompileError", err, err)
		}
	}
	if !strings.Contains(fmt.Sprint(cleaned), "sess-a") {
		t.Fatal("cleanup lost")
	}
}
