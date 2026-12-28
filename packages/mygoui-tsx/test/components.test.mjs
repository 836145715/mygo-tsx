import assert from "node:assert/strict";
import {
  signal,
  __mountComponent,
  __flushForTests,
} from "@mygo-tsx/core";
import { ops, errors, __resetBridge } from "../../core/test/bridge-stub.mjs";
import {
  UIArcButton,
  HeadlessAccordion,
  HeadlessTabs,
  HeadlessNavigationMenu,
  HeadlessPopover,
  HeadlessMenu,
  HeadlessProgress,
  HeadlessMeter,
} from "../src/index.ts";

function reset() {
  __resetBridge();
  ops.length = 0;
  errors.length = 0;
}

function created(type, pred = () => true) {
  return ops.find((o) => o.op === "createNode" && o.type === type && pred(o));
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

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx component tests passed");
