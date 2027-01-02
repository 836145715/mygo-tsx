import assert from "node:assert/strict";
import { signal, Column, __mountComponent, __flushForTests } from "@mygo-tsx/core";
import { ops, errors, __resetBridge } from "../../core/test/bridge-stub.mjs";
import {
  Palette,
  UIArcTextReveal,
  UIArcTextMorph,
  UIArcSlotText,
  UIArcTextShimmer,
  UIArcAnimatedCounter,
} from "../src/index.ts";
import { createAppearance, activateAppearance } from "../src/appearance.ts";

const tk = Palette(false, "Neutral");
const registeredStyles = new Map();

function drainStyles() {
  for (const o of ops) {
    if (o.op !== "registerStyles") continue;
    for (const [id, spec] of Object.entries(o.styles)) {
      registeredStyles.set(Number(id), spec);
    }
  }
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

function allCreated(type, pred = () => true) {
  return ops.filter((o) => o.op === "createNode" && o.type === type && pred(o));
}

function resolved(v) {
  return typeof v === "function" ? v() : v;
}

function styleMap() {
  const map = new Map(registeredStyles);
  for (const o of ops) {
    if (o.op !== "registerStyles") continue;
    for (const [id, spec] of Object.entries(o.styles)) map.set(Number(id), spec);
  }
  return map;
}

function styleOf(node) {
  return styleMap().get(Number(node.props.style)) || {};
}

function latestStyleOf(node) {
  let id = Number(node.props.style);
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "setProp" && o.id === node.id && o.key === "style") {
      id = Number(o.value);
      break;
    }
  }
  return styleMap().get(id) || {};
}

function latestProp(node, key) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "setProp" && o.id === node.id && o.key === key) return o.value;
  }
  return node.props[key];
}

// TextReveal: word/line structure and typography match reference uiarc.TextReveal;
// each chunk drives native paint-time liveOpacity + livePose (restart in place).
{
  reset();
  const replay = signal(0);
  __mountComponent(() =>
    UIArcTextReveal({
      text: "Crafted native motion",
      replay,
      size: 18,
      weight: 500,
    })
  );
  const root = created("Row", (o) => o.props.role === "group" && resolved(o.props.label) === "Crafted native motion");
  assert.ok(root, "TextReveal word root missing");
  const rs = styleOf(root);
  assert.equal(rs.gapX, 5);
  assert.equal(rs.gapY, 2);
  assert.equal(rs.wrap, true);
  assert.equal(rs.minW, 0);

  const texts = allCreated("Text").filter((o) => ["Crafted", "native", "motion"].includes(o.props.text));
  assert.equal(texts.length, 3);
  texts.forEach((text, i) => {
    const s = styleOf(text);
    assert.equal(s.fontSize, 18);
    assert.equal(s.fontWeight, 500);
    assert.equal(s.fg, tk.foreground);
    assert.equal(s.noWrap, true);
    assert.equal(s.letterSpacing, undefined);
    assert.equal(s.lineHeight, undefined);
    assert.equal(s.enter, undefined);
    assert.equal(s.animate, undefined);
    const op = resolved(text.props.liveOpacity);
    assert.equal(op.from, 0);
    assert.equal(op.to, 1);
    assert.equal(op.duration, 240);
    assert.deepEqual(op.easing, [0.16, 1, 0.3, 1]);
    assert.equal(op.delay, i * 40);
    assert.equal(op.restart, 0);
    assert.equal(op.nonMotion, undefined);
    const pose = resolved(text.props.livePose);
    assert.deepEqual(pose.from, { y: 8 });
    assert.deepEqual(pose.to, { y: 0 });
    assert.deepEqual(pose.spring, { duration: 400, bounce: 0 });
    assert.equal(pose.delay, i * 40);
    assert.equal(pose.restart, 0);
    assert.equal(pose.nonMotion, undefined);
  });

  replay.set(1);
  __flushForTests();
  for (const text of texts) {
    assert.equal(resolved(latestProp(text, "liveOpacity")).restart, 1);
    assert.equal(resolved(latestProp(text, "livePose")).restart, 1);
  }

  reset();
  __mountComponent(() =>
    UIArcTextReveal({
      mode: "line",
      text: "Line one\nLine two",
      size: 14,
      weight: 400,
    })
  );
  const column = created("Column", (o) => o.props.role === "group" && resolved(o.props.label) === "Line one\nLine two");
  assert.ok(column, "TextReveal line column missing");
  assert.equal(styleOf(column).gap, 4);
  assert.equal(styleOf(column).minW, 0);
  const lineTexts = allCreated("Text").filter((o) => ["Line one", "Line two"].includes(o.props.text));
  assert.equal(lineTexts.length, 2);
  lineTexts.forEach((text, i) => {
    const s = styleOf(text);
    assert.equal(s.fontSize, 14);
    assert.equal(s.fontWeight, 400);
    assert.equal(s.noWrap, undefined);
    assert.equal(resolved(text.props.liveOpacity).delay, i * 80);
    assert.equal(resolved(text.props.livePose).delay, i * 80);
  });

  // Reduced motion relies on native live motion's default settle (nonMotion
  // intentionally omitted so opacity and pose reach their targets).
  reset();
  activateAppearance(createAppearance({ reduceMotion: true }));
  __mountComponent(() =>
    UIArcTextReveal({ text: "Crafted native motion", size: 18, weight: 500 })
  );
  const reducedTexts = allCreated("Text").filter((o) => ["Crafted", "native", "motion"].includes(o.props.text));
  assert.equal(reducedTexts.length, 3);
  for (const text of reducedTexts) {
    assert.equal(resolved(text.props.liveOpacity).nonMotion, undefined);
    assert.equal(resolved(text.props.livePose).nonMotion, undefined);
    assert.equal(styleOf(text).animate, undefined);
  }
  activateAppearance(createAppearance({}));
}

// TextMorph: one label text with native glyph morph and Spring.Morph width/scale,
// default typography Base(16)/LabelWeight(500), optional group label only when set.
{
  reset();
  const value = signal("Save draft");
  __mountComponent(() => UIArcTextMorph({ value, size: 18, weight: 500 }));
  const root = created("Box", (o) => styleOf(o).overflow === "clip" && styleOf(o).w === "fit");
  assert.ok(root, "TextMorph root missing");
  const rs = styleOf(root);
  assert.equal(rs.shrink, 0);
  assert.equal(rs.animate.width, true);
  assert.deepEqual(rs.animate.spring, { duration: 420, bounce: 0 });
  assert.equal(root.props.role, undefined);

  const text = created("Text");
  assert.ok(text, "TextMorph label missing");
  assert.equal(text.props.text, "Save draft");
  const ts = styleOf(text);
  assert.equal(ts.fontSize, 18);
  assert.equal(ts.fontWeight, 500);
  assert.equal(ts.fg, tk.foreground);
  assert.equal(ts.noWrap, true);
  assert.deepEqual(resolved(text.props.contentTransition), {
    morph: true,
    animation: { spring: { duration: 420, bounce: 0 } },
  });

  reset();
  __mountComponent(() =>
    UIArcTextMorph({ value: signal("Save draft"), label: "Status" })
  );
  const grouped = created("Box", (o) => o.props.role === "group");
  assert.ok(grouped, "explicit label should create a group");
  assert.equal(resolved(grouped.props.label), "Status");
  const defaultTextStyle = styleOf(created("Text"));
  assert.equal(defaultTextStyle.fontSize, 16, "default typography is Base(16)");
  assert.equal(defaultTextStyle.fontWeight, 500, "default typography is LabelWeight(500)");

  reset();
  activateAppearance(createAppearance({ reduceMotion: true }));
  __mountComponent(() => UIArcTextMorph({ value: signal("Save draft") }));
  const redRoot = created("Box", (o) => styleOf(o).overflow === "clip");
  assertOkReducedMorph(styleOf(redRoot));
  const redText = created("Text");
  assert.ok(redText);
  const rts = styleOf(redText);
  assert.equal(rts.scale, 1);
  assert.equal(rts.animate.duration, -1);
  assert.equal(rts.animate.pose, true);
  activateAppearance(createAppearance({}));
}

function assertOkReducedMorph(s) {
  assert.equal(s.animate.duration, -1);
  assert.equal(s.animate.width, true);
}

// SlotText: stacked clipped roller, reference typography, outgoing label kept
// while fading, and reduced motion replacing immediately without enter fade.
{
  reset();
  const count = signal("128");
  __mountComponent(() =>
    UIArcSlotText({
      text: () => count.get(),
      textStyle: { fontSize: 22, fontWeight: 500, grow: 0 },
    })
  );
  const root = created("Box", (o) => styleOf(o).direction === "stacked");
  assert.ok(root, "SlotText roller root missing");
  const rs = styleOf(root);
  assert.equal(rs.align, "start");
  assert.equal(rs.justify, "start");
  assert.equal(rs.w, "fit");
  assert.equal(rs.overflow, "clip");
  assert.equal(rs.shrink, 0);
  assert.equal(rs.animate.width, true);
  assert.deepEqual(rs.animate.spring, { duration: 260, bounce: 0 });

  const text = created("Text", (o) => o.props.text === "128");
  assert.ok(text);
  const ts = styleOf(text);
  assert.equal(ts.fontSize, 22);
  assert.equal(ts.fontWeight, 500);
  assert.equal(ts.fontFeatures, "tnum");
  assert.equal(ts.noWrap, true);
  assert.equal(ts.fg, tk.foreground);
  assert.equal(ts.keyframes, undefined);

  const mark = ops.length;
  count.set("129");
  __flushForTests();
  const fresh = ops.slice(mark).find((o) => o.op === "createNode" && o.type === "Text" && o.props.text === "129");
  assert.ok(fresh, "incoming slot text missing");
  const freshStyle = styleMap().get(Number(fresh.props.style));
  assert.ok(freshStyle.keyframes, "incoming text uses native keyframe fade");
  assert.deepEqual(freshStyle.keyframes.opacity, [0, 1]);
  assert.equal(freshStyle.keyframes.duration, 160);
  assert.deepEqual(freshStyle.keyframes.easing, [0.16, 1, 0.3, 1]);
  assert.equal(freshStyle.keyframes.nonMotion, true);

  const incomingWrapper = ops
    .slice(mark)
    .find((o) => o.op === "createNode" && o.type === "Box" && styleOf(o).enter?.y === 18);
  assert.ok(incomingWrapper, "incoming slot wrapper should enter from +offsetY");
  const ws = styleOf(incomingWrapper);
  assert.equal(ws.animate.pose, true);
  assert.deepEqual(ws.animate.spring, { duration: 260, bounce: 0 });

  const presence = ops.slice(mark).find((o) => o.op === "createNode" && o.type === "Presence");
  assert.ok(presence, "incoming slot Presence host missing");
  assert.deepEqual(presence.props.motion, {
    duration: 160,
    easing: [0.7, 0, 0.84, 0],
    nonMotion: true,
  });

  reset();
  activateAppearance(createAppearance({ reduceMotion: true }));
  const reduced = signal("128");
  __mountComponent(() => UIArcSlotText({ text: () => reduced.get() }));
  const before = ops.length;
  reduced.set("129");
  __flushForTests();
  const freshReduced = ops
    .slice(before)
    .find((o) => o.op === "createNode" && o.type === "Text" && o.props.text === "129");
  assert.ok(freshReduced, "reduced motion incoming text missing");
  assert.equal(styleMap().get(Number(freshReduced.props.style)).keyframes, undefined);
  assert.ok(
    ops.slice(before).some((o) => o.op === "removeChild"),
    "reduced motion should replace the outgoing slot immediately"
  );
  activateAppearance(createAppearance({}));
}

// TextShimmer: single Text root with native ColorEffect glyph shimmer,
// reference Base(14)/LabelWeight(500) defaults, active removal, and
// ReduceMotion secondary ink.
{
  reset();
  const active = signal(true);
  __mountComponent(() =>
    UIArcTextShimmer({
      text: "Synthesizing execution plan...",
      active,
      duration: 2200,
    })
  );
  const text = created("Text", (o) => o.props.text === "Synthesizing execution plan...");
  assert.ok(text, "TextShimmer root Text missing");
  assert.equal(created("ShaderBox"), undefined, "TextShimmer must use ColorEffect, not ShaderBox");
  const s = styleOf(text);
  assert.equal(s.fontSize, 14);
  assert.equal(s.fontWeight, 500);
  assert.equal(s.noWrap, true);
  assert.equal(s.colorEffect.kind, "shimmer");
  assert.equal(s.colorEffect.duration, 2200);
  assert.equal(s.colorEffect.repeat, "forever");
  assert.equal(s.colorEffect.active, true);

  active.set(false);
  __flushForTests();
  const off = latestStyleOf(text);
  assert.equal(off.colorEffect.active, false);
  assert.equal(off.fg, tk.foreground);
  assert.equal(off.colorEffect.inactiveColor, tk.foreground);

  reset();
  activateAppearance(createAppearance({ reduceMotion: true }));
  __mountComponent(() => UIArcTextShimmer({ text: "Shimmering text" }));
  const reduced = latestStyleOf(created("Text"));
  assert.ok(reduced.fg);
  assert.equal(reduced.fg, reduced.colorEffect.reducedColor);
  assert.ok(reduced.fg !== tk.foreground);
  assert.equal(reduced.colorEffect.active, true);
  assert.equal(reduced.colorEffect.duration, 1800);
  activateAppearance(createAppearance({}));
}

// AnimatedCounter: bare label/value column with native numeric text
// interpolation and reference tabular-nums typography.
{
  reset();
  const revenue = signal(48920);
  const latency = signal(18.4);
  __mountComponent(() =>
    Column({
      children: [
        UIArcAnimatedCounter({ value: revenue, caption: "Monthly recurring", prefix: "$" }),
        UIArcAnimatedCounter({ value: latency, caption: "Edge latency p50", suffix: " ms", decimals: 1 }),
      ],
    })
  );
  const label = created("Text", (o) => o.props.text === "Monthly recurring");
  assert.ok(label, "counter label missing");
  const ls = styleOf(label);
  assert.equal(ls.fontSize, 12);
  assert.equal(ls.fg, tk.textSecondary);

  const money = created("Text", (o) => o.props.text === "$48,920");
  assert.ok(money, "money value missing");
  const ms = styleOf(money);
  assert.equal(ms.fontSize, 28);
  assert.equal(ms.fontWeight, 500);
  assert.equal(ms.fg, tk.foreground);
  assert.equal(ms.fontFeatures, "tnum");
  assert.equal(ms.letterSpacing, -0.5);
  assert.equal(ms.noWrap, true);
  assert.deepEqual(resolved(money.props.contentTransition), {
    numeric: true,
    format: {
      decimals: 0,
      prefix: "$",
      suffix: "",
      grouping: true,
      groupSeparator: ",",
      decimalSeparator: ".",
    },
  });

  const latencyText = created("Text", (o) => o.props.text === "18.4 ms");
  assert.ok(latencyText, "latency value missing");
  assert.deepEqual(resolved(latencyText.props.contentTransition), {
    numeric: true,
    format: {
      decimals: 1,
      prefix: "",
      suffix: " ms",
      grouping: true,
      groupSeparator: ",",
      decimalSeparator: ".",
    },
  });

  ops.length = 0;
  revenue.set(51420);
  __flushForTests();
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.id === money.id && o.key === "text" && o.value === "$51,420"),
    "counter value text did not update"
  );
  assert.equal(created("Box"), undefined, "counter must be a bare label/value column without card/rail wrappers");

  reset();
  const value = signal(1280);
  __mountComponent(() => UIArcAnimatedCounter({ value, min: 0, max: 2000, caption: "Users" }));
  assert.ok(created("Text", (o) => o.props.text === "1,280"));
  ops.length = 0;
  value.set(2000);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "2,000"));
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx text motion parity tests passed");
