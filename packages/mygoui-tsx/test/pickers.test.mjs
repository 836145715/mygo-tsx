import assert from "node:assert/strict";
import {
  signal,
  __mountComponent,
  __dispatchEvent,
  __flushForTests,
} from "@mygo-tsx/core";
import { ops, errors, focusCalls, __resetBridge } from "../../core/test/bridge-stub.mjs";
import {
  HeadlessCalendar,
  HeadlessRangeCalendar,
  HeadlessDatePicker,
  HeadlessDateRangePicker,
  HeadlessTimePicker,
  HeadlessColorPicker,
  HeadlessColorWell,
  UIArcCalendar,
  UIArcRangeCalendar,
  UIArcDatePicker,
  UIArcDateRangePicker,
  UIArcTimePicker,
  UIArcColorPicker,
  UIArcColorWell,
} from "../src/index.ts";
import {
  addDays,
  addMonths,
  dateParts,
  daysInMonth,
  formatDateLabel,
  formatDateLong,
  formatDateUs,
  isDateDisabled,
  isInDateRange,
  monthGrid,
  normalizeDateRange,
  weekdayLabels,
} from "../src/shared/date.ts";
import {
  adjustTimeValue,
  formatTimeDisplay,
  formatTimeValue,
  parseTimeValue,
  setTimeSegment,
  toggleTimePeriod,
} from "../src/shared/time.ts";
import {
  hexToHsv,
  hsvToHex,
  normalizeHex,
  parseHex,
  readableTextColor,
  rgbToHex,
  withAlpha,
} from "../src/shared/color-utils.ts";

function reset() {
  __resetBridge();
  ops.length = 0;
  errors.length = 0;
  focusCalls.length = 0;
}

function created(type, pred = () => true) {
  return ops.find((o) => o.op === "createNode" && o.type === type && pred(o));
}

function event(node, name) {
  return ops.find((o) => o.op === "addEvent" && o.id === node.id && o.event === name);
}

function dispatchKey(node, key, mods = []) {
  const ev = event(node, "keydown");
  assert.ok(ev, "missing keydown handler on node " + JSON.stringify(node.props && node.props.label));
  return __dispatchEvent(ev.cbId, JSON.stringify({ type: "keydown", target: node.id, key, mods, repeat: false }));
}

function dispatchChange(node, value) {
  const ev = event(node, "change");
  assert.ok(ev, "missing change handler on node " + JSON.stringify(node.props && node.props.label));
  return __dispatchEvent(ev.cbId, JSON.stringify({ type: "change", target: node.id, value }));
}

function dispatchClick(node) {
  const ev = event(node, "click");
  assert.ok(ev, "missing click handler");
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "click", target: node.id }));
}

// ---------------------------------------------------------------------------
// Pure date utilities

{
  const grid = monthGrid(2026, 11, 0, true); // December 2026
  assert.equal(grid.length, 6);
  assert.equal(grid[0].length, 7);
  const dec1 = grid.flat().find((d) => d.value === "2026-12-01");
  assert.ok(dec1 && dec1.inMonth);
  assert.equal(daysInMonth(2024, 1), 29);
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.equal(addMonths("2024-01-31", 1), "2024-02-29");
  assert.deepEqual(dateParts("2026-12-30"), { year: 2026, month: 11, day: 30 });
  assert.deepEqual(weekdayLabels(0), ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]);
  assert.deepEqual(weekdayLabels(1), ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]);
  assert.equal(formatDateLong("2026-12-30"), "Wednesday, December 30, 2026");
  assert.equal(formatDateLabel("2026-12-30"), "December 30, 2026");
  assert.equal(formatDateUs("2026-12-30"), "12/30/2026");
  assert.ok(isDateDisabled("2026-12-10", { disabledDates: ["2026-12-10"] }));
  assert.ok(isDateDisabled("2026-12-01", { min: "2026-12-05" }));
  assert.ok(isDateDisabled("2026-12-20", { max: "2026-12-15" }));
  assert.ok(isDateDisabled("2026-12-11", { disabledDate: (v) => v.endsWith("-11") }));
  assert.ok(!isDateDisabled("2026-12-12", { min: "2026-12-05", max: "2026-12-15" }));
  const range = normalizeDateRange({ start: "2026-12-20", end: "2026-12-10" });
  assert.deepEqual(range, { start: "2026-12-10", end: "2026-12-20" });
  assert.ok(isInDateRange(range, "2026-12-15"));
  assert.ok(!isInDateRange(range, "2026-12-21"));
}

// ---------------------------------------------------------------------------
// Pure time utilities

{
  const p = parseTimeValue("09:05:30");
  assert.deepEqual(p, { hours: 9, minutes: 5, seconds: 30 });
  assert.equal(formatTimeValue(p, false), "09:05");
  assert.equal(formatTimeValue(p, true), "09:05:30");
  assert.equal(formatTimeDisplay(p, 12, false), "9:05 AM");
  assert.equal(formatTimeDisplay(parseTimeValue("13:15"), 12, false), "1:15 PM");
  assert.equal(adjustTimeValue("23:30", "hours", 1), "00:30");
  assert.equal(adjustTimeValue("09:55", "minutes", 1, 5), "09:00");
  assert.equal(adjustTimeValue("09:30", "seconds", 1, 1, true), "09:30:01");
  assert.equal(setTimeSegment("09:30", "hours", 23), "23:30");
  assert.equal(toggleTimePeriod("09:30"), "21:30");
}

// ---------------------------------------------------------------------------
// Pure color utilities

{
  assert.equal(normalizeHex("#abc"), "#aabbcc");
  assert.equal(normalizeHex("ff000080"), "#ff000080");
  assert.equal(normalizeHex("not-a-color"), null);
  const red = parseHex("#ff0000");
  assert.ok(red && red.r === 255 && red.g === 0 && red.b === 0 && red.a === 1);
  assert.equal(rgbToHex(0, 255, 0), "#00ff00");
  assert.equal(withAlpha("#ff0000", 0.5), "#ff000080");
  assert.equal(hsvToHex(120, 1, 1, 1), "#00ff00");
  const green = hexToHsv("#00ff00");
  assert.ok(green && Math.round(green.h) === 120 && green.s === 1 && green.v === 1);
  assert.equal(readableTextColor("#ffffff"), "#000000");
  assert.equal(readableTextColor("#000000"), "#ffffff");
}

// ---------------------------------------------------------------------------
// HeadlessCalendar: selected state, cursor navigation, roles/labels/checked
{
  reset();
  const value = signal("2026-12-15");
  let escaped = 0;
  function App() {
    return HeadlessCalendar({
      value,
      defaultMonth: "2026-12",
      onEscape: () => {
        escaped++;
      },
    });
  }
  __mountComponent(App);
  assert.equal(errors.length, 0);
  const day15 = created("Box", (o) => o.props.label === formatDateLabel("2026-12-15"));
  const day16 = created("Box", (o) => o.props.label === formatDateLabel("2026-12-16"));
  assert.ok(day15 && day16, "calendar day buttons mounted");
  assert.equal(day15.props.checked, true);
  assert.equal(day16.props.checked, false);
  assert.equal(day15.props.role, "button");
  assert.equal(day15.props.accessSelected, undefined, "days use checked, not accessSelected");
  const consumedRight = dispatchKey(day15, "right");
  assert.equal(consumedRight, true, "arrow key is consumed");
  assert.equal(focusCalls.length, 0, "arrow navigation moves the cursor without native focus");
  assert.equal(dispatchKey(day15, "x"), false, "unhandled key is not consumed");
  assert.equal(dispatchKey(day15, "escape"), true);
  assert.equal(escaped, 1);
  // Enter selects the calendar cursor (moved right to day 16).
  assert.equal(dispatchKey(day16, "enter"), true);
  __flushForTests();
  assert.equal(value.get(), "2026-12-16");
  assert.equal(errors.length, 0);
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.id === day16.id && o.key === "checked" && o.value === true),
    "selected day updates checked"
  );
}

// Calendar PageDown crosses to the next month and moves the cursor there.
{
  reset();
  const value = signal("2026-12-15");
  function App() {
    return HeadlessCalendar({ value, defaultMonth: "2026-12" });
  }
  __mountComponent(App);
  const day15 = created("Box", (o) => o.props.label === formatDateLabel("2026-12-15"));
  assert.ok(day15);
  assert.equal(dispatchKey(day15, "pagedown"), true);
  __flushForTests();
  const day15Next = created("Box", (o) => o.props.label === formatDateLabel("2027-01-15"));
  assert.ok(day15Next, "PageDown shows January 2027");
  assert.equal(focusCalls.length, 0, "PageDown moves the cursor without native focus");
  assert.equal(dispatchKey(day15Next, "enter"), true);
  __flushForTests();
  assert.equal(value.get(), "2027-01-15");
}

// Month nav buttons commit the moved cursor in non-browse mode.
{
  reset();
  const value = signal("2026-12-15");
  function App() {
    return HeadlessCalendar({ value, defaultMonth: "2026-12", browse: false });
  }
  __mountComponent(App);
  const next = created("ButtonBase", (o) => o.props.label === "Next month");
  assert.ok(next);
  dispatchClick(next);
  __flushForTests();
  assert.equal(value.get(), "2027-01-15", "Next month commits the new cursor date");
}

// Disabled dates are not selectable and min/max is enforced.
{
  reset();
  const value = signal("2026-12-05");
  function App() {
    return HeadlessCalendar({
      value,
      defaultMonth: "2026-12",
      min: "2026-12-05",
      max: "2026-12-20",
      disabledDates: ["2026-12-10"],
    });
  }
  __mountComponent(App);
  const day10 = created("Box", (o) => o.props.label === formatDateLabel("2026-12-10"));
  const day25 = created("Box", (o) => o.props.label === formatDateLabel("2026-12-25"));
  assert.ok(day10 && day25);
  assert.equal(day10.props.disabled, true);
  assert.equal(day25.props.disabled, true);
  assert.equal(dispatchKey(day10, "enter"), true);
  assert.equal(value.get(), "2026-12-05");
}

// ---------------------------------------------------------------------------
// HeadlessRangeCalendar: preview first pick, commit on second pick
{
  reset();
  const range = signal({ start: "", end: "" });
  function App() {
    return HeadlessRangeCalendar({
      value: range,
      defaultMonth: "2026-12",
    });
  }
  __mountComponent(App);
  const day20 = created("Box", (o) => o.props.label === formatDateLabel("2026-12-20"));
  const day10 = created("Box", (o) => o.props.label === formatDateLabel("2026-12-10"));
  assert.ok(day20 && day10);
  assert.equal(day20.props.role, "button");
  dispatchClick(day20);
  __flushForTests();
  assert.deepEqual(range.get(), { start: "", end: "" }, "first pick previews without syncing value");
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.id === day20.id && o.key === "checked" && o.value === true),
    "pending range start is marked checked"
  );
  dispatchClick(day10);
  __flushForTests();
  assert.deepEqual(range.get(), { start: "2026-12-10", end: "2026-12-20" });
  const day15 = created("Box", (o) => o.props.label === formatDateLabel("2026-12-15"));
  assert.ok(day15);
  assert.equal(day15.props.checked, false);
}

// ---------------------------------------------------------------------------
// HeadlessDatePicker / HeadlessDateRangePicker: trigger + popup open/close
{
  reset();
  const value = signal("2026-12-15");
  const open = signal(false);
  function App() {
    return HeadlessDatePicker({
      value,
      open,
      defaultMonth: "2026-12",
      placeholder: "Pick a day",
    });
  }
  __mountComponent(App);
  const pop = created("Overlay");
  assert.ok(pop, "date picker uses Overlay host");
  assert.equal(pop.props.open, false);
  assert.equal(pop.props.offset, 6);
  const trigger = created("ButtonBase", (o) => o.props.label === "Date picker");
  assert.ok(trigger, "trigger label");
  assert.equal(trigger.props.valueText, "12/15/2026", "trigger value summary uses M/D/YYYY");
  dispatchChange(pop, true);
  __flushForTests();
  assert.equal(open.get(), true);
  const day16 = created("Box", (o) => o.props.label === formatDateLabel("2026-12-16"));
  assert.ok(day16);
  assert.equal(day16.props.role, "button");
  dispatchClick(day16);
  __flushForTests();
  assert.equal(value.get(), "2026-12-16");
  assert.equal(open.get(), false, "selecting a date closes the picker");
}

{
  reset();
  const range = signal({ start: "", end: "" });
  const open = signal(false);
  function App() {
    return HeadlessDateRangePicker({
      value: range,
      open,
      defaultMonth: "2026-12",
      placeholder: "Pick a range",
    });
  }
  __mountComponent(App);
  const pop = created("Overlay");
  assert.ok(pop);
  const rangeTrigger = created("ButtonBase", (o) => o.props.label === "Date range picker");
  assert.ok(rangeTrigger);
  assert.equal(rangeTrigger.props.valueText, "Pick a range");
  dispatchChange(pop, true);
  __flushForTests();
  assert.equal(open.get(), true);
  const day10 = created("ButtonBase", (o) => o.props.label === "December 10, 2026");
  const day12 = created("ButtonBase", (o) => o.props.label === "December 12, 2026");
  assert.ok(day10 && day12, "range day buttons use full month labels");
  dispatchClick(day10);
  __flushForTests();
  assert.deepEqual(range.get(), { start: "", end: "" }, "first click only starts a preview");
  assert.equal(open.get(), true, "picker stays open while the range is pending");
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.id === day10.id && o.key === "checked" && o.value === true),
    "pending preview checks the anchor day"
  );
  const calRoot = created("Column", (o) => o.props.role === "group");
  assert.ok(calRoot, "range calendar root group");
  assert.equal(dispatchKey(calRoot, "escape"), true);
  __flushForTests();
  assert.equal(open.get(), true, "Escape cancels the pending anchor before dismissing");
  dispatchClick(day10);
  dispatchClick(day12);
  __flushForTests();
  assert.deepEqual(range.get(), { start: "2026-12-10", end: "2026-12-12" });
  assert.equal(open.get(), false, "picker closes when the range completes");
  dispatchChange(pop, true);
  __flushForTests();
  const clears = ops.filter(
    (o) => o.op === "createNode" && o.type === "ButtonBase" && o.props.label === "Clear"
  );
  const clear = clears[clears.length - 1];
  assert.ok(clear, "Clear footer action rendered");
  dispatchClick(clear);
  __flushForTests();
  assert.deepEqual(range.get(), { start: "", end: "" }, "Clear resets the range");
  assert.equal(open.get(), false, "Clear closes the picker");
}

// HeadlessDatePicker field wiring: error implies invalid; description is exposed.
{
  reset();
  __mountComponent(() =>
    HeadlessDatePicker({
      defaultValue: "2026-12-15",
      defaultMonth: "2026-12",
      error: "Choose a date.",
      description: "Pick one day.",
    })
  );
  const trigger = created("ButtonBase", (o) => o.props.label === "Date picker");
  assert.ok(trigger);
  assert.equal(trigger.props.invalid, true);
  assert.equal(trigger.props.error, "Choose a date.");
  assert.equal(trigger.props.description, "Pick one day.");
}

// UIArcDatePicker manual-anchor trigger click toggles the popup.
{
  reset();
  const open = signal(false);
  __mountComponent(() =>
    UIArcDatePicker({ defaultValue: "2026-12-15", defaultMonth: "2026-12", open })
  );
  const trigger = created("ButtonBase", (o) => o.props.label === "Date picker");
  assert.ok(trigger);
  dispatchClick(trigger);
  __flushForTests();
  assert.equal(open.get(), true, "trigger click opens the popup");
  dispatchClick(trigger);
  __flushForTests();
  assert.equal(open.get(), false, "trigger click closes the popup");
}

// ---------------------------------------------------------------------------
// HeadlessTimePicker: segment keyboard/ref focus, 12h format, seconds, Escape
{
  reset();
  const value = signal("09:30");
  const showSeconds = signal(true);
  const format = signal("12h");
  let escaped = 0;
  function App() {
    return HeadlessTimePicker({
      value,
      showSeconds,
      format,
      onEscape: () => {
        escaped++;
      },
    });
  }
  __mountComponent(App);
  assert.equal(errors.length, 0);
  const hours = created("Box", (o) => o.props.label === "hours" && o.props.role === "stepper");
  const minutes = created("Box", (o) => o.props.label === "minutes" && o.props.role === "stepper");
  const seconds = created("Box", (o) => o.props.label === "seconds" && o.props.role === "stepper");
  const period = created("Box", (o) => o.props.label === "AM/PM" && o.props.role === "stepper");
  assert.ok(hours && minutes && seconds && period, "time segments mounted as steppers");
  dispatchKey(hours, "up");
  __flushForTests();
  assert.equal(value.get(), "10:30:00");
  dispatchKey(hours, "right");
  assert.ok(focusCalls.some((c) => c.id === minutes.id), "right arrow moves focus to minutes");
  dispatchKey(minutes, "enter");
  __flushForTests();
  assert.equal(value.get(), "10:31:00");
  dispatchKey(hours, "pagedown");
  __flushForTests();
  assert.equal(value.get(), "05:31:00");
  dispatchKey(hours, "home");
  __flushForTests();
  assert.equal(value.get(), "00:31:00");
  dispatchKey(period, "enter");
  __flushForTests();
  assert.equal(value.get(), "12:31:00");
  dispatchKey(period, "a");
  __flushForTests();
  assert.equal(value.get(), "00:31:00", "typing A selects the AM half");
  dispatchKey(hours, "9");
  __flushForTests();
  assert.equal(value.get(), "09:31:00", "typing a digit sets the hours segment");
  assert.equal(dispatchKey(hours, "escape"), true);
  assert.equal(escaped, 1);
}

// ---------------------------------------------------------------------------
// HeadlessColorPicker: HSV sliders, alpha, hex, RGB and swatches
{
  reset();
  const value = signal("#ff0000");
  function App() {
    return HeadlessColorPicker({ value, showAlpha: true });
  }
  __mountComponent(App);
  assert.equal(errors.length, 0);
  const hue = created("Slider", (o) => o.props.label === "Hue");
  const alpha = created("Slider", (o) => o.props.label === "Alpha");
  assert.ok(hue && alpha, "HSV + alpha sliders mounted");
  dispatchChange(hue, 120);
  __flushForTests();
  assert.equal(value.get(), "#00ff00");
  dispatchChange(alpha, 50);
  __flushForTests();
  assert.equal(value.get(), "#00ff0080");
  const hex = created("Input", (o) => o.props.label === "Hex");
  assert.ok(hex);
  dispatchChange(hex, "#0000ff");
  __flushForTests();
  assert.equal(value.get(), "#0000ff");
  const redInput = created("Input", (o) => o.props.label === "Red");
  assert.ok(redInput);
  dispatchChange(redInput, "255");
  __flushForTests();
  assert.equal(value.get(), "#ff00ff");
  const swatch = created("ButtonBase", (o) => o.props.label === "Swatch #22c55e");
  assert.ok(swatch, "default swatch grid rendered");
  dispatchClick(swatch);
  __flushForTests();
  assert.equal(value.get(), "#22c55e");
}

// ---------------------------------------------------------------------------
// HeadlessColorWell: swatch trigger opens picker popup
{
  reset();
  const value = signal("#ff0000");
  const open = signal(false);
  function App() {
    return HeadlessColorWell({ value, open });
  }
  __mountComponent(App);
  const pop = created("Overlay");
  assert.ok(pop);
  const wellTrigger = created("ButtonBase", (o) => o.props.label === "Color well");
  assert.ok(wellTrigger);
  assert.equal(wellTrigger.props.valueText, "#ff0000");
  dispatchChange(pop, true);
  __flushForTests();
  assert.equal(open.get(), true);
  assert.ok(created("Input", (o) => o.props.label === "Hex"), "color picker mounted in popup");
  const swatch = created("ButtonBase", (o) => o.props.label === "Swatch #3b82f6");
  assert.ok(swatch);
  dispatchClick(swatch);
  __flushForTests();
  assert.equal(value.get(), "#3b82f6");
}

// ---------------------------------------------------------------------------
// UIArc skins mount with valid token styles and expose both namespaces
{
  reset();
  __mountComponent(() =>
    UIArcCalendar({
      defaultValue: "2026-12-15",
      defaultMonth: "2026-12",
    })
  );
  assert.equal(errors.length, 0);
  const uiDay = created("Draw", (o) => o.props.label === formatDateLabel("2026-12-15"));
  assert.ok(uiDay, "UIArc day disc renders as Draw");
  const layers = uiDay.props.layers;
  assert.ok(Array.isArray(layers) && layers.length === 3, "band + disc + today dot layers");
  assert.equal(layers[1].shape, "circle");
  assert.equal(layers[1].r, 0.5, "36px circular disc");

  reset();
  __mountComponent(() => UIArcRangeCalendar({ defaultMonth: "2026-12" }));
  assert.equal(errors.length, 0);

  reset();
  __mountComponent(() => UIArcDatePicker({ defaultValue: "2026-12-15", defaultMonth: "2026-12" }));
  assert.equal(errors.length, 0);
  assert.ok(created("Overlay"));

  reset();
  __mountComponent(() => UIArcDateRangePicker({ defaultMonth: "2026-12" }));
  assert.equal(errors.length, 0);

  reset();
  __mountComponent(() => UIArcTimePicker({ defaultValue: "09:30", showSeconds: true }));
  assert.equal(errors.length, 0);

  reset();
  __mountComponent(() => UIArcColorPicker({ defaultValue: "#22c55e" }));
  assert.equal(errors.length, 0);
  const sat = created("Draw", (o) => o.props.label === "Saturation");
  assert.ok(sat, "SV area is a Draw slider");
  assert.ok(created("ButtonBase", (o) => o.props.label === "Green"), "reference swatch names");

  reset();
  __mountComponent(() => UIArcColorWell({ defaultValue: "#22c55e" }));
  assert.equal(errors.length, 0);
  assert.ok(created("Overlay"));
}

// ---------------------------------------------------------------------------
// Reference keyboard/overlay behavior: DatePicker browse + commit, range
// hover preview + draft Escape, and color-well role/value semantics.
{
  reset();
  const value = signal("2026-12-15");
  const open = signal(false);
  function App() {
    return UIArcDatePicker({
      value,
      open,
      label: "Due",
      defaultMonth: "2026-12",
    });
  }
  __mountComponent(App);
  const trigger = created("ButtonBase", (o) => o.props.label === "Due");
  assert.ok(trigger, "trigger named by label");
  assert.equal(trigger.props.valueText, "12/15/2026");
  assert.equal(dispatchKey(trigger, "down"), true);
  __flushForTests();
  assert.equal(open.get(), true, "ArrowDown opens the overlay");
  assert.equal(dispatchKey(trigger, "right"), true);
  assert.equal(value.get(), "2026-12-15", "browse arrow does not commit");
  assert.equal(dispatchKey(trigger, "enter"), true);
  __flushForTests();
  assert.equal(value.get(), "2026-12-16", "Enter commits focused day");
  assert.equal(open.get(), false, "commit closes the overlay");
}

{
  reset();
  const range = signal({ start: "", end: "" });
  let escaped = 0;
  function App() {
    return HeadlessRangeCalendar({
      value: range,
      defaultMonth: "2026-12",
      onEscape: () => {
        escaped++;
      },
    });
  }
  __mountComponent(App);
  const day20 = created("Box", (o) => o.props.label === formatDateLabel("2026-12-20"));
  const day10 = created("Box", (o) => o.props.label === formatDateLabel("2026-12-10"));
  assert.ok(day20 && day10);
  dispatchClick(day20);
  __flushForTests();
  assert.deepEqual(range.get(), { start: "", end: "" }, "pending draft is internal");
  // Escape while a range draft is pending abandons the draft, not the host.
  assert.equal(dispatchKey(day20, "escape"), true);
  __flushForTests();
  assert.equal(escaped, 0, "draft Escape does not call onEscape");
  assert.deepEqual(range.get(), { start: "", end: "" }, "draft reverted");
  assert.equal(dispatchKey(day20, "escape"), true);
  assert.equal(escaped, 1, "second Escape reaches onEscape");
}

{
  reset();
  const color = signal("#22c55e");
  __mountComponent(() => UIArcColorWell({ value: color, label: "Preview" }));
  const trigger = created("Row", (o) => o.props.role === "colorwell");
  assert.ok(trigger, "color well trigger");
  assert.equal(trigger.props.label, "Preview");
  assert.equal(trigger.props.valueText, "#22c55e");
}
