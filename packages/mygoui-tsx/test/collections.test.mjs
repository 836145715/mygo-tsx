import assert from "node:assert/strict";
import {
  signal,
  __mountComponent,
  __dispatchEvent,
  __flushForTests,
} from "@mygo-tsx/core";
import {
  ops,
  errors,
  focusCalls,
  scrollToCalls,
  __resetBridge,
} from "../../core/test/bridge-stub.mjs";
import {
  HeadlessVirtualList,
  HeadlessVirtualGrid,
  HeadlessTreeView,
  HeadlessBoxSelect,
  HeadlessReorderableList,
  HeadlessDataGrid,
  UIArcFilterableCollection,
  UIArcFilterToolbar,
} from "../src/index.ts";

function reset() {
  __resetBridge();
  ops.length = 0;
  errors.length = 0;
}

function resolved(v) {
  return typeof v === "function" ? v() : v;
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

{
  reset();
  const selected = signal(2);
  const changes = [];
  __mountComponent(() =>
    HeadlessVirtualList({
      items: [1, 2, 3, 4],
      itemHeight: 40,
      viewportHeight: 160,
      contentStyle: { p: 6 },
      viewportStyle: { borderWidth: 1 },
      selected,
      onSelectionChange: (item) => {
        changes.push(item);
        selected.set(item);
      },
      rowRole: "listitem",
      rowLabel: (item) => "Row " + item,
      label: "Queue",
    })
  );
  const root = created("Column", (o) => o.props.role === "list" && o.props.label === "Queue");
  assert.ok(root, "virtual list selection root missing");
  assert.equal(root.props.focusable, true);
  const sv = created("ScrollView", (o) => resolved(o.props.label) === "Queue");
  assert.ok(sv, "virtual list selection ScrollView missing");
  assert.equal(sv.props.role, "none", "scroll viewport stays out of the accessibility tree");
  const rows = allCreated("Row", (o) => o.props.role === "listitem");
  assert.ok(rows.length >= 3, "virtual list rows mounted");
  for (const row of rows) {
    assert.equal(row.props.focusable, true, "virtual rows are ARIA focusable");
    assert.equal(row.props.tabStop, false, "virtual rows are not individual tab stops");
  }
  const row1 = created("Row", (o) => o.props.role === "listitem" && o.props.label === "Row 1");
  const row2 = created("Row", (o) => o.props.role === "listitem" && o.props.label === "Row 2");
  assert.ok(row1 && row2, "virtual list named rows missing");
  assert.equal(resolved(row2.props.accessSelected), true, "controlled selected row exposes aria-selected");
  const press = eventFor(row1, "press");
  assert.ok(press, "virtual row press handler missing");
  dispatch(press.cbId, { type: "press", value: true, target: row1.id });
  assert.equal(selected.get(), 1, "press selects the row");
  assert.ok(changes.includes(1), "onSelectionChange fires on press");
  assert.ok(focusCalls.some((c) => c.id === root.id), "row press keeps real focus on the list root");
  const rootKey = eventFor(root, "keydown");
  assert.ok(rootKey, "virtual list root keydown missing");
  dispatch(rootKey.cbId, { type: "keydown", target: root.id, key: "down", mods: [], repeat: false });
  assert.equal(selected.get(), 2, "keyboard Down moves selection to the next row");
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
  const treeRoot = created("Column", (o) => o.props.role === "tree" && o.props.label === "Tree");
  assert.ok(treeRoot, "tree root missing");
  assert.equal(treeRoot.props.focusable, true, "tree root takes focus");
  const treeScroll = created("ScrollView", (o) => resolved(o.props.label) === "Tree");
  assert.ok(treeScroll, "tree ScrollView missing");
  assert.equal(treeScroll.props.role, "none", "tree scroll viewport stays out of the accessibility tree");
  assert.ok(created("Box", (o) => o.props.role === "treeitem" && o.props.label === "src"));
  assert.ok(created("Box", (o) => o.props.role === "treeitem" && o.props.label === "app.tsx"));
  assert.equal(created("Box", (o) => o.props.role === "treeitem" && o.props.label === "README.md"), undefined);
  assert.equal(allCreated("ButtonBase").length, 0, "tree rows expose no indicator buttons");
  const expandDocs = allCreated("ButtonBase", (o) => typeof o.props.label === "function" || o.props.label === "Expand docs");
  // Button labels are reactive getters; check content/role to find docs toggle via click ops later.
  const row = created("Box", (o) => o.props.role === "treeitem" && o.props.label === "src");
  assert.ok(row, "tree src row missing");
  assert.equal(row.props.focusable, true, "tree item exposes ARIA focusable");
  assert.equal(row.props.tabStop, false, "tree items are not individual tab stops");
  assert.equal(row.props.accessSelected, true);
  const rowEvent = eventFor(row, "click");
  assert.ok(rowEvent, "tree row click missing");
  dispatch(rowEvent.cbId, { type: "click", target: row.id });
  assert.equal(selected.get(), "src");
  // Find the app row and its parent src for keyboard down -> app.tsx focus.
  const appRow = created("Box", (o) => o.props.role === "treeitem" && o.props.label === "app.tsx");
  assert.ok(appRow, "tree app row missing");
  const appPress = eventFor(appRow, "press");
  assert.ok(appPress, "tree row press missing");
  dispatch(appPress.cbId, { type: "press", value: true, target: appRow.id });
  assert.equal(selected.get(), "app", "press selects the tree row");
  const keyEvent = eventFor(row, "keydown");
  assert.ok(keyEvent, "tree row keydown missing");
  dispatch(keyEvent.cbId, { type: "keydown", target: row.id, key: "down", mods: [], repeat: false });
  assert.equal(selected.get(), "app", "keyboard Down selects the next tree row");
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

// Reorderable list: row selection, Alt+Arrow reorder and pointer drag without
// accessible drag-handle buttons emit the reference MoveItems order.
{
  reset();
  const items = [
    { id: "a", label: "Alpha" },
    { id: "b", label: "Beta" },
    { id: "c", label: "Gamma" },
  ];
  const order = signal(["a", "b", "c"]);
  const selected = signal("b");
  const events = [];
  const rowsCalls = [];
  __mountComponent(() =>
    HeadlessReorderableList({
      items,
      order,
      selected,
      rowHeight: 40,
      label: "Steps",
      onReorder: (ids) => events.push(ids),
      onReorderRows: (rows, to) => rowsCalls.push([rows, to]),
    })
  );
  assert.equal(created("ButtonBase", (o) => o.props.label === "Move Beta up"), undefined);
  assert.equal(created("Box", (o) => o.props.role === "button" && o.props.label === "Drag Beta"), undefined);
  const root = created("ScrollView", (o) => resolved(o.props.label) === "Steps" && o.props.role === "list");
  assert.ok(root, "list root missing");
  const keyEvent = eventFor(root, "keydown");
  assert.ok(keyEvent, "list keydown missing");
  dispatch(keyEvent.cbId, { type: "keydown", target: root.id, key: "up", mods: ["alt"], repeat: false });
  assert.deepEqual(order.get(), ["b", "a", "c"]);
  assert.deepEqual(events[events.length - 1], ["b", "a", "c"]);
  assert.deepEqual(rowsCalls[0], [[1], 0]);
  dispatch(keyEvent.cbId, { type: "keydown", target: root.id, key: "down", mods: [], repeat: false });
  assert.equal(selected.get(), "a");

  reset();
  const order2 = signal(["a", "b", "c"]);
  const selected2 = signal("a");
  __mountComponent(() =>
    HeadlessReorderableList({
      items,
      order: order2,
      selected: selected2,
      rowHeight: 40,
      label: "Steps",
    })
  );
  const alphaRow = created("Row", (o) => o.props.role === "listitem" && resolved(o.props.label) === "Alpha");
  assert.ok(alphaRow, "row listitem missing");
  const ptr = eventFor(alphaRow, "pointer");
  assert.ok(ptr, "row pointer handler missing");
  dispatch(ptr.cbId, { type: "pointer", kind: "press", button: 0, x: 5, y: 10, windowX: 10, windowY: 10, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "move", button: 0, x: 5, y: 100, windowX: 10, windowY: 100, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "release", button: 0, x: 5, y: 100, windowX: 10, windowY: 100, mods: [] });
  assert.deepEqual(order2.get(), ["b", "c", "a"]);

  // Frame-synchronous release without a prior move event still completes a
  // quick drag using the release coordinates.
  reset();
  const order3 = signal(["a", "b", "c"]);
  __mountComponent(() =>
    HeadlessReorderableList({
      items,
      order: order3,
      defaultSelected: "a",
      rowHeight: 40,
      label: "Steps",
    })
  );
  const alphaRow2 = created("Row", (o) => o.props.role === "listitem" && resolved(o.props.label) === "Alpha");
  const ptr2 = eventFor(alphaRow2, "pointer");
  dispatch(ptr2.cbId, { type: "pointer", kind: "press", button: 0, x: 5, y: 10, windowX: 10, windowY: 10, mods: [] });
  dispatch(ptr2.cbId, { type: "pointer", kind: "release", button: 0, x: 5, y: 100, windowX: 10, windowY: 100, mods: [] });
  assert.deepEqual(order3.get(), ["b", "c", "a"]);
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

// Native ScrollView metrics drive windowed rendering (wheel/scroll sync),
// controlled offset updates call native scrollTo and followEnd is forwarded.
{
  reset();
  const offset = signal(0);
  const items = Array.from({ length: 200 }, (_, i) => "row-" + i);
  __mountComponent(() =>
    HeadlessVirtualList({
      items,
      itemHeight: 32,
      viewportHeight: 160,
      overscan: 0,
      scrollOffset: offset,
      label: "Native list",
      followEnd: false,
    })
  );
  const sv = created("ScrollView", (o) => resolved(o.props.label) === "Native list");
  assert.ok(sv, "virtual list ScrollView");
  assert.equal(resolved(sv.props.followEnd), false);
  assert.ok(created("Text", (o) => o.props.text === "row-0"));
  const metrics = eventFor(sv, "scrollmetrics");
  assert.ok(metrics, "scrollmetrics listener");
  let mark = dispatch(metrics.cbId, {
    type: "scrollmetrics",
    target: sv.id,
    offset: { x: 0, y: 320 },
    maxOffset: { x: 0, y: 6240 },
    viewport: { width: 200, height: 160 },
    content: { width: 200, height: 6400 },
    edges: { top: true, bottom: true, left: false, right: false, atStart: false, atEnd: false },
    scrolling: false,
  });
  assert.equal(offset.get(), 320, "native metrics sync controlled offset");
  assert.ok(createdSince(mark, "Text", (o) => o.props.text === "row-10"), "window follows native offset");
  assert.equal(createdSince(mark, "Text", (o) => o.props.text === "row-0"), undefined, "off-window rows unmounted");
  mark = ops.length;
  offset.set(640);
  __flushForTests();
  assert.ok(
    scrollToCalls.some((c) => c.id === sv.id && c.options.y === 640),
    "controlled offset change calls native scrollTo"
  );
  assert.ok(createdSince(mark, "Text", (o) => o.props.text === "row-20"), "controlled offset moves window");
}

// VirtualGrid: native scroll window + pointer box-selection overlay.
{
  reset();
  const offset = signal(0);
  const selected = signal([]);
  const items = Array.from({ length: 60 }, (_, i) => ({ id: "tile-" + i, label: "Tile " + i }));
  __mountComponent(() =>
    HeadlessVirtualGrid({
      items,
      columns: 3,
      rowHeight: 56,
      viewportHeight: 112,
      viewportWidth: 300,
      gap: 0,
      overscan: 0,
      scrollOffset: offset,
      getKey: (item) => item.id,
      boxSelect: true,
      selected,
      onSelectionChange: (keys) => selected.set(keys),
      label: "Box grid",
    })
  );
  const sv = created("ScrollView", (o) => resolved(o.props.label) === "Box grid");
  assert.ok(sv, "virtual grid ScrollView");
  assert.ok(created("Box", (o) => o.props.role === "cell" && o.props.label === "Tile 0"));
  assert.equal(created("Box", (o) => o.props.role === "cell" && o.props.label === "Tile 20"), undefined);
  const metrics = eventFor(sv, "scrollmetrics");
  let mark = dispatch(metrics.cbId, {
    type: "scrollmetrics",
    target: sv.id,
    offset: { x: 0, y: 560 },
    maxOffset: { x: 0, y: 1008 },
    viewport: { width: 300, height: 112 },
    content: { width: 300, height: 1120 },
    edges: { top: true, bottom: true, left: false, right: false, atStart: false, atEnd: false },
    scrolling: false,
  });
  assert.equal(offset.get(), 560);
  assert.ok(createdSince(mark, "Box", (o) => o.props.role === "cell" && o.props.label === "Tile 30"));
  assert.equal(createdSince(mark, "Box", (o) => o.props.role === "cell" && o.props.label === "Tile 0"), undefined);

  const surface = created("Column", (o) => o.props.label === "Virtual grid surface");
  assert.ok(surface, "grid surface");
  const ptr = eventFor(surface, "pointer");
  assert.ok(ptr, "grid pointer handler");
  // Content coords: row 0 is y 0..56, row 1 is y 56..112.
  dispatch(ptr.cbId, { type: "pointer", kind: "press", button: 0, x: 10, y: 10, mods: [] });
  assert.ok(
    ops.some((o) => o.op === "createNode" && o.type === "Box" && o.props.label === "virtual-grid-marquee"),
    "marquee overlay created"
  );
  dispatch(ptr.cbId, { type: "pointer", kind: "move", button: 0, x: 150, y: 60, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "release", button: 0, x: 150, y: 60, mods: [] });
  assert.deepEqual(selected.get().slice().sort(), ["tile-0", "tile-1", "tile-3", "tile-4"]);
}

// DataGrid: bounded 10k-scale window, native offset sync and scrollTo.
{
  reset();
  const offset = signal(0);
  const columns = [{ id: "name", header: "Name", key: "name", width: 120 }];
  const rows = Array.from({ length: 10000 }, (_, i) => ({ id: i, name: "Row " + i }));
  __mountComponent(() =>
    HeadlessDataGrid({
      columns,
      rows,
      rowKey: (row) => row.id,
      rowHeight: 32,
      headerHeight: 32,
      viewportHeight: 160,
      overscan: 0,
      scrollOffset: offset,
      label: "Big grid",
    })
  );
  const sv = created("ScrollView", (o) => resolved(o.props.label) === "Big grid rows");
  assert.ok(sv, "data grid ScrollView");
  assert.ok(created("Text", (o) => o.props.text === "Row 0"));
  assert.equal(created("Text", (o) => o.props.text === "Row 500"), undefined, "far rows unmounted");
  const metrics = eventFor(sv, "scrollmetrics");
  let mark = dispatch(metrics.cbId, {
    type: "scrollmetrics",
    target: sv.id,
    offset: { x: 0, y: 3200 },
    maxOffset: { x: 0, y: 319840 },
    viewport: { width: 300, height: 160 },
    content: { width: 300, height: 320000 },
    edges: { top: true, bottom: true, left: false, right: false, atStart: false, atEnd: false },
    scrolling: false,
  });
  assert.equal(offset.get(), 3200);
  assert.ok(createdSince(mark, "Text", (o) => o.props.text === "Row 100"), "grid window follows native offset");
  mark = ops.length;
  offset.set(6400);
  __flushForTests();
  assert.ok(scrollToCalls.some((c) => c.id === sv.id && c.options.y === 6400));
  assert.ok(createdSince(mark, "Text", (o) => o.props.text === "Row 200"));
}

// TreeView: windowed rows follow native offset.
{
  reset();
  const tree = Array.from({ length: 100 }, (_, i) => ({ id: "n" + i, label: "node-" + i }));
  __mountComponent(() =>
    HeadlessTreeView({
      items: tree,
      rowHeight: 30,
      viewportHeight: 150,
      overscan: 0,
      label: "Big tree",
    })
  );
  const sv = created("ScrollView", (o) => resolved(o.props.label) === "Big tree");
  assert.ok(sv, "tree ScrollView");
  assert.ok(created("Box", (o) => o.props.role === "treeitem" && o.props.label === "node-0"));
  assert.equal(created("Box", (o) => o.props.role === "treeitem" && o.props.label === "node-20"), undefined);
  const metrics = eventFor(sv, "scrollmetrics");
  const mark = dispatch(metrics.cbId, {
    type: "scrollmetrics",
    target: sv.id,
    offset: { x: 0, y: 300 },
    maxOffset: { x: 0, y: 2850 },
    viewport: { width: 200, height: 150 },
    content: { width: 200, height: 3000 },
    edges: { top: true, bottom: true, left: false, right: false, atStart: false, atEnd: false },
    scrolling: false,
  });
  assert.ok(createdSince(mark, "Box", (o) => o.props.role === "treeitem" && o.props.label === "node-10"));
  assert.equal(createdSince(mark, "Box", (o) => o.props.role === "treeitem" && o.props.label === "node-0"), undefined);
}

// FilterableCollection: windowed list follows native offset.
{
  reset();
  const items = Array.from({ length: 100 }, (_, i) => "Item " + i);
  __mountComponent(() =>
    UIArcFilterableCollection({
      items,
      listLabel: "Items",
      listHeight: 210,
      overscan: 0,
    })
  );
  const sv = created("ScrollView", (o) => resolved(o.props.label) === "Items");
  assert.ok(sv, "filterable ScrollView");
  assert.ok(created("Text", (o) => o.props.text === "Item 0"));
  assert.equal(created("Text", (o) => o.props.text === "Item 30"), undefined);
  const metrics = eventFor(sv, "scrollmetrics");
  const mark = dispatch(metrics.cbId, {
    type: "scrollmetrics",
    target: sv.id,
    offset: { x: 0, y: 400 },
    maxOffset: { x: 0, y: 3802 },
    viewport: { width: 200, height: 210 },
    content: { width: 200, height: 4000 },
    edges: { top: true, bottom: true, left: false, right: false, atStart: false, atEnd: false },
    scrolling: false,
  });
  assert.ok(createdSince(mark, "Text", (o) => o.props.text === "Item 10"));
  assert.equal(createdSince(mark, "Text", (o) => o.props.text === "Item 0"), undefined);
}

// FilterableCollection: search filtering, match highlight terms, selection and
// keyboard navigation on the list itself.
{
  reset();
  const items = ["TreeTable", "DataTable", "CommandPalette"];
  const selected = signal("TreeTable");
  const query = signal("Table");
  __mountComponent(() =>
    UIArcFilterableCollection({
      items,
      selected,
      query,
      listLabel: "Components",
      search: { label: "Filter components", placeholder: "Filter list..." },
      emptyLabel: "No matching component",
    })
  );
  __flushForTests();
  const sv = created("ScrollView", (o) => o.props.role === "list" && resolved(o.props.label) === "Components");
  assert.ok(sv, "filterable list scroll view missing");
  const rows = allCreated("Row", (o) => o.props.role === "listitem");
  assert.deepEqual(
    rows.map((r) => resolved(r.props.label)),
    ["TreeTable", "DataTable"]
  );
  const highlight = resolved(rows[1].props.highlightText);
  assert.deepEqual(highlight.terms, ["Table"]);
  assert.ok(typeof highlight.color === "string" && highlight.color.length > 0);
  dispatch(eventFor(sv, "keydown").cbId, {
    type: "keydown",
    target: sv.id,
    key: "down",
    mods: [],
    repeat: false,
  });
  assert.equal(selected.get(), "DataTable");

  reset();
  __mountComponent(() =>
    UIArcFilterableCollection({
      items,
      query: "zzz",
      selected: "none",
      listLabel: "Components",
      emptyLabel: "No matching component",
    })
  );
  __flushForTests();
  assert.equal(allCreated("Row", (o) => o.props.role === "listitem").length, 0);
  assert.ok(created("Text", (o) => resolved(o.props.text) === "No matching component"));
}

// FilterToolbar: labelled group, chip removal, search clear and clear-all.
{
  reset();
  const filters = signal([{ id: "status", label: "Status", value: "Active" }]);
  const query = signal("");
  __mountComponent(() =>
    UIArcFilterToolbar({
      label: "Service filters",
      query,
      filters,
      emptyText: "No filters applied",
      clearLabel: "Clear all",
      resultCount: () => "1 filter(s) active",
    })
  );
  __flushForTests();
  assert.ok(created("Row", (o) => o.props.role === "group" && resolved(o.props.label) === "Service filters"));
  const remove = created("ButtonBase", (o) => resolved(o.props.label) === "Remove Status");
  assert.ok(remove, "chip remove button missing");
  dispatch(eventFor(remove, "click").cbId, { type: "click", target: remove.id });
  assert.deepEqual(filters.get(), []);
  assert.ok(created("Text", (o) => resolved(o.props.text) === "No filters applied"));

  reset();
  const filters2 = signal([{ id: "status", label: "Status", value: "Active" }]);
  const query2 = signal("api");
  __mountComponent(() =>
    UIArcFilterToolbar({
      label: "Service filters",
      query: query2,
      filters: filters2,
      clearLabel: "Clear all",
    })
  );
  __flushForTests();
  const clear = created("ButtonBase", (o) => resolved(o.props.label) === "Clear all");
  assert.ok(clear, "clear-all button missing");
  dispatch(eventFor(clear, "click").cbId, { type: "click", target: clear.id });
  assert.equal(query2.get(), "");
  assert.deepEqual(filters2.get(), []);
}

// ReorderableList: windowed rows follow native offset.
{
  reset();
  const items = Array.from({ length: 50 }, (_, i) => ({ id: "i" + i, label: "Item " + i }));
  __mountComponent(() =>
    HeadlessReorderableList({
      items,
      rowHeight: 40,
      viewportHeight: 160,
      overscan: 0,
      label: "Reorder",
    })
  );
  const sv = created("ScrollView", (o) => resolved(o.props.label) === "Reorder");
  assert.ok(sv, "reorder ScrollView");
  assert.ok(created("Row", (o) => o.props.role === "listitem" && resolved(o.props.label) === "Item 0"));
  assert.equal(created("Row", (o) => o.props.role === "listitem" && resolved(o.props.label) === "Item 20"), undefined);
  const metrics = eventFor(sv, "scrollmetrics");
  const mark = dispatch(metrics.cbId, {
    type: "scrollmetrics",
    target: sv.id,
    offset: { x: 0, y: 800 },
    maxOffset: { x: 0, y: 1840 },
    viewport: { width: 200, height: 160 },
    content: { width: 200, height: 2000 },
    edges: { top: true, bottom: true, left: false, right: false, atStart: false, atEnd: false },
    scrolling: false,
  });
  assert.ok(createdSince(mark, "Row", (o) => o.props.role === "listitem" && resolved(o.props.label) === "Item 20"));
  assert.equal(createdSince(mark, "Row", (o) => o.props.role === "listitem" && resolved(o.props.label) === "Item 0"), undefined);
}

// BoxSelect: scrollable canvas windows positioned items by native offset.
{
  reset();
  const items = Array.from({ length: 11 }, (_, i) => ({
    id: "b" + i,
    label: "Box " + i,
    x: 10,
    y: i * 40,
    w: 60,
    h: 30,
  }));
  __mountComponent(() =>
    HeadlessBoxSelect({
      items,
      width: 120,
      height: 120,
      label: "Scroll box",
    })
  );
  const sv = created("ScrollView", (o) => resolved(o.props.label) === "Scroll box scroll");
  assert.ok(sv, "box select ScrollView");
  assert.ok(created("Box", (o) => o.props.role === "option" && o.props.label === "Box 0"));
  assert.equal(created("Box", (o) => o.props.role === "option" && o.props.label === "Box 10"), undefined);
  const metrics = eventFor(sv, "scrollmetrics");
  const mark = dispatch(metrics.cbId, {
    type: "scrollmetrics",
    target: sv.id,
    offset: { x: 0, y: 320 },
    maxOffset: { x: 0, y: 320 },
    viewport: { width: 120, height: 120 },
    content: { width: 120, height: 440 },
    edges: { top: true, bottom: false, left: false, right: false, atStart: false, atEnd: true },
    scrolling: false,
  });
  assert.ok(createdSince(mark, "Box", (o) => o.props.role === "option" && o.props.label === "Box 10"));
  assert.equal(createdSince(mark, "Box", (o) => o.props.role === "option" && o.props.label === "Box 0"), undefined);
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx collection component tests passed");
