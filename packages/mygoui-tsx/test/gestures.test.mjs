import assert from "node:assert/strict";
import {
  signal,
  __mountComponent,
  __dispatchEvent,
  __flushForTests,
} from "@mygo-tsx/core";
import { ops, errors, __resetBridge } from "../../core/test/bridge-stub.mjs";
import {
  HeadlessSwipeActions,
  HeadlessLongPress,
  HeadlessPullToRefresh,
  HeadlessPanZoom,
  HeadlessDropZone,
  HeadlessMotionGroup,
  HeadlessTextMorph,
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

function eventFor(node, event) {
  return ops.find((o) => o.op === "addEvent" && o.id === node.id && o.event === event);
}

function resolved(v) {
  return typeof v === "function" ? v() : v;
}

function dispatch(cbId, payload) {
  const mark = ops.length;
  __dispatchEvent(cbId, JSON.stringify(payload));
  __flushForTests();
  return mark;
}

function styleMap() {
  const map = new Map();
  for (const o of ops) {
    if (o.op !== "registerStyles") continue;
    for (const [id, spec] of Object.entries(o.styles)) map.set(Number(id), spec);
  }
  return map;
}

// Fake timers so long-press tests are deterministic without sleeping.
const timers = new Map();
let nextTimerId = 1;
globalThis.setTimeout = (fn, ms) => {
  const id = nextTimerId++;
  timers.set(id, { fn, ms, cleared: false });
  return id;
};
globalThis.clearTimeout = (id) => {
  const t = timers.get(id);
  if (t) t.cleared = true;
};
function clearTimers() {
  timers.clear();
}
function runTimers() {
  const entries = Array.from(timers.values());
  timers.clear();
  for (const t of entries) {
    if (!t.cleared) t.fn();
  }
}

// Swipe actions: pointer swipe opens, action click emits and closes, keyboard
// and toggle button are fallbacks.
{
  reset();
  const open = signal(null);
  const actions = [];
  __mountComponent(() =>
    HeadlessSwipeActions({
      label: "Inbox actions",
      items: [
        {
          id: "invoice",
          label: "Invoice #1042",
          actions: [
            { id: "archive", label: "Archive" },
            { id: "delete", label: "Delete", tone: "danger" },
          ],
        },
        {
          id: "notes",
          label: "Standup notes",
          actions: [{ id: "pin", label: "Pin" }],
        },
      ],
      openId: open,
      onOpenChange: (id) => open.set(id),
      onAction: (action, id) => actions.push([action, id]),
      threshold: 44,
      actionWidth: 70,
    })
  );
  assert.ok(created("Column", (o) => o.props.role === "list" && resolved(o.props.label) === "Inbox actions"), "swipe root missing");
  const content = created("Row", (o) => resolved(o.props.label) === "Swipe actions for Invoice #1042");
  assert.ok(content, "swipe content row missing");
  const ptr = eventFor(content, "pointer");
  assert.ok(ptr, "swipe pointer handler missing");
  dispatch(ptr.cbId, { type: "pointer", kind: "press", button: 0, x: 5, y: 5, windowX: 200, windowY: 10, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "move", button: 0, x: 5, y: 5, windowX: 90, windowY: 10, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "release", button: 0, x: 5, y: 5, windowX: 90, windowY: 10, mods: [] });
  assert.equal(open.get(), "invoice");
  assert.ok(!errors.length, errors.map((e) => e.message).join("; "));

  const del = created("ButtonBase", (o) => resolved(o.props.label) === "Delete");
  assert.ok(del, "delete action missing");
  const delClick = eventFor(del, "click");
  dispatch(delClick.cbId, { type: "click", target: del.id });
  assert.deepEqual(actions, [["delete", "invoice"]]);
  assert.equal(open.get(), null);

  const notesKey = eventFor(
    created("Row", (o) => resolved(o.props.label) === "Swipe actions for Standup notes"),
    "keydown"
  );
  assert.ok(notesKey, "row keydown missing");
  dispatch(notesKey.cbId, { type: "keydown", target: 0, key: "left", mods: [], repeat: false });
  assert.equal(open.get(), "notes");
  dispatch(notesKey.cbId, { type: "keydown", target: 0, key: "right", mods: [], repeat: false });
  assert.equal(open.get(), null);

  const toggle = created("ButtonBase", (o) => resolved(o.props.label) === "Show actions for Standup notes");
  assert.ok(toggle, "toggle fallback missing");
  const toggleClick = eventFor(toggle, "click");
  dispatch(toggleClick.cbId, { type: "click", target: toggle.id });
  assert.equal(open.get(), "notes");
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.id === toggle.id && o.key === "label" && o.value === "Hide actions for Standup notes"),
    "hide toggle label missing"
  );
}

// Long press: timer fires, move/leave/release cancel, keyboard activates.
{
  reset();
  clearTimers();
  const count = signal(0);
  let starts = 0;
  let cancels = 0;
  __mountComponent(() =>
    HeadlessLongPress({
      label: "Hold to archive",
      longPressMs: 300,
      moveTolerance: 10,
      onPressStart: () => starts++,
      onPressCancel: () => cancels++,
      onLongPress: () => count.set(count.get() + 1),
    })
  );
  const root = created("Column", (o) => resolved(o.props.label) === "Hold to archive" && o.props.role === "button");
  assert.ok(root, "long-press root missing");
  const ptr = eventFor(root, "pointer");
  const leave = eventFor(root, "pointerleave");
  const key = eventFor(root, "keydown");
  assert.ok(ptr && leave && key, "long-press handlers missing");

  dispatch(ptr.cbId, { type: "pointer", kind: "press", button: 0, x: 50, y: 50, windowX: 50, windowY: 50, mods: [] });
  assert.equal(starts, 1);
  assert.equal(timers.size, 1);
  assert.equal(Array.from(timers.values())[0].ms, 300);
  dispatch(ptr.cbId, { type: "pointer", kind: "move", button: 0, x: 70, y: 50, windowX: 70, windowY: 50, mods: [] });
  assert.equal(cancels, 1);
  runTimers();
  assert.equal(count.get(), 0, "move must cancel the long press");

  dispatch(ptr.cbId, { type: "pointer", kind: "press", button: 0, x: 50, y: 50, windowX: 50, windowY: 50, mods: [] });
  runTimers();
  assert.equal(count.get(), 1, "timer fires long press");
  dispatch(ptr.cbId, { type: "pointer", kind: "release", button: 0, x: 50, y: 50, windowX: 50, windowY: 50, mods: [] });
  assert.equal(cancels, 1, "release after firing is not a cancel");

  dispatch(ptr.cbId, { type: "pointer", kind: "press", button: 0, x: 50, y: 50, windowX: 50, windowY: 50, mods: [] });
  dispatch(leave.cbId, { type: "pointer", kind: "leave", target: root.id });
  assert.equal(cancels, 2, "leave cancels");
  runTimers();
  assert.equal(count.get(), 1);

  dispatch(ptr.cbId, { type: "pointer", kind: "press", button: 0, x: 50, y: 50, windowX: 50, windowY: 50, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "release", button: 0, x: 50, y: 50, windowX: 50, windowY: 50, mods: [] });
  assert.equal(cancels, 3, "early release cancels");
  runTimers();
  assert.equal(count.get(), 1);

  dispatch(key.cbId, { type: "keydown", target: root.id, key: "space", mods: [], repeat: false });
  assert.equal(count.get(), 2, "Space activates long press fallback");
}

// Pull to refresh: threshold drag triggers, refresh state writes back, button fallback works.
{
  reset();
  clearTimers();
  const refreshing = signal(false);
  let refreshes = 0;
  __mountComponent(() =>
    HeadlessPullToRefresh({
      label: "Feed",
      refreshing,
      threshold: 50,
      maxPull: 90,
      onRefresh: () => refreshes++,
    })
  );
  const surface = created("Column", (o) => resolved(o.props.label) === "Feed" && o.props.focusable === true);
  assert.ok(surface, "pull surface missing");
  const ptr = eventFor(surface, "pointer");
  assert.ok(ptr, "pull pointer handler missing");

  dispatch(ptr.cbId, { type: "pointer", kind: "press", button: 0, x: 10, y: 100, windowX: 10, windowY: 100, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "move", button: 0, x: 10, y: 120, windowX: 10, windowY: 120, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "release", button: 0, x: 10, y: 120, windowX: 10, windowY: 120, mods: [] });
  assert.equal(refreshes, 0, "short pull below threshold does not refresh");

  dispatch(ptr.cbId, { type: "pointer", kind: "press", button: 0, x: 10, y: 100, windowX: 10, windowY: 100, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "move", button: 0, x: 10, y: 170, windowX: 10, windowY: 170, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "release", button: 0, x: 10, y: 170, windowX: 10, windowY: 170, mods: [] });
  assert.equal(refreshes, 1);
  assert.equal(refreshing.get(), true, "controlled refreshing signal updated");

  refreshing.set(false);
  __flushForTests();
  const button = created("ButtonBase", (o) => resolved(o.props.label) === "Refresh");
  assert.ok(button, "refresh fallback button missing");
  const click = eventFor(button, "click");
  dispatch(click.cbId, { type: "click", target: button.id });
  assert.equal(refreshes, 2);
  assert.equal(refreshing.get(), true);
}

// Pan zoom: controls, keyboard and pointer clamping.
{
  reset();
  const views = [];
  __mountComponent(() =>
    HeadlessPanZoom({
      label: "Canvas",
      viewportWidth: 320,
      viewportHeight: 200,
      contentWidth: 420,
      contentHeight: 260,
      zoomStep: 0.25,
      panStep: 24,
      onViewChange: (v) => views.push(v),
    })
  );
  const zoomIn = created("ButtonBase", (o) => resolved(o.props.label) === "Zoom in");
  const resetBtn = created("ButtonBase", (o) => resolved(o.props.label) === "Reset view");
  assert.ok(zoomIn && resetBtn, "pan zoom controls missing");
  const zoomInClick = eventFor(zoomIn, "click");
  dispatch(zoomInClick.cbId, { type: "click", target: zoomIn.id });
  assert.deepEqual(views[views.length - 1], { zoom: 1.25, x: 0, y: 0 });

  const viewport = created("Row", (o) => resolved(o.props.label) === "Canvas" && o.props.focusable === true);
  assert.ok(viewport, "pan zoom viewport missing");
  const ptr = eventFor(viewport, "pointer");
  const key = eventFor(viewport, "keydown");
  assert.ok(ptr && key, "pan zoom handlers missing");
  dispatch(ptr.cbId, { type: "pointer", kind: "press", button: 0, x: 100, y: 100, windowX: 100, windowY: 100, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "move", button: 0, x: 900, y: 900, windowX: 900, windowY: 900, mods: [] });
  dispatch(ptr.cbId, { type: "pointer", kind: "release", button: 0, x: 900, y: 900, windowX: 900, windowY: 900, mods: [] });
  const afterDrag = views[views.length - 1];
  assert.equal(afterDrag.zoom, 1.25);
  assert.equal(afterDrag.x, 102.5, "pan clamps to scaled content overhang");
  assert.equal(afterDrag.y, 62.5);

  dispatch(key.cbId, { type: "keydown", target: viewport.id, key: "0", mods: [], repeat: false });
  assert.deepEqual(views[views.length - 1], { zoom: 1, x: 0, y: 0 });
  dispatch(key.cbId, { type: "keydown", target: viewport.id, key: "right", mods: [], repeat: false });
  assert.equal(views[views.length - 1].x, 24);
  dispatch(key.cbId, { type: "keydown", target: viewport.id, key: "down", mods: [], repeat: false });
  assert.equal(views[views.length - 1].y, 24);
  dispatch(key.cbId, { type: "keydown", target: viewport.id, key: "o", mods: [], repeat: false });
  assert.equal(views[views.length - 1].zoom, 0.75);
}

// Drop zone: hover state, accept/reject filtering, browse and remove.
{
  reset();
  const files = signal(["a.pdf"]);
  const dropped = [];
  const rejected = [];
  let browses = 0;
  let api = null;
  __mountComponent(() =>
    HeadlessDropZone({
      label: "Assets",
      accept: ".pdf,.png",
      files,
      onBrowse: () => browses++,
      onDrop: (list) => dropped.push(...list),
      onReject: (list) => rejected.push(...list),
      renderFooter: (state) => {
        api = state;
        return null;
      },
    })
  );
  assert.ok(api, "drop zone footer state missing");
  const zone = created("ButtonBase", (o) => resolved(o.props.label) === "Browse files");
  assert.ok(zone, "drop zone browse missing");
  const enter = eventFor(zone, "pointerenter");
  const leave = eventFor(zone, "pointerleave");
  assert.ok(enter && leave, "drop zone hover handlers missing");
  dispatch(enter.cbId, { type: "pointer", kind: "enter", target: zone.id });
  assert.equal(api.dragOver(), true);
  dispatch(leave.cbId, { type: "pointer", kind: "leave", target: zone.id });
  assert.equal(api.dragOver(), false);

  const click = eventFor(zone, "click");
  dispatch(click.cbId, { type: "click", target: zone.id });
  assert.equal(browses, 1);

  api.drop(["b.pdf", "bad.exe"]);
  __flushForTests();
  assert.deepEqual(api.files(), ["a.pdf", "b.pdf"]);
  assert.deepEqual(dropped, ["b.pdf"]);
  assert.deepEqual(rejected, ["bad.exe"]);
  assert.deepEqual(api.rejected(), ["bad.exe"]);
  assert.equal(api.status(), "rejected");

  api.drop(["c.png"]);
  __flushForTests();
  assert.deepEqual(api.files(), ["a.pdf", "b.pdf", "c.png"]);
  assert.equal(api.status(), "accepted");

  const remove = created("ButtonBase", (o) => resolved(o.props.label) === "Remove a.pdf");
  assert.ok(remove, "remove button missing");
  dispatch(eventFor(remove, "click").cbId, { type: "click", target: remove.id });
  assert.deepEqual(api.files(), ["b.pdf", "c.png"]);
}

// Motion group: per-index stagger delays and replay remount.
{
  reset();
  const items = signal([
    { id: "a", label: "Alpha" },
    { id: "b", label: "Beta" },
    { id: "c", label: "Gamma" },
  ]);
  const replay = signal(0);
  __mountComponent(() =>
    HeadlessMotionGroup({
      items,
      replay,
      label: "Stages",
      stagger: 50,
      duration: 200,
      enterFrom: "up",
    })
  );
  assert.ok(created("Column", (o) => o.props.role === "list" && resolved(o.props.label) === "Stages"), "motion root missing");
  const itemNodes = allCreated("Column", (o) => o.props.role === "listitem");
  assert.equal(itemNodes.length, 3);
  const styles = styleMap();
  const delays = itemNodes.map((n) => styles.get(n.props.style).animate.delay);
  assert.deepEqual(delays, [0, 50, 100]);
  assert.deepEqual(styles.get(itemNodes[0].props.style).enter, { opacity: 0, y: 12 });
  assert.equal(styles.get(itemNodes[0].props.style).exit.y, -6);

  const mark = ops.length;
  items.set([...items.get(), { id: "d", label: "Delta" }]);
  __flushForTests();
  const delta = createdSince(mark, "Column", (o) => o.props.role === "listitem" && resolved(o.props.label) === "Delta");
  assert.ok(delta, "new item node missing");
  const deltaStyle = styleMap().get(delta.props.style);
  assert.equal(deltaStyle.animate.delay, 150);
  assert.equal(deltaStyle.animate.duration, 200);

  const beforeReplay = ops.length;
  replay.set(1);
  __flushForTests();
  const fresh = createdSince(beforeReplay, "Column", (o) => o.props.role === "listitem" && resolved(o.props.label) === "Alpha");
  assert.ok(fresh, "replay should remount items");
  assert.equal(styleMap().get(fresh.props.style).animate.delay, 0);
}

// Text morph: token keys remount with stagger, crossfade mode uses one token.
{
  reset();
  const value = signal("Design in motion");
  __mountComponent(() =>
    HeadlessTextMorph({
      value,
      label: "Phrase",
      stagger: 30,
      duration: 240,
    })
  );
  assert.ok(created("Row", (o) => o.props.role === "group" && resolved(o.props.label) === "Phrase"), "morph root missing");
  const tokens = allCreated("Text");
  assert.deepEqual(
    tokens.map((t) => t.props.text),
    ["Design", "in", "motion"]
  );
  const styles = styleMap();
  assert.deepEqual(
    tokens.map((t) => styles.get(t.props.style).animate.delay),
    [0, 30, 60]
  );
  assert.deepEqual(styles.get(tokens[0].props.style).enter, { opacity: 0, y: 8, scale: 0.96 });

  const mark = ops.length;
  value.set("Motion with intent");
  __flushForTests();
  const next = ["Motion", "with", "intent"].map((word) =>
    createdSince(mark, "Text", (o) => o.props.text === word)
  );
  assert.ok(next.every(Boolean), "new tokens missing after value change");
  assert.equal(styleMap().get(next[2].props.style).animate.delay, 60);

  reset();
  __mountComponent(() => HeadlessTextMorph({ text: "Alpha Beta", mode: "crossfade" }));
  const single = allCreated("Text");
  assert.equal(single.length, 1);
  assert.equal(single[0].props.text, "Alpha Beta");
  assert.deepEqual(styleMap().get(single[0].props.style).enter, { opacity: 0 });
}

assert.ok(!errors.length, "unexpected bridge errors: " + errors.map((e) => e.message).join("; "));
