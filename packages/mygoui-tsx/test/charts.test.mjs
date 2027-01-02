import assert from "node:assert/strict";
import {
  signal,
  __mountComponent,
  __dispatchEvent,
  __flushForTests,
} from "@mygo-tsx/core";
import { ops, errors, __resetBridge } from "../../core/test/bridge-stub.mjs";
import {
  UIArc,
  UIArcLineChart,
  UIArcBarChart,
  UIArcDonutChart,
  UIArcSparkline,
  UIArcGauge,
  UIArcActivityHeatmap,
  createAppearance,
} from "../src/index.ts";
import { activateAppearance } from "../src/appearance.ts";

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

function resolved(v) {
  return typeof v === "function" ? v() : v;
}

function propOf(node, key) {
  return resolved(latestProp(node, key));
}

function latestProp(node, key) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "setProp" && o.id === node.id && o.key === key) return o.value;
  }
  return node.props[key];
}

function eventFor(node, event) {
  return ops.find((o) => o.op === "addEvent" && o.id === node.id && o.event === event);
}

function dispatchPointerMove(node, x, y = 40) {
  const ev = eventFor(node, "pointermove");
  assert.ok(ev, "missing pointermove listener on " + node.type);
  __dispatchEvent(
    ev.cbId,
    JSON.stringify({ type: "pointer", target: node.id, kind: "move", button: 0, x, y, windowX: x, windowY: y, mods: [] })
  );
  __flushForTests();
}

function dispatchPointer(node, kind, x, y = 40) {
  const ev = eventFor(node, "pointer");
  assert.ok(ev, "missing pointer listener on " + node.type);
  __dispatchEvent(
    ev.cbId,
    JSON.stringify({ type: "pointer", target: node.id, kind, button: 0, x, y, windowX: x, windowY: y, mods: [] })
  );
  __flushForTests();
}

function dispatchKey(node, key) {
  const ev = eventFor(node, "keydown");
  assert.ok(ev, "missing keydown listener on " + node.type);
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "keydown", target: node.id, key, mods: [] }));
  __flushForTests();
}

function dispatchClick(node) {
  const ev = eventFor(node, "click");
  assert.ok(ev, "missing click listener on " + node.type);
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "click", target: node.id }));
  __flushForTests();
}

function dispatchFocus(node, focused) {
  const ev = eventFor(node, "focuschange");
  assert.ok(ev, "missing focuschange listener on " + node.type);
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "focuschange", target: node.id, value: focused }));
  __flushForTests();
}

function layersOf(node) {
  return propOf(node, "layers") || [];
}

function allShapes(layers) {
  return layers.filter((l) => l && typeof l === "object" && typeof l.shape === "string");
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

function textNodesWith(txt) {
  return allCreated("Text", (o) => resolved(o.props.text) === txt);
}

// UIArc namespace exposes the chart family.
for (const key of ["LineChart", "BarChart", "DonutChart", "Sparkline", "Gauge", "ActivityHeatmap"]) {
  assert.equal(typeof UIArc[key], "function", "UIArc." + key + " missing");
}

// Line chart: reference data/series API, Draw layers, interactive legend,
// keyboard scrub and plot accessibility.
{
  reset();
  const data = [
    { label: "Mon, May 5", axisLabel: "May 5", values: { requests: 1420, cached: 980 } },
    { label: "Tue, May 6", axisLabel: "May 6", values: { requests: 1860, cached: 1240 } },
    { label: "Wed, May 7", axisLabel: "May 7", values: { requests: 1690, cached: 1180 } },
  ];
  const series = [
    { key: "requests", label: "Total traffic" },
    { key: "cached", label: "Cache hits", dashed: true },
  ];
  let hovered = -99;
  __mountComponent(() =>
    UIArcLineChart({
      data,
      series,
      label: "Gateway Throughput",
      title: "Gateway Throughput",
      unit: "req/s",
      onHover: (i) => {
        hovered = i;
      },
    })
  );
  __flushForTests();
  assert.ok(created("Column", (o) => o.props.role === "group" && resolved(o.props.label) === "Gateway Throughput"));
  const plot = created("Draw", (o) => o.props.focusable === true && resolved(o.props.label) === "Gateway Throughput");
  assert.ok(plot, "line chart renders focusable Draw plot");
  assert.equal(propOf(plot, "description"), "Gateway Throughput");
  const layers = layersOf(plot);
  const shapes = allShapes(layers);
  const linePaths = shapes.filter((l) => l.shape === "path" && l.stroke && !l.fill);
  const areaPaths = shapes.filter((l) => l.shape === "path" && l.fill && l.fill.type === "linear");
  assert.equal(areaPaths.length, 1, "first series uses area gradient only");  assert.equal(shapes.some((l) => l.shape === "path" && l.dash && l.dash[0] === 5 && l.dash[1] === 4), true, "dashed series");
  assert.ok(linePaths.some((l) => (l.commands || []).some((c) => c[0] === "C")), "monotone curve uses cubic segments");
  assert.ok(textNodesWith("May 5").length >= 1 && textNodesWith("May 7").length >= 1, "axis labels rendered as Text");
  assert.equal(styleOf(created("Grid")).h, 220, "default height 220");
  // Interactive legend pills
  const totalPill = created("ButtonBase", (o) => o.props.label === "Toggle Total traffic");
  const cachePill = created("ButtonBase", (o) => o.props.label === "Toggle Cache hits");
  assert.ok(totalPill && cachePill, "legend toggle pills");
  // Keyboard scrub to first point
  dispatchKey(plot, "right");
  assert.equal(hovered, 0);
  assert.equal(propOf(plot, "label"), "Mon, May 5: Total traffic 1,420 req/s · Cache hits 980 req/s");
  assert.equal(propOf(plot, "description"), "Mon, May 5 · Total traffic 1,420 req/s · Cache hits 980 req/s");
  assert.ok(latestTextIncludes("Mon, May 5"));
  assert.ok(latestTextIncludes("1,420 req/s"));
  dispatchKey(plot, "end");
  assert.equal(hovered, 2);
  assert.equal(propOf(plot, "label"), "Wed, May 7: Total traffic 1,690 req/s · Cache hits 1,180 req/s");
  // Pointer scrub near index 1 (bounds fallback 300 DIPs in headless tests)
  dispatchPointer(plot, "press", 150);
  dispatchPointerMove(plot, 150);
  assert.equal(hovered, 1);
  assert.equal(propOf(plot, "label"), "Tue, May 6: Total traffic 1,860 req/s · Cache hits 1,240 req/s");
  assert.ok(latestTextIncludes("1,860 req/s"));
  // Toggle Cache hits off: the tooltip removes the hidden series row
  const mark = ops.length;
  dispatchClick(cachePill);
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === cachePill.id && o.key === "checked" && o.value === false), "pill checked false");
  assert.ok(ops.slice(mark).some((o) => o.op === "removeChild"), "hidden series row removed from tooltip");
  assert.equal(propOf(plot, "label"), "Tue, May 6: Total traffic 1,860 req/s");
  // Cannot hide the last visible series
  dispatchClick(totalPill);
  assert.ok(ops.slice(mark).every((o) => !(o.op === "setProp" && o.id === totalPill.id && o.key === "checked" && o.value === false)), "last series stays visible");
  dispatchKey(plot, "escape");
  assert.equal(hovered, -1);
  assert.equal(propOf(plot, "label"), "Gateway Throughput");

  reset();
  __mountComponent(() => UIArcLineChart({ data: [], series: [], emptyText: "Nothing plotted" }));
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Nothing plotted"));
  assert.equal(created("Draw"), undefined);
}

// Bar chart: reference data, average rule, stacked series, Draw layers and
// keyboard scrub.
{
  reset();
  const stacked = signal(false);
  __mountComponent(() =>
    UIArcBarChart({
      data: [
        { label: "Mon", value: 42 },
        { label: "Tue", value: 68 },
        { label: "Wed", value: 54 },
      ],
      title: "Focus Minutes",
      showAverage: true,
      unit: "min",
      label: "Focus Minutes",
      height: 200,
    })
  );
  __flushForTests();
  assert.ok(created("Column", (o) => o.props.role === "group" && resolved(o.props.label) === "Focus Minutes"));
  const plot = created("Draw", (o) => o.props.focusable === true && resolved(o.props.label) === "Focus Minutes");
  assert.ok(plot, "bar chart renders focusable Draw plot");
  const shapes = allShapes(layersOf(plot));
  const bars = shapes.filter((l) => l.shape === "rect" && l.fill);
  assert.equal(bars.length, 3, "three bars");
  assert.equal(bars.some((l) => Array.isArray(l.radii) && l.radii[0] > 0 && l.radii[1] > 0 && l.radii[2] === 0), true, "top-rounded bars");
  assert.equal(shapes.some((l) => l.shape === "line" && l.dash && l.dash[0] === 4 && l.dash[1] === 4), true, "bar average dashed rule");
  assert.ok(textNodesWith("Mon").length >= 1, "bar bottom axis label Mon rendered as Text");
  assert.ok(textNodesWith("80").length >= 1, "bar left axis tick 80 rendered as Text");
  assert.equal(styleOf(created("Grid")).h, 200, "bar height 200");
  dispatchKey(plot, "right");
  assert.equal(propOf(plot, "label"), "Mon: 42 min");
  assert.equal(propOf(plot, "description"), "Mon · 42 min");
  assert.ok(latestTextIncludes("42 min"));
  assert.ok(created("ButtonBase", (o) => o.props.label === "Toggle Focus Minutes") === undefined, "single series has no legend");
  reset();
  __mountComponent(() =>
    UIArcBarChart({
      data: [
        { label: "Q1", values: { compute: 420, storage: 180 } },
        { label: "Q2", values: { compute: 510, storage: 210 } },
      ],
      series: [
        { key: "compute", label: "Compute" },
        { key: "storage", label: "Storage" },
      ],
      stacked,
      unit: "USD",
      label: "Cluster Spend",
    })
  );
  __flushForTests();
  assert.ok(created("ButtonBase", (o) => o.props.label === "Toggle Compute"));
  assert.ok(created("ButtonBase", (o) => o.props.label === "Toggle Storage"));
  const plot2 = created("Draw", (o) => o.props.focusable === true && resolved(o.props.label) === "Cluster Spend");
  assert.ok(plot2);
  dispatchKey(plot2, "end");
  assert.equal(propOf(plot2, "label"), "Q2: Compute 510 USD · Storage 210 USD");
  assert.ok(latestTextIncludes("210 USD"));
  reset();
  __mountComponent(() => UIArcBarChart({ data: [] }));
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "No bar data"));
  assert.equal(created("Draw"), undefined);
}

// Donut chart: reference slices, center readout, hover lift and legend toggles.
{
  reset();
  __mountComponent(() =>
    UIArcDonutChart({
      label: "Acquisition Channels",
      title: "Acquisition Channels",
      totalLabel: "Sessions",
      data: [
        { key: "desktop", label: "Desktop", value: 54 },
        { key: "mobile", label: "Mobile", value: 46 },
      ],
      formatValue: (v) => v + "k",
    })
  );
  __flushForTests();
  assert.ok(created("Column", (o) => o.props.role === "group" && resolved(o.props.label) === "Acquisition Channels"));
  const ring = created("Draw", (o) => o.props.role === "image" && resolved(o.props.label) === "Acquisition Channels");
  assert.ok(ring, "donut ring role=image labelled Draw");
  const shapes = allShapes(layersOf(ring));
  assert.ok(shapes.some((l) => l.shape === "circle" && l.stroke), "track circle");
  assert.equal(shapes.filter((l) => l.shape === "path").length, 2, "two ring slices");
  assert.ok(textNodesWith("100k").length >= 1, "center total should be formatted");
  assert.ok(textNodesWith("Sessions").length >= 1);
  assert.ok(textNodesWith("Desktop").length >= 1);
  assert.ok(textNodesWith("54k").length >= 1 && textNodesWith("54%").length >= 1, "legend value and percent separated");
  // Hover right-center of a 196px ring at (178, 98) hits Desktop.
  dispatchPointerMove(ring, 178, 98);
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "Desktop"));
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "54%"));
  const mobileRow = created("ButtonBase", (o) => o.props.label === "Mobile");
  assert.ok(mobileRow, "legend rows are buttons");
  dispatchClick(mobileRow);
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "54k"), "center total hides Mobile");
  reset();
  __mountComponent(() => UIArcDonutChart({ data: [] }));
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "No segments"));
}

// Sparkline: Draw monotone curve, optional area gradient, end dot, image role
// when non-interactive and focusable scrub when interactive.
{
  reset();
  __mountComponent(() =>
    UIArcSparkline({
      values: [3, 6, 4, 8, 9],
      tone: "success",
      area: false,
      interactive: true,
      label: "Trend",
      labels: ["A", "B", "C", "D", "E"],
    })
  );
  __flushForTests();
  const plot = created("Draw", (o) => o.props.focusable === true && resolved(o.props.label) === "Trend");
  assert.ok(plot, "interactive sparkline Draw plot");
  assert.equal(plot.props.role, undefined, "selectable plot has default role");
  assert.ok(shapesHas(layersOf(plot), (l) => l.shape === "path" && l.stroke), "line path");
  assert.ok(shapesHas(layersOf(plot), (l) => l.shape === "circle"), "end dot");
  assert.equal(shapesHas(layersOf(plot), (l) => l.fill && l.fill.type === "linear"), false, "area defaults off");
  dispatchKey(plot, "right");
  assert.equal(propOf(plot, "label"), "3");
  assert.ok(latestTextIncludes("A: 3"));
  dispatchKey(plot, "end");
  assert.equal(propOf(plot, "label"), "9");
  assert.ok(latestTextIncludes("E: 9"));
  dispatchKey(plot, "escape");
  assert.equal(propOf(plot, "label"), "Trend");
  reset();
  __mountComponent(() => UIArcSparkline({ values: [1, 2, 3], area: true, label: "Area" }));
  __flushForTests();
  const areaPlot = created("Draw", (o) => resolved(o.props.label) === "Area");
  assert.ok(areaPlot);
  assert.equal(areaPlot.props.role, "image", "non-interactive image role");
  assert.equal(eventFor(areaPlot, "keydown"), undefined, "non-interactive has no keydown");
  assert.ok(shapesHas(layersOf(areaPlot), (l) => l.fill && l.fill.type === "linear"), "area gradient enabled");
  reset();
  __mountComponent(() => UIArcSparkline({ values: [] }));
  __flushForTests();
  const empty = created("Draw", (o) => resolved(o.props.label) === "Trend");
  assert.ok(empty, "empty sparkline still draws a labelled blank trend");
  assert.equal(created("Text"), undefined);
  assert.equal(styleOf(empty).w, 150);
  assert.equal(styleOf(empty).h, 44);
}

function shapesHas(layers, pred) {
  return allShapes(layers).some(pred);
}

// Gauge: progressbar role/range, threshold status, default percent unit and
// semicircle geometry via Draw arcs.
{
  reset();
  const value = signal(64);
  __mountComponent(() =>
    UIArcGauge({
      value,
      label: "Cluster Load",
      detail: "16 cores allocated",
      thresholds: [
        { from: 0, tone: "success", label: "Healthy" },
        { from: 70, tone: "warning", label: "Elevated" },
        { from: 88, tone: "danger", label: "Critical" },
      ],
    })
  );
  __flushForTests();
  const ring = created("Draw", (o) => o.props.role === "progressbar");
  assert.ok(ring, "progressbar Draw");
  assert.deepEqual(propOf(ring, "range"), { min: 0, max: 100, now: 64 });
  const arcs = allShapes(layersOf(ring)).filter((l) => l.shape === "arc");
  assert.equal(arcs.length, 2, "track and value arcs");
  assert.equal(arcs[0].strokeWidth, 11, "default stroke width");
  assert.equal(arcs[0].lineCap, "round");
  assert.ok(textNodesWith("64").length >= 1 && textNodesWith("%").length >= 1, "value 64 and unit %");
  assert.ok(textNodesWith("Healthy").length >= 1, "healthy status");
  value.set(94);
  __flushForTests();
  // Gauge animates on the native clock: Range.Now reports the raw target
  // immediately while the readout/status/arc follow animated frame callbacks.
  assert.deepEqual(propOf(ring, "range"), { min: 0, max: 100, now: 94 });
  settleAnimatedNumbers();
  assert.ok(latestTextIncludes("94"), "updated value 94");
  assert.ok(latestTextIncludes("Critical"), "critical status");
  assert.deepEqual(propOf(ring, "range"), { min: 0, max: 100, now: 94 });
  reset();
  __mountComponent(() =>
    UIArcGauge({
      value: 84,
      label: "Memory Quota",
      detail: "Semicircle mode",
      semicircle: true,
    })
  );
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "84"));
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Semicircle mode"));
  const semi = created("Draw", (o) => o.props.role === "progressbar");
  assert.equal(styleOf(semi).h, 104.16, "semicircle height = size * 0.62");
  const semiArcs = allShapes(layersOf(semi)).filter((l) => l.shape === "arc");
  assert.equal(semiArcs[0].startAngle, -90);
  assert.equal(semiArcs[0].endAngle, 90);
}

// Activity heatmap: 5-level calendar, summary, months, keyboard selection and legend.
{
  reset();
  const selected = signal("2026-01-05");
  let picked = "";
  __mountComponent(() =>
    UIArcActivityHeatmap({
      label: "Activity",
      title: "Workspace Activity",
      period: "the last 2 weeks",
      unit: "commit",
      selected,
      onSelect: (date) => {
        picked = date;
      },
      data: [
        { date: "2026-01-05", value: 2 },
        { date: "2026-01-06", value: 8 },
        { date: "2026-01-12", value: 4 },
      ],
    })
  );
  __flushForTests();
  assert.ok(created("Column", (o) => o.props.role === "group" && resolved(o.props.label) === "Activity"));
  assert.ok(textNodesWith("14").length >= 1, "summary total");
  assert.ok(created("Text", (o) => resolved(o.props.text) === "commits in the last 2 weeks"));
  assert.ok(textNodesWith("Jan").length >= 1);
  assert.ok(textNodesWith("Less").length >= 1 && textNodesWith("More").length >= 1);
  const grid = created("Draw", (o) => o.props.role === "grid");
  assert.ok(grid, "heatmap grid role");
  assert.equal(propOf(grid, "label"), "14 commits in the last 2 weeks");
  assert.equal(propOf(grid, "description"), "14 commits in the last 2 weeks");
  assert.ok(allShapes(layersOf(grid)).some((l) => l.shape === "rect" && l.fill), "grid cells drawn as rects");
  dispatchKey(grid, "right");
  assert.equal(propOf(grid, "description"), "4 commits · Jan 12, 2026");
  assert.ok(latestTextIncludes("4 commits · Jan 12, 2026"), "keyboard right lands on last cell");
  dispatchKey(grid, "enter");
  assert.equal(picked, "2026-01-12");
  assert.equal(selected.get(), "2026-01-12");
  dispatchKey(grid, "left");
  assert.equal(propOf(grid, "description"), "2 commits · Jan 5, 2026");
  dispatchKey(grid, "escape");
  assert.equal(propOf(grid, "description"), "14 commits in the last 2 weeks");
  const level4 = created("ButtonBase", (o) => o.props.label === "Activity level 4");
  assert.ok(level4, "intensity legend swatch button");
  dispatchClick(level4);
  assert.ok(latestTextIncludes("day with 7+ commits"), "pinned legend range caption");
  reset();
  __mountComponent(() => UIArcActivityHeatmap({ data: [] }));
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "No activity data"));
}

// Two-point line stays linear and default width/height layout stays stable.
{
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
  const plot = created("Draw", (o) => o.props.focusable === true && resolved(o.props.label) === "Linear");
  const paths = allShapes(layersOf(plot)).filter((l) => l.shape === "path" && l.stroke);
  assert.ok(paths.length >= 1);
  assert.ok(paths.every((l) => (l.commands || []).every((c) => c[0] !== "C")), "two-point line stays linear");
}

// Bar chart d3 nice ticks (0, 20, 40, 60, 80, 100 for 0..86), average rule;
// chart paint tokens resolve to concrete light and dark hex colors in Draw layers.
{
  reset();
  __mountComponent(() =>
    UIArcBarChart({
      data: [
        { label: "Mon", value: 42 },
        { label: "Tue", value: 68 },
        { label: "Wed", value: 54 },
        { label: "Thu", value: 86 },
        { label: "Fri", value: 74 },
        { label: "Sat", value: 38 },
        { label: "Sun", value: 61 },
      ],
      showAverage: true,
      unit: "min",
    })
  );
  __flushForTests();
  for (const tick of ["0", "20", "40", "60", "80", "100"]) {
    assert.ok(textNodesWith(tick).length >= 1, "bar axis tick " + tick);
  }
  const barPlot = created("Draw", (o) => o.props.focusable === true);
  const shapes = allShapes(layersOf(barPlot));
  assert.ok(shapes.some((l) => l.shape === "line" && l.dash && l.dash[0] === 4), "bar average dashed rule");

  const appearance = createAppearance({ dark: false, accent: "Neutral" });
  activateAppearance(appearance);
  reset();
  __mountComponent(() =>
    UIArcLineChart({
      data: [
        { label: "A", values: { a: 1, b: 2 } },
        { label: "B", values: { a: 2, b: 1 } },
        { label: "C", values: { a: 3, b: 2 } },
      ],
      series: [{ key: "a", label: "Alpha" }, { key: "b", label: "Beta", dashed: true }],
    })
  );
  __flushForTests();
  const linePlot = created("Draw", (o) => o.props.focusable === true);
  const light = JSON.stringify(layersOf(linePlot));
  assert.ok(/#[0-9a-fA-F]{6}/.test(light) && !light.includes("ld:"), "light Draw concrete colors");
  appearance.dark.set(true);
  __flushForTests();
  const darkNodeLayers = JSON.stringify(layersOf(linePlot));
  assert.ok(/#[0-9a-fA-F]{6}/.test(darkNodeLayers) && !darkNodeLayers.includes("ld:"), "dark Draw concrete colors");
  assert.ok(darkNodeLayers !== light, "dark theme produces distinct chart colors");
  activateAppearance(createAppearance());
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx chart tests passed");
