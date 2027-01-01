import assert from "node:assert/strict";
import {
  Text,
  signal,
  __mountComponent,
  __dispatchEvent,
  __flushForTests,
} from "@mygo-tsx/core";
import { ops, errors, __resetBridge } from "../../core/test/bridge-stub.mjs";
import {
  HeadlessBoxSelect,
  UIArcDataTable,
  UIArcTreeTable,
  UIArcReorderableList,
  UIArcScrollArea,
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

function resolved(v) {
  return typeof v === "function" ? v() : v;
}

function eventFor(node, event) {
  return ops.find((o) => o.op === "addEvent" && o.id === node.id && o.event === event);
}

function dispatch(node, event, payload) {
  const ev = eventFor(node, event);
  assert.ok(ev, "missing " + event + " listener on " + node.type);
  __dispatchEvent(ev.cbId, JSON.stringify(payload));
  __flushForTests();
}

// TreeTable lazy children: synchronous load for branch A, synchronous throw for
// branch B, then Retry loads branch B.
{
  reset();
  const expanded = signal(["cluster-a", "cluster-b"]);
  let attemptsB = 0;
  const roots = [
    { id: "cluster-a", label: "us-east-prod" },
    { id: "cluster-b", label: "eu-west-edge" },
  ];
  __mountComponent(() =>
    UIArcTreeTable({
      label: "Lazy clusters",
      items: roots,
      columns: [
        {
          id: "Name",
          title: "Cluster",
          minWidth: 180,
          render: (node) => Text({ text: node.label }),
        },
        {
          id: "Kind",
          title: "Type",
          width: 110,
          render: (node) => Text({ text: node.id.endsWith("-1") || node.id.endsWith("-2") ? "Worker" : "Cluster" }),
        },
      ],
      expanded,
      hasChildren: () => true,
      loadChildren: (node) => {
        if (node.id === "cluster-b" && attemptsB++ === 0) throw new Error("timeout");
        return [
          { id: node.id + "-1", label: node.id + "-node-01" },
          { id: node.id + "-2", label: node.id + "-node-02" },
        ];
      },
      rowLabel: (n) => n.label,
    })
  );
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "cluster-a-node-01"), "branch A loaded");
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Couldn't load"), "branch B failed");
  const retry = created("ButtonBase", (o) => o.props.label === "Retry");
  assert.ok(retry, "retry button");
  dispatch(retry, "click", { type: "click", target: retry.id });
  assert.ok(created("Text", (o) => resolved(o.props.text) === "cluster-b-node-01"), "branch B loaded after retry");
  assert.equal(allCreated("Text", (o) => resolved(o.props.text) === "Couldn't load").length, 1);
  void expanded;
}

// Box select: click selects an item, Shift+Right extends a range, Shift+Down
// extends further, Escape clears.
{
  reset();
  const selected = signal([]);
  const items = [
    { id: "one", label: "One", x: 10, y: 10, w: 50, h: 40 },
    { id: "two", label: "Two", x: 70, y: 10, w: 50, h: 40 },
    { id: "three", label: "Three", x: 10, y: 60, w: 50, h: 40 },
    { id: "four", label: "Four", x: 70, y: 60, w: 50, h: 40 },
  ];
  __mountComponent(() =>
    HeadlessBoxSelect({ items, selected, width: 140, height: 120, label: "Box selection" })
  );
  const root = created("Box", (o) => o.props.role === "listbox" && o.props.label === "Box selection");
  assert.ok(root);
  dispatch(root, "pointer", { type: "pointer", kind: "press", button: 0, x: 20, y: 20, windowX: 20, windowY: 20, mods: [] });
  dispatch(root, "pointer", { type: "pointer", kind: "release", button: 0, x: 20, y: 20, windowX: 20, windowY: 20, mods: [] });
  assert.deepEqual(selected.get(), ["one"]);
  dispatch(root, "keydown", { type: "keydown", target: root.id, key: "right", mods: ["shift"], repeat: false });
  assert.deepEqual(selected.get(), ["one", "two"]);
  dispatch(root, "keydown", { type: "keydown", target: root.id, key: "down", mods: ["shift"], repeat: false });
  assert.deepEqual(selected.get(), ["one", "two", "three", "four"]);
  dispatch(root, "keydown", { type: "keydown", target: root.id, key: "escape", mods: [], repeat: false });
  assert.deepEqual(selected.get(), []);
}

// Reorderable list: reference-style position badge and onReorderRows callback
// (Alt+Down moves the focused row down one slot).
{
  reset();
  const order = signal(["a", "b", "c"]);
  const rowsCalls = [];
  const items = [
    { id: "a", label: "Alpha" },
    { id: "b", label: "Beta" },
    { id: "c", label: "Gamma" },
  ];
  __mountComponent(() =>
    UIArcReorderableList({
      label: "Steps",
      items,
      order,
      defaultSelected: "a",
      showPosition: true,
      onReorderRows: (rows, to) => rowsCalls.push([rows, to]),
    })
  );
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "01"));
  assert.ok(created("Text", (o) => resolved(o.props.text) === "03"));
  assert.equal(created("Box", (o) => o.props.role === "button" && o.props.label === "Drag Alpha"), undefined);
  const root = created("ScrollView", (o) => resolved(o.props.label) === "Steps" && o.props.role === "list");
  assert.ok(root, "list root");
  dispatch(root, "keydown", { type: "keydown", target: root.id, key: "down", mods: ["alt"], repeat: false });
  assert.deepEqual(order.get(), ["b", "a", "c"]);
  assert.deepEqual(rowsCalls[0], [[0], 2]);
}

// Scroll area: native reachable fadeEdges, hideScrollbars and edge metrics forwarding.
{
  reset();
  const edgesSeen = [];
  __mountComponent(() =>
    UIArcScrollArea({
      label: "Feed",
      fadeEdges: true,
      hideScrollbars: true,
      onEdgeChange: (edges) => edgesSeen.push(edges),
    })
  );
  __flushForTests();
  const sv = created("ScrollView", (o) => o.props.label === "Feed" && resolved(o.props.keepScrollbars) === false);
  assert.ok(sv, "scroll view created");
  const fade = resolved(sv.props.fadeEdges);
  assert.equal(fade.mode, "reachable");
  assert.equal(fade.edges, "vertical");
  assert.equal(fade.size, 28);
  const ev = ops.find((o) => o.op === "addEvent" && o.id === sv.id && o.event === "scrollmetrics");
  assert.ok(ev, "scroll metrics listener");
  __dispatchEvent(
    ev.cbId,
    JSON.stringify({
      type: "scrollmetrics",
      target: sv.id,
      offset: { x: 0, y: 40 },
      maxOffset: { x: 0, y: 120 },
      viewport: { width: 200, height: 120 },
      content: { width: 200, height: 280 },
      edges: { top: true, bottom: true, left: false, right: false, atStart: false, atEnd: false },
      scrolling: false,
    })
  );
  __flushForTests();
  assert.ok(edgesSeen.length > 0, "onEdgeChange fired");
  assert.deepEqual(edgesSeen[edgesSeen.length - 1], { top: true, bottom: true, left: false, right: false });
}

// TreeTable: windowed body follows native ScrollView offset while footer stays outside.
{
  reset();
  const roots = Array.from({ length: 60 }, (_, i) => ({ id: "r" + i, label: "Root " + String(i) }));
  __mountComponent(() =>
    UIArcTreeTable({
      label: "Big tree",
      items: roots,
      columns: [
        {
          id: "Name",
          title: "Name",
          render: (node) => Text({ text: node.label }),
        },
      ],
      viewportHeight: 132,
      overscan: 0,
      rowHeight: 44,
      headerHeight: 40,
      showFooter: true,
    })
  );
  __flushForTests();
  const sv = created("ScrollView", (o) => resolved(o.props.role) === "treegrid");
  assert.ok(sv, "tree table ScrollView");
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Root 0"));
  assert.equal(created("Text", (o) => resolved(o.props.text) === "Root 20"), undefined);
  const mark = ops.length;
  dispatch(sv, "scrollmetrics", {
    type: "scrollmetrics",
    target: sv.id,
    offset: { x: 0, y: 440 },
    maxOffset: { x: 0, y: 2508 },
    viewport: { width: 400, height: 132 },
    content: { width: 400, height: 2640 },
    edges: { top: true, bottom: true, left: false, right: false, atStart: false, atEnd: false },
    scrolling: false,
  });
  const createdSince = (m, type, pred) =>
    ops.slice(m).find((o) => o.op === "createNode" && o.type === type && pred(o));
  assert.ok(createdSince(mark, "Text", (o) => resolved(o.props.text) === "Root 10"));
  assert.equal(createdSince(mark, "Text", (o) => resolved(o.props.text) === "Root 0"), undefined);
  assert.ok(created("Text", (o) => resolved(o.props.text) === "No rows selected"), "footer remains rendered");
}

// DataTable: reference role table, sortable header cycling, row selection and
// the legacy HeadlessDataGrid path for composite custom-styled tables.
{
  reset();
  const sort = signal(null);
  const selected = signal([]);
  const rows = [
    { id: "b", name: "Ben", team: "Ops" },
    { id: "a", name: "Ada", team: "Design" },
  ];
  __mountComponent(() =>
    UIArcDataTable({
      label: "Records",
      rows,
      columns: [
        { id: "Name", header: "Name", key: "name" },
        { id: "Team", header: "Team", key: "team", sortable: false },
      ],
      rowKey: (r) => r.id,
      sort,
      onSortChange: (next) => sort.set(next),
      selected,
      onSelectionChange: (keys) => selected.set(keys),
      selectionMode: "single",
    })
  );
  __flushForTests();
  assert.ok(created("Column", (o) => o.props.role === "table" && o.props.label === "Records"), "data table role");
  const headerName = created("ButtonBase", (o) => o.props.role === "columnheader" && o.props.label === "Name");
  assert.ok(headerName, "sortable data table header");
  dispatch(headerName, "click", { type: "click", target: headerName.id });
  assert.deepEqual(sort.get(), { column: "Name", direction: "asc" });
  const rowA = created("Row", (o) => o.props.role === "row" && resolved(o.props.label) === "a");
  assert.ok(rowA, "data table row");
  dispatch(rowA, "click", { type: "click", target: rowA.id });
  assert.deepEqual(selected.get(), ["a"]);

  reset();
  __mountComponent(() =>
    UIArcDataTable({
      label: "Legacy records",
      rows,
      columns: [{ id: "Name", header: "Name", key: "name" }],
      rowKey: (r) => r.id,
      selectionMode: "checkbox",
    })
  );
  __flushForTests();
  assert.ok(created("Column", (o) => o.props.role === "grid" && o.props.label === "Legacy records"), "legacy grid path");

  // Standalone reference DataTable: native scroll metrics move the mounted
  // window, render the visible row texts, and keep overlapping row items
  // stable (no DOM/node churn for rows that stay in the window) even when the
  // rows getter rebuilds row objects on each evaluation.
  reset();
  const names = signal(Array.from({ length: 200 }, (_, i) => "Row " + String(i)));
  const scrollRows = () => names.get().map((name, idx) => ({ id: idx, name }));
  __mountComponent(() =>
    UIArcDataTable({
      label: "Scroll records",
      rows: scrollRows,
      columns: [{ id: "Name", header: "Name", key: "name", sortable: false }],
      rowKey: (r) => r.id,
      rowHeight: 48,
      viewportHeight: 120,
      overscan: 2,
    })
  );
  __flushForTests();
  const scrollView = created("ScrollView");
  assert.ok(scrollView, "data table scroll view");
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Row 0"), "initial row 0");
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Row 4"), "initial overscan row 4");
  assert.equal(created("Text", (o) => resolved(o.props.text) === "Row 5"), undefined, "row 5 unmounted at top");
  const createdSince = (mark, type, pred = () => true) =>
    ops.slice(mark).find((o) => o.op === "createNode" && o.type === type && pred(o));
  const scrollMark = ops.length;
  dispatch(scrollView, "scrollmetrics", {
    type: "scrollmetrics",
    target: scrollView.id,
    offset: { x: 0, y: 240 },
    maxOffset: { x: 0, y: 9480 },
    viewport: { width: 300, height: 120 },
    content: { width: 300, height: 9600 },
    edges: { top: true, bottom: true, left: false, right: false, atStart: false, atEnd: false },
    scrolling: false,
  });
  assert.equal(createdSince(scrollMark, "Text", (o) => resolved(o.props.text) === "Row 3"), undefined, "overlapping row 3 text reused");
  assert.ok(createdSince(scrollMark, "Text", (o) => resolved(o.props.text) === "Row 9"), "window end row 9 rendered");
  assert.ok(createdSince(scrollMark, "Text", (o) => resolved(o.props.text) === "Row 5"), "new row 5 rendered");
  assert.equal(createdSince(scrollMark, "Text", (o) => resolved(o.props.text) === "Row 0"), undefined, "row 0 not recreated");
  const createdRows = ops
    .slice(scrollMark)
    .filter((o) => o.op === "createNode" && o.type === "Row" && o.props.role === "row")
    .map((o) => resolved(o.props.label));
  assert.ok(createdRows.includes("5") && createdRows.includes("9"), "new rows created: " + JSON.stringify(createdRows));
  assert.ok(!createdRows.includes("3") && !createdRows.includes("4"), "overlapping rows reused: " + JSON.stringify(createdRows));
  const removedAfterFirst = ops
    .slice(scrollMark)
    .filter((o) => o.op === "removeChild")
    .map((o) => o.child);
  assert.ok(removedAfterFirst.length > 0, "previous window rows removed");
  // A further scroll replaces the window again with the expected row texts.
  const scrollMark2 = ops.length;
  dispatch(scrollView, "scrollmetrics", {
    type: "scrollmetrics",
    target: scrollView.id,
    offset: { x: 0, y: 960 },
    maxOffset: { x: 0, y: 9480 },
    viewport: { width: 300, height: 120 },
    content: { width: 300, height: 9600 },
    edges: { top: true, bottom: true, left: false, right: false, atStart: false, atEnd: false },
    scrolling: false,
  });
  assert.ok(createdSince(scrollMark2, "Text", (o) => resolved(o.props.text) === "Row 18"), "offset 960 window start row 18");
  assert.ok(createdSince(scrollMark2, "Text", (o) => resolved(o.props.text) === "Row 24"), "offset 960 window end row 24");
  assert.equal(createdSince(scrollMark2, "Text", (o) => resolved(o.props.text) === "Row 15"), undefined, "old top row 15 not recreated");
  // Viewport resize re-windows from native viewport metrics (shorter viewport).
  const resizeMark = ops.length;
  dispatch(scrollView, "scrollmetrics", {
    type: "scrollmetrics",
    target: scrollView.id,
    offset: { x: 0, y: 960 },
    maxOffset: { x: 0, y: 9540 },
    viewport: { width: 300, height: 60 },
    content: { width: 300, height: 9600 },
    edges: { top: true, bottom: true, left: false, right: false, atStart: false, atEnd: false },
    scrolling: false,
  });
  assert.equal(createdSince(resizeMark, "Text", (o) => resolved(o.props.text) === "Row 18"), undefined, "resized window keeps row 18");
  assert.equal(createdSince(resizeMark, "Text", (o) => resolved(o.props.text) === "Row 23"), undefined, "resized window keeps row 23");
  const row24 = ops
    .slice(scrollMark2)
    .find((o) => o.op === "createNode" && o.type === "Row" && resolved(o.props.label) === "24");
  assert.ok(row24, "row 24 node created at offset 960");
  assert.ok(
    ops.slice(resizeMark).some((o) => o.op === "removeChild" && o.child === row24.id),
    "resized window drops row 24 node"
  );
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx parity collection tests passed");
