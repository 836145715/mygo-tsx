import assert from "node:assert/strict";
import {
  signal,
  jsx,
  Box,
  Text,
  Column,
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
  UIArcSlider,
  HeadlessCheckboxGroup,
  HeadlessRadioGroup,
  HeadlessSlider,
  HeadlessToggleGroup,
  HeadlessTriStateCheckbox,
  HeadlessAccordion,
  HeadlessCollapsible,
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
  ThemeProvider,
  ThemeScope,
  Spinner,
  createAppearance,
  currentAppearance,
  useTheme,
  useTokens,
  useToken,
  useReduceMotion,
  HeadlessInputGroup,
  HeadlessScrubInput,
  HeadlessInlineEdit,
  HeadlessShortcutRecorder,
  HeadlessSearchTokens,
  HeadlessTagInput,
  HeadlessRating,
  HeadlessFileDropzone,
  HeadlessFileUpload,
  HeadlessMultiSelect,
  HeadlessCopyButton,
  HeadlessConfirmMorph,
  UIArcSearchInput,
  UIArcScrubInput,
  UIArcInlineEdit,
  UIArcShortcutRecorder,
  UIArcMultiSelect,
  UIArcTagInput,
  UIArcRating,
  UIArcFileDropzone,
  UIArcFileUpload,
  UIArcCopyButton,
  UIArcLink,
  UIArcButtonGroup,
  UIArcActionButton,
  UIArcSegmentedControl,
  UIArcChipGroup,
  UIArcRadioCards,
  UIArcConfirmMorph,
  UIArcDecimalInput,
  UIArcTextArea,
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
  UIArcSelect,
  UIArcCombobox,
  UIArcListbox,
  UIArcAutocomplete,
  UIArcField,
  UIArcPopover,
  UIArcTooltip,
  UIArcDialog,
  UIArcAlertDialog,
  UIArcDrawer,
  UIArcContextMenu,
  UIArcMenubar,
  UIArcPreviewCard,
} from "../src/index.ts";
import { matchSuggestions } from "../src/uiarc/match-highlight.ts";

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

function latest(type, pred = () => true) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "createNode" && o.type === type && pred(o)) return o;
  }
  return undefined;
}

function changeEvent(node) {
  return ops.find((o) => o.op === "addEvent" && o.id === node.id && o.event === "change");
}

function eventFor(node, event) {
  return ops.find((o) => o.op === "addEvent" && o.id === node.id && o.event === event);
}

function clickNode(node) {
  const ev = eventFor(node, "click");
  assert.ok(ev, "missing click listener on " + node.type);
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "click", target: node.id }));
  __flushForTests();
}

function fireKey(node, key, mods = []) {
  const ev = eventFor(node, "keydown");
  assert.ok(ev, "missing keydown listener on " + node.type);
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "keydown", target: node.id, key, mods, repeat: false }));
  __flushForTests();
}

function firePointer(node, payload) {
  const ev = eventFor(node, "pointer");
  assert.ok(ev, "missing pointer listener on " + node.type);
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "pointer", target: node.id, ...payload }));
  __flushForTests();
}

function latestProp(node, key) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "setProp" && o.id === node.id && o.key === key) return o.value;
  }
  return node.props[key];
}

function styleOf(node) {
  const id = latestProp(node, "style");
  const tables = ops.filter((o) => o.op === "registerStyles");
  for (let i = tables.length - 1; i >= 0; i--) {
    const entry = tables[i].styles[id];
    if (entry) return entry;
  }
  return undefined;
}

function fireNodeEvent(node, event, payload = {}) {
  const ev = eventFor(node, event);
  assert.ok(ev, `missing ${event} listener on ${node.type}`);
  __dispatchEvent(ev.cbId, JSON.stringify({ type: event, target: node.id, ...payload }));
  __flushForTests();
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

// Accordion/collapsible triggers expose disclosure roles; nav menu triggers
// are button-role popups anchored to hover overlays.
{
  reset();
  __mountComponent(() =>
    HeadlessAccordion({
      items: [
        { value: "a", title: "Alpha", description: "A desc" },
        { value: "b", title: "Beta", description: "B desc" },
      ],
      defaultOpen: ["a"],
    })
  );
  const alpha = created("ButtonBase", (o) => resolved(o.props.label) === "Alpha");
  assert.ok(alpha);
  assert.equal(alpha.props.role, "disclosure");
  assert.equal(resolved(alpha.props.accessExpanded), true);
  const beta = created("ButtonBase", (o) => resolved(o.props.label) === "Beta");
  assert.ok(beta);
  assert.equal(beta.props.role, "disclosure");
  assert.equal(resolved(beta.props.accessExpanded), false);
  assert.equal(created("Column", (o) => o.props.role === "region"), undefined);
}

{
  reset();
  __mountComponent(() =>
    HeadlessCollapsible({ label: "Details", defaultOpen: true, children: "Body" })
  );
  const trigger = created("ButtonBase", (o) => resolved(o.props.label) === "Details");
  assert.ok(trigger);
  assert.equal(trigger.props.role, "disclosure");
  assert.equal(resolved(trigger.props.accessExpanded), true);
  assert.equal(created("Column", (o) => o.props.role === "region"), undefined);
}

{
  reset();
  const items = signal([
    { value: "mail", label: "Mail", links: [{ value: "inbox", label: "Inbox" }] },
    { value: "contact", label: "Contact", content: "contact page" },
  ]);
  const openValue = signal("");
  __mountComponent(() => HeadlessNavigationMenu({ items, openValue, label: "Main" }));
  const nav = created("Row", (o) => o.props.role === "navigation");
  assert.ok(nav);
  assert.equal(resolved(nav.props.label), "Main");
  const group = created("Row", (o) => o.props.role === "group");
  assert.ok(group);
  const trigger = created("ButtonBase", (o) => resolved(o.props.label) === "Mail");
  assert.ok(trigger);
  assert.equal(trigger.props.role, "button");
  assert.equal(resolved(trigger.props.accessExpanded), false);
  const overlay = created("Overlay");
  assert.ok(overlay);
  assert.equal(overlay.props.triggerMode, "hover");
  assert.equal(overlay.props.hoverDelay, 50);
  assert.equal(overlay.props.leaveDelay, 50);
  assert.equal(overlay.props.tabStop, false);
  const direct = created("ButtonBase", (o) => resolved(o.props.label) === "Contact");
  assert.ok(direct);
  assert.equal(direct.props.role, "link");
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
  assert.ok(created("ButtonBase", (o) => resolved(o.props.label) === "Guide"));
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
  assert.equal(uiarcPanelFace(t(), true).animate.duration, -1);

  const input = uiarcInputFace(t(), false, { h: "fit", minH: 84, py: 8 });
  assert.equal(input.h, "fit");
  assert.equal(input.minH, 84);
  assert.equal(input.py, 8);
  assert.equal(input.borderWidth, 1);

  assert.equal(uiarcMotion(true).duration, -1);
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
  const parent = created("CheckboxBase", (o) => resolved(o.props.label) === "All");
  const alpha = created("CheckboxBase", (o) => resolved(o.props.label) === "A");
  const beta = created("CheckboxBase", (o) => resolved(o.props.label) === "B");
  const gamma = created("CheckboxBase", (o) => resolved(o.props.label) === "C");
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
  const beta2 = created("CheckboxBase", (o) => resolved(o.props.label) === "B");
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
  const beta3 = created("CheckboxBase", (o) => resolved(o.props.label) === "B");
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
  const beta4 = created("CheckboxBase", (o) => resolved(o.props.label) === "B");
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
  const group = created("RadioGroup", (o) => resolved(o.props.label) === "Pick");
  const nodeC = created("RadioBase", (o) => resolved(o.props.label) === "C");
  assert.ok(group && nodeC);
  assert.equal(group.props.value, "a");
  assert.equal(group.props.disabled, false);
  assert.equal(group.props.orientation, undefined, "RadioGroup layout orientation is not aria-orientation");
  assert.equal(group.props.focusGroup, undefined, "reference RadioGroup owns its own roving keys");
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
  // The UIArc skin configures the same native slider as Headless, without
  // registering a JS input handler to implement dragging or key consumption.
  reset();
  const changes = [];
  __mountComponent(() => UIArcSlider({
    label: "Volume",
    defaultValue: 20,
    showValue: true,
    onChange: (v) => changes.push(v),
    sliderAppearance: { thumbRadius: 2 },
  }));
  const slider = created("Slider");
  assert.ok(slider);
  assert.equal(slider.props.sliderAppearance.thumbSize, 22);
  assert.equal(slider.props.sliderAppearance.thumbRadius, 2);
  const valueText = created("Text", (o) => o.props.text === "20");
  assert.ok(valueText);
  const event = changeEvent(slider);
  assert.deepEqual(ops.filter((o) => o.op === "addEvent" && o.id === slider.id).map((o) => o.event), ["change"]);
  ops.length = 0;
  __dispatchEvent(event.cbId, JSON.stringify({ type: "change", target: slider.id, value: 30 }));
  __flushForTests();
  assert.deepEqual(changes, [30]);
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === valueText.id && o.value === "30"));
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
  const root = created("Row", (o) => resolved(o.props.label) === "View");
  const nodeA = created("ToggleBase", (o) => resolved(o.props.label) === "A");
  const nodeB = created("ToggleBase", (o) => resolved(o.props.label) === "B");
  const nodeC = created("ToggleBase", (o) => resolved(o.props.label) === "C");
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
  const nodeA2 = created("ToggleBase", (o) => resolved(o.props.label) === "A");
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
  const nodeB3 = created("ToggleBase", (o) => resolved(o.props.label) === "B");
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
  const nodeB4 = created("ToggleBase", (o) => resolved(o.props.label) === "B");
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
  const node = created("CheckboxBase", (o) => resolved(o.props.label) === "Choice");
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
  const node = created("CheckboxBase", (o) => resolved(o.props.label) === "Accept");
  assert.ok(node);
  assert.equal(node.props.checked, false);
  assert.equal(node.props.disabled, false);
  const cbStyles = ops.filter((o) => o.op === "registerStyles").map((o) => o.styles);
  const cbFace = cbStyles.map((styles) => styles[node.props.style]).filter(Boolean).pop();
  assert.equal(cbFace.w, undefined, "checkbox row stretches like reference checkRow");
  assert.equal(cbFace.alignSelf, undefined, "checkbox row follows parent alignment");
  assert.ok(created("Box", (o) => resolved(o.props.label) === "mark"));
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
  const triNode = created("CheckboxBase", (o) => resolved(o.props.label) === "Partial");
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
  const parent = created("CheckboxBase", (o) => resolved(o.props.label) === "All");
  const alpha = created("CheckboxBase", (o) => resolved(o.props.label) === "A");
  const beta = created("CheckboxBase", (o) => resolved(o.props.label) === "B");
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
  const toggleNode = created("ToggleBase", (o) => resolved(o.props.label) === "Bold");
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
  const toggleGroupRoot = created("Row", (o) => resolved(o.props.label) === "Views");
  const toggleA = created("ToggleBase", (o) => resolved(o.props.label) === "A");
  const toggleB = created("ToggleBase", (o) => resolved(o.props.label) === "B");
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
  assert.ok(created("Column", (o) => resolved(o.props.label) === "Vertical"));
}

// Wave 1 forms & input controls: Headless behavior models.
{
  // InputGroup: controlled value, clear action and change notifications.
  reset();
  const value = signal("acme");
  let cleared = 0;
  __mountComponent(() =>
    HeadlessInputGroup({
      label: "Repo",
      value,
      clearable: true,
      clearLabel: "Clear repo",
      prefix: "github.com/",
      onClear: () => cleared++,
    })
  );
  const input = created("Input", (o) => resolved(o.props.label) === "Repo");
  assert.ok(input);
  assert.equal(input.props.value, "acme");
  const inputChange = changeEvent(input);
  __dispatchEvent(inputChange.cbId, JSON.stringify({ type: "change", target: input.id, value: "nova" }));
  __flushForTests();
  assert.equal(value.get(), "nova");
  const clearButton = created("ButtonBase", (o) => resolved(o.props.label) === "Clear repo");
  assert.ok(clearButton);
  clickNode(clearButton);
  assert.equal(value.get(), "");
  assert.equal(cleared, 1, "cleared");
}

{
  // ScrubInput: text entry, editor Up/Down steps, grip drag pairs (2 DIPs/step)
  // and cancel rollback; the grip is a non-focusable labelled group.
  reset();
  const value = signal(10);
  let scrubbing = 0;
  __mountComponent(() =>
    HeadlessScrubInput({
      label: "Opacity",
      gripLabel: "Adjust Opacity",
      value,
      min: 0,
      max: 100,
      step: 2,
      format: (v) => v + "%",
      onScrubbingChange: () => scrubbing++,
    })
  );
  const input = created("Input", (o) => resolved(o.props.label) === "Opacity");
  assert.ok(input);
  assert.equal(resolved(input.props.role), undefined);
  const inputChange = changeEvent(input);
  __dispatchEvent(inputChange.cbId, JSON.stringify({ type: "change", target: input.id, value: "30" }));
  __flushForTests();
  assert.equal(value.get(), 30);
  const keyEv = eventFor(input, "keydown");
  assert.ok(keyEv, "editor owns keyboard stepping");
  __dispatchEvent(keyEv.cbId, JSON.stringify({ type: "keydown", target: input.id, key: "up", mods: [] }));
  __flushForTests();
  assert.equal(value.get(), 32);
  __dispatchEvent(keyEv.cbId, JSON.stringify({ type: "keydown", target: input.id, key: "right", mods: [] }));
  __flushForTests();
  assert.equal(value.get(), 32, "Right stays in the editor as caret navigation");
  const grip = created("Box", (o) => resolved(o.props.label) === "Adjust Opacity");
  assert.ok(grip);
  assert.equal(grip.props.role, "group");
  assert.equal(grip.props.focusable, undefined);
  const pointerEv = eventFor(grip, "pointer");
  assert.ok(pointerEv);
  __dispatchEvent(pointerEv.cbId, JSON.stringify({ type: "pointer", target: grip.id, kind: "press", windowX: 100, button: 0 }));
  __flushForTests();
  assert.equal(scrubbing, 1);
  __dispatchEvent(pointerEv.cbId, JSON.stringify({ type: "pointer", target: grip.id, kind: "move", windowX: 112 }));
  __flushForTests();
  assert.equal(value.get(), 44, "12 DIPs at 2 DIPs per 2-step unit adds 12");
  __dispatchEvent(pointerEv.cbId, JSON.stringify({ type: "pointer", target: grip.id, kind: "cancel", windowX: 112 }));
  __flushForTests();
  assert.equal(value.get(), 32, "cancel rolls back to the press value");
  assert.equal(scrubbing, 2);
  __dispatchEvent(pointerEv.cbId, JSON.stringify({ type: "pointer", target: grip.id, kind: "press", windowX: 100, button: 0 }));
  __flushForTests();
  __dispatchEvent(pointerEv.cbId, JSON.stringify({ type: "pointer", target: grip.id, kind: "move", windowX: 108 }));
  __flushForTests();
  assert.equal(value.get(), 40);
  __dispatchEvent(pointerEv.cbId, JSON.stringify({ type: "pointer", target: grip.id, kind: "release", windowX: 108 }));
  __flushForTests();
  assert.equal(value.get(), 40);
  assert.equal(scrubbing, 4);
  // An out-of-range draft is rejected and restored on blur.
  __dispatchEvent(inputChange.cbId, JSON.stringify({ type: "change", target: input.id, value: "999" }));
  __flushForTests();
  assert.equal(value.get(), 40);
  const blurEv = eventFor(input, "focuschange");
  assert.ok(blurEv);
  __dispatchEvent(blurEv.cbId, JSON.stringify({ type: "focuschange", target: input.id, value: false }));
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === input.id && o.key === "value" && resolved(o.value) === "40%"));
}

{
  // InlineEdit: click to edit, Save commits, Cancel restores.
  reset();
  const value = signal("Draft title");
  let submitted = 0;
  __mountComponent(() =>
    HeadlessInlineEdit({
      label: "Title",
      value,
      editLabel: "Edit title",
      onSubmit: () => submitted++,
    })
  );
  const edit = created("ButtonBase", (o) => resolved(o.props.label) === "Edit title");
  assert.ok(edit);
  clickNode(edit);
  let input = created("Input", (o) => resolved(o.props.label) === "Title");
  assert.ok(input, "inline edit input should mount");
  let inputChange = changeEvent(input);
  __dispatchEvent(inputChange.cbId, JSON.stringify({ type: "change", target: input.id, value: "Q3 plan" }));
  __flushForTests();
  const save = created("ButtonBase", (o) => resolved(o.props.label) === "Save");
  assert.ok(save);
  clickNode(save);
  assert.equal(value.get(), "Q3 plan");
  assert.equal(submitted, 1, "submitted");
  const editAgain = created("ButtonBase", (o) => resolved(o.props.label) === "Edit title");
  assert.ok(editAgain);
  clickNode(editAgain);
  input = created("Input", (o) => resolved(o.props.label) === "Title");
  inputChange = changeEvent(input);
  __dispatchEvent(inputChange.cbId, JSON.stringify({ type: "change", target: input.id, value: "Temp" }));
  __flushForTests();
  const cancel = created("ButtonBase", (o) => resolved(o.props.label) === "Cancel");
  assert.ok(cancel);
  clickNode(cancel);
  assert.equal(value.get(), "Q3 plan");
}

{
  // InlineEdit regression: default trigger label follows the field label,
  // Escape cancels, blur commits by default and can cancel on demand; the
  // committed value rides on valueText and buttons keep focus.
  reset();
  const value = signal("Service one");
  __mountComponent(() =>
    HeadlessInlineEdit({ label: "Service title", value })
  );
  let trigger = created("ButtonBase", (o) => resolved(o.props.label) === "Service title");
  assert.ok(trigger, "default edit trigger uses the field label");
  assert.equal(resolved(trigger.props.valueText), "Service one");
  assert.equal(resolved(trigger.props.disabled), undefined);
  clickNode(trigger);
  let input = created("Input", (o) => resolved(o.props.label) === "Service title");
  assert.ok(input);
  const inputChange = eventFor(input, "change");
  __dispatchEvent(inputChange.cbId, JSON.stringify({ type: "change", target: input.id, value: "Draft" }));
  __flushForTests();
  const inputKey = eventFor(input, "keydown");
  assert.ok(inputKey);
  __dispatchEvent(inputKey.cbId, JSON.stringify({ type: "keydown", target: input.id, key: "Escape", mods: [] }));
  __flushForTests();
  assert.equal(value.get(), "Service one", "Escape restores the committed value");
  trigger = latest("ButtonBase", (o) => resolved(o.props.label) === "Service title");
  clickNode(trigger);
  input = latest("Input", (o) => resolved(o.props.label) === "Service title");
  __dispatchEvent(changeEvent(input).cbId, JSON.stringify({ type: "change", target: input.id, value: "Blur commit" }));
  __flushForTests();
  __dispatchEvent(eventFor(input, "focuschange").cbId, JSON.stringify({ type: "focuschange", target: input.id, value: false }));
  __flushForTests();
  assert.equal(value.get(), "Blur commit", "blur commits by default");
  const save = latest("ButtonBase", (o) => resolved(o.props.label) === "Save");
  assert.ok(save);
  assert.equal(save.props.keepFocus, true);
  assert.equal(save.props.disabled, undefined, "disabled cascades from the root");
  reset();
  const keep = signal("Keep me");
  __mountComponent(() =>
    HeadlessInlineEdit({ label: "Title", value: keep, blurAction: "cancel", defaultEditing: true })
  );
  const cancelInput = created("Input", (o) => resolved(o.props.label) === "Title");
  __dispatchEvent(changeEvent(cancelInput).cbId, JSON.stringify({ type: "change", target: cancelInput.id, value: "Temp" }));
  __flushForTests();
  __dispatchEvent(eventFor(cancelInput, "focuschange").cbId, JSON.stringify({ type: "focuschange", target: cancelInput.id, value: false }));
  __flushForTests();
  assert.equal(keep.get(), "Keep me", "blurAction cancel discards the draft");
}

{
  // ShortcutRecorder: arm recording, capture modifiers + key, clear.
  reset();
  const value = signal("");
  let recordingChanges = 0;
  __mountComponent(() =>
    HeadlessShortcutRecorder({
      label: "Shortcut",
      value,
      clearable: true,
      onRecordingChange: () => recordingChanges++,
    })
  );
  const trigger = created("Box", (o) => o.props.role === "button");
  assert.ok(trigger);
  const keyEv = eventFor(trigger, "keydown");
  clickNode(trigger);
  assert.equal(recordingChanges, 1, "recordingChanges");
  __dispatchEvent(
    keyEv.cbId,
    JSON.stringify({ type: "keydown", target: trigger.id, key: "k", mods: ["ctrl", "shift"], repeat: false })
  );
  __flushForTests();
  assert.equal(value.get(), "Ctrl+Shift+K");
  assert.equal(recordingChanges, 2);
  const clear = created("ButtonBase", (o) => resolved(o.props.label) === "Clear shortcut");
  assert.ok(clear);
  clickNode(clear);
  assert.equal(value.get(), "");
}

{
  // SearchTokens: submit query, remove token, clear all.
  reset();
  const tokens = signal([]);
  __mountComponent(() =>
    HeadlessSearchTokens({ label: "Search tokens", tokens, clearLabel: "Clear search" })
  );
  const input = created("Input", (o) => resolved(o.props.label) === "Search tokens");
  assert.ok(input);
  let submitEv = eventFor(input, "submit");
  __dispatchEvent(submitEv.cbId, JSON.stringify({ type: "submit", target: input.id, value: "docs" }));
  __flushForTests();
  assert.deepEqual(tokens.get(), ["docs"]);
  __dispatchEvent(submitEv.cbId, JSON.stringify({ type: "submit", target: input.id, value: "api" }));
  __flushForTests();
  assert.deepEqual(tokens.get(), ["docs", "api"]);
  const removeDocs = created("ButtonBase", (o) => resolved(o.props.label) === "Remove docs");
  assert.ok(removeDocs);
  clickNode(removeDocs);
  assert.deepEqual(tokens.get(), ["api"]);
  const clear = created("ButtonBase", (o) => resolved(o.props.label) === "Clear search");
  assert.ok(clear);
  clickNode(clear);
  assert.deepEqual(tokens.get(), []);
}

{
  // MultiSelect: open, toggle several options without closing.
  reset();
  const value = signal([]);
  __mountComponent(() =>
    HeadlessMultiSelect({
      options: ["Photos", "Videos"],
      value,
      label: "Media",
    })
  );
  const trigger = created("ButtonBase", (o) => o.props.role === "popupbutton");
  assert.ok(trigger);
  clickNode(trigger);
  const photos = created("ButtonBase", (o) => resolved(o.props.label) === "Photos");
  const videos = created("ButtonBase", (o) => resolved(o.props.label) === "Videos");
  assert.ok(photos && videos);
  clickNode(photos);
  assert.deepEqual(value.get(), ["Photos"]);
  const photos2 = created("ButtonBase", (o) => resolved(o.props.label) === "Photos");
  const videos2 = created("ButtonBase", (o) => resolved(o.props.label) === "Videos");
  clickNode(videos2);
  assert.deepEqual(value.get(), ["Photos", "Videos"]);
  const photos3 = created("ButtonBase", (o) => resolved(o.props.label) === "Photos");
  clickNode(photos3);
  assert.deepEqual(value.get(), ["Videos"]);
}

{
  // MultiSelect: reference toggle keeps values in option order, and the
  // popup-button trigger exposes placeholder through its accessible value.
  reset();
  const value = signal([]);
  __mountComponent(() =>
    HeadlessMultiSelect({
      options: ["Photos", "Videos", "Documents"],
      value,
      label: "Media",
      placeholder: "Pick media",
    })
  );
  const trigger = created("ButtonBase", (o) => o.props.role === "popupbutton");
  assert.ok(trigger);
  assert.equal(resolved(trigger.props.valueText), "Pick media");
  clickNode(trigger);
  const videos = created("ButtonBase", (o) => resolved(o.props.label) === "Videos");
  const photos = created("ButtonBase", (o) => resolved(o.props.label) === "Photos");
  assert.ok(videos && photos);
  clickNode(videos);
  clickNode(created("ButtonBase", (o) => resolved(o.props.label) === "Photos"));
  assert.deepEqual(value.get(), ["Photos", "Videos"]);
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.id === trigger.id && o.key === "valueText" && o.value === "Photos, Videos"),
    "multi-select trigger value follows current selection"
  );
}

{
  // TagInput: comma commits, submit commits, remove action.
  reset();
  const value = signal([]);
  __mountComponent(() => HeadlessTagInput({ label: "Tags", value }));
  const input = created("Input", (o) => resolved(o.props.label) === "Tags");
  assert.ok(input);
  const inputChange = changeEvent(input);
  const submitEv = eventFor(input, "submit");
  __dispatchEvent(inputChange.cbId, JSON.stringify({ type: "change", target: input.id, value: "design," }));
  __flushForTests();
  assert.deepEqual(value.get(), ["design"]);
  __dispatchEvent(inputChange.cbId, JSON.stringify({ type: "change", target: input.id, value: "ui" }));
  __flushForTests();
  __dispatchEvent(submitEv.cbId, JSON.stringify({ type: "submit", target: input.id, value: "ui" }));
  __flushForTests();
  assert.deepEqual(value.get(), ["design", "ui"]);
  const remove = created("ButtonBase", (o) => resolved(o.props.label) === "Remove design");
  assert.ok(remove);
  clickNode(remove);
  assert.deepEqual(value.get(), ["ui"]);
}

{
  // Rating: one focusable slider root, plain star cells (no button/checkbox
  // roles), keyboard stepping, and allowClear resetting the active value to 0.
  reset();
  const value = signal(2);
  __mountComponent(() => HeadlessRating({ label: "Rating", value, allowClear: true }));
  const root = created("Row", (o) => o.props.role === "slider");
  assert.ok(root, "root is a role=slider with range");
  assert.equal(resolved(root.props.label), "Rating");
  assert.equal(root.props.focusable, true);
  assert.equal(created("ButtonBase"), undefined, "stars do not expose button roles");
  const stars = ops.filter(
    (o) => o.op === "createNode" && o.type === "Box" && eventFor(o, "click")
  );
  assert.equal(stars.length, 5);
  const onStarClick = eventFor(stars[3], "click");
  assert.ok(onStarClick);
  __dispatchEvent(onStarClick.cbId, JSON.stringify({ type: "click", target: stars[3].id }));
  __flushForTests();
  assert.equal(value.get(), 4);
  __dispatchEvent(onStarClick.cbId, JSON.stringify({ type: "click", target: stars[3].id }));
  __flushForTests();
  assert.equal(value.get(), 0, "clicking the selected star clears it");
  const keyEv = eventFor(root, "keydown");
  assert.ok(keyEv);
  __dispatchEvent(keyEv.cbId, JSON.stringify({ type: "keydown", target: root.id, key: "End", mods: [] }));
  __flushForTests();
  assert.equal(value.get(), 5);
  __dispatchEvent(keyEv.cbId, JSON.stringify({ type: "keydown", target: root.id, key: "ArrowLeft", mods: [] }));
  __flushForTests();
  assert.equal(value.get(), 4);
  __dispatchEvent(keyEv.cbId, JSON.stringify({ type: "keydown", target: root.id, key: "ArrowRight", mods: ["shift"] }));
  __flushForTests();
  assert.equal(value.get(), 4, "modified arrows are ignored like the reference");
}

{
  // FileDropzone: browse hook, remove and clear bookkeeping.
  reset();
  const files = signal(["a.txt", "b.txt"]);
  let browsed = 0;
  __mountComponent(() =>
    HeadlessFileDropzone({
      label: "Attachments",
      files,
      onBrowse: () => browsed++,
    })
  );
  const browse = created("ButtonBase", (o) => resolved(o.props.label) === "Browse files");
  assert.ok(browse);
  clickNode(browse);
  assert.equal(browsed, 1, "browsed");
  const removeA = created("ButtonBase", (o) => resolved(o.props.label) === "Remove a.txt");
  assert.ok(removeA);
  clickNode(removeA);
  assert.deepEqual(files.get(), ["b.txt"]);
  const clear = created("ButtonBase", (o) => resolved(o.props.label) === "Clear files");
  assert.ok(clear);
  clickNode(clear);
  assert.deepEqual(files.get(), []);
}

{
  // FileUpload: retry error row and remove item from queue.
  reset();
  const files = signal([
    { name: "a.zip", progress: 0, status: "error" },
    { name: "b.pdf", progress: 100, status: "done" },
  ]);
  let retried = "";
  __mountComponent(() =>
    HeadlessFileUpload({ label: "Uploads", files, onRetry: (name) => (retried = name) })
  );
  const retry = created("ButtonBase", (o) => resolved(o.props.label) === "Retry a.zip");
  assert.ok(retry);
  clickNode(retry);
  assert.equal(retried, "a.zip");
  const removeB = created("ButtonBase", (o) => resolved(o.props.label) === "Remove b.pdf");
  assert.ok(removeB);
  clickNode(removeB);
  assert.deepEqual(files.get().map((f) => f.name), ["a.zip"]);
}

{
  // CopyButton: copy callback and copied label state.
  reset();
  let copiedText = "";
  __mountComponent(() =>
    HeadlessCopyButton({
      text: "docs.example/guide",
      onCopy: (text) => (copiedText = text),
    })
  );
  const copy = created("ButtonBase", (o) => typeof resolved(o.props.label) === "function");
  const buttons = ops.filter((o) => o.op === "createNode" && o.type === "ButtonBase");
  assert.ok(buttons.length === 1);
  clickNode(created("ButtonBase"));
  assert.equal(copiedText, "docs.example/guide");
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "Copied"));
}

{
  // ConfirmMorph: arm, cancel, arm, confirm.
  reset();
  let confirmed = 0;
  let cancelled = 0;
  __mountComponent(() =>
    HeadlessConfirmMorph({
      label: "Delete",
      confirmLabel: "Confirm delete",
      cancelLabel: "Cancel",
      onConfirm: () => confirmed++,
      onCancel: () => cancelled++,
    })
  );
  const del = latest("ButtonBase", (o) => resolved(o.props.label) === "Delete");
  assert.ok(del);
  clickNode(del);
  let cancel = latest("ButtonBase", (o) => resolved(o.props.label) === "Cancel");
  assert.ok(cancel, "cancel should appear when armed");
  clickNode(cancel);
  assert.equal(cancelled, 1, "cancelled");
  let delAgain = latest("ButtonBase", (o) => resolved(o.props.label) === "Delete");
  assert.ok(delAgain);
  clickNode(delAgain);
  const confirm = latest("ButtonBase", (o) => resolved(o.props.label) === "Confirm delete");
  assert.ok(confirm);
  clickNode(confirm);
  assert.equal(confirmed, 1, "confirmed");
}

// Wave 1 UIArc counterparts: consume Headless behavior with UIArc skins.
{
  reset();
  const value = signal("List");
  __mountComponent(() =>
    UIArcSegmentedControl({
      label: "Mode",
      value,
      items: [
        { value: "List", label: "List" },
        { value: "Grid", label: "Grid" },
      ],
    })
  );
  const group = created("RadioGroup", (o) => resolved(o.props.label) === "Mode");
  assert.ok(group);
  assert.ok(created("RadioBase", (o) => resolved(o.props.label) === "Grid"));
  assert.equal(created("ToggleBase"), undefined, "segmented control must use radio semantics");
  const groupEvent = changeEvent(group);
  __dispatchEvent(groupEvent.cbId, JSON.stringify({ type: "change", target: group.id, value: "Grid" }));
  __flushForTests();
  assert.equal(value.get(), "Grid");
}

{
  reset();
  const value = signal([]);
  __mountComponent(() =>
    UIArcChipGroup({
      label: "Topics",
      value,
      items: [
        { value: "Design", label: "Design" },
        { value: "Engineering", label: "Engineering" },
      ],
    })
  );
  const design = created("ToggleBase", (o) => resolved(o.props.label) === "Design");
  assert.ok(design);
  const designEvent = changeEvent(design);
  __dispatchEvent(designEvent.cbId, JSON.stringify({ type: "change", target: design.id, value: true }));
  __flushForTests();
  assert.deepEqual(value.get(), ["Design"]);
}

{
  reset();
  let activated = "";
  __mountComponent(() =>
    UIArcLink({
      text: "Read the guide",
      href: "https://example.com/guide",
      onActivate: (href) => (activated = href),
    })
  );
  const link = created("ButtonBase", (o) => o.props.role === "link");
  assert.ok(link);
  clickNode(link);
  assert.equal(activated, "https://example.com/guide");
}

{
  reset();
  let copied = "";
  __mountComponent(() =>
    UIArcCopyButton({ text: "docs.example", onCopy: (text) => (copied = text) })
  );
  const button = created("ButtonBase");
  assert.ok(button);
  clickNode(button);
  assert.equal(copied, "docs.example");
}

{
  reset();
  __mountComponent(() =>
    UIArcSearchInput({ label: "Search files", value: signal("design"), clearable: true })
  );
  assert.ok(created("Input", (o) => resolved(o.props.label) === "Search files"));
  assert.ok(created("Icon"));
  __mountComponent(() => UIArcTextArea({ label: "Notes", rows: 3 }));
  assert.ok(created("Input", (o) => resolved(o.props.label) === "Notes" && o.props.multiline === true));
  __mountComponent(() => UIArcDecimalInput({ label: "Price", precision: 2, step: 0.25 }));
  assert.ok(created("Input", (o) => resolved(o.props.label) === "Price"));
  __mountComponent(() => UIArcRating({ label: "Stars", defaultValue: 2 }));
  assert.ok(created("Row", (o) => o.props.role === "slider" && resolved(o.props.label) === "Stars"));
  assert.equal(created("ButtonBase", (o) => /stars?$/.test(String(resolved(o.props.label) || ""))), undefined);
  __mountComponent(() => UIArcScrubInput({ label: "Opacity", defaultValue: 5 }));
  assert.ok(created("Box", (o) => o.props.role === "group" && resolved(o.props.label) === "Adjust Opacity"));
  __mountComponent(() => UIArcInlineEdit({ label: "Title", defaultValue: "Draft", editLabel: "Edit title" }));
  assert.ok(created("ButtonBase", (o) => resolved(o.props.label) === "Edit title"));
  __mountComponent(() => UIArcShortcutRecorder({ label: "Shortcut" }));
  assert.ok(created("Box", (o) => o.props.role === "button"));
  __mountComponent(() => UIArcMultiSelect({ options: ["A"], value: signal([]), label: "Media" }));
  assert.ok(created("ButtonBase", (o) => o.props.role === "popupbutton"));
  __mountComponent(() => UIArcTagInput({ label: "Tags" }));
  assert.ok(created("Input", (o) => resolved(o.props.label) === "Tags"));
  __mountComponent(() => UIArcFileDropzone({ label: "Files", defaultFiles: ["a.txt"] }));
  assert.ok(created("ButtonBase", (o) => resolved(o.props.label) === "Files"));
  __mountComponent(() =>
    UIArcFileUpload({
      label: "Uploads",
      defaultValue: [{ name: "a.zip", progress: 50, status: "uploading" }],
    })
  );
  assert.ok(created("Column", (o) => o.props.role === "progressbar"));
  __mountComponent(() =>
    UIArcButtonGroup({ label: "Actions", children: [] })
  );
  __mountComponent(() => UIArcActionButton({ icon: "RotateCcw", text: "Refresh" }));
  assert.ok(created("ButtonBase"));
  __mountComponent(() =>
    UIArcRadioCards({
      label: "Plan",
      defaultValue: "starter",
      items: [
        { value: "starter", label: "Starter", description: "For side projects." },
        { value: "pro", label: "Pro", description: "For growing teams." },
      ],
    })
  );
  assert.ok(created("RadioBase", (o) => resolved(o.props.label) === "Pro"));
  __mountComponent(() =>
    UIArcConfirmMorph({
      label: "Delete workspace",
      confirmLabel: "Confirm delete",
      cancelLabel: "Cancel",
    })
  );
  assert.ok(created("ButtonBase", (o) => resolved(o.props.label) === "Delete workspace"));
}

// Nested ThemeProvider/ThemeScope: nearest hooks, custom tokens, palette
// overrides, dynamic switching and reduced-motion Spinner fallback.
{
  reset();
  const app = createAppearance({ dark: false, accent: "Violet" });
  const brand = signal("#123456");
  const mode = signal("dark");
  const seen = {};
  function Probe(props) {
    const theme = useTheme();
    const tokens = useTokens();
    const direct = useToken("brand");
    const reduce = useReduceMotion();
    seen[props.id] = {
      dark: theme.dark(),
      accent: theme.accent(),
      spacing: theme.spacing(),
      reduceMotion: theme.reduceMotion(),
      reduce,
      brand: tokens.brand,
      direct,
      onlyInner: theme.token("onlyInner"),
      nested: tokens.nested,
      themeMode: theme.appearance.dark.get(),
    };
    return jsx(Box, {
      label: props.id,
      style: () => ({
        bg: tokens.brand,
        fg: tokens.accent,
        w: 24,
        h: 16,
        borderColor: tokens.surface,
      }),
    });
  }
  const root = ThemeProvider({
    appearance: app,
    tokens: { brand: "#aaaaaa", nested: "outer" },
    children: [
      jsx(Probe, { id: "outer-probe" }),
      jsx(ThemeScope, {
        theme: () => mode.get(),
        accent: "Blue",
        spacing: 6,
        reduceMotion: true,
        palette: { surface: "#010203" },
        tokens: () => ({ brand: () => brand.get() }),
        extendPalette: { onlyInner: 9 },
        children: jsx(Probe, { id: "inner-probe" }),
      }),
    ],
  });
  __mountComponent(() => root);

  assert.equal(seen["outer-probe"].dark, false);
  assert.equal(seen["outer-probe"].accent, "Violet");
  assert.equal(seen["outer-probe"].brand, "#aaaaaa");
  assert.equal(seen["outer-probe"].onlyInner, undefined);
  assert.equal(seen["outer-probe"].nested, "outer");
  assert.equal(seen["outer-probe"].reduceMotion, false);

  assert.equal(seen["inner-probe"].dark, true);
  assert.equal(seen["inner-probe"].accent, "Blue");
  assert.equal(seen["inner-probe"].spacing, 6);
  assert.equal(seen["inner-probe"].reduceMotion, true);
  assert.equal(seen["inner-probe"].reduce, true);
  assert.equal(seen["inner-probe"].brand, "#123456");
  assert.equal(seen["inner-probe"].direct, "#123456");
  // Custom tokens inherit through parent scopes and extendPalette merges.
  assert.equal(seen["inner-probe"].nested, "outer");
  assert.equal(seen["inner-probe"].onlyInner, 9);
  // Nested scope does not mutate window-level appearance.
  assert.equal(currentAppearance(), app);
  assert.equal(app.dark.get(), false);
  assert.equal(app.accent.get(), "Violet");

  const themeHosts = ops.filter((o) => o.op === "createNode" && o.type === "ThemeProvider");
  assert.equal(themeHosts.length, 2);
  assert.equal(themeHosts[0].props.theme, "light");
  assert.equal(themeHosts[1].props.theme, "dark");
  assert.equal(themeHosts[1].props.spacing, 6);
  assert.equal(themeHosts[1].props.reduceMotion, true);
  assert.equal(themeHosts[1].props.palette.surface, "#010203");
  assert.equal(themeHosts[0].props.tokens.brand, "#aaaaaa");
  const innerStyles = ops.filter((o) => o.op === "registerStyles").flatMap((o) => Object.values(o.styles));
  assert.ok(innerStyles.some((s) => s.bg === "#123456" && s.borderColor === "#010203"), "inner scoped tokens applied");
  assert.ok(innerStyles.some((s) => s.bg === "#aaaaaa"), "outer scoped tokens applied");

  const innerBox = ops.find((o) => o.op === "createNode" && o.props.label === "inner-probe");
  const outerBox = ops.find((o) => o.op === "createNode" && o.props.label === "outer-probe");
  assert.ok(innerBox && outerBox);
  ops.length = 0;
  brand.set("#abcdef");
  __flushForTests();
  const updated = ops.filter((o) => o.op === "registerStyles").flatMap((o) => Object.values(o.styles));
  assert.ok(updated.some((s) => s.bg === "#abcdef"), "dynamic custom token style update");
  assert.ok(ops.some((o) => o.op === "setProp" && o.id === innerBox.id && o.key === "style"));
  assert.ok(!ops.some((o) => o.op === "setProp" && o.id === outerBox.id && o.key === "style"));

  // Reactive theme getter switches the nested scope's Palette without
  // affecting the window or sibling/outer subtree.
  ops.length = 0;
  mode.set("light");
  __flushForTests();
  const lightStyles = ops.filter((o) => o.op === "registerStyles").flatMap((o) => Object.values(o.styles));
  assert.ok(
    lightStyles.some((s) => s.bg === "#abcdef" && s.borderColor === "#010203"),
    "nested theme switch updates scoped style"
  );
  assert.ok(ops.some((o) => o.op === "createNode" ? false : o.op === "setProp" && (o.id === innerBox.id || o.id === themeHosts[1].id)));

  // Spinner swaps to a static glyph when reduced motion is on (no JS loop).
  reset();
  const motionApp = createAppearance({ reduceMotion: false });
  __mountComponent(() =>
    jsx(ThemeProvider, {
      appearance: motionApp,
      children: jsx(Spinner, { label: "busy-spinner", size: "small" }),
    })
  );
  assert.ok(created("Spinner"), "native spinner when motion allowed");
  ops.length = 0;
  motionApp.reduceMotion.set(true);
  __flushForTests();
  const staticBox = created("Box", (o) => o.props.label === "busy-spinner");
  assert.ok(staticBox, "static fallback box when reduced motion");
  assert.equal(staticBox.props.role, "progressbar");
  assert.ok(created("Icon"), "static loader glyph");
  assert.ok(!created("Spinner"), "native spinner unmounted under reduced motion");
  ops.length = 0;
  motionApp.reduceMotion.set(false);
  __flushForTests();
  assert.ok(created("Spinner"), "native spinner restored when motion allowed");
}

// Wave 3 overlay adaptation: picker/menu/modal/tooltip components use the
// generic Overlay host (anchored via refs) rather than legacy inline panels or
// PopoverBase/native Menu/Dialog hosts; trigger clicks update controlled state.
{
  reset();
  const open = signal(false);
  __mountComponent(() =>
    UIArcSelect({
      label: "Email digest",
      options: ["Daily", "Weekly", "Monthly", "Never"],
      defaultValue: "Weekly",
      open,
      onChange: () => {},
    })
  );
  assert.equal(created("PopoverBase"), undefined, "select must not use PopoverBase");
  const overlay = created("Overlay");
  assert.ok(overlay, "select uses generic Overlay host");
  assert.equal(overlay.props.role, "none");
  assert.equal(overlay.props.matchWidth, true);
  assert.equal(overlay.props.offset, 6);
  assert.ok(overlay.props.anchor && typeof overlay.props.anchor === "object", "overlay anchors to trigger ref");
  const trigger = created("ButtonBase", (o) => o.props.role === "popupbutton");
  assert.ok(trigger, "select trigger");
  assert.equal(resolved(trigger.props.valueText), "Weekly");
  clickNode(trigger);
  assert.equal(open.get(), true, "select trigger opens controlled state");
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.id === overlay.id && o.key === "open" && o.value === true),
    "Overlay open prop follows trigger state"
  );
  const listbox = created("Column", (o) => o.props.role === "listbox");
  assert.ok(listbox, "listbox role on focusable panel container");
  assert.equal(listbox.props.focusable, true);
  assert.equal(listbox.props.label, undefined, "reference listbox is unnamed");
  assert.ok(created("ButtonBase", (o) => resolved(o.props.label) === "Weekly"), "option row");
}
{
  reset();
  const open = signal(false);
  __mountComponent(() =>
    UIArcDropdownMenu({
      label: "Actions",
      items: [
        { label: "Duplicate", value: "duplicate", shortcut: "Ctrl D" },
        { label: "Delete", value: "delete", danger: true },
      ],
      open,
      onSelect: () => {},
    })
  );
  assert.equal(created("Overlay") !== undefined, true, "dropdown uses Overlay");
  const trigger = created("ButtonBase", (o) => resolved(o.props.label) === "Actions");
  assert.ok(trigger);
  clickNode(trigger);
  assert.equal(open.get(), true, "dropdown trigger opens");
  assert.ok(created("ButtonBase", (o) => resolved(o.props.label) === "Duplicate"));
}
{
  reset();
  const open = signal(false);
  __mountComponent(() =>
    UIArcPopover({ anchor: "Editor options", title: "Editor options", open, children: Text({ text: "Wrap lines" }) })
  );
  assert.equal(created("PopoverBase"), undefined, "popover uses Overlay not PopoverBase");
  const overlay = created("Overlay");
  const styleTables = ops.filter((o) => o.op === "registerStyles").map((o) => o.styles);
  const face = styleTables.map((styles) => styles[overlay.props.style]).filter(Boolean).pop();
  assert.equal(face.minW, undefined, "popover does not impose a minimum content width");
  assert.equal(face.maxW, undefined, "popover does not impose a maximum content width");
  assert.equal(face.radius, 18);
  assert.equal(face.p, 16);
  assert.equal(face.gap, 8);
  assert.ok(created("Overlay"), "popover Overlay host");
  const trigger = created("ButtonBase", (o) => resolved(o.props.label) === "Editor options");
  assert.ok(trigger);
  clickNode(trigger);
  assert.equal(open.get(), true, "popover trigger opens");
}
{
  reset();
  const open = signal(false);
  __mountComponent(() =>
    UIArcDialog({
      triggerLabel: "Rename project",
      title: "Rename project",
      description: "Choose a short name.",
      open,
      children: Text({ text: "Project name" }),
    })
  );
  const overlay = created("Overlay");
  assert.ok(overlay && overlay.props.modal === true, "dialog uses Overlay modal");
  assert.equal(overlay.props.role, "dialog");
  assert.equal(resolved(overlay.props.description), "Choose a short name.");
  assert.equal(overlay.props.motion, undefined, "dialog motion lives on panel style");
  assert.equal(created("Dialog"), undefined, "dialog does not use native Dialog host");
  const dlgStyles = ops.filter((o) => o.op === "registerStyles").map((o) => o.styles);
  const dlgFace = dlgStyles.map((styles) => styles[overlay.props.style]).filter(Boolean).pop();
  assert.ok(dlgFace, "dialog panel style registered");
  assert.equal(dlgFace.w, 440);
  assert.equal(dlgFace.radius, 24);
  assert.equal(dlgFace.animate.duration, 200);
  assert.equal(dlgFace.animate.easing, "easeOut");
  assert.equal(dlgFace.animate.exitDuration, 180);
  assert.deepEqual(dlgFace.enter, { scale: 0.97, y: 8, opacity: 0 });
  assert.deepEqual(dlgFace.exit, { scale: 0.98, y: 4, opacity: 0 });
  const dlgBackdrop =
    typeof overlay.props.backdropStyle === "function"
      ? overlay.props.backdropStyle()
      : overlay.props.backdropStyle;
  assert.equal(dlgBackdrop.animate.spring.duration, 400);
  assert.equal(dlgBackdrop.animate.opacity, true);
  const trigger = created("ButtonBase", (o) => resolved(o.props.label) === "Rename project");
  clickNode(trigger);
  assert.equal(open.get(), true, "dialog trigger opens");
  assert.ok(created("ButtonBase", (o) => resolved(o.props.label) === "Close"), "icon close button");
}
{
  reset();
  const open = signal(false);
  __mountComponent(() =>
    UIArcAlertDialog({
      title: "Archive workspace?",
      message: "Archived workspaces become read-only for all members.",
      cancelLabel: "Cancel",
      confirmLabel: "Archive",
      destructive: true,
      open,
    })
  );
  const overlay = created("Overlay");
  assert.ok(overlay && overlay.props.modal === true, "alert dialog uses Overlay modal");
  assert.equal(overlay.props.role, "alertdialog");
  assert.equal(
    resolved(overlay.props.description),
    "Archived workspaces become read-only for all members."
  );
  assert.equal(overlay.props.dismissOnOutside, false, "alert dialog blocks outside dismissal");
  const styles = ops.filter((o) => o.op === "registerStyles").map((o) => o.styles);
  const face = styles.map((t) => t[overlay.props.style]).filter(Boolean).pop();
  assert.ok(face, "alert dialog panel style registered");
  assert.equal(face.w, 420);
  assert.equal(face.animate.duration, 200);
  assert.equal(face.animate.easing, "easeOut");
  assert.deepEqual(face.enter, { scale: 0.97, y: 8, opacity: 0 });
  assert.deepEqual(face.exit, { scale: 0.98, y: 4, opacity: 0 });
}
{
  reset();
  const open = signal(false);
  __mountComponent(() =>
    UIArcSheet({
      title: "Export release bundle",
      description: "Select artifacts to bundle for distribution.",
      side: "bottom",
      open,
      children: Text({ text: "Include macOS universal binary" }),
    })
  );
  const overlay = created("Overlay");
  assert.ok(overlay && overlay.props.modal === true, "sheet uses Overlay modal");
  assert.equal(overlay.props.role, "dialog");
  assert.equal(
    resolved(overlay.props.description),
    "Select artifacts to bundle for distribution."
  );
  assert.equal(overlay.props.motion, undefined, "sheet motion lives on panel style");
  const styles = ops.filter((o) => o.op === "registerStyles").map((o) => o.styles);
  const face = styles.map((t) => t[overlay.props.style]).filter(Boolean).pop();
  assert.ok(face, "sheet panel style registered");
  assert.deepEqual(face.radius, [24, 24, 0, 0]);
  assert.equal(face.maxW, 576);
  assert.equal(face.animate.duration, 240);
  assert.equal(face.animate.easing, "easeOut");
  assert.deepEqual(face.enter, { translatePercent: [0, 100], opacity: 0 });
  assert.deepEqual(face.exit, { y: 24, opacity: 0 });
}
{
  reset();
  const open = signal(false);
  __mountComponent(() =>
    UIArcDrawer({
      side: "right",
      title: "Right drawer",
      description: "Slide-over panel with SurfaceRaised contrast.",
      open,
      children: Text({ text: "Press Escape or click Done to close." }),
    })
  );
  const overlay = created("Overlay");
  assert.ok(overlay && overlay.props.modal === true, "drawer uses Overlay modal");
  assert.equal(overlay.props.role, "dialog");
  assert.equal(
    resolved(overlay.props.description),
    "Slide-over panel with SurfaceRaised contrast."
  );
  assert.equal(overlay.props.motion, undefined, "drawer motion lives on panel style");
  const styles = ops.filter((o) => o.op === "registerStyles").map((o) => o.styles);
  const face = styles.map((t) => t[overlay.props.style]).filter(Boolean).pop();
  assert.ok(face, "drawer panel style registered");
  assert.deepEqual(face.radius, [22, 0, 0, 22]);
  assert.equal(face.w, 360);
  assert.equal(face.animate.duration, 240);
  assert.deepEqual(face.enter, { translatePercent: [100, 0], opacity: 0 });
  assert.deepEqual(face.exit, { translatePercent: [100, 0], opacity: 0 });
}
{
  reset();
  const open = signal(false);
  __mountComponent(() =>
    UIArcCombobox({
      label: "Airport",
      options: ["LHR", "JFK"],
      open,
      onOpenChange: (next) => open.set(next),
    })
  );
  assert.ok(created("Overlay"), "combobox uses Overlay");
  const editor = created("Input", (o) => resolved(o.props.label) === "Airport");
  assert.ok(editor);
  assert.equal(resolved(editor.props.role), "combobox");
  assert.equal(resolved(editor.props.invalid), false, "field context invalid wired to editor");
  const shell = created("Row", (o) => o.props.group === true && eventFor(o, "click"));
  assert.ok(shell, "combobox shell is a clickable focus group");
  const overlay = created("Overlay");
  assert.equal(overlay.props.label, undefined, "combobox panel listbox is unnamed");
  const toggle = created("ButtonBase", (o) => resolved(o.props.label) === "Toggle options");
  assert.ok(toggle);
  assert.equal(resolved(toggle.props.keepFocus), true, "toggle keeps focus in editor");
  assert.equal(resolved(toggle.props.accessExpanded), false, "toggle exposes expanded state");
  clickNode(toggle);
  assert.equal(open.get(), true, "toggle opens combobox");
  const option = created("Row", (o) => o.props.role === "option" && resolved(o.props.label) === "LHR");
  assert.ok(option, "combobox options render as rows");
  assert.equal(option.props.focusable, undefined, "combobox option rows are not focusable");
  assert.equal(resolved(option.props.keepFocus), true, "combobox options keep focus in editor");
}
{
  reset();
  const value = signal("PNG");
  __mountComponent(() =>
    UIArcListbox({
      label: "Export format",
      options: ["PNG", "JPEG", "WebP", "SVG"],
      value,
    })
  );
  const list = created("Column", (o) => o.props.role === "listbox");
  assert.ok(list, "listbox container");
  assert.equal(resolved(list.props.focusable), true, "listbox container is the focusable control");
  assert.equal(list.props.focusGroup, undefined, "listbox options do not use a focus group");
  assert.equal(list.props.group, true, "listbox container lends focus state to active row");
  const png = created("Row", (o) => o.props.role === "option" && resolved(o.props.label) === "PNG");
  assert.ok(png, "listbox option rows");
  assert.equal(png.props.focusable, undefined, "listbox option rows are not focusable");
  assert.equal(resolved(png.props.accessSelected), true);
  fireKey(list, "down");
  fireKey(list, "enter");
  assert.equal(value.get(), "JPEG", "Down + Enter chooses the next listbox option");
}
{
  reset();
  const open = signal(false);
  __mountComponent(() =>
    UIArcTooltip({ label: "Save", text: "Add to reading list", open })
  );
  assert.equal(created("Overlay") !== undefined, true, "tooltip uses Overlay");
  assert.equal(created("Overlay").props.role, "tooltip");
  assert.ok(created("ButtonBase", (o) => resolved(o.props.label) === "Save"));
}

// Wave 9B overlays: reference trigger ARIA/anchor semantics, unnamed popup
// panels, hidden hover-card content, body exit and tooltip pointer following.
{
  reset();
  const open = signal(false);
  __mountComponent(() =>
    UIArcPopover({
      anchor: "Editor options",
      open,
      bodyStyle: { gap: 7 },
      children: Text({ text: "Wrap lines" }),
    })
  );
  const overlay = created("Overlay");
  assert.equal(overlay.props.label, undefined, "popover without title has no panel label");
  assert.equal(overlay.props.role, undefined, "popover panel has no forced dialog role");
  const wrapper = created("Box", (o) => o.props.role === "none");
  assert.ok(wrapper, "popover wrapper removes the extra accessibility group node");
  const trigger = created("ButtonBase", (o) => resolved(o.props.label) === "Editor options");
  assert.ok(trigger);
  clickNode(trigger);
  assert.equal(open.get(), true, "popover trigger opens");
  const bodyStyles = ops
    .filter((o) => o.op === "registerStyles")
    .flatMap((o) => Object.values(o.styles));
  const body = bodyStyles.find((s) => s && s.gap === 7);
  assert.ok(
    body && body.exit && body.exit.opacity === 0 && body.animate && body.animate.exitDuration === 1,
    "popover body opts into immediate child retirement during panel exit"
  );
}
{
  reset();
  const open = signal(false);
  function CustomTrigger(props) {
    return jsx(UIArcButton, { label: "Custom trigger", text: "Custom trigger", ...props });
  }
  __mountComponent(() =>
    UIArcPopover({
      trigger: jsx(CustomTrigger, {}),
      open,
      title: "Details",
      children: Text({ text: "Body" }),
    })
  );
  const trigger = created("ButtonBase", (o) => resolved(o.props.label) === "Custom trigger");
  assert.ok(trigger, "custom popover trigger rendered");
  assert.equal(
    resolved(latestProp(trigger, "accessExpanded")),
    false,
    "custom component trigger mirrors expanded state until opened"
  );
  const wrapper = created("Box", (o) => o.props.role === "none" && eventFor(o, "click"));
  assert.ok(wrapper);
  clickNode(wrapper);
  assert.equal(open.get(), true, "custom popover trigger toggles through its wrapper");
  assert.equal(resolved(latestProp(trigger, "accessExpanded")), true, "custom trigger expanded updates");
}
{
  reset();
  const open = signal(false);
  __mountComponent(() =>
    UIArcPopconfirm({
      triggerLabel: "Revoke token",
      title: "Revoke token?",
      message: "Cannot be undone.",
      confirmLabel: "Revoke",
      cancelLabel: "Cancel",
      destructive: true,
      open,
    })
  );
  const overlay = created("Overlay");
  assert.equal(overlay.props.role, undefined, "popconfirm panel is an unnamed popup");
  assert.equal(overlay.props.label, undefined, "popconfirm panel does not label itself");
  assert.ok(created("Text", (o) => o.props.role === "heading"), "popconfirm title is a heading");
  assert.equal(created("Dialog"), undefined, "popconfirm does not use a dialog host");
  const trigger = created("ButtonBase", (o) => resolved(o.props.label) === "Revoke token");
  assert.ok(trigger);
  clickNode(trigger);
  assert.equal(open.get(), true, "popconfirm trigger opens");
  const cancel = created("ButtonBase", (o) => resolved(o.props.label) === "Cancel");
  const confirm = created("ButtonBase", (o) => resolved(o.props.label) === "Revoke");
  assert.ok(cancel && confirm, "popconfirm actions rendered");
  clickNode(cancel);
  assert.equal(open.get(), false, "Cancel closes popconfirm");
  clickNode(confirm);
  assert.equal(open.get(), false, "Confirm closes popconfirm");
}
{
  reset();
  const open = signal(false);
  __mountComponent(() =>
    UIArcPreviewCard({
      triggerLabel: "Hover for profile card",
      delay: -1,
      closeDelay: -1,
      open,
      children: Text({ text: "Profile summary" }),
    })
  );
  const overlay = created("Overlay");
  assert.equal(overlay.props.role, "none", "hover card panel hides from accessibility");
  assert.equal(overlay.props.label, undefined, "hover card panel is unnamed");
  assert.equal(overlay.props.align, "center");
  assert.equal(overlay.props.offset, 0, "hover card sits flush under its trigger");
  const body = created("Column", (o) => o.props.accessHidden === true);
  assert.ok(body, "hover card content is accessibility-hidden");
  const trigger = created("ButtonBase", (o) => resolved(o.props.label) === "Hover for profile card");
  assert.ok(trigger);
  assert.ok(eventFor(trigger, "focuschange"), "hover card wires trigger focus changes");
  assert.equal(open.get(), false);
  fireNodeEvent(trigger, "focuschange", { value: true });
  assert.equal(open.get(), true, "focus opens hover card");
  fireNodeEvent(trigger, "focuschange", { value: false });
  assert.equal(open.get(), false, "focus loss closes hover card");
}
{
  reset();
  const open = signal(false);
  __mountComponent(() =>
    UIArcTooltip({
      text: "Tracks cursor position",
      trigger: jsx(UIArcButton, { label: "Follow pointer", text: "Follow pointer", variant: "ghost" }),
      followsPointer: true,
      hoverDelay: -1,
      open,
      onOpenChange: (next) => open.set(next),
    })
  );
  const trigger = created("ButtonBase", (o) => resolved(o.props.label) === "Follow pointer");
  assert.ok(trigger);
  assert.equal(
    resolved(latestProp(trigger, "description")),
    "Tracks cursor position",
    "tooltip description is forwarded onto the trigger"
  );
  assert.ok(eventFor(trigger, "focuschange"), "tooltip listens to trigger focus");
  const wrapper = created("Box", (o) => o.props.role === "none" && eventFor(o, "pointermove"));
  assert.ok(wrapper, "follow-pointer tooltip tracks pointer moves on its wrapper");
  const childIds = ops
    .filter((o) => o.op === "insertChild" && o.parent === wrapper.id)
    .map((o) => o.child);
  const pointerAnchor = ops.find(
    (o) => o.op === "createNode" && childIds.includes(o.id) && o.type === "Box"
  );
  assert.ok(pointerAnchor, "follow-pointer tooltip creates its zero-size pointer anchor");
  fireNodeEvent(wrapper, "pointermove", {
    type: "pointer",
    kind: "move",
    x: 16,
    y: 12,
    windowX: 40,
    windowY: 36,
  });
  const anchorStyle = styleOf(pointerAnchor);
  assert.equal(anchorStyle.left, 16, "pointer anchor tracks local x");
  assert.equal(anchorStyle.top, 12, "pointer anchor tracks local y");
  assert.equal(anchorStyle.w, 0, "pointer anchor collapses to a point");
  assert.equal(anchorStyle.h, 0, "pointer anchor collapses to a point");
  fireNodeEvent(trigger, "focuschange", { value: true });
  assert.equal(open.get(), true, "focus opens tooltip");
  clickNode(trigger);
  assert.equal(open.get(), false, "click hides tooltip");
}
{
  reset();
  for (const component of [
    UIArcAutocomplete,
    UIArcAlertDialog,
    UIArcDrawer,
    UIArcContextMenu,
    UIArcMenubar,
    UIArcPreviewCard,
  ]) {
    assert.equal(typeof component, "function");
  }
}

// FloatingPanel: non-modal portal, bounds constraint, arrow nudge and Escape cancel.
{
  reset();
  const open = signal(false);
  const bounds = signal({ x: 80, y: 120, width: 264, height: 184 });
  __mountComponent(() =>
    HeadlessFloatingPanel({
      open,
      bounds,
      minimum: { width: 190, height: 150 },
      triggerLabel: "View options",
      title: "Canvas",
      closeLabel: "Done",
      showClose: true,
      children: Text({ text: "Panel body" }),
    })
  );
  const trigger = created("ButtonBase", (o) => resolved(o.props.label) === "View options");
  assert.ok(trigger);
  const portal = created("Portal");
  assert.ok(portal && latestProp(portal, "modal") === false);
  clickNode(trigger);
  assert.equal(open.get(), true);
  const move = created("Box", (o) => resolved(o.props.label) === "Move panel");
  const resize = created("Box", (o) => resolved(o.props.label) === "Resize panel");
  assert.ok(move && resize);
  fireKey(move, "right");
  assert.equal(bounds.get().x, 88);
  fireKey(move, "down");
  assert.equal(bounds.get().y, 128);
  fireKey(resize, "right");
  assert.equal(bounds.get().width, 272);
  fireKey(resize, "left");
  assert.equal(bounds.get().width, 264);
  firePointer(move, { kind: "press", button: 0, windowX: 100, windowY: 100 });
  firePointer(move, { kind: "move", windowX: 140, windowY: 130 });
  assert.equal(bounds.get().x, 128);
  assert.equal(bounds.get().y, 158);
  fireKey(move, "escape");
  assert.equal(bounds.get().x, 88);
  assert.equal(bounds.get().y, 128);
  const close = created("ButtonBase", (o) => resolved(o.props.label) === "Done");
  assert.ok(close);
  clickNode(close);
  assert.equal(open.get(), false);
  assert.equal(errors.length, 0);
}

// Picker interaction parity: suggestion matching order, active descendant
// highlight wiring, FieldContext label/error forwarding, tag remove/commit.
{
  assert.deepEqual(
    matchSuggestions(["tail-logs", "scale-workers", "deploy-prod"], "s", false),
    ["scale-workers", "tail-logs"],
    "prefix matches rank before substring matches"
  );
  assert.deepEqual(
    matchSuggestions(["Deploy", "deploy-prod", "redeploy"], "deploy", true),
    ["deploy-prod", "redeploy"],
    "free-text autocomplete excludes an exact match"
  );

  reset();
  const autoValue = signal("deploy");
  __mountComponent(() =>
    UIArcAutocomplete({
      label: "Action",
      placeholder: "Type or pick an action...",
      suggestions: ["deploy-prod", "deploy-staging", "rollback-release"],
      value: autoValue,
    })
  );
  const autoInput = created("Input", (o) => resolved(o.props.label) === "Action");
  assert.ok(autoInput, "autocomplete editor");
  assert.equal(autoInput.props.role, "combobox");
  assert.equal(resolved(latestProp(autoInput, "accessExpanded")), false);
  assert.ok(resolved(latestProp(autoInput, "activeDescendant")) == null);
  const autoShell = created("Row", (o) => o.props.role === "group");
  assert.ok(autoShell, "autocomplete group shell");
  assert.equal(resolved(latestProp(autoShell, "accessExpanded")), false);
  const prodRow = created("Row", (o) => o.props.role === "option" && o.props.label === "deploy-prod");
  assert.ok(prodRow, "suggestion option row");
  assert.equal(prodRow.props.keepFocus, true);
  assert.equal(prodRow.props.focusable, undefined, "options are not tab stops");
  const autoToggle = created("ButtonBase", (o) => resolved(o.props.label) === "Toggle options");
  clickNode(autoToggle);
  const autoOverlay = created("Overlay");
  assert.equal(resolved(latestProp(autoOverlay, "open")), true, "toggle opens autocomplete popup");
  assert.equal(resolved(latestProp(autoShell, "accessExpanded")), true);
  const activeRef = resolved(latestProp(autoInput, "activeDescendant"));
  assert.equal(activeRef && activeRef.id, prodRow.id, "editor points at highlighted option");
  assert.equal(resolved(latestProp(prodRow, "accessSelected")), true, "highlighted option selected");
  const autoChange = changeEvent(autoInput);
  __dispatchEvent(autoChange.cbId, JSON.stringify({ type: "change", target: autoInput.id, value: "-p" }));
  __flushForTests();
  assert.equal(resolved(latestProp(autoInput, "activeDescendant"))?.id, prodRow.id);
  const autoKey = eventFor(autoInput, "keydown");
  __dispatchEvent(autoKey.cbId, JSON.stringify({ type: "keydown", target: autoInput.id, key: "enter", mods: [], repeat: false }));
  __flushForTests();
  assert.equal(autoValue.get(), "deploy-prod", "Enter commits highlighted suggestion on keydown");
  assert.equal(resolved(latestProp(autoOverlay, "open")), false);
  assert.equal(errors.length, 0);
}

{
  reset();
  const tags = signal(["Design", "Platform"]);
  __mountComponent(() =>
    UIArcField({
      label: "Labels",
      error: "Add at least one label.",
      children: jsx(UIArcTagInput, {
        label: "",
        placeholder: "Add tag and press Enter",
        suggestions: ["Design", "Platform", "Security", "Mobile"],
        value: tags,
      }),
    })
  );
  const tagInput = created("Input", (o) => o.props.role === "combobox");
  assert.ok(tagInput, "tag editor combobox");
  assert.equal(resolved(latestProp(tagInput, "label")), "Labels", "FieldContext label fallback");
  assert.equal(resolved(latestProp(tagInput, "error")), "Add at least one label.");
  assert.equal(resolved(latestProp(tagInput, "invalid")), true, "FieldContext invalid forwards");
  assert.ok(resolved(latestProp(tagInput, "activeDescendant")) == null);
  const removeDesign = created("Box", (o) => o.props.role === "button" && resolved(o.props.label) === "Remove Design");
  assert.ok(removeDesign, "tag remove button");
  assert.equal(removeDesign.props.keepFocus, true);
  assert.equal(removeDesign.props.focusable, undefined);
  clickNode(removeDesign);
  assert.deepEqual(tags.get(), ["Platform"], "tag remove updates value");
  const removePlatform = latest("Box", (o) => o.props.role === "button" && resolved(o.props.label) === "Remove Platform");
  assert.ok(removePlatform, "retained keyed tag remove button");
  clickNode(removePlatform);
  assert.deepEqual(tags.get(), [], "keyed remove uses current tag value after index shift");
  tags.set(["Platform"]);
  __flushForTests();
  const securityRow = created("Row", (o) => o.props.role === "option" && o.props.label === "Security");
  assert.ok(securityRow, "tag suggestion row");
  assert.equal(securityRow.props.focusable, undefined);
  const tagChange = changeEvent(tagInput);
  __dispatchEvent(tagChange.cbId, JSON.stringify({ type: "change", target: tagInput.id, value: "S" }));
  __flushForTests();
  const tagOverlay = created("Overlay");
  assert.equal(resolved(latestProp(tagOverlay, "open")), true, "typing opens tag suggestions");
  assert.equal(resolved(latestProp(tagInput, "accessExpanded")), true);
  assert.equal(resolved(latestProp(tagInput, "activeDescendant"))?.id, securityRow.id);
  const tagKey = eventFor(tagInput, "keydown");
  const committed = __dispatchEvent(
    tagKey.cbId,
    JSON.stringify({ type: "keydown", target: tagInput.id, key: "enter", mods: [], repeat: false })
  );
  __flushForTests();
  assert.equal(committed, true, "Enter consumes keydown when committing a tag");
  assert.deepEqual(tags.get(), ["Platform", "Security"], "Enter adds highlighted suggestion");
  assert.equal(resolved(latestProp(tagOverlay, "open")), false);
  __dispatchEvent(tagChange.cbId, JSON.stringify({ type: "change", target: tagInput.id, value: "Custom" }));
  __flushForTests();
  __dispatchEvent(tagKey.cbId, JSON.stringify({ type: "keydown", target: tagInput.id, key: "enter", mods: [], repeat: false }));
  __flushForTests();
  assert.deepEqual(tags.get(), ["Platform", "Security", "Custom"], "Enter adds free-form tag");
  assert.equal(errors.length, 0);
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx component tests passed");

