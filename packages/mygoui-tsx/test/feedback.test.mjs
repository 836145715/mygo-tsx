import assert from "node:assert/strict";
import {
  signal,
  Text,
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
  UIArcCommentThread,
  UIArcDiffViewer,
  UIArcExpandableCard,
  UIArcImageCompare,
  UIArcJsonViewer,
  UIArcMarkdownView,
  UIArcNotificationCenter,
  UIArcProgressCircle,
  UIArcTag,
  UIArcTextShimmer,
  UIArcToastStack,
  HeadlessToastStack,
} from "../src/index.ts";

const registeredStyles = new Map();

function drainStyles() {
  for (const o of ops) {
    if (o.op !== "registerStyles") continue;
    for (const [id, spec] of Object.entries(o.styles || {})) {
      registeredStyles.set(Number(id), spec);
    }
  }
}

function styleMap() {
  const map = new Map(registeredStyles);
  for (const o of ops) {
    if (o.op !== "registerStyles") continue;
    for (const [id, spec] of Object.entries(o.styles || {})) map.set(Number(id), spec);
  }
  return map;
}

function reset() {
  drainStyles();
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

// Reference feedback semantics: comment thread self-updates its controlled
// list for reactions/replies/collapse while callbacks stay optional notifications.
{
  reset();
  const resolved = (v) => (typeof v === "function" ? v() : v);
  const clickNode = (node) => {
    const ev = ops.find((o) => o.op === "addEvent" && o.id === node.id && o.event === "click");
    assert.ok(ev, "missing click listener");
    __dispatchEvent(ev.cbId, JSON.stringify({ type: "click", target: node.id }));
    __flushForTests();
  };
  const latestButton = (label) => {
    for (let i = ops.length - 1; i >= 0; i--) {
      const o = ops[i];
      if (
        o.op === "createNode" &&
        (o.type === "ButtonBase" || o.type === "Button") &&
        resolved(o.props.label) === label
      ) {
        return o;
      }
    }
    assert.ok(false, "button " + label + " not created");
  };
  const clickLabel = (label) => clickNode(latestButton(label));
  const comments = signal([
    {
      id: "c1",
      author: "Olivia Chen",
      role: "Maintainer",
      time: "2h ago",
      text: "Root comment",
      reactions: [{ emoji: "👍", count: 4, mine: true }],
      replies: [{ id: "c1-1", author: "Nathan Brooks", text: "Nested reply" }],
    },
  ]);
  const hooks = { react: [], reply: [] };
  __mountComponent(() => UIArcCommentThread({
    comments,
    title: "Component Review",
    onReact: (id, emoji) => hooks.react.push([id, emoji]),
    onReply: (parentID, text) => hooks.reply.push([parentID, text]),
  }));
  assert.ok(
    created("Column", (o) => o.props.role === "group" && resolved(o.props.label) === "Comment thread"),
    "comment thread exposes its labelled group"
  );
  assert.ok(created("Text", (o) => o.props.text === "Component Review"));
  assert.ok(created("Text", (o) => o.props.text === "Nested reply"));
  const hideBtn = created("ButtonBase", (o) => o.props.label === "Hide replies");
  assert.ok(hideBtn, "expanded reply toggle uses Show N replies wording");
  assert.equal(resolved(hideBtn.props.accessExpanded), true);

  const reactBtn = created("ButtonBase", (o) => o.props.label === "React 👍 4");
  assert.ok(reactBtn, "reaction button exposes reference label");
  clickNode(reactBtn);
  assert.equal(comments.get()[0].reactions[0].count, 3, "reaction toggles in controlled signal");
  assert.equal(comments.get()[0].reactions[0].mine, false);
  assert.deepEqual(hooks.react, [["c1", "👍"]], "onReact is notified after self-update");
  assert.ok(
    ops.some(
      (o) => o.op === "createNode" && o.type === "ButtonBase" && o.props.label === "React 👍 3"
    ),
    "reaction count re-renders from the controlled signal"
  );

  const beforeCollapse = ops.length;
  clickLabel("Hide replies");
  assert.equal(comments.get()[0].collapsed, true, "collapse writes back to controlled signal");
  assert.ok(ops.slice(beforeCollapse).some((o) => o.op === "removeChild"), "collapsed replies unmount");
  const showBtn = ops
    .slice(beforeCollapse)
    .find((o) => o.op === "createNode" && o.type === "ButtonBase" && o.props.label === "Show 1 reply");
  assert.ok(showBtn, "collapsed toggle uses Show 1 reply wording");
  assert.equal(resolved(showBtn.props.accessExpanded), false);

  const beforeExpand = ops.length;
  clickNode(showBtn);
  assert.equal(comments.get()[0].collapsed, false);
  assert.ok(
    ops.slice(beforeExpand).some(
      (o) => o.op === "createNode" && o.type === "Text" && o.props.text === "Nested reply"
    ),
    "expanded replies remount"
  );

  const composer = ops.find(
    (o) =>
      o.op === "createNode" &&
      o.type === "Input" &&
      resolved(o.props.label) === "Add a comment..."
  );
  assert.ok(composer, "root composer uses reference placeholder");
  const changeEv = ops.find((o) => o.op === "addEvent" && o.id === composer.id && o.event === "change");
  assert.ok(changeEv);
  __dispatchEvent(
    changeEv.cbId,
    JSON.stringify({ type: "change", target: composer.id, value: "A new root comment" })
  );
  __flushForTests();
  const replyBtn = latestButton("Reply");
  assert.ok(replyBtn, "composer Reply button created");
  clickNode(replyBtn);
  assert.equal(comments.get().length, 2, "root reply appends to controlled signal");
  assert.equal(comments.get()[1].text, "A new root comment");
  assert.deepEqual(hooks.reply, [["", "A new root comment"]]);
}

// Carousel reference semantics: focusable region keyboard navigation, tablist
// dots labelled "Slide N of M", and paged snap scroll view.
{
  reset();
  const resolved = (v) => (typeof v === "function" ? v() : v);
  const latestProp = (node, key) => {
    for (let i = ops.length - 1; i >= 0; i--) {
      const o = ops[i];
      if (o.op === "setProp" && o.id === node.id && o.key === key) return resolved(o.value);
    }
    return resolved(node.props[key]);
  };
  const index = signal(0);
  const slides = [
    { id: "a", title: "Alpha" },
    { id: "b", title: "Beta" },
    { id: "c", title: "Gamma" },
    { id: "d", title: "Delta" },
  ];
  __mountComponent(() => UIArcCarousel({ slides, index, label: "Tour" }));
  const region = created(
    "Column",
    (o) => o.props.role === "region" && resolved(o.props.label) === "Tour"
  );
  assert.ok(region, "carousel root exposes labelled region");
  assert.equal(region.props.focusable, true, "region is focusable");
  const keyEv = ops.find((o) => o.op === "addEvent" && o.id === region.id && o.event === "keydown");
  assert.ok(keyEv, "region handles keyboard navigation");
  assert.ok(
    created("ScrollView", (o) => o.props.scrollSnap === "paged" && o.props.scrollbars === false),
    "carousel uses paged snap scroll without persistent scrollbars"
  );
  assert.ok(
    created("Row", (o) => o.props.role === "tablist" && resolved(o.props.label) === "Tour slides")
  );
  const tabs = ops.filter((o) => o.op === "createNode" && o.type === "ButtonBase" && o.props.role === "tab");
  assert.equal(tabs.length, 4, "one tab dot per slide");
  const firstTab = tabs.find((o) => o.props.label === "Slide 1 of 4");
  const secondTab = tabs.find((o) => o.props.label === "Slide 2 of 4");
  assert.ok(firstTab && secondTab);
  assert.equal(resolved(firstTab.props.accessSelected), true);
  assert.equal(resolved(secondTab.props.accessSelected), false);

  const key = (k) => {
    __dispatchEvent(keyEv.cbId, JSON.stringify({ type: "keydown", target: region.id, key: k }));
    __flushForTests();
  };
  key("right");
  assert.equal(index.get(), 1, "ArrowRight advances slide");
  assert.equal(latestProp(secondTab, "accessSelected"), true);
  key("end");
  assert.equal(index.get(), 3, "End jumps to last slide");
  key("home");
  assert.equal(index.get(), 0, "Home jumps to first slide");
  clickButton("Slide 3 of 4");
  assert.equal(index.get(), 2, "dot click navigates to its slide");
}

// Expandable card reference semantics: header button ARIA, leading/footer
// slots, Escape collapse with trigger refocus, and native collapse transitions.
{
  reset();
  const resolved = (v) => (typeof v === "function" ? v() : v);
  const open = signal(false);
  const changes = [];
  __mountComponent(() => UIArcExpandableCard({
    title: "Details",
    description: "More info",
    leading: Text({ text: "Leading icon" }),
    footer: Text({ text: "Footer action" }),
    open,
    onOpenChange: (next) => {
      changes.push(next);
      open.set(next);
    },
    children: Text({ text: "Body content" }),
  }));
  assert.ok(created("Text", (o) => o.props.text === "Leading icon"), "leading slot renders");
  assert.ok(created("Text", (o) => o.props.text === "More info"), "description renders");
  assert.equal(created("Text", (o) => o.props.text === "Body content"), undefined);
  const trigger = created(
    "ButtonBase",
    (o) => o.props.label === "Details" && o.props.role === "button"
  );
  assert.ok(trigger, "header trigger is a button");
  assert.equal(resolved(trigger.props.accessExpanded), false);
  const keyEv = ops.find(
    (o) =>
      o.op === "addEvent" &&
      o.event === "keydown" &&
      created("Column", (c) => c.id === o.id)
  );
  assert.ok(keyEv, "card root handles Escape");
  const rootId = keyEv.id;

  const beforeOpen = ops.length;
  clickButton("Details");
  assert.equal(open.get(), true);
  assert.deepEqual(changes, [true]);
  assert.ok(
    ops.slice(beforeOpen).some((o) => o.op === "createNode" && o.type === "Text" && o.props.text === "Body content")
  );
  assert.ok(
    ops.slice(beforeOpen).some((o) => o.op === "createNode" && o.type === "Text" && o.props.text === "Footer action"),
    "footer slot renders inside expanded body"
  );
  const styles = styleMap();
  const panel = ops
    .slice(beforeOpen)
    .some((o) => {
      if (o.op !== "createNode" || o.type !== "Column") return false;
      const spec = styles.get(Number(o.props.style));
      return Boolean(
        spec &&
          resolved(spec.enter) &&
          resolved(spec.enter).collapse === true &&
          resolved(spec.exit) &&
          resolved(spec.exit).collapse === true
      );
    });
  assert.ok(panel, "panel declares native collapse enter/exit transition");

  __dispatchEvent(keyEv.cbId, JSON.stringify({ type: "keydown", target: rootId, key: "Escape" }));
  __flushForTests();
  assert.equal(open.get(), false, "Escape collapses the open card");
  assert.deepEqual(changes, [true, false]);
}

// Notification center reference semantics: unnamed popup overlay, segmented
// radio filter, empty states and clear-read footer updating controlled items.
{
  reset();
  const resolved = (v) => (typeof v === "function" ? v() : v);
  const items = signal([{ id: "1", title: "Read item", read: true }]);
  __mountComponent(() => UIArcNotificationCenter({ notifications: items, title: "Inbox" }));
  const trigger = created("ButtonBase", (o) => o.props.label === "Inbox");
  assert.ok(trigger, "bell trigger labelled by title");
  assert.equal(resolved(trigger.props.accessExpanded), false);
  const overlay = created("Overlay", (o) => o.props.role === "popup");
  assert.ok(overlay, "notification panel uses popup overlay role");
  assert.equal(overlay.props.label, undefined, "popup is unnamed like reference");
  assert.ok(
    created("RadioGroup", (o) => resolved(o.props.label) === "Notification filter"),
    "filter is a segmented radio group"
  );
  assert.ok(created("RadioBase", (o) => o.props.label === "All"));
  assert.ok(created("RadioBase", (o) => o.props.label === "Unread"));

  clickButton("Inbox");
  const filter = created("RadioGroup", (o) => resolved(o.props.label) === "Notification filter");
  const filterEv = ops.find((o) => o.op === "addEvent" && o.id === filter.id && o.event === "change");
  assert.ok(filterEv, "filter radio group emits change");
  __dispatchEvent(filterEv.cbId, JSON.stringify({ type: "change", target: filter.id, value: "unread" }));
  __flushForTests();
  assert.ok(
    created("Text", (o) => o.props.text === "Nothing unread"),
    "unread filter with no unread items shows empty state"
  );
  assert.ok(created("ButtonBase", (o) => o.props.label === "View all"), "empty state offers View all");
  clickButton("Clear read");
  assert.equal(items.get().length, 0, "clear read removes read items from controlled signal");
  assert.ok(created("Text", (o) => o.props.text === "All clear"), "empty inbox shows all-clear state");
  clickButton("Close notifications");
  assert.equal(resolved(overlay.props.open), false, "close button collapses popup overlay");
}

// Image compare exposes raw float slider progress with no integer step rounding.
{
  reset();
  const resolved = (v) => (typeof v === "function" ? v() : v);
  const pos = signal(54.25);
  __mountComponent(() => UIArcImageCompare({
    before: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    after: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    value: pos,
    beforeContent: "light-layer",
    afterContent: "dark-layer",
  }));
  const handle = created("ButtonBase", (o) => o.props.role === "slider");
  assert.ok(handle);
  const range = resolved(handle.props.range);
  assert.deepEqual(range, { min: 0, max: 100, now: 54.25 });
  assert.equal(range.step, undefined, "image compare range exposes raw float progress");
  const keyEv = ops.find((o) => o.op === "addEvent" && o.id === handle.id && o.event === "keydown");
  __dispatchEvent(keyEv.cbId, JSON.stringify({ type: "keydown", target: handle.id, key: "right" }));
  __flushForTests();
  assert.equal(pos.get(), 55.25, "keyboard step preserves fractional progress");
}

// Text shimmer uses native ColorEffect text config, reactive active state and
// reference TypeScale.sm/labelWeight defaults.
{
  reset();
  const resolved = (v) => (typeof v === "function" ? v() : v);
  __mountComponent(() => UIArcTextShimmer({ text: "Streaming" }));
  const text = created("Text", (o) => resolved(o.props.text) === "Streaming");
  assert.ok(text, "shimmer renders a single Text node");
  const effect = resolved(text.props.colorEffect);
  assert.equal(effect.kind, "shimmer");
  assert.equal(effect.active, true);
  assert.equal(effect.duration, 1800);
  assert.equal(typeof effect.baseColor, "string");
  assert.equal(typeof effect.highlightColor, "string");
  const style = styleMap().get(Number(resolved(text.props.style))) || {};
  assert.equal(style.fontSize, 14, "default size is TypeScale.sm");
  assert.equal(style.fontWeight, 500, "default weight is labelWeight");

  reset();
  const active = signal(true);
  __mountComponent(() => UIArcTextShimmer({ text: "Reactive", active, duration: 900 }));
  const reactiveText = created("Text", (o) => resolved(o.props.text) === "Reactive");
  assert.ok(reactiveText);
  assert.equal(resolved(reactiveText.props.colorEffect).duration, 900);
  active.set(false);
  __flushForTests();
  const effectOff =
    ops.find((o) => o.op === "setProp" && o.id === reactiveText.id && o.key === "colorEffect") ||
    (created("Text", (o) => resolved(o.props.text) === "Reactive") &&
      created("Text", (o) => resolved(o.props.text) === "Reactive").props.colorEffect);
  assert.ok(effectOff, "active toggle updates colorEffect");
  const offValue = effectOff.op ? resolved(effectOff.value) : resolved(effectOff);
  assert.equal(offValue.active, false, "inactive shimmer strips the native sweep");
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx feedback/display tests passed");
