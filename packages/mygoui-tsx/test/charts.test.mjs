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

function dispatchPointer(node, x, y = 40) {
  const ev = eventFor(node, "pointer") || eventFor(node, "pointermove");
  assert.ok(ev, "missing pointer listener on " + node.type);
  __dispatchEvent(
    ev.cbId,
    JSON.stringify({ type: "pointer", target: node.id, kind: "move", button: 0, x, y, windowX: x, windowY: y, mods: [] })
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

function textNodesWith(txt) {
  return allCreated("Text", (o) => resolved(o.props.text) === txt);
}

// UIArc namespace exposes the chart family.
for (const key of ["LineChart", "BarChart", "DonutChart", "Sparkline", "Gauge", "ActivityHeatmap"]) {
  assert.equal(typeof UIArc[key], "function", "UIArc." + key + " missing");
}

// Line chart: reference data/series API, interactive legend, keyboard scrub and tooltip.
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
  const svg = created("Svg", (o) => o.props.label === "line-chart-plot");
  assert.ok(svg, "line chart renders Svg");
  const markup = resolved(svg.props.svg);
  assert.ok(markup.includes("<path") && markup.includes("May 5") && markup.includes("stroke-dasharray=\"5 4\""), "line svg: " + markup);
  assert.ok(markup.includes("linearGradient") && markup.includes("stop-opacity=\"0.20\""), "area gradient");
  // Interactive legend pills
  const totalPill = created("ButtonBase", (o) => o.props.label === "Toggle Total traffic");
  const cachePill = created("ButtonBase", (o) => o.props.label === "Toggle Cache hits");
  assert.ok(totalPill && cachePill, "legend toggle pills");
  // Keyboard scrub to first point
  dispatchKey(svg, "right");
  assert.equal(hovered, 0);
  assert.ok(latestTextIncludes("Mon, May 5"));
  assert.ok(latestTextIncludes("1,420 req/s"));
  dispatchKey(svg, "end");
  assert.equal(hovered, 2);
  assert.ok(latestTextIncludes("Wed, May 7"));
  // Pointer scrub near index 1
  dispatchPointer(svg, 250);
  assert.equal(hovered, 1);
  assert.ok(latestTextIncludes("Tue, May 6"));
  assert.ok(latestTextIncludes("1,860 req/s"));
  // Toggle Cache hits off: the tooltip removes the hidden series row
  const mark = ops.length;
  dispatchClick(cachePill);
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === cachePill.id && o.key === "checked" && o.value === false), "pill checked false");
  assert.ok(ops.slice(mark).some((o) => o.op === "removeChild"), "hidden series row removed from tooltip");
  // Cannot hide the last visible series
  dispatchClick(totalPill);
  assert.ok(ops.slice(mark).every((o) => !(o.op === "setProp" && o.id === totalPill.id && o.key === "checked" && o.value === false)), "last series stays visible");
  dispatchKey(svg, "escape");
  assert.equal(hovered, -1);

  reset();
  __mountComponent(() => UIArcLineChart({ data: [], series: [], emptyText: "Nothing plotted" }));
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Nothing plotted"));
  assert.equal(created("Svg"), undefined);
}

// Bar chart: reference data, average rule, stacked series and keyboard scrub.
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
  const svg = created("Svg", (o) => o.props.label === "bar-chart-plot");
  assert.ok(svg);
  const markup = resolved(svg.props.svg);
  assert.ok(markup.includes("<path") && markup.includes("Mon") && markup.includes("stroke-dasharray=\"4 4\""), "bar svg with average rule: " + markup);
  dispatchKey(svg, "right");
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
  const svg2 = created("Svg", (o) => o.props.label === "bar-chart-plot");
  dispatchKey(svg2, "end");
  assert.ok(latestTextIncludes("210 USD"));
  reset();
  __mountComponent(() => UIArcBarChart({ data: [] }));
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "No bar data"));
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
  const svg = created("Svg", (o) => o.props.label === "donut-chart-plot");
  assert.ok(svg);
  const markup = resolved(svg.props.svg);
  assert.ok(markup.includes("<circle") && markup.split("<path").length === 3, "track circle and two ring slices");
  assert.ok(textNodesWith("100k").length >= 1, "center total should be formatted");
  assert.ok(textNodesWith("Sessions").length >= 1);
  assert.ok(textNodesWith("Desktop").length >= 1);
  assert.ok(textNodesWith("54k").length >= 1 && textNodesWith("54%").length >= 1, "legend value and percent separated");
  // Hover right-center of a 196px ring at (178, 98) hits Desktop.
  dispatchPointer(svg, 178, 98);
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

// Sparkline: monotone curve, optional area gradient, end dot and interactive scrub.
{
  reset();
  const area = signal(false);
  __mountComponent(() =>
    UIArcSparkline({
      values: [3, 6, 4, 8, 9],
      tone: "success",
      area,
      interactive: true,
      label: "Trend",
      labels: ["A", "B", "C", "D", "E"],
    })
  );
  __flushForTests();
  assert.ok(created("Box", (o) => o.props.role === "group" && resolved(o.props.label) === "Trend"));
  const svg = created("Svg", (o) => o.props.label === "Trend plot");
  assert.ok(svg);
  const markup = resolved(svg.props.svg);
  assert.ok(markup.includes("<path") && markup.includes("<circle") && !markup.includes("linearGradient"), "line mode default");
  area.set(true);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "svg" && String(resolved(o.value)).includes("linearGradient")));
  dispatchKey(svg, "right");
  assert.ok(latestTextIncludes("A: 3"));
  dispatchKey(svg, "end");
  assert.ok(latestTextIncludes("E: 9"));
  dispatchKey(svg, "escape");
  reset();
  __mountComponent(() => UIArcSparkline({ values: [] }));
  __flushForTests();
  const emptySvg = created("Svg", (o) => o.props.label === "Trend plot");
  assert.ok(emptySvg, "empty sparkline still draws a labelled blank trend");
  assert.equal(created("Text"), undefined);
}

// Gauge: progressbar role, threshold status, default percent unit and semicircle.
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
  assert.ok(created("Box", (o) => o.props.role === "progressbar" && resolved(o.props.label) === "Cluster Load"), "progressbar");
  const svg = created("Svg", (o) => o.props.label === "gauge-plot");
  assert.ok(svg, "gauge svg");
  const markup = resolved(svg.props.svg);
  assert.ok(markup.includes("<path"), "gauge arcs: " + markup);
  assert.ok(textNodesWith("64").length >= 1 && textNodesWith("%").length >= 1, "value 64 and unit %");
  assert.ok(textNodesWith("Healthy").length >= 1, "healthy status");
  value.set(94);
  __flushForTests();
  assert.ok(latestTextIncludes("94"), "updated value 94");
  assert.ok(latestTextIncludes("Critical"), "critical status");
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
  const grid = created("Svg", (o) => o.props.role === "grid");
  assert.ok(grid, "heatmap grid role");
  assert.equal(resolved(grid.props.label), "14 commits in the last 2 weeks");
  dispatchKey(grid, "right");
  assert.ok(latestTextIncludes("4 commits · Jan 12, 2026"), "keyboard right lands on last cell");
  dispatchKey(grid, "enter");
  assert.equal(picked, "2026-01-12");
  assert.equal(selected.get(), "2026-01-12");
  dispatchKey(grid, "left");
  assert.ok(latestTextIncludes("2 commits · Jan 5, 2026"), "left moves by one week");
  dispatchKey(grid, "escape");
  const level4 = created("ButtonBase", (o) => o.props.label === "Activity level 4");
  assert.ok(level4, "intensity legend swatch button");
  dispatchClick(level4);
  assert.ok(latestTextIncludes("day with 7+ commits"), "pinned legend range caption");
  reset();
  __mountComponent(() => UIArcActivityHeatmap({ data: [] }));
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "No activity data"));
}

// SVG paint attributes must carry concrete #hex colors (never native style
// wire tokens such as "ld:#..#" or token names); otherwise the native SVG
// rasterizer falls back to black fills and drops strokes.
{
  const paintAttr = /(?:fill|stroke|stop-color)="([^"]*)"/g;
  const checkSvg = (name, svg) => {
    assert.ok(svg, name + " svg exists");
    const markup = resolved(svg.props.svg);
    const unresolved = [];
    for (const m of markup.matchAll(paintAttr)) {
      const value = m[1];
      if (value === "none" || value === "transparent" || value === "currentColor" || value.startsWith("url(#")) continue;
      if (!/^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(value)) unresolved.push(m[0]);
    }
    assert.deepEqual(unresolved, [], name + " svg has unresolved paint tokens: " + markup);
    assert.ok(!markup.includes("ld:"), name + " svg leaked ld wire token");
    assert.ok(markup.includes("#"), name + " svg has concrete hex colors");
  };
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
  checkSvg("line", created("Svg", (o) => o.props.label === "line-chart-plot"));
  reset();
  __mountComponent(() => UIArcBarChart({ data: [{ label: "Mon", value: 4 }, { label: "Tue", value: 6 }], showAverage: true }));
  __flushForTests();
  checkSvg("bar", created("Svg", (o) => o.props.label === "bar-chart-plot"));
  reset();
  __mountComponent(() => UIArcDonutChart({ data: [{ label: "A", value: 3 }, { label: "B", value: 1 }] }));
  __flushForTests();
  checkSvg("donut", created("Svg", (o) => o.props.label === "donut-chart-plot"));
  reset();
  __mountComponent(() => UIArcSparkline({ values: [1, 3, 2, 4], area: true }));
  __flushForTests();
  checkSvg("sparkline", created("Svg", (o) => o.props.label === "Trend plot"));
  reset();
  __mountComponent(() => UIArcGauge({ value: 64, thresholds: [{ from: 0, tone: "success" }, { from: 75, tone: "warning" }] }));
  __flushForTests();
  checkSvg("gauge", created("Svg", (o) => o.props.label === "gauge-plot"));

  // Bar chart d3 nice ticks (0, 20, 40, 60, 80, 100 for 0..86), average rule and dashed series survive.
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
  const barSvg = created("Svg", (o) => o.props.label === "bar-chart-plot");
  const barMarkup = resolved(barSvg.props.svg);
  for (const tick of ["0", "20", "40", "60", "80", "100"]) {
    assert.ok(barMarkup.includes(">" + tick + "</text>"), "bar axis tick " + tick + " in: " + barMarkup);
  }
  assert.ok(barMarkup.includes('stroke-dasharray="4 4"'), "bar average dashed rule");

  // Chart paint tokens resolve to concrete light and dark hex colors (no ld: wire tokens).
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
  const lineSvgNode = created("Svg", (o) => o.props.label === "line-chart-plot");
  const lineLight = resolved(lineSvgNode.props.svg);
  assert.ok(/#[0-9a-fA-F]{6}/.test(lineLight) && !lineLight.includes("ld:"), "light svg concrete colors");
  appearance.dark.set(true);
  __flushForTests();
  const lineDark = resolved(latestProp(lineSvgNode, "svg"));
  assert.ok(/#[0-9a-fA-F]{6}/.test(lineDark) && !lineDark.includes("ld:"), "dark svg concrete colors");
  assert.ok(lineDark.includes('stroke="#') && lineDark.includes('stroke-dasharray="5 4"'), "dark svg strokes present");
  assert.ok(lineDark !== lineLight, "dark theme produces distinct chart colors");
  activateAppearance(createAppearance());
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx chart tests passed");
