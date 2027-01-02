import assert from "node:assert/strict";
import {
  signal,
  __mountComponent,
  __dispatchEvent,
  __flushForTests,
} from "@mygo-tsx/core";
import { ops, errors, __resetBridge, afterFrameSubscriptions } from "../../core/test/bridge-stub.mjs";
import {
  UIArcAlert,
  UIArcAnimatedCounter,
  UIArcBadgeAnchor,
  UIArcCard,
  UIArcCarousel,
  UIArcDiffViewer,
  UIArcExpandableCard,
  UIArcImageCompare,
  UIArcJsonViewer,
  UIArcMarkdownView,
  UIArcNotificationCenter,
  UIArcProgressCircle,
  UIArcTag,
  UIArcToastStack,
  HeadlessToastStack,
} from "../src/index.ts";

function reset() {
  __resetBridge();
  ops.length = 0;
  errors.length = 0;
}

function created(type, pred = () => true) {
  return ops.find((o) => o.op === "createNode" && o.type === type && pred(o));
}

function clickButton(label) {
  const btn = ops.find(
    (o) => o.op === "createNode" && (o.type === "ButtonBase" || o.type === "Button") && o.props.label === label
  );
  assert.ok(btn, "button " + label + " not created");
  const ev = ops.find((o) => o.op === "addEvent" && o.id === btn.id && o.event === "click");
  assert.ok(ev, "button " + label + " has no click event");
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "click", target: btn.id }));
  __flushForTests();
}

// Carousel state behavior: controlled index, clamping and optional looping.
{
  reset();
  const index = signal(0);
  const slides = [
    { id: "a", title: "Alpha", description: "First" },
    { id: "b", title: "Beta", description: "Second" },
  ];
  __mountComponent(() => UIArcCarousel({ slides, index, label: "Tour" }));
  assert.ok(created("ButtonBase", (o) => o.props.label === "Next slide"));
  assert.ok(created("Text", (o) => o.props.text === "Alpha"));
  clickButton("Next slide");
  assert.equal(index.get(), 1);
  assert.ok(created("Text", (o) => o.props.text === "Beta"), "carousel should render the active slide");
  clickButton("Next slide");
  assert.equal(index.get(), 1, "non-looping carousel clamps at the last slide");
  clickButton("Previous slide");
  assert.equal(index.get(), 0);

  reset();
  const loopIndex = signal(0);
  __mountComponent(() => UIArcCarousel({
    slides: [{ id: "a", title: "Alpha" }, { id: "b", title: "Beta" }],
    index: loopIndex,
    loop: true,
    label: "Loop tour",
  }));
  clickButton("Previous slide");
  assert.equal(loopIndex.get(), 1, "looping carousel wraps backwards");
  clickButton("Next slide");
  assert.equal(loopIndex.get(), 0, "looping carousel wraps forwards");
}

// Toast stack: controlled list dismisses items and writes back into the signal.
{
  reset();
  const items = signal([
    { id: "a", title: "Alpha", description: "First toast", tone: "success" },
    { id: "b", title: "Beta", description: "Second toast", tone: "info" },
  ]);
  __mountComponent(() => UIArcToastStack({ items }));
  assert.ok(created("ButtonBase", (o) => o.props.label === "Dismiss"));
  clickButton("Dismiss");
  assert.equal(items.get().length, 1);
  assert.equal(items.get()[0].id, "b");

  reset();
  let acted = 0;
  const actionItems = signal([
    { id: "undo", title: "Archived 3 branches", action: "Undo", onAction: () => acted++ },
  ]);
  __mountComponent(() => UIArcToastStack({ items: actionItems }));
  assert.ok(created("ButtonBase", (o) => o.props.label === "Undo"));
  clickButton("Undo");
  assert.equal(acted, 1);
  assert.equal(actionItems.get().length, 0);

  // Incremental arrival stages depths for one after-frame reindex, one-shot.
  reset();
  const deck = signal([
    { id: "a", title: "Alpha" },
    { id: "b", title: "Beta" },
    { id: "c", title: "Gamma" },
  ]);
  __mountComponent(() => UIArcToastStack({ items: deck }));
  assert.equal(afterFrameSubscriptions.length, 0, "initial mount reindexes immediately");
  deck.set(deck.get().concat([{ id: "d", title: "Delta" }]));
  __flushForTests();
  assert.equal(afterFrameSubscriptions.length, 1, "incremental toast arrival schedules one after-frame reindex");
  const reindexCb = afterFrameSubscriptions[0];
  ops.length = 0;
  __dispatchEvent(reindexCb, "{}");
  __flushForTests();
  assert.ok(ops.length > 0, "after-frame callback commits staged depth styles");
  assert.equal(afterFrameSubscriptions.length, 1, "after-frame reindex is one-shot");

  reset();
  let dismissed = "";
  __mountComponent(() => HeadlessToastStack({
    defaultItems: [{ id: "x", title: "X" }],
    onDismiss: (id) => { dismissed = id; },
  }));
  clickButton("Dismiss X");
  assert.equal(dismissed, "x");
}

// Alert dismiss updates controlled open state.
{
  reset();
  const open = signal(true);
  __mountComponent(() => UIArcAlert({ open, title: "Heads up", description: "Check this.", dismissible: true }));
  const alertRow = created("Row", (o) => o.props.role === "alert");
  assert.ok(alertRow);
  clickButton("Dismiss");
  assert.equal(open.get(), false);
  assert.ok(ops.some((o) => o.op === "removeChild" && o.child === alertRow.id), "dismissed alert should unmount");
}

// Tag removal callback + label.
{
  reset();
  let removed = 0;
  __mountComponent(() => UIArcTag({ text: "Design", removable: true, removeLabel: "Remove tag", onRemove: () => removed++ }));
  clickButton("Remove tag");
  assert.equal(removed, 1);
}

// Badge anchor clamps counts over max.
{
  reset();
  __mountComponent(() => UIArcBadgeAnchor({ count: 120, max: 99, tone: "danger", children: null }));
  assert.ok(created("Text", (o) => o.props.text === "99+"));
}

// Expandable card toggles through HeadlessCollapsible.
{
  reset();
  const open = signal(false);
  __mountComponent(() => UIArcExpandableCard({
    title: "Details",
    description: "More info",
    open,
    onOpenChange: (next) => open.set(next),
  }));
  clickButton("Details");
  assert.equal(open.get(), true);
}

// Progress circle renders percentage and updates reactively.
{
  reset();
  const value = signal(0.5);
  __mountComponent(() => UIArcProgressCircle({ value, label: "Upload", showValue: true }));
  const root = created("Draw", (o) => o.props.role === "progressbar");
  assert.ok(root);
  assert.equal(root.props.label, "Upload");
  assert.ok(Array.isArray(root.props.layers) && root.props.layers.length === 3);
  ops.length = 0;
  value.set(1);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "100%"));
}

// Animated counter formats thousands and updates via declarative style.
{
  reset();
  const value = signal(1280);
  __mountComponent(() => UIArcAnimatedCounter({ value, min: 0, max: 2000, caption: "Users" }));
  assert.ok(created("Text", (o) => o.props.text === "1,280"));
  ops.length = 0;
  value.set(2000);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "2,000"));
}

// Card interactive activation.
{
  reset();
  let clicks = 0;
  __mountComponent(() => UIArcCard({ title: "Open card", interactive: true, onClick: () => clicks++ }));
  clickButton("Open card");
  assert.equal(clicks, 1);
}

// Notification center writes mark-all-read back into controlled signal.
{
  reset();
  const items = signal([
    { id: "1", title: "One", read: false },
    { id: "2", title: "Two", read: true },
  ]);
  __mountComponent(() => UIArcNotificationCenter({ notifications: items, title: "Inbox" }));
  assert.ok(created("ButtonBase", (o) => o.props.label === "Mark all read"));
  clickButton("Mark all read");
  assert.deepEqual(items.get().map((n) => n.read), [true, true]);
}

// Image compare exposes a clipInset before layer and a focusable slider handle
// that writes arrow/Shift/Home/End changes into its controlled signal.
{
  reset();
  const pos = signal(50);
  __mountComponent(() => UIArcImageCompare({
    before: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    after: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    value: pos,
    beforeContent: "light-layer",
    afterContent: "dark-layer",
  }));
  const resolve = (v) => (typeof v === "function" ? v() : v);
  const handle = created("ButtonBase", (o) => o.props.role === "slider");
  assert.ok(handle, "image compare slider handle missing");
  assert.equal(resolve(handle.props.label), "Before and after comparison");
  assert.deepEqual(resolve(handle.props.range), { min: 0, max: 100, now: 50 });
  const styleTables = ops.filter((o) => o.op === "registerStyles").map((o) => o.styles);
  const hasClipInset = styleTables.some((styles) =>
    Object.values(styles || {}).some(
      (st) => st && st.clipInset && st.clipInset.percent === true && st.clipInset.right === 50
    )
  );
  assert.ok(hasClipInset, "before layer should use percent clipInset");
  const keyEv = ops.find((o) => o.op === "addEvent" && o.id === handle.id && o.event === "keydown");
  assert.ok(keyEv, "slider handle missing keydown listener");
  const key = (k, mods = []) => {
    __dispatchEvent(keyEv.cbId, JSON.stringify({ type: "keydown", target: handle.id, key: k, mods }));
    __flushForTests();
  };
  key("right");
  assert.equal(pos.get(), 51);
  key("left", ["shift"]);
  assert.equal(pos.get(), 41);
  key("home");
  assert.equal(pos.get(), 0);
  key("left");
  assert.equal(pos.get(), 0, "left clamps at 0");
  key("end");
  assert.equal(pos.get(), 100);
  key("right");
  assert.equal(pos.get(), 100, "right clamps at 100");
}

// Viewer components render structured text without errors.
{
  reset();
  __mountComponent(() => UIArcDiffViewer({
    diff: "--- a/x\n+++ b/x\n@@ -1,1 +1,2 @@\n-old\n+new\n+more",
    filename: "x.ts",
  }));
  assert.ok(created("Text", (o) => o.props.text === "x.ts"));
  // Reference diff lines are painted natively by Canvas glyph runs and
  // exposed to assistive tech through virtual access entries.
  const diffGlyph = (text) =>
    ops.some((o) => {
      if (o.op !== "createNode" || o.type !== "Canvas") return false;
      const raw = o.props.commands;
      const cmds = typeof raw === "function" ? raw() : raw;
      if (!Array.isArray(cmds)) return false;
      return cmds.some(
        (cmd) =>
          cmd[0] === "glyphline" &&
          Array.isArray(cmd[6]) &&
          cmd[6].some((run) => run[0] === text)
      );
    });
  const diffAccess = (role, name, desc) =>
    ops.some((o) => {
      if (o.op !== "createNode" || o.type !== "Canvas") return false;
      const raw = o.props.commands;
      const cmds = typeof raw === "function" ? raw() : raw;
      if (!Array.isArray(cmds)) return false;
      return cmds.some(
        (cmd) =>
          cmd[0] === "access" &&
          Array.isArray(cmd[1]) &&
          cmd[1].some((entry) => entry[0] === role && entry[1] === name && entry[2] === desc)
      );
    });
  assert.ok(diffGlyph("new"));
  assert.ok(diffGlyph("old"));
  assert.ok(diffGlyph("more"));
  assert.ok(diffAccess("insertion", "new", "Line 1"));
  assert.ok(diffAccess("deletion", "old", "Line 1"));
  assert.ok(diffAccess("insertion", "more", "Line 2"));

  reset();
  __mountComponent(() => UIArcMarkdownView({
    source: "# Heading\n\n- one\n\n**bold** and `code`\n\n```ts\nconst x = 1;\n```",
  }));
  const richRun = (text) =>
    ops.some((o) => {
      if (o.op !== "createNode" || o.type !== "RichText") return false;
      const raw = o.props.runs;
      const runs = typeof raw === "function" ? raw() : raw;
      return Array.isArray(runs) && runs.some((run) => run.text === text);
    });
  assert.ok(richRun("Heading"));
  assert.ok(richRun("bold"));
  assert.ok(richRun("code"));
  assert.ok(richRun("const"));
  assert.ok(richRun("1"));

  reset();
  __mountComponent(() => UIArcJsonViewer({ data: { name: "mygo", ok: true, count: 3 } }));
  assert.ok(created("Text", (o) => o.props.text === "name"));
  assert.ok(created("Text", (o) => o.props.text === "true"));
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx feedback/display tests passed");
