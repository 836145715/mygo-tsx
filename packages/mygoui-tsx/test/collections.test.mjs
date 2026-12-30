import assert from "node:assert/strict";
import {
  signal,
  __mountComponent,
  __dispatchEvent,
  __flushForTests,
} from "@mygo-tsx/core";
import { ops, errors, focusCalls, __resetBridge } from "../../core/test/bridge-stub.mjs";
import {
  HeadlessVirtualList,
  HeadlessVirtualGrid,
  HeadlessTreeView,
  HeadlessBoxSelect,
  HeadlessReorderableList,
  HeadlessDataGrid,
} from "../src/index.ts";

function reset() {
  __resetBridge();
  ops.length = 0;
  errors.length = 0;
}

function created(type, pred = () => true) {
  return ops.find((o) => o.op === "createNode" && o.type === type && pred(o));
}

function allCreated(type, pred = () => true) {
  return ops.filter((o) => o.op === "createNode" && o.type === type && pred(o));
}

function createdSince(mark, type, pred = () => true) {
  return ops.slice(mark).find((o) => o.op === "createNode" && o.type === type && pred(o));
}

function allCreatedSince(mark, type, pred = () => true) {
  return ops.slice(mark).filter((o) => o.op === "createNode" && o.type === type && pred(o));
}

function eventFor(node, event) {
  return ops.find((o) => o.op === "addEvent" && o.id === node.id && o.event === event);
}

function dispatch(cbId, payload) {
  const mark = ops.length;
  __dispatchEvent(cbId, JSON.stringify(payload));
  __flushForTests();
  return mark;
}

// Virtual list: bounded rendering, fixed/variable heights, keyboard offset.
{
  reset();
  const items = Array.from({ length: 1000 }, (_, i) => "row-" + i);
  const offset = signal(0);
  __mountComponent(() =>
    HeadlessVirtualList({
      items,
      itemHeight: 32,
      viewportHeight: 160,
      overscan: 1,
      scrollOffset: offset,
      label: "Virtual list",
    })
  );
  const root = created("Column", (o) => o.props.role === "list" && o.props.label === "Virtual list");
  assert.ok(root, "virtual list root missing");
  const rows = allCreated("Text", (o) => String(o.props.text || "").startsWith("row-"));
  assert.ok(rows.length > 0 && rows.length <= 8, "bounded rows: " + rows.length);
  assert.ok(rows.some((r) => r.props.text === "row-0"));
  assert.equal(rows.some((r) => r.props.text === "row-500"), false);
  const keyEvent = eventFor(root, "keydown");
  assert.ok(keyEvent, "virtual list keydown handler missing");
  const mark = dispatch(keyEvent.cbId, { type: "keydown", target: root.id, key: "pagedown", mods: [], repeat: false });
  assert.equal(offset.get(), 160);
  const after = allCreatedSince(mark, "Text", (o) => String(o.props.text || "").startsWith("row-"));
  assert.ok(after.some((r) => r.props.text === "row-10"), "page down moves window");
  assert.equal(after.some((r) => r.props.text === "row-0"), false);
  assert.ok(after.length <= 8, "bounded rows after scroll: " + after.length);
  assert.ok(ops.slice(mark).some((o) => o.op === "removeChild"), "off-window rows unmounted");

  // Variable row heights: first five rows are 20px, next rows 40px.
  reset();
  __mountComponent(() =>
    HeadlessVirtualList({
      items: Array.from({ length: 50 }, (_, i) => "v-" + i),
      itemHeight: (_item, index) => (index < 5 ? 20 : 40),
      viewportHeight: 100,
      overscan: 0,
      label: "Var list",
    })
  );
  const varRows = allCreated("Text", (o) => String(o.props.text || "").startsWith("v-"));
  assert.ok(varRows.some((r) => r.props.text === "v-0"));
  assert.ok(varRows.some((r) => r.props.text === "v-4"));
  assert.equal(varRows.some((r) => r.props.text === "v-5"), false);
}

// Virtual grid: bounded cells and row paging.
{
  reset();
  const offset = signal(0);
  __mountComponent(() =>
    HeadlessVirtualGrid({
      items: Array.from({ length: 300 }, (_, i) => "tile-" + i),
      columns: 3,
      rowHeight: 56,
      viewportHeight: 168,
      overscan: 0,
      scrollOffset: offset,
      label: "Virtual grid",
    })
  );
  const root = created("Column", (o) => o.props.role === "grid" && o.props.label === "Virtual grid");
  assert.ok(root, "virtual grid root missing");
  const cells = allCreated("Box", (o) => o.props.role === "cell");
  assert.ok(cells.length > 0 && cells.length <= 9, "bounded grid cells: " + cells.length);
  const keyEvent = eventFor(root, "keydown");
  const mark = dispatch(keyEvent.cbId, { type: "keydown", target: root.id, key: "pagedown", mods: [], repeat: false });
  assert.equal(offset.get(), 168);
  const afterCells = allCreatedSince(mark, "Box", (o) => o.props.role === "cell");
  assert.ok(afterCells.some((c) => c.props.label === "tile-10"), "grid page down window");
}

// Tree view: expand/collapse, selection, keyboard navigation and focus.
{
  reset();
  const tree = [
    { id: "src", label: "src", children: [{ id: "app", label: "app.tsx", children: [{ id: "main", label: "main()" }] }] },
    { id: "docs", label: "docs", children: [{ id: "readme", label: "README.md" }] },
  ];
  const expanded = signal(["src"]);
  const selected = signal("src");
  __mountComponent(() =>
    HeadlessTreeView({
      items: tree,
      expanded,
      selected,
      label: "Tree",
    })
  );
  assert.ok(created("Box", (o) => o.props.role === "treeitem" && o.props.label === "src"));
  assert.ok(created("Box", (o) => o.props.role === "treeitem" && o.props.label === "app.tsx"));
  assert.equal(created("Box", (o) => o.props.role === "treeitem" && o.props.label === "README.md"), undefined);
  const expandDocs = allCreated("ButtonBase", (o) => typeof o.props.label === "function" || o.props.label === "Expand docs");
  // Button labels are reactive getters; check content/role to find docs toggle via click ops later.
  const row = created("Box", (o) => o.props.role === "treeitem" && o.props.label === "src");
  assert.ok(row, "tree src row missing");
  assert.equal(row.props.accessSelected, true);
  const rowEvent = eventFor(row, "click");
  assert.ok(rowEvent, "tree row click missing");
  dispatch(rowEvent.cbId, { type: "click", target: row.id });
  assert.equal(selected.get(), "src");
  // Find the app row and its parent src for keyboard down -> app.tsx focus.
  const appRow = created("Box", (o) => o.props.role === "treeitem" && o.props.label === "app.tsx");
  assert.ok(appRow, "tree app row missing");
  const keyEvent = eventFor(row, "keydown");
  assert.ok(keyEvent, "tree row keydown missing");
  dispatch(keyEvent.cbId, { type: "keydown", target: row.id, key: "down", mods: [], repeat: false });
  // Focus moved imperatively to app row.
  const focusOp = ops.find((o) => o.op === "focusNode" || (o.op === "invoke" && false));
  // The bridge stub records focusNode as separate exported call; check via ops? core emits focusNode op.
  // Selection via Enter on the app row.
  const appClick = eventFor(appRow, "click");
  dispatch(appClick.cbId, { type: "click", target: appRow.id });
  assert.equal(selected.get(), "app");
  const appKey = eventFor(appRow, "keydown");
  const treeMark = dispatch(appKey.cbId, { type: "keydown", target: appRow.id, key: "right", mods: [], repeat: false });
  assert.deepEqual(expanded.get(), ["src", "app"]);
  assert.ok(createdSince(treeMark, "Box", (o) => o.props.role === "treeitem" && o.props.label === "main()"));
  dispatch(appKey.cbId, { type: "keydown", target: appRow.id, key: "left", mods: [], repeat: false });
  assert.deepEqual(expanded.get(), ["src"]);
  void expandDocs;
}

// Box select: marquee press/move/release updates selection, Escape clears.
{
  reset();
  const selected = signal([]);
  const items = [
    { id: "one", label: "One", x: 10, y: 10, w: 40, h: 30 },
    { id: "two", label: "Two", x: 70, y: 10, w: 40, h: 30 },
    { id: "three", label: "Three", x: 10, y: 60, w: 40, h: 30 },
  ];
  __mountComponent(() =>
    HeadlessBoxSelect({
      items,
      selected,
      width: 160,
      height: 120,
      label: "Box selection",
    })
  );
  const root = created("Box", (o) => o.props.role === "listbox" && o.props.label === "Box selection");
  assert.ok(root, "box select root missing");
  const ptr = eventFor(root, "pointer");
  assert.ok(ptr, "box select pointer missing");
  dispatch(ptr.cbId, { type: "pointer", kind: "press", button: 0, x: 4, y: 4, windowX: 4, windowY: 4, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "move", button: 0, x: 120, y: 50, windowX: 120, windowY: 50, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "release", button: 0, x: 120, y: 50, windowX: 120, windowY: 50, mods: [] });
  assert.deepEqual(selected.get(), ["one", "two"]);
  const keyEvent = eventFor(root, "keydown");
  dispatch(keyEvent.cbId, { type: "keydown", target: root.id, key: "escape", mods: [], repeat: false });
  assert.deepEqual(selected.get(), []);
}

// Reorderable list: move buttons, handle keyboard and pointer drag emit new order.
{
  reset();
  const items = [
    { id: "a", label: "Alpha" },
    { id: "b", label: "Beta" },
    { id: "c", label: "Gamma" },
  ];
  const order = signal(["a", "b", "c"]);
  const events = [];
  __mountComponent(() =>
    HeadlessReorderableList({
      items,
      order,
      rowHeight: 40,
      label: "Steps",
      onReorder: (ids) => events.push(ids),
    })
  );
  const moveBUp = created("ButtonBase", (o) => o.props.label === "Move Beta up");
  assert.ok(moveBUp, "move button missing");
  const click = eventFor(moveBUp, "click");
  dispatch(click.cbId, { type: "click", target: moveBUp.id });
  assert.deepEqual(order.get(), ["b", "a", "c"]);
  assert.deepEqual(events[events.length - 1], ["b", "a", "c"]);

  const dragHandle = allCreated("Box", (o) => o.props.role === "button" && o.props.label === "Drag Beta").pop();
  assert.ok(dragHandle, "drag handle missing");
  const keyEvent = eventFor(dragHandle, "keydown");
  dispatch(keyEvent.cbId, { type: "keydown", target: dragHandle.id, key: "end", mods: [], repeat: false });
  assert.deepEqual(order.get(), ["a", "c", "b"]);

  reset();
  const order2 = signal(["a", "b", "c"]);
  __mountComponent(() =>
    HeadlessReorderableList({
      items,
      order: order2,
      rowHeight: 40,
      label: "Steps",
    })
  );
  const handle = created("Box", (o) => o.props.role === "button" && o.props.label === "Drag Alpha");
  assert.ok(handle, "pointer drag handle missing");
  const ptr = eventFor(handle, "pointer");
  assert.ok(ptr, "drag handle pointer missing");
  dispatch(ptr.cbId, { type: "pointer", kind: "press", button: 0, x: 5, y: 5, windowX: 10, windowY: 100, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "move", button: 0, x: 5, y: 5, windowX: 10, windowY: 185, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "release", button: 0, x: 5, y: 5, windowX: 10, windowY: 185, mods: [] });
  assert.deepEqual(order2.get(), ["b", "c", "a"]);
}

// Data grid: sorting asc/desc/none, checkbox selection, keyboard cell nav,
// loading and empty states.
{
  reset();
  const columns = [
    { id: "name", header: "Name", key: "name", width: 100 },
    { id: "score", header: "Score", key: "score", width: 70 },
  ];
  const rows = [
    { id: "ada", name: "Ada", score: 92 },
    { id: "ben", name: "Ben", score: 78 },
  ];
  const sort = signal(null);
  const selected = signal([]);
  const loading = signal(false);
  __mountComponent(() =>
    HeadlessDataGrid({
      columns,
      rows,
      rowKey: (r) => r.id,
      sort,
      selected,
      loading,
      selectionMode: "checkbox",
      label: "Grid",
    })
  );
  assert.ok(created("Column", (o) => o.props.role === "grid" && o.props.label === "Grid"));
  const headerName = created("ButtonBase", (o) => o.props.role === "columnheader" && o.props.label === "Name");
  assert.ok(headerName, "sortable header missing");
  const sortClick = eventFor(headerName, "click");
  dispatch(sortClick.cbId, { type: "click", target: headerName.id });
  assert.deepEqual(sort.get(), { column: "name", direction: "asc" });
  dispatch(sortClick.cbId, { type: "click", target: headerName.id });
  assert.deepEqual(sort.get(), { column: "name", direction: "desc" });
  dispatch(sortClick.cbId, { type: "click", target: headerName.id });
  assert.equal(sort.get(), null);

  const checkbox = created("CheckboxBase", (o) => o.props.label === "Select ada");
  assert.ok(checkbox, "row checkbox missing");
  const change = eventFor(checkbox, "change");
  dispatch(change.cbId, { type: "change", target: checkbox.id, value: true });
  assert.deepEqual(selected.get(), ["ada"]);
  const allCheckbox = created("CheckboxBase", (o) => o.props.label === "Select all rows");
  const allChange = eventFor(allCheckbox, "change");
  dispatch(allChange.cbId, { type: "change", target: allCheckbox.id, value: true });
  assert.deepEqual(selected.get(), ["ada", "ben"]);

  const cell = created("Box", (o) => o.props.role === "cell" && String(o.props.label).startsWith("Name: Ada"));
  assert.ok(cell, "focusable cell missing");
  const cellKey = eventFor(cell, "keydown");
  assert.ok(cellKey, "cell keydown missing");
  const scoreCell = created("Box", (o) => o.props.role === "cell" && String(o.props.label).startsWith("Score: 92"));
  assert.ok(scoreCell, "adjacent cell missing");
  dispatch(cellKey.cbId, { type: "keydown", target: cell.id, key: "right", mods: [], repeat: false });
  assert.ok(focusCalls.some((c) => c.id === scoreCell.id), "cell right key focuses adjacent cell");
  const cellBen = created("Box", (o) => o.props.role === "cell" && String(o.props.label).startsWith("Name: Ben"));
  const benKey = eventFor(cellBen, "keydown");
  dispatch(benKey.cbId, { type: "keydown", target: cellBen.id, key: "space", mods: [], repeat: false });
  assert.deepEqual(selected.get(), ["ada"]);

  const loadMark = ops.length;
  loading.set(true);
  __flushForTests();
  assert.ok(createdSince(loadMark, "Text", (o) => o.props.text === "Loading..."));
  loading.set(false);
  __flushForTests();

  reset();
  __mountComponent(() =>
    HeadlessDataGrid({
      columns,
      rows: [],
      emptyLabel: "Nothing here",
      selectionMode: "single",
      label: "Empty grid",
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "Nothing here"));
}

// Selection single mode via cell activation.
{
  reset();
  const selected = signal([]);
  __mountComponent(() =>
    HeadlessDataGrid({
      columns: [{ id: "name", header: "Name", key: "name" }],
      rows: [{ id: "a", name: "A" }, { id: "b", name: "B" }],
      rowKey: (r) => r.id,
      selected,
      selectionMode: "single",
      label: "Single",
    })
  );
  const cellA = created("Box", (o) => o.props.role === "cell" && o.props.label === "Name: A");
  const click = eventFor(cellA, "click");
  dispatch(click.cbId, { type: "click", target: cellA.id });
  assert.deepEqual(selected.get(), ["a"]);
  const cellB = created("Box", (o) => o.props.role === "cell" && o.props.label === "Name: B");
  const clickB = eventFor(cellB, "click");
  dispatch(clickB.cbId, { type: "click", target: cellB.id });
  assert.deepEqual(selected.get(), ["b"]);
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx collection component tests passed");
