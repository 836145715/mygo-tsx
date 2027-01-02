import assert from "node:assert/strict";
import { Text, signal, __mountComponent, __dispatchEvent, __flushForTests } from "@mygo-tsx/core";
import { ops, errors, __resetBridge } from "../../core/test/bridge-stub.mjs";
import {
  HeadlessSidebar,
  HeadlessSplitPane,
  HeadlessResizableGroup,
  HeadlessWorkspace,
  HeadlessInspector,
  HeadlessNavigationSplitView,
  HeadlessTitleBar,
  HeadlessNavigationStack,
  HeadlessDocumentTabs,
  HeadlessBreadcrumb,
  HeadlessKeyboardHint,
  HeadlessFindBar,
  HeadlessUndoRedo,
  UIArcBreadcrumb,
  UIArcPagination,
  UIArcSteps,
  UIArcDocumentTabs,
  UIArcTitleBar,
  UIArcSidebarToggle,
  UIArcScaffold,
  UIArcSidebar,
  UIArcSplitPane,
  UIArcScrollArea,
  UIArcFlyoutSurface,
  UIArcToolbarBar,
  UIArcStatusBar,
  UIArcThemeUtilities,
  UIArcThemeSwitch,
  UIArcAccentSwatches,
  UIArcStatCard,
  UIArcPropertyList,
  UIArcKeyValue,
  UIArcBlocksChrome,
  createAppearance,
} from "../src/index.ts";

function reset() {
  __resetBridge();
  ops.length = 0;
  errors.length = 0;
}

function created(type, pred = () => true) {
  return ops.find((o) => o.op === "createNode" && o.type === type && pred(o));
}

function latest(type, pred = () => true) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "createNode" && o.type === type && pred(o)) return o;
  }
  return undefined;
}

function resolved(v) {
  return typeof v === "function" ? v() : v;
}

function eventFor(node, event) {
  return ops.find((o) => o.op === "addEvent" && o.id === node.id && o.event === event);
}

function latestProp(node, key) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "setProp" && o.id === node.id && o.key === key) return o.value;
  }
  return node.props[key];
}

function styleOfNode(node) {
  const id = Number(resolved(latestProp(node, "style")));
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "registerStyles" && o.styles && o.styles[id]) return o.styles[id];
  }
  return {};
}

function clickNode(node) {
  const ev = eventFor(node, "click");
  assert.ok(ev, "missing click listener on " + node.type);
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "click", target: node.id }));
  __flushForTests();
}

function fireKey(node, key, mods = []) {
  const ev = eventFor(node, "keydown");
  assert.ok(ev, "missing keydown listener on " + node.type);
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "keydown", target: node.id, key, mods, repeat: false }));
  __flushForTests();
}

function firePointer(node, payload) {
  const ev = eventFor(node, "pointer");
  assert.ok(ev, "missing pointer listener on " + node.type);
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "pointer", target: node.id, ...payload }));
  __flushForTests();
}

// HeadlessSidebar: reference tree semantics (RoleTree root, RoleTreeItem
// rows/groups, native scroll viewport), group collapse, selection and rail toggle.
{
  reset();
  const selected = signal("inbox");
  const changes = [];
  __mountComponent(() =>
    HeadlessSidebar({
      label: "Mail",
      title: "Mail",
      selected,
      collapsible: true,
      onSelect: (id) => changes.push(id),
      groups: [
        {
          id: "mail",
          label: "Mail",
          items: [
            { id: "inbox", label: "Inbox", badge: "3" },
            { id: "drafts", label: "Drafts" },
          ],
        },
      ],
    })
  );
  const tree = created(
    "Column",
    (o) => o.props.role === "tree" && resolved(o.props.label) === "Mail"
  );
  assert.ok(tree, "sidebar root is a labelled role=tree column");
  assert.equal(resolved(tree.props.focusable), true);
  assert.ok(created("ScrollView"), "sidebar body uses the native scroll viewport");
  const groupHeader = created(
    "Row",
    (o) => o.props.role === "treeitem" && resolved(o.props.label) === "Mail"
  );
  assert.ok(groupHeader);
  assert.equal(resolved(latestProp(groupHeader, "accessExpanded")), true);
  clickNode(groupHeader);
  assert.equal(resolved(latestProp(groupHeader, "accessExpanded")), false);
  assert.ok(ops.some((o) => o.op === "removeChild"), "collapsing a group unmounts its items");
  clickNode(groupHeader);
  assert.equal(resolved(latestProp(groupHeader, "accessExpanded")), true);
  const itemRows = ops
    .filter(
      (o) =>
        o.op === "createNode" &&
        o.type === "Row" &&
        o.props.role === "treeitem" &&
        o.props.label === undefined
    )
    .slice(-2);
  assert.equal(itemRows.length, 2, "group items are unlabelled role=treeitem rows");
  const drafts = itemRows[1];
  assert.equal(resolved(latestProp(drafts, "checked")), false);
  clickNode(drafts);
  assert.equal(selected.get(), "drafts");
  assert.deepEqual(changes, ["drafts"]);
  assert.equal(resolved(latestProp(drafts, "checked")), true);
  const collapseButton = created("ButtonBase", (o) => resolved(o.props.label) === "Collapse sidebar");
  assert.ok(collapseButton);
  clickNode(collapseButton);
  assert.equal(latestProp(collapseButton, "label"), "Expand sidebar");
  assert.equal(errors.length, 0);
}

// HeadlessSidebar flat items + keyboard Down/Up: reference tree selection and
// checked state without per-item tab stops.
{
  reset();
  const selected = signal("a");
  const changes = [];
  __mountComponent(() =>
    HeadlessSidebar({
      label: "Flat nav",
      selected,
      onSelect: (id) => changes.push(id),
      items: [
        { id: "a", label: "Alpha" },
        { id: "b", label: "Beta" },
      ],
    })
  );
  const tree = created(
    "Column",
    (o) => o.props.role === "tree" && resolved(o.props.label) === "Flat nav"
  );
  assert.ok(tree);
  const rows = ops.filter(
    (o) => o.op === "createNode" && o.type === "Row" && o.props.role === "treeitem"
  );
  assert.equal(rows.length, 2);
  assert.equal(resolved(latestProp(rows[0], "checked")), true);
  assert.equal(resolved(latestProp(rows[1], "checked")), false);
  fireKey(tree, "down");
  assert.equal(selected.get(), "b");
  assert.equal(resolved(latestProp(rows[0], "checked")), false);
  assert.equal(resolved(latestProp(rows[1], "checked")), true);
  fireKey(tree, "up");
  assert.equal(selected.get(), "a");
  assert.deepEqual(changes, ["b", "a"]);
  assert.equal(errors.length, 0);
}

// HeadlessSplitPane: delegates layout/limits/collapse to the native Split host.
{
  reset();
  const size = signal(180);
  const changes = [];
  __mountComponent(() =>
    HeadlessSplitPane({
      size,
      minSize: 100,
      maxSize: 300,
      secondMin: 120,
      step: 10,
      first: "First",
      second: "Second",
      onSizeChange: (n) => changes.push(n),
    })
  );
  const split = created("Split");
  assert.ok(split, "native Split host");
  assert.equal(resolved(split.props.size), 180);
  assert.equal(split.props.orientation, "horizontal");
  assert.deepEqual(resolved(split.props.limits), { firstMin: 100, firstMax: 300, secondMin: 120 });
  const ev = eventFor(split, "change");
  assert.ok(ev, "split change listener");
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "change", target: split.id, value: 220 }));
  __flushForTests();
  assert.equal(size.get(), 220);
  assert.ok(changes.includes(220));
  assert.equal(errors.length, 0);
}

// HeadlessResizableGroup: two handles, pointer drag and keyboard resize on pane pair.
{
  reset();
  const sizes = signal([160, 160, 160]);
  const items = [
    { id: "a", label: "A", content: "Alpha" },
    { id: "b", label: "B", content: "Beta" },
    { id: "c", label: "C", content: "Gamma" },
  ];
  __mountComponent(() =>
    HeadlessResizableGroup({ items, sizes, minSize: 60, step: 10 })
  );
  const handles = ops.filter((o) => o.op === "createNode" && o.type === "Box" && o.props.role === "separator");
  assert.equal(handles.length, 2);
  firePointer(handles[0], { kind: "press", button: 0, windowX: 10, windowY: 10 });
  firePointer(handles[0], { kind: "move", windowX: 30, windowY: 10 });
  assert.deepEqual(sizes.get(), [180, 140, 160]);
  firePointer(handles[0], { kind: "release", windowX: 30, windowY: 10 });
  fireKey(handles[1], "left");
  assert.deepEqual(sizes.get(), [180, 130, 170]);
  assert.equal(errors.length, 0);
}

// HeadlessWorkspace: sidebar/main/inspector slots and visibility toggles.
{
  reset();
  const sidebarOpen = signal(true);
  __mountComponent(() =>
    HeadlessWorkspace({
      label: "Shell",
      sidebarOpen,
      sidebar: "Sidebar slot",
      inspector: "Inspector slot",
      children: "Main slot",
    })
  );
  assert.ok(ops.some((o) => o.op === "createText" && o.text === "Sidebar slot"));
  assert.ok(ops.some((o) => o.op === "createText" && o.text === "Main slot"));
  assert.ok(ops.some((o) => o.op === "createText" && o.text === "Inspector slot"));
  ops.length = 0;
  sidebarOpen.set(false);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "removeChild"), "closing sidebar should unmount it");
  assert.equal(errors.length, 0);
}

// HeadlessInspector: sections, row action and collapse.
{
  reset();
  const actions = [];
  __mountComponent(() =>
    HeadlessInspector({
      title: "Properties",
      sections: [
        {
          id: "layout",
          title: "Layout",
          rows: [
            { id: "width", label: "Width", value: "fill", actions: [{ id: "reset", label: "Reset width" }] },
          ],
        },
      ],
      onAction: (action, row, section) => actions.push(action.id + ":" + row.id + ":" + section.id),
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "Properties"));
  assert.ok(created("Text", (o) => o.props.text === "fill"));
  const actionButton = created("ButtonBase", (o) => resolved(o.props.label) === "Reset width");
  assert.ok(actionButton);
  clickNode(actionButton);
  assert.deepEqual(actions, ["reset:width:layout"]);
  const header = created("ButtonBase", (o) => resolved(o.props.label) === "Layout");
  assert.ok(header);
  clickNode(header);
  assert.equal(latestProp(header, "accessExpanded"), false);
  assert.equal(errors.length, 0);
}

// HeadlessInspector trailing pane: splitter sizing, reset and collapse.
{
  reset();
  const width = signal(220);
  const collapsed = signal(false);
  __mountComponent(() =>
    HeadlessInspector({
      pane: {
        width,
        collapsed,
        reset: 220,
        limits: { firstMin: 100, secondMin: 80, secondMax: 300 },
      },
      content: "Document body",
      inspector: "Inspector body",
    })
  );
  assert.ok(ops.some((o) => o.op === "createText" && o.text === "Document body"));
  assert.ok(ops.some((o) => o.op === "createText" && o.text === "Inspector body"));
  const splitter = created("Box", (o) => o.props.role === "splitter" && resolved(o.props.label) === "Inspector divider");
  assert.ok(splitter);
  fireKey(splitter, "left");
  assert.equal(width.get(), 230);
  fireKey(splitter, "right");
  assert.equal(width.get(), 220);
  firePointer(splitter, { kind: "press", button: 0, windowX: 200, windowY: 10 });
  firePointer(splitter, { kind: "move", windowX: 180, windowY: 10 });
  assert.equal(width.get(), 240);
  firePointer(splitter, { kind: "release", windowX: 180, windowY: 10 });
  firePointer(splitter, { kind: "press", button: 0, windowX: 100, windowY: 10, clicks: 2 });
  assert.equal(width.get(), 220);
  collapsed.set(true);
  __flushForTests();
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.id === splitter.id && o.key === "hidden" && o.value === true),
    "collapsed inspector hides its splitter"
  );
  assert.equal(errors.length, 0);
}

// HeadlessNavigationSplitView: sidebar/detail split, splitter resize and collapse.
{
  reset();
  const width = signal(180);
  const collapsed = signal(false);
  __mountComponent(() =>
    HeadlessNavigationSplitView({
      pane: {
        width,
        collapsed,
        reset: 180,
        limits: { firstMin: 100, firstMax: 300, secondMin: 120 },
      },
      compactWidth: -1,
      sidebar: "Sidebar body",
      detail: "Detail body",
    })
  );
  assert.ok(ops.some((o) => o.op === "createText" && o.text === "Sidebar body"));
  assert.ok(ops.some((o) => o.op === "createText" && o.text === "Detail body"));
  const splitter = created("Box", (o) => o.props.role === "splitter" && resolved(o.props.label) === "Navigation divider");
  assert.ok(splitter);
  fireKey(splitter, "right");
  assert.equal(width.get(), 190);
  fireKey(splitter, "left");
  assert.equal(width.get(), 180);
  firePointer(splitter, { kind: "press", button: 0, windowX: 100, windowY: 10 });
  firePointer(splitter, { kind: "move", windowX: 140, windowY: 10 });
  assert.equal(width.get(), 220);
  firePointer(splitter, { kind: "release", windowX: 140, windowY: 10 });
  firePointer(splitter, { kind: "press", button: 0, windowX: 100, windowY: 10, clicks: 2 });
  assert.equal(width.get(), 180);
  collapsed.set(true);
  __flushForTests();
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.id === splitter.id && o.key === "hidden" && o.value === true),
    "collapsed sidebar hides its splitter"
  );
  assert.equal(errors.length, 0);
}

// HeadlessTitleBar: window control buttons emit callbacks.
{
  reset();
  const calls = [];
  __mountComponent(() =>
    HeadlessTitleBar({
      title: "Acme Studio",
      subtitle: "workspace.tsx",
      onMinimize: () => calls.push("min"),
      onMaximize: () => calls.push("max"),
      onClose: () => calls.push("close"),
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "Acme Studio"));
  for (const [label, result] of [
    ["Minimize window", "min"],
    ["Maximize window", "max"],
    ["Close window", "close"],
  ]) {
    const button = created("ButtonBase", (o) => resolved(o.props.label) === label);
    assert.ok(button, "missing " + label);
    clickNode(button);
    assert.equal(calls[calls.length - 1], result);
  }
  assert.equal(errors.length, 0);
}

// UIArcTitleBar: reference 16px horizontal inset, min-height only, single-line
// title child, 32px controls with .94 pressed scale.
{
  reset();
  __mountComponent(() =>
    UIArcTitleBar({
      title: "Workspace · Preview",
      minHeight: 48,
      embedded: true,
      showWindowControls: true,
      leading: "L",
      trailing: "T",
    })
  );
  const banner = created(
    "Row",
    (o) => o.props.role === "banner" && resolved(o.props.label) === "Workspace · Preview"
  );
  assert.ok(banner);
  const face = styleOfNode(banner);
  assert.equal(face.px, 16, "TitleBar horizontal padding is 16 DIPs");
  assert.equal(face.minH, 48);
  assert.equal(face.h, undefined, "TitleBar uses minHeight rather than fixed height");
  assert.equal(face.borderBottomWidth, 1);
  const title = created("Text", (o) => resolved(o.props.text) === "Workspace · Preview");
  assert.ok(title);
  const titleFace = styleOfNode(title);
  assert.equal(titleFace.fontSize, 14);
  assert.equal(titleFace.singleLine, true);
  assert.equal(titleFace.noWrap, undefined);
  for (const label of ["Minimize window", "Maximize window", "Close window"]) {
    const btn = created("ButtonBase", (o) => resolved(o.props.label) === label);
    assert.ok(btn, "missing title bar control " + label);
    const controlFace = styleOfNode(btn);
    assert.equal(controlFace.w, 32);
    assert.equal(controlFace.h, 32);
    assert.equal(controlFace.radius, 8);
    assert.equal(controlFace.pressed.scale, 0.94);
  }
  const closeBtn = created("ButtonBase", (o) => resolved(o.props.label) === "Close window");
  assert.equal(styleOfNode(closeBtn).pressed.bg !== undefined, true);
  assert.equal(errors.length, 0);
}

// UIArcSidebarToggle: reference 36px ghost icon button with .95 press scale.
{
  reset();
  const collapsed = signal(false);
  __mountComponent(() =>
    UIArcSidebarToggle({ collapsed, label: "Toggle embedded sidebar" })
  );
  const button = created(
    "ButtonBase",
    (o) => resolved(o.props.label) === "Toggle embedded sidebar"
  );
  assert.ok(button);
  const face = styleOfNode(button);
  assert.equal(face.w, 36);
  assert.equal(face.h, 36);
  assert.equal(face.radius, 10);
  assert.equal(face.pressed.scale, 0.95);
  clickNode(button);
  assert.equal(collapsed.get(), true);
  assert.equal(errors.length, 0);
}

// HeadlessNavigationStack: follow link pushes page, Back pops history.
{
  reset();
  const visited = [];
  __mountComponent(() =>
    HeadlessNavigationStack({
      pages: [
        { id: "home", title: "Home", content: "Home page", links: [{ id: "details", label: "Details" }] },
        { id: "details", title: "Details", content: "Details page", links: [{ id: "home", label: "Home" }] },
      ],
      onNavigate: (id) => visited.push(id),
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "Home page"));
  const detailsLink = created("ButtonBase", (o) => resolved(o.props.label) === "Details");
  assert.ok(detailsLink);
  clickNode(detailsLink);
  assert.deepEqual(visited, ["details"]);
  assert.ok(created("Text", (o) => o.props.text === "Details page"));
  const back = created("ButtonBase", (o) => resolved(o.props.label) === "Back");
  assert.ok(back);
  clickNode(back);
  assert.ok(created("Text", (o) => o.props.text === "Home page"));
  assert.equal(errors.length, 0);
}

// HeadlessDocumentTabs: select, close, add and overflow menu.
{
  reset();
  const tabs = signal([
    { id: "a", title: "App.tsx" },
    { id: "b", title: "Theme.ts", dirty: true },
    { id: "c", title: "Readme.md" },
  ]);
  const value = signal("a");
  const closed = [];
  let added = 0;
  __mountComponent(() =>
    HeadlessDocumentTabs({
      tabs,
      value,
      maxVisible: 2,
      addable: true,
      onClose: (id) => closed.push(id),
      onAdd: () => added++,
    })
  );
  const tabB = created("ButtonBase", (o) => resolved(o.props.label) === "Theme.ts");
  assert.ok(tabB);
  clickNode(tabB);
  assert.equal(value.get(), "b");
  const closeB = created("ButtonBase", (o) => resolved(o.props.label) === "Close Theme.ts");
  assert.ok(closeB);
  clickNode(closeB);
  assert.deepEqual(closed, ["b"]);
  const addButton = created("ButtonBase", (o) => resolved(o.props.label) === "New tab");
  assert.ok(addButton);
  clickNode(addButton);
  assert.equal(added, 1);
  const overflow = created("ButtonBase", (o) => resolved(o.props.label) === "More tabs (1)");
  assert.ok(overflow);
  clickNode(overflow);
  assert.ok(created("ButtonBase", (o) => resolved(o.props.label) === "Readme.md"));
  assert.equal(errors.length, 0);
}

// HeadlessBreadcrumb: clickable ancestors, disabled and current entries.
{
  reset();
  const visited = [];
  __mountComponent(() =>
    HeadlessBreadcrumb({
      items: [
        { id: "home", label: "Home" },
        { id: "disabled", label: "Archived", disabled: true },
        { id: "current", label: "Project" },
      ],
      onNavigate: (item, index) => visited.push(item.id + ":" + index),
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "Project" && o.props.role === "text"));
  const home = created("ButtonBase", (o) => resolved(o.props.label) === "Home");
  assert.ok(home);
  clickNode(home);
  assert.deepEqual(visited, ["home:0"]);
  const archived = created("ButtonBase", (o) => resolved(o.props.label) === "Archived");
  assert.ok(archived);
  assert.equal(resolved(archived.props.disabled), true);
  assert.equal(created("ButtonBase", (o) => resolved(o.props.label) === "Project"), undefined);
  assert.equal(errors.length, 0);
}

// HeadlessKeyboardHint: hints list and clickable variant.
{
  reset();
  const clicked = [];
  __mountComponent(() =>
    HeadlessKeyboardHint({
      hints: [
        { keys: "Ctrl+S", label: "Save file", description: "Write changes" },
        { keys: ["Ctrl", "K"], label: "Command palette" },
      ],
      onHintClick: (hint, index) => clicked.push(hint.label + ":" + index),
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "Save file"));
  assert.ok(created("Text", (o) => o.props.text === "Ctrl"));
  const save = created("ButtonBase", (o) => resolved(o.props.label) === "Save file");
  assert.ok(save);
  clickNode(save);
  assert.deepEqual(clicked, ["Save file:0"]);
  assert.equal(errors.length, 0);
}

// HeadlessFindBar: match count, next/previous cycling, query change and close.
{
  reset();
  let closed = 0;
  const open = signal(true);
  __mountComponent(() =>
    HeadlessFindBar({
      text: "alpha beta alpha gamma alpha",
      defaultQuery: "alpha",
      open,
      onClose: () => closed++,
    })
  );
  const input = created("Input", (o) => resolved(o.props.label) === "Find");
  assert.ok(input);
  const counter = created("Text", (o) => o.props.label === "Match count");
  assert.ok(counter);
  assert.equal(latestProp(counter, "text"), "1 of 3");
  const next = created("ButtonBase", (o) => resolved(o.props.label) === "Next match");
  const prev = created("ButtonBase", (o) => resolved(o.props.label) === "Previous match");
  assert.ok(next && prev);
  clickNode(next);
  assert.equal(latestProp(counter, "text"), "2 of 3");
  clickNode(prev);
  assert.equal(latestProp(counter, "text"), "1 of 3");
  clickNode(prev);
  assert.equal(latestProp(counter, "text"), "3 of 3");
  const change = eventFor(input, "change");
  assert.ok(change);
  __dispatchEvent(change.cbId, JSON.stringify({ type: "change", target: input.id, value: "zzz" }));
  __flushForTests();
  assert.equal(latestProp(counter, "text"), "No matches");
  const close = created("ButtonBase", (o) => resolved(o.props.label) === "Close find");
  assert.ok(close);
  clickNode(close);
  assert.equal(closed, 1);
  assert.equal(open.get(), false);
  assert.equal(errors.length, 0);
}

// HeadlessUndoRedo: external edits record history, undo/redo restore entries.
{
  reset();
  const value = signal("A");
  const changes = [];
  __mountComponent(() =>
    HeadlessUndoRedo({
      value,
      onChange: (next) => {
        changes.push(next);
        value.set(next);
      },
    })
  );
  const undo = created("ButtonBase", (o) => resolved(o.props.label) === "Undo");
  const redo = created("ButtonBase", (o) => resolved(o.props.label) === "Redo");
  assert.ok(undo && redo);
  assert.equal(resolved(undo.props.disabled), true);
  assert.equal(resolved(redo.props.disabled), true);
  value.set("B");
  __flushForTests();
  assert.equal(resolved(latestProp(undo, "disabled")), false);
  clickNode(undo);
  assert.equal(value.get(), "A");
  assert.deepEqual(changes, ["A"]);
  assert.equal(resolved(latestProp(undo, "disabled")), true);
  assert.equal(resolved(latestProp(redo, "disabled")), false);
  clickNode(redo);
  assert.equal(value.get(), "B");
  assert.deepEqual(changes, ["A", "B"]);
  value.set("C");
  __flushForTests();
  clickNode(undo);
  assert.equal(value.get(), "B");
  clickNode(undo);
  assert.equal(value.get(), "A");
  clickNode(redo);
  clickNode(redo);
  assert.equal(value.get(), "C");
  assert.equal(errors.length, 0);
}

// HeadlessUndoRedo: render controller push/reset, branching and history limit.
{
  reset();
  let controller;
  __mountComponent(() =>
    HeadlessUndoRedo({
      defaultValue: "0",
      limit: 2,
      render: (state) => {
        controller = state;
        return Text({ text: () => state.value() });
      },
    })
  );
  assert.equal(controller.value(), "0");
  assert.equal(controller.canUndo(), false);
  assert.equal(controller.canRedo(), false);
  controller.push("1");
  controller.push("2");
  controller.push("3");
  __flushForTests();
  assert.equal(controller.value(), "3");
  assert.equal(controller.length(), 2);
  assert.equal(controller.index(), 1);
  controller.undo();
  assert.equal(controller.value(), "2");
  assert.equal(controller.canRedo(), true);
  controller.push("4");
  __flushForTests();
  assert.equal(controller.value(), "4");
  assert.equal(controller.canUndo(), true);
  assert.equal(controller.canRedo(), false);
  assert.equal(controller.length(), 2);
  controller.reset("seed");
  assert.equal(controller.value(), "seed");
  assert.equal(controller.length(), 1);
  assert.equal(controller.canUndo(), false);
  assert.equal(controller.canRedo(), false);
  assert.equal(errors.length, 0);
}

// UIArc navigation components: pagination, steps, breadcrumb interactions.
{
  reset();
  const page = signal(5);
  __mountComponent(() => UIArcPagination({ totalPages: 8, page }));
  const page6 = created("ButtonBase", (o) => resolved(o.props.label) === "Page 6");
  assert.ok(page6);
  clickNode(page6);
  assert.equal(page.get(), 6);
  assert.ok(created("Text", (o) => resolved(o.props.text) === "…"));

  reset();
  const current = signal(1);
  const changes = [];
  __mountComponent(() =>
    UIArcSteps({
      current,
      onChange: (n) => changes.push(n),
      steps: [
        { label: "Details", description: "Name and owner" },
        { label: "Review" },
        { label: "Publish", disabled: true },
      ],
    })
  );
  const details = created("ButtonBase", (o) => resolved(o.props.label) === "Details");
  assert.ok(details, "completed step is clickable");
  clickNode(details);
  assert.equal(current.get(), 0);
  assert.deepEqual(changes, [0]);
  const review = created("ButtonBase", (o) => resolved(o.props.label) === "Review");
  assert.ok(review);
  assert.equal(resolved(review.props.disabled), false, "current step stays enabled/focusable");
  const publish = created("ButtonBase", (o) => resolved(o.props.label) === "Publish");
  assert.ok(publish);
  assert.equal(resolved(publish.props.disabled), true, "upcoming step is disabled");

  reset();
  const visited = [];
  __mountComponent(() =>
    UIArcBreadcrumb({
      items: [{ label: "Docs" }, { label: "Guide" }],
      onNavigate: (item) => visited.push(item.label),
    })
  );
  const docs = created("ButtonBase", (o) => resolved(o.props.label) === "Docs");
  assert.ok(docs);
  clickNode(docs);
  assert.deepEqual(visited, ["Docs"]);
  assert.equal(errors.length, 0);
}

// UIArc workspace components mount and behave without errors.
{
  reset();
  __mountComponent(() =>
    UIArcBlocksChrome({ label: "chrome-smoke" })
  );
  assert.ok(created("Text", (o) => o.props.text === "Acme Studio"), "chrome title");
  assert.ok(created("ButtonBase", (o) => resolved(o.props.label) === "Close window"), "chrome close");
  const newFile = created("ButtonBase", (o) => resolved(o.props.label) === "New file");
  assert.ok(newFile, "chrome new file");
  clickNode(newFile);
  const overflowButton = created("ButtonBase", (o) => resolved(o.props.label) === "More tabs (1)");
  assert.ok(overflowButton, "chrome overflow button after add");
  clickNode(overflowButton);
  assert.ok(
    created("ButtonBase", (o) => resolved(o.props.label) === "Untitled-3.tsx"),
    "chrome added tab in overflow menu"
  );
  assert.equal(errors.length, 0);

  reset();
  const open = signal(true);
  __mountComponent(() =>
    UIArcScaffold({
      titleBar: UIArcTitleBar({ title: "Scaffold" }),
      toolbar: UIArcToolbarBar({ children: "Tools" }),
      statusBar: UIArcStatusBar({ items: [{ id: "s", label: "Ready" }] }),
      sidebar: UIArcSidebar({
        title: "Nav",
        label: "Nav tree",
        items: [{ id: "a", label: "Alpha" }],
      }),
      inspector: "Inspector body",
      sidebarOpen: open,
      children: "Main body",
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "Scaffold"), "scaffold title");
  assert.ok(created("Text", (o) => o.props.text === "Ready"), "scaffold status");
  assert.ok(ops.some((o) => o.op === "createText" && o.text === "Main body"), "scaffold main");
  assert.ok(
    created("Column", (o) => o.props.role === "tree" && resolved(o.props.label) === "Nav tree"),
    "scaffold sidebar keeps the RoleTree root"
  );
  const divider = created(
    "Box",
    (o) => o.props.role === "splitter" && resolved(o.props.label) === "Navigation divider"
  );
  assert.ok(divider, "scaffold renders the retained navigation splitter");
  assert.equal(resolved(divider.props.focusable), true);
  assert.equal(resolved(divider.props.step), 10);
  // Collapsing retains the sidebar node for the native clip animation while
  // hiding it from input and assistive technology.
  ops.length = 0;
  open.set(false);
  __flushForTests();
  const hiddenNodes = ops.filter(
    (o) => o.op === "setProp" && o.key === "accessHidden" && o.value === true
  );
  assert.ok(hiddenNodes.length >= 2, "collapsed scaffold hides sidebar and splitter from ARIA");
  assert.ok(
    !ops.some((o) => o.op === "removeChild"),
    "collapsed scaffold retains sidebar and splitter nodes instead of unmounting them"
  );
  assert.equal(errors.length, 0);

  reset();
  const app = createAppearance({ dark: false, accent: "Violet" });
  __mountComponent(() => UIArcThemeUtilities({ appearance: app }));
  const themeButton = created("ButtonBase", (o) => resolved(o.props.label) === "Theme: light");
  assert.ok(themeButton, "theme utilities button uses visible text as accessible name");
  assert.ok(created("ButtonBase", (o) => resolved(o.props.label) === "Accent: Violet"));
  assert.ok(created("ButtonBase", (o) => resolved(o.props.label) === "Motion: full"));
  clickNode(themeButton);
  assert.equal(app.dark.get(), true);
  assert.equal(errors.length, 0);

  reset();
  const switchApp = createAppearance({ dark: false });
  __mountComponent(() => UIArcThemeSwitch({ appearance: switchApp }));
  const switchButton = created(
    "ButtonBase",
    (o) => resolved(o.props.label) === "Dark mode" && o.props.role === "togglebutton"
  );
  assert.ok(switchButton, "theme switch exposes togglebutton role");
  assert.equal(resolved(switchButton.props.checked), false);
  clickNode(switchButton);
  assert.equal(switchApp.dark.get(), true);
  assert.equal(errors.length, 0);

  reset();
  const swatchApp = createAppearance({ dark: false, accent: "Neutral" });
  __mountComponent(() => UIArcAccentSwatches({ appearance: swatchApp }));
  assert.equal(
    created("ButtonBase", (o) => String(resolved(o.props.label) || "").startsWith("Accent ")),
    undefined,
    "default accent swatches are static reference pills"
  );
  assert.equal(
    created("Row", (o) => resolved(o.props.label) === "Accent palettes"),
    undefined,
    "default accent swatches are not a named button group"
  );
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Neutral"));
  assert.equal(errors.length, 0);

  reset();
  __mountComponent(() => UIArcAccentSwatches({ appearance: swatchApp, interactive: true }));
  const accentBlue = created("ButtonBase", (o) => resolved(o.props.label) === "Accent Blue");
  assert.ok(accentBlue, "interactive accent swatches expose selectable buttons");
  clickNode(accentBlue);
  assert.equal(swatchApp.accent.get(), "Blue");
  assert.equal(errors.length, 0);

  reset();
  __mountComponent(() =>
    UIArcPropertyList({
      children: UIArcKeyValue({ label: "Default accent", value: "Neutral" }),
      style: { w: "fill" },
    })
  );
  assert.ok(created("Column", (o) => o.props.role === "group"), "property list is a group");
  assert.equal(created("ButtonBase", () => true), undefined, "property list blocks are non-interactive");
  assert.equal(errors.length, 0);

  reset();
  __mountComponent(() =>
    UIArcStatCard({
      title: "Weekly deploys",
      value: "1,284",
      delta: "+8.4%",
      caption: "Across 14 clusters",
    })
  );
  assert.ok(created("Row", (o) => resolved(o.props.label) === "Weekly deploys"));
  assert.ok(created("Row", (o) => resolved(o.props.label) === "1,284"));
  assert.equal(created("ButtonBase", () => true), undefined, "stat cards are non-interactive");
  assert.equal(errors.length, 0);

  reset();
  __mountComponent(() =>
    UIArcSplitPane({ first: "Left", second: "Right", defaultSize: 140, minSize: 80, gripAlways: true })
  );
  const split = created("Split");
  assert.ok(split, "UIArcSplitPane delegates to native Split");
  assert.equal(resolved(split.props.grip).always, true);
  assert.equal(errors.length, 0);

  reset();
  const docTabs = signal([{ id: "x", title: "X.tsx" }, { id: "y", title: "Y.tsx" }]);
  __mountComponent(() => UIArcDocumentTabs({ tabs: docTabs }));
  assert.ok(
    created("Box", (o) => resolved(o.props.label) === "Y.tsx" && o.props.role === "tab"),
    "reference document tab is a focusable tab-role box"
  );
  assert.equal(errors.length, 0);
}

// UIArcScrollArea: reference overlay scrollbars are hidden at rest and fade
// edges inset the vertical scrollbar by half the 28 DIP fade depth.
{
  reset();
  __mountComponent(() => UIArcScrollArea({ label: "Feed default", fadeEdges: true }));
  const sv = created("ScrollView", (o) => resolved(o.props.label) === "Feed default");
  assert.ok(sv, "scroll view created");
  assert.equal(resolved(sv.props.keepScrollbars), false);
  assert.deepEqual(resolved(sv.props.scrollbarInsets), { top: 10, bottom: 10 });
  assert.equal(resolved(sv.props.fadeEdges).edges, "vertical");
  assert.equal(errors.length, 0);
}

// UIArcFlyoutSurface: reference surface group label/description, footer slot
// and optional close button in the footer row.
{
  reset();
  let closed = 0;
  __mountComponent(() =>
    UIArcFlyoutSurface({
      title: "Quick Inspector",
      description: "Panel details appear here.",
      showClose: true,
      closeLabel: "Close",
      onClose: () => {
        closed++;
      },
      footer: "Footer slot",
      children: "Body copy",
    })
  );
  const surface = created("Column", (o) => resolved(o.props.label) === "Quick Inspector");
  assert.ok(surface, "surface group root");
  assert.equal(resolved(surface.props.description), "Panel details appear here.");
  assert.ok(ops.some((o) => o.op === "createText" && o.text === "Body copy"), "surface body");
  assert.ok(ops.some((o) => o.op === "createText" && o.text === "Footer slot"), "surface footer prop");
  const close = created("ButtonBase", (o) => resolved(o.props.label) === "Close");
  assert.ok(close, "surface close button");
  clickNode(close);
  assert.equal(closed, 1);
  assert.equal(errors.length, 0);
}
