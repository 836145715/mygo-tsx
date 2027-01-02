import assert from "node:assert/strict";
import {
  signal,
  __mountComponent,
  __dispatchEvent,
  __flushForTests,
} from "@mygo-tsx/core";
import { ops, errors, __resetBridge } from "../../core/test/bridge-stub.mjs";
import {
  UIArcLineChart,
  UIArcDonutChart,
  UIArcSparkline,
  UIArcGauge,
  UIArcActivityHeatmap,
} from "../src/index.ts";

const registeredStyles = new Map();
function drainStyles() {
  for (const o of ops) {
    if (o.op !== "registerStyles") continue;
    for (const [id, spec] of Object.entries(o.styles)) registeredStyles.set(Number(id), spec);
  }
}
function reset() {
  drainStyles();
  __resetBridge();
  ops.length = 0;
  errors.length = 0;
}

// Deliver one native animated-number frame reaching the latest target for
// each live binding (the bridge double does not clock frames itself).
function settleAnimatedNumbers() {
  const values = new Map();
  for (const o of ops) {
    if (o.op === "createAnimatedNumber") values.set(o.args[0], o.args[1]);
    if (o.op === "setAnimatedNumberTarget") values.set(o.args[0], o.args[1]);
  }
  for (const [cbId, value] of values) {
    __dispatchEvent(cbId, JSON.stringify({ type: "animatednumber", target: cbId, value }));
  }
  __flushForTests();
}

function created(type, pred = () => true) {
  return ops.find((o) => o.op === "createNode" && o.type === type && pred(o));
}

function allCreated(type, pred = () => true) {
  return ops.filter((o) => o.op === "createNode" && o.type === type && pred(o));
}


function styleOf(node) {
  const raw = latestProp(node, "style");
  if (raw && typeof raw === "object" && typeof raw !== "function") return raw;
  const map = new Map(registeredStyles);
  for (const o of ops) {
    if (o.op === "registerStyles") {
      for (const [id, spec] of Object.entries(o.styles)) map.set(Number(id), spec);
    }
  }
  return map.get(Number(raw)) || {};
}

function latestProp(node, key) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "setProp" && o.id === node.id && o.key === key) return o.value;
  }
  return node.props ? node.props[key] : undefined;
}

function propOf(node, key) {
  return resolved(latestProp(node, key));
}

function resolved(v) {
  return typeof v === "function" ? v() : v;
}

function eventFor(node, event) {
  return ops.find((o) => o.op === "addEvent" && o.id === node.id && o.event === event);
}

function dispatchKey(node, key) {
  const ev = eventFor(node, "keydown");
  assert.ok(ev, "missing keydown listener");
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "keydown", target: node.id, key, mods: [] }));
  __flushForTests();
}

function layersOf(node) {
  return propOf(node, "layers") || [];
}

function shapesOf(node) {
  return layersOf(node).filter((l) => l && typeof l === "object" && typeof l.shape === "string");
}

function latestTextIncludes(needle) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "setProp" && o.key === "text" && typeof o.value === "string" && o.value.includes(needle)) {
      return true;
    }
    if (o.op === "createNode" && o.type === "Text") {
      const text = resolved(o.props.text);
      if (typeof text === "string" && text.includes(needle)) return true;
    }
  }
  return false;
}

// Line chart: monotone cubic curve for >2 points, linear for 2 points, default
// area gradient only on the first series when <=2 series are visible.
{
  reset();
  __mountComponent(() =>
    UIArcLineChart({
      data: [
        { label: "A", values: { a: 1, b: 2 } },
        { label: "B", values: { a: 2, b: 1 } },
        { label: "C", values: { a: 3, b: 2 } },
      ],
      series: [
        { key: "a", label: "Alpha" },
        { key: "b", label: "Beta", dashed: true },
      ],
      label: "Monotone",
    })
  );
  __flushForTests();
  const plot = created("Draw", (o) => o.props.focusable === true && resolved(o.props.label) === "Monotone");
  assert.ok(plot, "monotone Draw plot");
  const shapes = shapesOf(plot);
  assert.ok(shapes.some((l) => l.shape === "path" && (l.commands || []).some((c) => c[0] === "C")), "monotone curve uses cubic segments");
  assert.equal(shapes.filter((l) => l.shape === "path" && l.fill && l.fill.type === "linear").length, 1, "first series gradient only");
  assert.ok(shapes.some((l) => l.shape === "path" && l.dash && l.dash[0] === 5 && l.dash[1] === 4), "dashed series");
  assert.equal(styleOf(created("Grid")).h, 220, "default height 220");
  reset();
  __mountComponent(() =>
    UIArcLineChart({
      data: [
        { label: "A", values: { a: 1 } },
        { label: "B", values: { a: 3 } },
      ],
      series: [{ key: "a", label: "Alpha" }],
      label: "Linear",
    })
  );
  __flushForTests();
  const linear = created("Draw", (o) => o.props.focusable === true && resolved(o.props.label) === "Linear");
  assert.ok(shapesOf(linear).every((l) => l.shape !== "path" || (l.commands || []).every((c) => c[0] !== "C")), "two-point line stays linear");
}

// Donut defaults: 196 size, 24 thickness inner ring, 3-line center readout.
{
  reset();
  __mountComponent(() =>
    UIArcDonutChart({ label: "Share", data: [{ label: "A", value: 3 }, { label: "B", value: 1 }] })
  );
  __flushForTests();
  const ring = created("Draw", (o) => o.props.role === "image" && resolved(o.props.label) === "Share");
  assert.ok(ring, "donut ring role=image");
  assert.equal(styleOf(ring).w, 196, "default donut size 196");
  assert.equal(styleOf(ring).h, 196);
  const shapes = shapesOf(ring);
  assert.ok(shapes.some((l) => l.shape === "circle" && l.stroke), "track ring");
  assert.ok(allCreated("Text", (o) => resolved(o.props.text) === "Total").length >= 1);
  assert.ok(allCreated("Text", (o) => resolved(o.props.text) === "75%" || resolved(o.props.text) === "25%").length >= 2);
}

// Sparkline defaults: 150x44, area off, non-interactive image, optional scrub.
{
  reset();
  __mountComponent(() => UIArcSparkline({ values: [1, 4, 2, 5] }));
  __flushForTests();
  const plot = created("Draw", (o) => resolved(o.props.label) === "Trend");
  assert.ok(plot, "default sparkline Draw");
  assert.equal(plot.props.role, "image");
  assert.equal(styleOf(plot).w, 150, "default 150");
  assert.equal(styleOf(plot).h, 44, "default 44");
  assert.equal(shapesOf(plot).some((l) => l.fill && l.fill.type === "linear"), false, "area defaults off");
  assert.equal(eventFor(plot, "keydown"), undefined, "non-interactive has no keydown");
  reset();
  __mountComponent(() => UIArcSparkline({ values: [1, 4, 2, 5], interactive: true, label: "Trend" }));
  __flushForTests();
  const interactive = created("Draw", (o) => o.props.focusable === true && resolved(o.props.label) === "Trend");
  dispatchKey(interactive, "right");
  assert.equal(propOf(interactive, "label"), "1");
  assert.ok(latestTextIncludes("1"), "scrub starts at first point");
  dispatchKey(interactive, "end");
  assert.equal(propOf(interactive, "label"), "5");
  assert.ok(latestTextIncludes("5"), "End jumps to last point");
}

// Gauge defaults: semicircle geometry, threshold boundaries and unit suffix.
{
  reset();
  const value = signal(69);
  __mountComponent(() =>
    UIArcGauge({
      value,
      label: "Load",
      semicircle: true,
      thresholds: [
        { from: 0, tone: "success", label: "Healthy" },
        { from: 70, tone: "warning", label: "Elevated" },
      ],
    })
  );
  __flushForTests();
  const ring = created("Draw", (o) => o.props.role === "progressbar");
  assert.equal(styleOf(ring).h, 104.16, "semicircle height = size * 0.62");
  assert.deepEqual(propOf(ring, "range"), { min: 0, max: 100, now: 69 });
  assert.ok(latestTextIncludes("Healthy"));
  value.set(70);
  __flushForTests();
  // Range.Now tracks the raw target; threshold status follows the animated
  // value once the native frame callback reaches 0.70.
  assert.deepEqual(propOf(ring, "range"), { min: 0, max: 100, now: 70 });
  settleAnimatedNumbers();
  assert.ok(latestTextIncludes("Elevated"), "threshold edge v >= From - epsilon");
  assert.deepEqual(propOf(ring, "range"), { min: 0, max: 100, now: 70 });
}

// Activity heatmap: Monday-first weekday ticks, invalid dates ignored,
// duplicate dates summed, month row labels and summary noun.
{
  reset();
  __mountComponent(() =>
    UIArcActivityHeatmap({
      data: [
        { date: "2026-01-05", value: 2 },
        { date: "2026-01-05", value: 3 },
        { date: "not-a-date", value: 99 },
        { date: "2026-02-03", value: 4 },
      ],
      label: "Activity",
      weekStartsOn: "monday",
      unit: "commit",
      period: "the last 5 weeks",
    })
  );
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "9"), "duplicate dates summed to 9");
  assert.ok(created("Text", (o) => resolved(o.props.text) === "commits in the last 5 weeks"));
  const weekdays = allCreated("Text")
    .map((o) => resolved(o.props.text))
    .filter((t) => ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].includes(t));
  assert.deepEqual(weekdays, ["Tue", "Thu", "Sat"], "Monday-first weekday ticks on rows 1/3/5");
  const months = allCreated("Text")
    .map((o) => resolved(o.props.text))
    .filter((t) => t === "Jan" || t === "Feb");
  assert.deepEqual(months, ["Jan", "Feb"], "month row labels");
  const grid = created("Draw", (o) => o.props.role === "grid");
  assert.equal(propOf(grid, "label"), "9 commits in the last 5 weeks");
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx parity chart tests passed");
