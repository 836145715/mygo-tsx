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
} from "../src/index.ts";

function reset() {
  __resetBridge();
  ops.length = 0;
  errors.length = 0;
}

function created(type, pred = () => true) {
  return ops.find((o) => o.op === "createNode" && o.type === type && pred(o));
}

function resolved(v) {
  return typeof v === "function" ? v() : v;
}

function eventFor(node, event) {
  return ops.find((o) => o.op === "addEvent" && o.id === node.id && o.event === event);
}

function dispatchPointer(node, x) {
  const ev = eventFor(node, "pointer") || eventFor(node, "pointermove");
  assert.ok(ev, "missing pointer listener on " + node.type);
  __dispatchEvent(
    ev.cbId,
    JSON.stringify({ type: "pointer", target: node.id, kind: "move", button: 0, x, y: 40, windowX: x, windowY: 0, mods: [] })
  );
  __flushForTests();
}

function latestTextIncludes(needle) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "createNode" && o.type === "Text") {
      const text = resolved(o.props.text);
      if (typeof text === "string" && text.includes(needle)) return true;
    }
    if (o.op === "setProp" && o.key === "text" && typeof o.value === "string" && o.value.includes(needle)) {
      return true;
    }
  }
  return false;
}

// UIArc namespace exposes the chart family.
for (const key of ["LineChart", "BarChart", "DonutChart", "Sparkline", "Gauge", "ActivityHeatmap"]) {
  assert.equal(typeof UIArc[key], "function", "UIArc." + key + " missing");
}

// Line chart: multi-series paths, legend, pointer selection and empty state.
{
  reset();
  const series = signal([
    { name: "Revenue", values: [42, 48, 55], area: true },
    { name: "Forecast", values: [40, 44, 50] },
  ]);
  let selected = -1;
  __mountComponent(() =>
    UIArcLineChart({
      series,
      labels: ["Jan", "Feb", "Mar"],
      label: "Trend",
      formatValue: (v) => "$" + v + "k",
      onSelect: (i) => {
        selected = i;
      },
    })
  );
  __flushForTests();
  assert.ok(created("Column", (o) => o.props.role === "group" && resolved(o.props.label) === "Trend"));
  const svg = created("Svg");
  assert.ok(svg, "line chart renders Svg");
  const markup = resolved(svg.props.svg);
  assert.ok(typeof markup === "string" && markup.includes("<path") && markup.includes("Jan") && markup.includes("$"), "line chart svg: " + markup);
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Revenue"));
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Forecast"));
  // Width defaults to 560 at the 920px test window; x=250 maps near index 1 (Feb).
  dispatchPointer(svg, 250);
  assert.equal(selected, 1);
  assert.ok(latestTextIncludes("Feb"), "selection tooltip should include the selected label");
  assert.ok(latestTextIncludes("Revenue $48k"), "selection tooltip should include series values");
  series.set([{ name: "Revenue", values: [10, 20, 30] }]);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "svg" && String(resolved(o.value)).includes("Jan")));

  reset();
  __mountComponent(() => UIArcLineChart({ series: [], emptyText: "Nothing plotted" }));
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Nothing plotted"));
  assert.equal(created("Svg"), undefined);
}

// Bar chart: vertical/horizontal and grouped/stacked rendering plus labels.
{
  reset();
  const orientation = signal("vertical");
  const stacked = signal(false);
  __mountComponent(() =>
    UIArcBarChart({
      labels: ["Q1", "Q2"],
      series: [
        { name: "Product", values: [12, 18] },
        { name: "Services", values: [8, 10] },
      ],
      orientation,
      stacked,
      label: "Bookings",
      formatValue: (v) => "$" + v + "k",
    })
  );
  __flushForTests();
  assert.ok(created("Column", (o) => o.props.role === "group" && resolved(o.props.label) === "Bookings"));
  const svg = created("Svg");
  assert.ok(svg);
  const vertical = resolved(svg.props.svg);
  assert.ok(vertical.includes("<rect") && vertical.includes("Q1") && vertical.includes("$"), "bar chart svg: " + vertical);
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Product"));
  orientation.set("horizontal");
  __flushForTests();
  const horizontal = ops
    .filter((o) => o.op === "setProp" && o.key === "svg")
    .map((o) => resolved(o.value))
    .pop();
  assert.ok(String(horizontal).includes("<rect") && String(horizontal).includes("Q2"));
  stacked.set(true);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "svg"));
  reset();
  __mountComponent(() => UIArcBarChart({ series: [] }));
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "No data"));
}

// Donut chart: ring paths, center total/label and legend values.
{
  reset();
  __mountComponent(() =>
    UIArcDonutChart({
      label: "Traffic",
      centerLabel: "Sessions",
      data: [
        { label: "Desktop", value: 54 },
        { label: "Mobile", value: 46 },
      ],
      formatValue: (v) => v + "k",
    })
  );
  __flushForTests();
  assert.ok(created("Column", (o) => o.props.role === "group" && resolved(o.props.label) === "Traffic"));
  const svg = created("Svg");
  assert.ok(svg);
  const markup = resolved(svg.props.svg);
  assert.ok(markup.includes("<path") && markup.split("<path").length === 3, "two ring slices");
  assert.ok(created("Text", (o) => resolved(o.props.text) === "100k"), "center total should be formatted");
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Sessions"));
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Desktop"));
  assert.ok(created("Text", (o) => resolved(o.props.text) === "54k · 54%"));
  reset();
  __mountComponent(() => UIArcDonutChart({ data: [] }));
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "No data"));
}

// Sparkline: tone color state, area toggle, end dot and empty fallback.
{
  reset();
  const area = signal(true);
  __mountComponent(() =>
    UIArcSparkline({
      values: [3, 6, 4, 8, 9],
      tone: "success",
      area,
      label: "Trend",
    })
  );
  __flushForTests();
  assert.ok(created("Column", (o) => o.props.role === "group" && resolved(o.props.label) === "Trend"));
  const svg = created("Svg");
  assert.ok(svg);
  const markup = resolved(svg.props.svg);
  assert.ok(markup.includes("<path") && markup.includes("<circle"));
  area.set(false);
  __flushForTests();
  const updated = ops
    .filter((o) => o.op === "setProp" && o.key === "svg")
    .map((o) => resolved(o.value))
    .pop();
  assert.ok(String(updated).includes("<path") && !String(updated).includes('stroke="none"'));
  reset();
  __mountComponent(() => UIArcSparkline({ values: [] }));
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "—"));
}

// Gauge: arc paths, range labels, center value and reactive updates.
{
  reset();
  const value = signal(72);
  __mountComponent(() =>
    UIArcGauge({
      value,
      min: 0,
      max: 100,
      label: "CPU load",
      format: (v) => Math.round(v) + "%",
    })
  );
  __flushForTests();
  assert.ok(created("Column", (o) => o.props.role === "meter" && resolved(o.props.label) === "CPU load"), "gauge root");
  const svg = created("Svg");
  assert.ok(svg, "gauge svg");
  const markup = resolved(svg.props.svg);
  assert.ok(markup.includes("<path"), "gauge path: " + markup);
  assert.ok(markup.includes("100"), "gauge range: " + markup);
  assert.ok(created("Text", (o) => resolved(o.props.text) === "72%"), "gauge value");
  value.set(84);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "84%"), "gauge update");
}

// Activity heatmap: calendar grid cells, selection tooltip and legend.
{
  reset();
  __mountComponent(() =>
    UIArcActivityHeatmap({
      label: "Activity",
      data: [
        { date: "2026-01-05", value: 2 },
        { date: "2026-01-06", value: 8 },
        { date: "2026-01-12", value: 4 },
      ],
      formatValue: (v) => v + " sessions",
      formatDay: (d) => d.date,
    })
  );
  __flushForTests();
  assert.ok(created("Column", (o) => o.props.role === "group" && resolved(o.props.label) === "Activity"));
  const cell = created("Box", (o) => o.props.label === "heat-cell-2026-01-05");
  assert.ok(cell, "heatmap cell should be labeled by date");
  const ev = eventFor(cell, "click");
  assert.ok(ev, "heatmap cell should accept clicks");
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "click", target: cell.id }));
  __flushForTests();
  assert.ok(latestTextIncludes("2026-01-05 · 2 sessions"), "selection tooltip should show date and value");
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Less"));
  assert.ok(created("Text", (o) => resolved(o.props.text) === "More"));
  reset();
  __mountComponent(() => UIArcActivityHeatmap({ data: [] }));
  __flushForTests();
  assert.ok(created("Text", (o) => resolved(o.props.text) === "No activity data"));
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx chart tests passed");
