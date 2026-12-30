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

function dispatchKey(node, key) {
  const ev = eventFor(node, "keydown");
  assert.ok(ev, "missing keydown listener");
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "keydown", target: node.id, key, mods: [] }));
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
  const svg = created("Svg", (o) => o.props.label === "line-chart-plot");
  const markup = resolved(svg.props.svg);
  assert.ok(markup.includes(" C "), "monotone curve uses cubic segments");
  assert.equal((markup.match(/<linearGradient /g) || []).length, 1, "first series gradient only");
  assert.ok(markup.includes('stroke-dasharray="5 4"'), "dashed series");
  assert.equal(markup.includes('width="560"') && markup.includes('height="220"'), true, "default height 220");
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
  const linear = resolved(created("Svg", (o) => o.props.label === "line-chart-plot").props.svg);
  assert.ok(!linear.includes(" C "), "two-point line stays linear");
}

// Donut defaults: 196 size, 24 thickness inner ring, 3-line center readout.
{
  reset();
  __mountComponent(() =>
    UIArcDonutChart({ label: "Share", data: [{ label: "A", value: 3 }, { label: "B", value: 1 }] })
  );
  __flushForTests();
  const svg = created("Svg", (o) => o.props.label === "donut-chart-plot");
  const markup = resolved(svg.props.svg);
  assert.ok(markup.includes('width="196"') && markup.includes('height="196"'), "default donut size 196");
  assert.ok(markup.includes("<circle") && markup.includes('stroke-width="24"'), "track ring uses default thickness 24");
  assert.ok(allCreated("Text", (o) => resolved(o.props.text) === "Total").length >= 1);
  assert.ok(allCreated("Text", (o) => resolved(o.props.text) === "75%" || resolved(o.props.text) === "25%").length >= 2);
}

// Sparkline defaults: 150x44, area off, non-interactive image role group.
{
  reset();
  __mountComponent(() => UIArcSparkline({ values: [1, 4, 2, 5] }));
  __flushForTests();
  const svg = created("Svg", (o) => o.props.label === "Trend plot");
  const markup = resolved(svg.props.svg);
  assert.ok(markup.includes('width="150"') && markup.includes('height="44"'), "default 150x44");
  assert.ok(!markup.includes("linearGradient"), "area defaults off");
  assert.equal(eventFor(svg, "keydown"), undefined, "non-interactive has no keydown");
  reset();
  __mountComponent(() => UIArcSparkline({ values: [1, 4, 2, 5], interactive: true, label: "Trend" }));
  __flushForTests();
  const interactive = created("Svg", (o) => o.props.label === "Trend plot");
  dispatchKey(interactive, "right");
  assert.ok(latestTextIncludes("1"), "scrub starts at first point");
  dispatchKey(interactive, "end");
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
  const svg = created("Svg", (o) => o.props.label === "gauge-plot");
  const markup = resolved(svg.props.svg);
  assert.ok(markup.includes('height="104.16"'), "semicircle height = size * 0.62: " + markup.slice(0, 120));
  assert.ok(latestTextIncludes("Healthy"));
  value.set(70);
  __flushForTests();
  assert.ok(latestTextIncludes("Elevated"), "threshold edge v >= From - epsilon");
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
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx parity chart tests passed");
