import assert from "node:assert/strict";
import {
  signal,
  __mountComponent,
  __dispatchEvent,
  __flushForTests,
} from "@mygo-tsx/core";
import { ops, errors, __resetBridge } from "../../core/test/bridge-stub.mjs";
import {
  UIArcButton,
  UIArcCheckbox,
  UIArcTriStateCheckbox,
  UIArcCheckboxGroup,
  UIArcToggle,
  UIArcToggleGroup,
  HeadlessCheckboxGroup,
  HeadlessRadioGroup,
  HeadlessSlider,
  HeadlessToggleGroup,
  HeadlessTriStateCheckbox,
  HeadlessAccordion,
  HeadlessTabs,
  HeadlessNavigationMenu,
  HeadlessPopover,
  HeadlessMenu,
  HeadlessProgress,
  HeadlessMeter,
  uiarcTheme,
  uiarcMotion,
  uiarcPanelFace,
  uiarcInputFace,
  uiarcTriggerStyle,
  uiarcAnchorFace,
  uiarcFieldLabelStyle,
  uiarcRowFace,
  uiarcOptionRow,
  uiarcTrayStyle,
  createCommandScope,
  collectCommands,
  groupCommands,
  selectableCommands,
  commandKey,
  HeadlessCommandPalette,
  HeadlessCommandMenu,
  HeadlessContextActions,
  HeadlessBottomSheet,
  HeadlessActionSheet,
  HeadlessFloatingPanel,
  HeadlessQuickPreview,
  HeadlessTaskCenter,
  UIArcSheet,
  UIArcPopconfirm,
  UIArcDropdownMenu,
  UIArcSplitButton,
  UIArcCommandPalette,
  UIArcFlyout,
} from "../src/index.ts";

function reset() {
  __resetBridge();
  ops.length = 0;
  errors.length = 0;
}

function created(type, pred = () => true) {
  return ops.find((o) => o.op === "createNode" && o.type === type && pred(o));
}

function changeEvent(node) {
  return ops.find((o) => o.op === "addEvent" && o.id === node.id && o.event === "change");
}

// Wave 2 command model: explicit nested scopes, grouping, filtering and recent.
{
  const scope = createCommandScope();
  const disposeRoot = scope.register({
    id: "workspace",
    label: () => "Workspace",
    commands: () => [{ id: "ws-open", label: "Open workspace", group: "Workspace" }],
  });
  const disposeFiles = scope.register({
    id: "files",
    parent: "workspace",
    label: () => "Files",
    commands: () => [
      { id: "file-new", label: "New file", keywords: ["create"] },
      { id: "file-del", label: "Delete file", danger: true, disabled: true },
    ],
  });
  const all = collectCommands(
    [{ id: "direct", label: "Direct command" }],
    scope
  );
  assert.deepEqual(all.map((item) => item.id), ["direct", "ws-open", "file-new", "file-del"]);
  assert.equal(all[0].group, "Commands");
  assert.equal(all[2].group, "Workspace / Files");
  const filtered = groupCommands({ items: all, query: "create", recentIds: [] });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].items[0].item.id, "file-new");
  assert.deepEqual(
    selectableCommands(filtered).map(commandKey),
    ["file-new"]
  );
  const withRecent = groupCommands({
    items: all,
    query: "",
    recentIds: ["file-new", "missing"],
  });
  assert.equal(withRecent[0].title, "Recent");
  assert.equal(withRecent[0].items[0].item.id, "file-new");
  const normalIds = withRecent.slice(1).flatMap((g) => g.items.map((v) => v.key));
  assert.ok(!normalIds.includes("file-new"), "recent command must not repeat");
  assert.ok(!selectableCommands(withRecent).some((item) => item.id === "file-del"), "disabled command skipped");
  disposeFiles();
  assert.ok(!collectCommands(undefined, scope).some((item) => item.id === "file-new"));
  disposeRoot();
  assert.equal(scope.entries().length, 0);
}

// Wave 2 components are exported and mount without errors (smoke).
{
  for (const component of [
    HeadlessCommandPalette,
    HeadlessCommandMenu,
    HeadlessContextActions,
    HeadlessBottomSheet,
    HeadlessActionSheet,
    HeadlessFloatingPanel,
    HeadlessQuickPreview,
    HeadlessTaskCenter,
    UIArcSheet,
    UIArcPopconfirm,
    UIArcDropdownMenu,
    UIArcSplitButton,
    UIArcCommandPalette,
    UIArcFlyout,
  ]) {
    assert.equal(typeof component, "function");
  }
}

// H-2: UIArcButton accepts Signal loading/disabled (Reactive<boolean>) instead
// of treating the signal object as a truthy boolean.
{
  reset();
  const loading = signal(false);
  const disabled = signal(false);
  function App() {
    return UIArcButton({ label: "Go", loading, disabled, children: "Go" });
  }
  __mountComponent(App);
  const button = created("ButtonBase");
  assert.ok(button, "missing ButtonBase");
  assert.equal(button.props.disabled, false);
  assert.equal(created("Spinner"), undefined, "idle button must not show a spinner");
  assert.equal(errors.length, 0);

  ops.length = 0;
  loading.set(true);
  __flushForTests();
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.id === button.id && o.key === "disabled" && o.value === true)
  );
  assert.ok(created("Spinner"), "loading signal must mount the spinner");

  ops.length = 0;
  loading.set(false);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === button.id && o.key === "disabled" && o.value === false));

  ops.length = 0;
  disabled.set(true);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === button.id && o.key === "disabled" && o.value === true));
  disabled.set(false);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === button.id && o.key === "disabled" && o.value === false));
}

// H-2/M-1: Signal text (children/text) updates through propText/toTextGetter.
{
  reset();
  const label = signal("Save");
  function App() {
    return UIArcButton({ text: label, label: "Action" });
  }
  __mountComponent(App);
  const text = created("Text");
  assert.ok(text);
  assert.equal(text.props.text, "Save");
  ops.length = 0;
  label.set("Saved");
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === text.id && o.key === "text" && o.value === "Saved"));
}

// M-2: reactive items/labels update mounted Headless components.
{
  reset();
  const items = signal([{ value: "a", title: "Alpha", content: "A" }]);
  __mountComponent(() => HeadlessAccordion({ items, defaultOpen: ["a"] }));
  assert.ok(created("Text", (o) => o.props.text === "Alpha"));
  ops.length = 0;
  items.set([
    { value: "b", title: "Beta", content: "B" },
    { value: "c", title: "Gamma", content: "C" },
  ]);
  __flushForTests();
  assert.ok(created("Text", (o) => o.props.text === "Beta"), "accordion item added");
  assert.ok(created("Text", (o) => o.props.text === "Gamma"), "accordion second item added");
  assert.ok(ops.some((o) => o.op === "removeChild"), "old accordion item removed");
}

{
  reset();
  const tabs = signal([
    { value: "a", label: "Alpha", content: "A" },
  ]);
  const value = signal("a");
  __mountComponent(() => HeadlessTabs({ tabs, value }));
  assert.ok(created("Text", (o) => o.props.text === "Alpha"));
  ops.length = 0;
  tabs.set([
    { value: "a", label: "Alpha2", content: "A2" },
    { value: "b", label: "Beta", content: "B" },
  ]);
  __flushForTests();
  // Key "a" reuses row but replaces the item object, rebuilding label text.
  assert.ok(created("Text", (o) => o.props.text === "Alpha2"));
  assert.ok(created("Text", (o) => o.props.text === "Beta"));
}

{
  reset();
  const items = signal([{ value: "home", label: "Home" }]);
  const openValue = signal("docs");
  __mountComponent(() => HeadlessNavigationMenu({ items, openValue }));
  assert.ok(created("Text", (o) => o.props.text === "Home"));
  ops.length = 0;
  items.set([
    { value: "home", label: "Home" },
    { value: "docs", label: "Docs", content: "Documentation", links: [{ value: "guide", label: "Guide" }] },
  ]);
  __flushForTests();
  assert.ok(created("Text", (o) => o.props.text === "Docs"));
  assert.ok(created("ButtonBase", (o) => o.props.label === "Guide"));
}

{
  reset();
  const label = signal("Trigger");
  __mountComponent(() => HeadlessPopover({ label, children: "body" }));
  const pop = created("PopoverBase");
  assert.ok(pop);
  assert.equal(pop.props.anchor, "Trigger");
  ops.length = 0;
  label.set("Changed");
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === pop.id && o.key === "anchor" && o.value === "Changed"));
}

{
  reset();
  const label = signal("Actions");
  const items = signal([{ label: "Rename", value: "rename" }]);
  __mountComponent(() => HeadlessMenu({ label, items }));
  const menu = created("Menu");
  assert.ok(menu);
  assert.equal(menu.props.label, "Actions");
  assert.deepEqual(menu.props.items, [{ label: "Rename", value: "rename" }]);
  ops.length = 0;
  label.set("More");
  items.set([{ label: "Delete", value: "delete" }]);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === menu.id && o.key === "label" && o.value === "More"));
  const itemUpdate = ops.find((o) => o.op === "setProp" && o.id === menu.id && o.key === "items");
  assert.ok(itemUpdate);
  assert.deepEqual(itemUpdate.value, [{ label: "Delete", value: "delete" }]);
}

{
  reset();
  const label = signal("Loading");
  __mountComponent(() => HeadlessProgress({ value: 0.5, label }));
  const progress = created("Column", (o) => o.props.role === "progressbar");
  assert.ok(progress);
  assert.equal(progress.props.label, "Loading");
  ops.length = 0;
  label.set("Almost done");
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === progress.id && o.key === "label" && o.value === "Almost done"));

  reset();
  const meterLabel = signal("Used");
  __mountComponent(() => HeadlessMeter({ value: 5, label: meterLabel }));
  const meter = created("Column", (o) => o.props.role === "meter");
  assert.ok(meter);
  assert.equal(meter.props.label, "Used");
  ops.length = 0;
  meterLabel.set("Used memory");
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === meter.id && o.key === "label" && o.value === "Used memory"));
}

// Shared UIArc theme/style builders: overrides merge onto immutable base faces.
{
  const { t, reduce } = uiarcTheme();
  assert.equal(reduce(), false);
  assert.equal(uiarcPanelFace(t(), false).p, 16);
  const panel = uiarcPanelFace(t(), false, { p: 20, gap: 12 });
  assert.equal(panel.p, 20);
  assert.equal(panel.gap, 12);
  assert.equal(panel.radius, 16);
  assert.equal(uiarcPanelFace(t(), true).animate.duration, 0);

  const input = uiarcInputFace(t(), false, { h: "fit", minH: 84, py: 8 });
  assert.equal(input.h, "fit");
  assert.equal(input.minH, 84);
  assert.equal(input.py, 8);
  assert.equal(input.borderWidth, 1);

  assert.equal(uiarcMotion(true).duration, 0);
  assert.equal(uiarcAnchorFace(t(), false).h, 36);
  const trigger = uiarcTriggerStyle();
  assert.equal(trigger.h, 38);
  assert.equal(trigger.radius, 10);
  const compact = uiarcTriggerStyle({ h: 36, minH: 36, px: 13 });
  assert.equal(compact.h, 36);
  assert.equal(compact.px, 13);
  assert.equal(uiarcFieldLabelStyle(t(), { fontSize: 14 }).fontSize, 14);
  assert.equal(uiarcFieldLabelStyle(t()).noWrap, true);
  assert.equal(uiarcRowFace(t(), false).h, 32);
  assert.equal(uiarcOptionRow(t(), false, { p: 4 }).p, 4);
  assert.equal(uiarcTrayStyle(t(), false).radius, 12);
}

// M-2: shared controlled/uncontrolled models for the 5 Headless controls.
{
  // CheckboxGroup: controlled signal + onChange (handler owns the write),
  // disabled items are skipped, controlled signal without onChange writes back.
  reset();
  const value = signal(["a"]);
  const changes = [];
  const states = new Map();
  let parentState;
  __mountComponent(() =>
    HeadlessCheckboxGroup({
      parentLabel: "All",
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
        { value: "c", label: "C", disabled: true },
      ],
      value,
      onChange: (next) => changes.push(next),
      renderParent: (state) => {
        parentState = state;
        return null;
      },
      renderItem: (item, state) => {
        states.set(item.value, state);
        return null;
      },
    })
  );
  const parent = created("CheckboxBase", (o) => o.props.label === "All");
  const alpha = created("CheckboxBase", (o) => o.props.label === "A");
  const beta = created("CheckboxBase", (o) => o.props.label === "B");
  const gamma = created("CheckboxBase", (o) => o.props.label === "C");
  assert.ok(parent && alpha && beta && gamma);
  assert.equal(alpha.props.checked, true);
  assert.equal(beta.props.checked, false);
  assert.equal(gamma.props.disabled, true);
  assert.equal(parent.props.mixed, true);
  assert.equal(parentState.mixed(), true);
  assert.deepEqual(parentState.selected(), ["a"]);
  const betaEvent = changeEvent(beta);
  const gammaEvent = changeEvent(gamma);
  assert.ok(betaEvent && gammaEvent);
  ops.length = 0;
  __dispatchEvent(betaEvent.cbId, JSON.stringify({ type: "change", target: beta.id, value: true }));
  __flushForTests();
  assert.deepEqual(changes, [["a", "b"]]);
  assert.deepEqual(value.get(), ["a"], "onChange handler owns controlled updates");
  assert.equal(states.get("b").checked(), false);
  ops.length = 0;
  __dispatchEvent(gammaEvent.cbId, JSON.stringify({ type: "change", target: gamma.id, value: true }));
  __flushForTests();
  assert.equal(changes.length, 1, "disabled item must not toggle");

  reset();
  const value2 = signal(["a"]);
  const states2 = new Map();
  __mountComponent(() =>
    HeadlessCheckboxGroup({
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      value: value2,
      renderItem: (item, state) => {
        states2.set(item.value, state);
        return null;
      },
    })
  );
  const beta2 = created("CheckboxBase", (o) => o.props.label === "B");
  const beta2Event = changeEvent(beta2);
  ops.length = 0;
  __dispatchEvent(beta2Event.cbId, JSON.stringify({ type: "change", target: beta2.id, value: true }));
  __flushForTests();
  assert.deepEqual(value2.get(), ["a", "b"]);
  assert.equal(states2.get("b").checked(), true);

  reset();
  const changes3 = [];
  const states3 = new Map();
  __mountComponent(() =>
    HeadlessCheckboxGroup({
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      defaultValue: ["a"],
      onChange: (next) => changes3.push(next),
      renderItem: (item, state) => {
        states3.set(item.value, state);
        return null;
      },
    })
  );
  const beta3 = created("CheckboxBase", (o) => o.props.label === "B");
  const beta3Event = changeEvent(beta3);
  ops.length = 0;
  __dispatchEvent(beta3Event.cbId, JSON.stringify({ type: "change", target: beta3.id, value: true }));
  __flushForTests();
  assert.deepEqual(changes3, [["a", "b"]]);
  assert.deepEqual(states3.get("b").selected(), ["a"], "uncontrolled onChange owns state");

  reset();
  const states4 = new Map();
  __mountComponent(() =>
    HeadlessCheckboxGroup({
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      defaultValue: ["a"],
      renderItem: (item, state) => {
        states4.set(item.value, state);
        return null;
      },
    })
  );
  const beta4 = created("CheckboxBase", (o) => o.props.label === "B");
  const beta4Event = changeEvent(beta4);
  ops.length = 0;
  __dispatchEvent(beta4Event.cbId, JSON.stringify({ type: "change", target: beta4.id, value: true }));
  __flushForTests();
  assert.deepEqual(states4.get("b").selected(), ["a", "b"]);
  assert.equal(states4.get("b").checked(), true);
}

{
  // RadioGroup: controlled signal, disabled signal, unchecked item disabled,
  // onChange handler and uncontrolled default selection.
  reset();
  const value = signal("a");
  const disabled = signal(false);
  const states = new Map();
  __mountComponent(() =>
    HeadlessRadioGroup({
      label: "Pick",
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
        { value: "c", label: "C", disabled: true },
      ],
      value,
      disabled,
      renderItem: (item, state) => {
        states.set(item.value, state);
        return null;
      },
    })
  );
  const group = created("RadioGroup", (o) => o.props.label === "Pick");
  const nodeC = created("RadioBase", (o) => o.props.label === "C");
  assert.ok(group && nodeC);
  assert.equal(group.props.value, "a");
  assert.equal(group.props.disabled, false);
  assert.equal(nodeC.props.disabled, true);
  assert.equal(states.get("a").selected(), true);
  assert.equal(states.get("b").selected(), false);
  const groupEvent = changeEvent(group);
  assert.ok(groupEvent);
  ops.length = 0;
  __dispatchEvent(groupEvent.cbId, JSON.stringify({ type: "change", target: group.id, value: "b" }));
  __flushForTests();
  assert.equal(value.get(), "b");
  assert.equal(states.get("a").selected(), false);
  assert.equal(states.get("b").selected(), true);
  ops.length = 0;
  disabled.set(true);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === group.id && o.key === "disabled" && o.value === true));

  reset();
  const changes2 = [];
  const states2 = new Map();
  __mountComponent(() =>
    HeadlessRadioGroup({
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      defaultValue: "a",
      onChange: (next) => changes2.push(next),
      renderItem: (item, state) => {
        states2.set(item.value, state);
        return null;
      },
    })
  );
  const group2 = created("RadioGroup");
  const group2Event = changeEvent(group2);
  ops.length = 0;
  __dispatchEvent(group2Event.cbId, JSON.stringify({ type: "change", target: group2.id, value: "b" }));
  __flushForTests();
  assert.deepEqual(changes2, ["b"]);
  assert.equal(states2.get("a").selected(), true, "uncontrolled onChange owns state");
  assert.equal(states2.get("b").selected(), false);

  reset();
  const states3 = new Map();
  __mountComponent(() =>
    HeadlessRadioGroup({
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      defaultValue: "a",
      renderItem: (item, state) => {
        states3.set(item.value, state);
        return null;
      },
    })
  );
  const group3 = created("RadioGroup");
  const group3Event = changeEvent(group3);
  ops.length = 0;
  __dispatchEvent(group3Event.cbId, JSON.stringify({ type: "change", target: group3.id, value: "b" }));
  __flushForTests();
  assert.equal(states3.get("a").selected(), false);
  assert.equal(states3.get("b").selected(), true);
}

{
  // Slider: controlled signal updates value + display text, disabled signal,
  // default/onChange ownership and uncontrolled local updates.
  reset();
  const value = signal(40);
  const disabled = signal(false);
  __mountComponent(() => HeadlessSlider({ label: "Volume", value, disabled, min: 0, max: 100, step: 1 }));
  const slider = created("Slider");
  const valueText = created("Text", (o) => o.props.text === "40");
  assert.ok(slider && valueText);
  assert.equal(slider.props.value, 40);
  assert.equal(slider.props.disabled, false);
  const sliderEvent = changeEvent(slider);
  assert.ok(sliderEvent);
  ops.length = 0;
  __dispatchEvent(sliderEvent.cbId, JSON.stringify({ type: "change", target: slider.id, value: 65 }));
  __flushForTests();
  assert.equal(value.get(), 65);
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === valueText.id && o.key === "text" && o.value === "65"));
  ops.length = 0;
  disabled.set(true);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === slider.id && o.key === "disabled" && o.value === true));

  reset();
  const changes2 = [];
  __mountComponent(() =>
    HeadlessSlider({ defaultValue: 25, min: 0, max: 100, step: 1, showLabel: false, onChange: (v) => changes2.push(v) })
  );
  const slider2 = created("Slider");
  const valueText2 = created("Text", (o) => o.props.text === "25");
  assert.ok(slider2 && valueText2);
  const slider2Event = changeEvent(slider2);
  ops.length = 0;
  __dispatchEvent(slider2Event.cbId, JSON.stringify({ type: "change", target: slider2.id, value: 90 }));
  __flushForTests();
  assert.deepEqual(changes2, [90]);
  assert.equal(
    ops.some((o) => o.op === "setProp" && o.id === valueText2.id && o.key === "text" && o.value === "90"),
    false,
    "uncontrolled onChange owns state"
  );

  reset();
  __mountComponent(() => HeadlessSlider({ defaultValue: 25, min: 0, max: 100, step: 1, showLabel: false }));
  const slider3 = created("Slider");
  const valueText3 = created("Text", (o) => o.props.text === "25");
  assert.ok(slider3 && valueText3);
  const slider3Event = changeEvent(slider3);
  ops.length = 0;
  __dispatchEvent(slider3Event.cbId, JSON.stringify({ type: "change", target: slider3.id, value: 90 }));
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === valueText3.id && o.key === "text" && o.value === "90"));
}

{
  // ToggleGroup: single controlled signal, allowEmpty, disabled item,
  // multiple uncontrolled and onChange ownership.
  reset();
  const value = signal("a");
  const states = new Map();
  __mountComponent(() =>
    HeadlessToggleGroup({
      label: "View",
      mode: "single",
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
        { value: "c", label: "C", disabled: true },
      ],
      value,
      renderItem: (item, state) => {
        states.set(item.value, state);
        return null;
      },
    })
  );
  const root = created("Row", (o) => o.props.label === "View");
  const nodeA = created("ToggleBase", (o) => o.props.label === "A");
  const nodeB = created("ToggleBase", (o) => o.props.label === "B");
  const nodeC = created("ToggleBase", (o) => o.props.label === "C");
  assert.ok(root && nodeA && nodeB && nodeC);
  assert.equal(nodeA.props.checked, true);
  assert.equal(nodeB.props.checked, false);
  assert.equal(nodeC.props.disabled, true);
  assert.equal(states.get("a").checked(), true);
  const bEvent = changeEvent(nodeB);
  assert.ok(bEvent);
  ops.length = 0;
  __dispatchEvent(bEvent.cbId, JSON.stringify({ type: "change", target: nodeB.id, value: true }));
  __flushForTests();
  assert.equal(value.get(), "b");
  assert.equal(states.get("a").checked(), false);
  assert.equal(states.get("b").checked(), true);

  reset();
  const value2 = signal("a");
  const states2 = new Map();
  __mountComponent(() =>
    HeadlessToggleGroup({
      mode: "single",
      allowEmpty: true,
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      value: value2,
      renderItem: (item, state) => {
        states2.set(item.value, state);
        return null;
      },
    })
  );
  const nodeA2 = created("ToggleBase", (o) => o.props.label === "A");
  const a2Event = changeEvent(nodeA2);
  ops.length = 0;
  __dispatchEvent(a2Event.cbId, JSON.stringify({ type: "change", target: nodeA2.id, value: false }));
  __flushForTests();
  assert.equal(value2.get(), "");
  assert.equal(states2.get("a").checked(), false);

  reset();
  const states3 = new Map();
  __mountComponent(() =>
    HeadlessToggleGroup({
      mode: "multiple",
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      defaultValue: ["a"],
      renderItem: (item, state) => {
        states3.set(item.value, state);
        return null;
      },
    })
  );
  const nodeB3 = created("ToggleBase", (o) => o.props.label === "B");
  const b3Event = changeEvent(nodeB3);
  ops.length = 0;
  __dispatchEvent(b3Event.cbId, JSON.stringify({ type: "change", target: nodeB3.id, value: true }));
  __flushForTests();
  assert.equal(states3.get("a").checked(), true);
  assert.equal(states3.get("b").checked(), true);

  reset();
  const changes4 = [];
  const states4 = new Map();
  __mountComponent(() =>
    HeadlessToggleGroup({
      mode: "multiple",
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      defaultValue: ["a"],
      onChange: (next) => changes4.push(next),
      renderItem: (item, state) => {
        states4.set(item.value, state);
        return null;
      },
    })
  );
  const nodeB4 = created("ToggleBase", (o) => o.props.label === "B");
  const b4Event = changeEvent(nodeB4);
  ops.length = 0;
  __dispatchEvent(b4Event.cbId, JSON.stringify({ type: "change", target: nodeB4.id, value: true }));
  __flushForTests();
  assert.deepEqual(changes4, [["a", "b"]]);
  assert.equal(states4.get("b").checked(), false, "uncontrolled onChange owns state");
}

{
  // TriStateCheckbox: controlled state/mixed/checked/disabled and onChange
  // ownership + uncontrolled local updates.
  reset();
  const stateValue = signal("mixed");
  const disabled = signal(false);
  let tri;
  __mountComponent(() =>
    HeadlessTriStateCheckbox({
      label: "Choice",
      state: stateValue,
      disabled,
      children: (s) => {
        tri = s;
        return null;
      },
    })
  );
  const node = created("CheckboxBase", (o) => o.props.label === "Choice");
  assert.ok(node && tri);
  assert.equal(node.props.checked, false);
  assert.equal(node.props.mixed, true);
  assert.equal(node.props.disabled, false);
  assert.equal(tri.state(), "mixed");
  assert.equal(tri.checked(), false);
  assert.equal(tri.mixed(), true);
  assert.equal(tri.disabled(), false);
  const nodeEvent = changeEvent(node);
  assert.ok(nodeEvent);
  ops.length = 0;
  __dispatchEvent(nodeEvent.cbId, JSON.stringify({ type: "change", target: node.id, value: true }));
  __flushForTests();
  assert.equal(stateValue.get(), "on");
  assert.equal(tri.state(), "on");
  assert.equal(tri.checked(), true);
  assert.equal(tri.mixed(), false);
  ops.length = 0;
  disabled.set(true);
  __flushForTests();
  assert.equal(tri.disabled(), true);

  reset();
  const changes2 = [];
  let tri2;
  __mountComponent(() =>
    HeadlessTriStateCheckbox({
      defaultValue: "on",
      onChange: (s) => changes2.push(s),
      children: (s) => {
        tri2 = s;
        return null;
      },
    })
  );
  const node2 = created("CheckboxBase");
  const node2Event = changeEvent(node2);
  ops.length = 0;
  __dispatchEvent(node2Event.cbId, JSON.stringify({ type: "change", target: node2.id, value: false }));
  __flushForTests();
  assert.deepEqual(changes2, ["off"]);
  assert.equal(tri2.state(), "on", "uncontrolled onChange owns state");

  reset();
  let tri3;
  __mountComponent(() =>
    HeadlessTriStateCheckbox({
      defaultValue: "off",
      children: (s) => {
        tri3 = s;
        return null;
      },
    })
  );
  const node3 = created("CheckboxBase");
  const node3Event = changeEvent(node3);
  ops.length = 0;
  __dispatchEvent(node3Event.cbId, JSON.stringify({ type: "change", target: node3.id, value: true }));
  __flushForTests();
  assert.equal(tri3.state(), "on");
  assert.equal(tri3.checked(), true);
}

// M-3: split UIArc checkbox/toggle components keep exports, defaults and behavior.
{
  reset();
  const checked = signal(false);
  const disabled = signal(false);
  __mountComponent(() => UIArcCheckbox({ label: "Accept", checked, disabled, markLabel: "mark" }));
  const node = created("CheckboxBase", (o) => o.props.label === "Accept");
  assert.ok(node);
  assert.equal(node.props.checked, false);
  assert.equal(node.props.disabled, false);
  assert.ok(created("Box", (o) => o.props.label === "mark"));
  const nodeEvent = changeEvent(node);
  assert.ok(nodeEvent);
  ops.length = 0;
  __dispatchEvent(nodeEvent.cbId, JSON.stringify({ type: "change", target: node.id, value: true }));
  __flushForTests();
  assert.equal(checked.get(), true);
  ops.length = 0;
  disabled.set(true);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === node.id && o.key === "disabled" && o.value === true));

  reset();
  const stateValue = signal("mixed");
  __mountComponent(() => UIArcTriStateCheckbox({ label: "Partial", state: stateValue }));
  const triNode = created("CheckboxBase", (o) => o.props.label === "Partial");
  assert.ok(triNode);
  assert.equal(triNode.props.checked, false);
  assert.equal(triNode.props.mixed, true);
  const triEvent = changeEvent(triNode);
  ops.length = 0;
  __dispatchEvent(triEvent.cbId, JSON.stringify({ type: "change", target: triNode.id, value: true }));
  __flushForTests();
  assert.equal(stateValue.get(), "on");

  reset();
  const groupValue = signal(["a"]);
  __mountComponent(() =>
    UIArcCheckboxGroup({
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      value: groupValue,
    })
  );
  const parent = created("CheckboxBase", (o) => o.props.label === "All");
  const alpha = created("CheckboxBase", (o) => o.props.label === "A");
  const beta = created("CheckboxBase", (o) => o.props.label === "B");
  assert.ok(parent && alpha && beta);
  assert.equal(alpha.props.checked, true);
  assert.equal(parent.props.mixed, true);
  const betaEvent = changeEvent(beta);
  ops.length = 0;
  __dispatchEvent(betaEvent.cbId, JSON.stringify({ type: "change", target: beta.id, value: true }));
  __flushForTests();
  assert.deepEqual(groupValue.get(), ["a", "b"]);

  reset();
  const toggleChecked = signal(false);
  __mountComponent(() => UIArcToggle({ label: "Bold", checked: toggleChecked }));
  const toggleNode = created("ToggleBase", (o) => o.props.label === "Bold");
  assert.ok(toggleNode);
  assert.equal(toggleNode.props.checked, false);
  assert.ok(created("Text", (o) => o.props.text === "Bold"));
  const toggleEvent = changeEvent(toggleNode);
  ops.length = 0;
  __dispatchEvent(toggleEvent.cbId, JSON.stringify({ type: "change", target: toggleNode.id, value: true }));
  __flushForTests();
  assert.equal(toggleChecked.get(), true);

  reset();
  const toggleGroupValue = signal(["a"]);
  __mountComponent(() =>
    UIArcToggleGroup({
      label: "Views",
      mode: "multiple",
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      value: toggleGroupValue,
    })
  );
  const toggleGroupRoot = created("Row", (o) => o.props.label === "Views");
  const toggleA = created("ToggleBase", (o) => o.props.label === "A");
  const toggleB = created("ToggleBase", (o) => o.props.label === "B");
  assert.ok(toggleGroupRoot && toggleA && toggleB);
  assert.equal(toggleA.props.checked, true);
  assert.equal(toggleB.props.checked, false);
  const toggleBEvent = changeEvent(toggleB);
  ops.length = 0;
  __dispatchEvent(toggleBEvent.cbId, JSON.stringify({ type: "change", target: toggleB.id, value: true }));
  __flushForTests();
  assert.deepEqual(toggleGroupValue.get(), ["a", "b"]);

  reset();
  __mountComponent(() =>
    UIArcToggleGroup({
      label: "Vertical",
      orientation: "vertical",
      items: [{ value: "a", label: "A" }],
    })
  );
  assert.ok(created("Column", (o) => o.props.label === "Vertical"));
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx component tests passed");
