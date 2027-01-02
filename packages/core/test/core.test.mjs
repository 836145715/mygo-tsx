import assert from "node:assert/strict";
import {
  signal,
  windowSize,
  memo,
  effect,
  batch,
  onCleanup,
  Show,
  For,
  jsx,
  Dynamic,
  Column,
  Row,
  Box,
  ScrollView,
  Text,
  RichText,
  Button,
  Input,
  OneTimeCodeInput,
  widget,
  Grid,
  Split,
  Tabs,
  Sidebar,
  List,
  Table,
  Tree,
  Select,
  Toggle,
  ToggleBase,
  CheckboxBase,
  SwitchBase,
  RadioGroup,
  RadioBase,
  Slider,
  RangeSlider,
  Icon,
  Image,
  Svg,
  Canvas,
  ShaderBox,
  Draw,
  DrawOver,
  Badge,
  Divider,
  Progress,
  ButtonBase,
  TabsBase,
  ComboboxBase,
  Popover,
  PopoverBase,
  Overlay,
  Popup,
  Portal,
  Dialog,
  DialogBase,
  Menu,
  Toast,
  Shortcut,
  ThemeProvider,
  ThemeScope,
  createContext,
  useContext,
  useTheme,
  useTokens,
  useThemeToken,
  defineDevState,
  createRef,
  ref,
  measureText,
  animatedNumber,
  buildVirtualOffsets,
  virtualRange,
  virtualGridRange,
  virtualScrollToIndex,
  projectVelocity,
  rubberBand,
  nearestPoint,
  __mountComponent,
  __dispatchEvent,
  __mygo_export_dev_state,
  __mygo_restore_dev_state,
  __flushForTests,
} from "../src/index.ts";
import {
  ops,
  errors,
  windowSizeCalls,
  windowSizeSubscriptions,
  focusCalls,
  setChangedCalls,
  boundsCalls,
  scrollIntoViewCalls,
  scrollToCalls,
  scrollByCalls,
  scrollMetricsCalls,
  __setNextBounds,
  __setNextScrollMetrics,
  measureTextCalls,
  __setNextMeasureText,
  inputSelectionCalls,
  __setNextInputSelection,
  __resetBridge,
} from "./bridge-stub.mjs";
import { runHmrTests } from "./hmr.test.mjs";
import { runHmrM2CoreTests } from "./hmr-m2.test.mjs";
import { runHmrM3CoreTests } from "./hmr-m3.test.mjs";
import { runP0RegressionTests } from "./p0-regressions.test.mjs";
import { runP1HardeningTests } from "./p1-hardening.test.mjs";
import { runHostCoreTests } from "./host.test.mjs";
import { runAfterFrameCoreTests } from "./afterframe.test.mjs";

function reset() {
  __resetBridge();
}

// ---------------------------------------------------------------------------
// Reactive primitives

{
  reset();
  const a = signal(1);
  const b = signal(10);
  let runs = 0;
  let seen = 0;
  effect(() => {
    runs++;
    seen = a.get() + b.get();
  });
  assert.equal(runs, 1);
  assert.equal(seen, 11);

  // Updates are batched into one effect run.
  batch(() => {
    a.set(2);
    b.set(20);
  });
  __flushForTests();
  assert.equal(runs, 2);
  assert.equal(seen, 22);

  a.set(3);
  __flushForTests();
  assert.equal(runs, 3);
  assert.equal(seen, 23);
  // Setting an equal value does not rerun effects.
  a.set(3);
  __flushForTests();
  assert.equal(runs, 3);

  // update() helper.
  a.update((n) => n + 10);
  __flushForTests();
  assert.equal(a.get(), 13);
  assert.equal(runs, 4);

  // peek() reads without subscribing.
  let peekRuns = 0;
  let peeked = 0;
  effect(() => {
    peekRuns++;
    peeked = b.peek();
  });
  b.set(21);
  __flushForTests();
  assert.equal(peekRuns, 1);
  assert.equal(peeked, 20);
}

{
  reset();
  const n = signal(2);
  let memoRuns = 0;
  const doubled = memo(() => {
    memoRuns++;
    return n.get() * 2;
  });
  assert.equal(doubled(), 4);
  assert.equal(memoRuns, 1);

  let observed = 0;
  let effectRuns = 0;
  effect(() => {
    effectRuns++;
    observed = doubled();
  });
  assert.equal(observed, 4);
  n.set(5);
  __flushForTests();
  assert.equal(doubled(), 10);
  assert.equal(observed, 10);
  assert.equal(memoRuns, 2);
  // Re-reading unchanged memo does not recompute.
  assert.equal(doubled(), 10);
  assert.equal(memoRuns, 2);
  n.set(5);
  __flushForTests();
  assert.equal(effectRuns, 2);
}

{
  reset();
  const show = signal(true);
  let cleanups = 0;
  effect(() => {
    if (show.get()) {
      onCleanup(() => cleanups++);
    }
  });
  show.set(false);
  __flushForTests();
  assert.equal(cleanups, 1);
  show.set(true);
  __flushForTests();
  assert.equal(cleanups, 1);
}

// ---------------------------------------------------------------------------
// Window size signal: cached, defaults until bound, native resize dispatch
{
  reset();
  const size = windowSize();
  assert.equal(size.get().width, 920);
  assert.equal(size.get().height, 700);
  assert.equal(windowSizeCalls, 1);
  assert.equal(windowSizeSubscriptions.length, 1);
  assert.equal(windowSize(), size);
  assert.equal(windowSizeCalls, 1);
  const cbId = windowSizeSubscriptions[0];
  __dispatchEvent(cbId, JSON.stringify({ width: 640, height: 480 }));
  __flushForTests();
  assert.deepEqual(size.get(), { width: 640, height: 480 });
  __dispatchEvent(cbId, JSON.stringify({ width: 1280, height: 800 }));
  __flushForTests();
  assert.deepEqual(size.get(), { width: 1280, height: 800 });
  // Invalid payloads are ignored instead of zeroing the layout.
  __dispatchEvent(cbId, JSON.stringify({ width: 0, height: 0 }));
  __flushForTests();
  assert.deepEqual(size.get(), { width: 1280, height: 800 });
}

// ---------------------------------------------------------------------------
// Components: once, getter props, mount/unmount

{
  reset();
  const count = signal(0);
  let renders = 0;
  function App() {
    renders++;
    return Column({
      children: [
        Text({ children: ["Count: ", () => count.get()] }),
        Button({ children: "Increment", onClick: () => count.update((n) => n + 1) }),
      ],
    });
  }
  const rootId = __mountComponent(App);
  assert.ok(rootId > 0);
  assert.equal(renders, 1);

  const creates = ops.filter((o) => o.op === "createNode");
  assert.equal(creates.length, 4); // wrapper Box + Column + Text + Button
  assert.ok(creates.some((o) => o.type === "Box"));
  const textNode = creates.find((o) => o.type === "Text");
  assert.ok(textNode);
  assert.equal(textNode.props.text, "Count: 0");
  assert.ok(ops.some((o) => o.op === "batchCommit"));
  assert.ok(ops.some((o) => o.op === "addEvent" && o.event === "click"));

  // Updating signal updates only the text prop and does not run App again.
  ops.length = 0;
  count.set(1);
  __flushForTests();
  assert.equal(renders, 1);
  const setProps = ops.filter((o) => o.op === "setProp");
  assert.equal(setProps.length, 1);
  assert.equal(setProps[0].id, textNode.id);
  assert.equal(setProps[0].key, "text");
  assert.equal(setProps[0].value, "Count: 1");
  assert.ok(ops.some((o) => o.op === "batchCommit"));

  // Click event dispatches through __mygo_dispatch(cbId, payloadJson).
  ops.length = 0;
  const addEvent = ops.find((o) => o.op === "addEvent"); // already cleared; find cb id from callback event?
}

// Button click event delivery with a fresh mount so the cbId is available.
{
  reset();
  const count = signal(0);
  let renders = 0;
  function App() {
    renders++;
    return Button({ children: () => "Clicks:" + count.get(), onClick: () => count.update((n) => n + 1) });
  }
  __mountComponent(App);
  const addEvent = ops.find((o) => o.op === "addEvent");
  assert.ok(addEvent && addEvent.event === "click");
  ops.length = 0;
  __dispatchEvent(addEvent.cbId, JSON.stringify({ type: "click", target: addEvent.id }));
  __flushForTests();
  assert.equal(count.get(), 1);
  assert.equal(renders, 1);
  const set = ops.find((o) => o.op === "setProp");
  assert.ok(set && set.key === "text" && set.value === "Clicks:1");

  // Callback exceptions are captured and reported, not thrown.
  reset();
  function Boom() {
    return Button({ children: "Boom", onClick: () => { throw new Error("callback boom"); } });
  }
  __mountComponent(Boom);
  const ev = ops.find((o) => o.op === "addEvent");
  ops.length = 0;
  __dispatchEvent(ev.cbId, "{}");
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /callback boom/);
}

// ---------------------------------------------------------------------------
// Show: conditional branch insert/remove, cleanup

{
  reset();
  const on = signal(false);
  let cleanups = 0;
  function Branch() {
    onCleanup(() => cleanups++);
    return Text({ children: "shown" });
  }
  function App() {
    return Column({
      children: [
        Show({
          when: () => on.get(),
          fallback: Text({ children: "hidden" }),
          children: { kind: "component", component: Branch, props: {} },
        }),
      ],
    });
  }
  __mountComponent(App);
  const createdTypes = () =>
    ops
      .filter((o) => o.op === "createNode" && o.type === "Text")
      .map((o) => o.props.text);
  assert.deepEqual(createdTypes(), ["hidden"]);

  ops.length = 0;
  on.set(true);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "createNode" && o.props.text === "shown"));
  assert.ok(ops.some((o) => o.op === "insertChild"));
  assert.ok(ops.some((o) => o.op === "removeChild"));

  ops.length = 0;
  on.set(false);
  __flushForTests();
  assert.equal(cleanups, 1);
  assert.ok(ops.some((o) => o.op === "removeChild"));
  assert.ok(ops.some((o) => o.op === "insertChild"));
  // Toggling the same boolean value does not rerun/recreate.
  ops.length = 0;
  on.set(false);
  __flushForTests();
  assert.equal(ops.length, 0);
}

// ---------------------------------------------------------------------------
// For: keyed reuse, move, remove + cleanup

{
  reset();
  const items = signal(["a", "b", "c"]);
  let renders = 0;
  let cleanups = 0;
  function App() {
    return Column({
      children: [
        For({
          each: () => items.get(),
          key: (item) => item,
          children: (item) => {
            renders++;
            onCleanup(() => cleanups++);
            return Text({ children: "row-" + item });
          },
        }),
      ],
    });
  }
  __mountComponent(App);
  const textCreates = () =>
    ops.filter((o) => o.op === "createNode" && o.type === "Text").map((o) => o.props.text);
  assert.deepEqual(textCreates(), ["row-a", "row-b", "row-c"]);
  assert.equal(renders, 3);

  // Reorder reuses rows (no new renders/cleanups) and moves children.
  ops.length = 0;
  items.set(["c", "a", "b"]);
  __flushForTests();
  assert.equal(renders, 3);
  assert.equal(cleanups, 0);
  assert.equal(ops.filter((o) => o.op === "removeChild").length, 0);
  assert.ok(ops.some((o) => o.op === "insertChild"));

  // Remove one row: its cleanup runs, other rows remain.
  ops.length = 0;
  items.set(["c", "a"]);
  __flushForTests();
  assert.equal(renders, 3);
  assert.equal(cleanups, 1);
  assert.equal(ops.filter((o) => o.op === "removeChild").length, 1);
  assert.equal(ops.filter((o) => o.op === "createNode").length, 0);

  // Removing the remaining rows disposes them (one earlier + two now).
  ops.length = 0;
  items.set(["c", "a", "b"]);
  __flushForTests();
  assert.equal(renders, 4);
  items.set(["c"]);
  __flushForTests();
  assert.equal(cleanups, 3);
}

// JSX-compiled <For key={fn}> passes key as jsx's third argument; it must
// still reach For's key function instead of being dropped (index keys).
{
  reset();
  const items = signal(["a", "b", "c"]);
  let renders = 0;
  let cleanups = 0;
  function App() {
    return jsx(
      Column,
      {
        children: jsx(
          For,
          {
            each: () => items.get(),
            children: (item) => {
              renders++;
              onCleanup(() => cleanups++);
              return Text({ children: "jsxkey-" + item });
            },
          },
          (item) => item,
        ),
      },
    );
  }
  __mountComponent(App);
  assert.equal(renders, 3);
  ops.length = 0;
  items.set(["c", "a", "b"]);
  __flushForTests();
  assert.equal(renders, 3);
  assert.equal(cleanups, 0);
  assert.equal(ops.filter((o) => o.op === "removeChild").length, 0);
  assert.ok(ops.some((o) => o.op === "insertChild"));
  // An explicit props.key still wins over the jsx key argument.
  reset();
  const explicit = signal(["p", "q"]);
  let explicitRenders = 0;
  function App2() {
    return jsx(
      Column,
      {
        children: jsx(
          For,
          {
            each: () => explicit.get(),
            key: (item) => item,
            children: (item) => {
              explicitRenders++;
              return Text({ children: "explicit-" + item });
            },
          },
          () => "ignored-key",
        ),
      },
    );
  }
  __mountComponent(App2);
  explicit.set(["q", "p"]);
  __flushForTests();
  assert.equal(explicitRenders, 2);
  assert.equal(errors.length, 0);
}

// ---------------------------------------------------------------------------
// Input value getter / event and editor basics

{
  reset();
  const name = signal("");
  function App() {
    return Input({
      value: () => name.get(),
      placeholder: "Your name",
      onChange: (e) => name.set(e.value || ""),
    });
  }
  __mountComponent(App);
  const inputNode = ops.find((o) => o.op === "createNode" && o.type === "Input");
  assert.ok(inputNode);
  assert.equal(inputNode.props.placeholder, "Your name");
  assert.equal(inputNode.props.value, "");
  const changeEvent = ops.find((o) => o.op === "addEvent" && o.event === "change");
  assert.ok(changeEvent);
  ops.length = 0;
  __dispatchEvent(changeEvent.cbId, JSON.stringify({ type: "change", target: changeEvent.id, value: "Ada", nativeSeq: 1 }));
  __flushForTests();
  assert.equal(name.get(), "Ada");
  // The controlled model equals the native event value, so the mirror is
  // updated without echoing a redundant setProp back to the native input.
  const echo = ops.find((o) => o.op === "setProp" && o.key === "value");
  assert.equal(echo, undefined);
}

// OneTimeCodeInput descriptor: native host node, signal value unwrapping and
// complete/change events.
{
  reset();
  const code = signal("482");
  let completed = "";
  function App() {
    return OneTimeCodeInput({
      label: "Verification code",
      value: code,
      length: 6,
      groups: [3, 3],
      validation: "alphanumeric",
      masked: true,
      onComplete: (e) => { completed = String(e.value || ""); },
    });
  }
  __mountComponent(App);
  const otp = ops.find((o) => o.op === "createNode" && o.type === "OneTimeCodeInput");
  assert.ok(otp);
  assert.equal(otp.props.label, "Verification code");
  assert.equal(otp.props.value, "482");
  assert.equal(otp.props.length, 6);
  assert.deepEqual(otp.props.groups, [3, 3]);
  assert.equal(otp.props.validation, "alphanumeric");
  assert.equal(otp.props.masked, true);
  const completeEvent = ops.find((o) => o.op === "addEvent" && o.event === "complete");
  assert.ok(completeEvent);
  __dispatchEvent(completeEvent.cbId, JSON.stringify({ type: "complete", target: completeEvent.id, value: "482910" }));
  __flushForTests();
  assert.equal(completed, "482910");
  assert.equal(code.get(), "482");
  assert.equal(errors.length, 0);
}

// ---------------------------------------------------------------------------
// Phase 2 component descriptors

{
  reset();
  const open = signal(false);
  const selected = signal(1);
  const count = signal(2);
  function App() {
    return Column({
      children: [
        Grid({ columns: 2, rows: ["auto", "1fr"], children: [Text({ children: "g" })] }),
        Split({ size: () => 220, orientation: "horizontal", children: [Text({ children: "l" }), Text({ children: "r" })] }),
        Tabs({
          labels: ["One", "Two"],
          selected: () => selected.get(),
          onChange: (e) => selected.set(Number(e.value)),
          children: [Text({ children: "p1" }), Text({ children: "p2" })],
        }),
        Sidebar({ selected: "inbox", items: [{ id: "inbox", label: "Inbox" }] }),
        List({ items: [{ key: "a", text: "Alpha" }], selected: "a" }),
        Table({ columns: [{ title: "Name" }], items: [{ key: "1", cells: ["A"] }] }),
        Tree({ items: [{ key: "r", text: "Root", children: [{ key: "c", text: "Child" }] }], expanded: ["r"] }),
        Select({ options: ["Free", "Pro"], value: "Free" }),
        Toggle({ label: "Bold", checked: count, onChange: () => {} }),
        ToggleBase({ label: "ToggleBase", checked: count, onChange: () => {}, children: Text({ children: "tb" }) }),
        CheckboxBase({ label: "CheckboxBase", checked: count, onChange: () => {}, children: Text({ children: "cb" }) }),
        SwitchBase({ label: "SwitchBase", checked: count, onChange: () => {}, children: Text({ children: "sw" }) }),
        RadioGroup({ label: "Radios", value: "a", onChange: () => {}, children: [
          RadioBase({ value: "a", label: "A", children: Text({ children: "A" }) }),
        ] }),
        Slider({ label: "Level", value: count, min: 0, max: 10, step: 1, onChange: () => {} }),
        RangeSlider({ label: "Span", value: [1, 5], min: 0, max: 10, step: 1, onChange: () => {} }),
        Icon({ svg: "<svg/>" }),
        Image({ src: "data:image/png;base64,AA==", fit: "cover" }),
        Badge({ children: () => "badge-" + count.get() }),
        Divider({}),
        Progress({ value: 0.5 }),
        ButtonBase({ children: "base" }),
        TabsBase({ selected: () => selected.get(), children: [Text({ children: "tab" })] }),
        ComboboxBase({ options: ["A", "B"], value: "A" }),
        Popover({ anchor: "More", open: () => open.get(), onChange: (e) => open.set(Boolean(e.value)), children: Text({ children: "pop" }) }),
        PopoverBase({ anchor: "MoreBase", open: open, children: Text({ children: "popbase" }) }),
        Dialog({ open: open, onChange: () => {}, children: Text({ children: "dlg" }) }),
        DialogBase({ open: open, children: Text({ children: "dlgbase" }) }),
        Menu({ label: "Sort", items: [{ label: "Name", value: "name" }], onSelect: () => {} }),
        Toast({ title: "Saved", timeout: -1 }),
        Shortcut({ keyName: "k", mods: ["ctrl"], onTrigger: () => {} }),
        ThemeProvider({ theme: "dark", spacing: 3, children: Text({ children: "themed" }) }),
      ],
    });
  }
  __mountComponent(App, { streamId: 1 });
  const creates = ops.filter((o) => o.op === "createNode");
  const types = new Set(creates.map((o) => o.type));
  for (const name of [
    "Grid", "Split", "Tabs", "Sidebar", "List", "Table", "Tree", "Select",
    "Toggle", "ToggleBase", "CheckboxBase", "SwitchBase", "RadioGroup", "RadioBase", "Slider", "RangeSlider",
    "Icon", "Image", "Badge", "Divider", "Progress", "ButtonBase",
    "TabsBase", "ComboboxBase", "Popover", "PopoverBase", "Dialog", "DialogBase",
    "Menu", "Toast", "Shortcut", "ThemeProvider",
  ]) {
    assert.ok(types.has(name), "missing descriptor for " + name);
  }
  const grid = creates.find((o) => o.type === "Grid");
  assert.equal(grid.props.columns, 2);
  const toggle = creates.find((o) => o.type === "Toggle");
  assert.equal(toggle.props.checked, 2); // Signal converted to getter and read
  const checkboxBase = creates.find((o) => o.type === "CheckboxBase");
  assert.equal(checkboxBase.props.checked, 2);
  const slider = creates.find((o) => o.type === "Slider");
  assert.equal(slider.props.value, 2);
  const rangeSlider = creates.find((o) => o.type === "RangeSlider");
  assert.deepEqual(rangeSlider.props.value, [1, 5]);
  const radioBase = creates.find((o) => o.type === "RadioBase");
  assert.equal(radioBase.props.value, "a");
  const popover = creates.find((o) => o.type === "Popover");
  assert.equal(popover.props.open, false);
  assert.ok(ops.some((o) => o.op === "addEvent" && o.event === "change"));
  assert.ok(ops.some((o) => o.op === "addEvent" && o.event === "select"));
  assert.ok(ops.some((o) => o.op === "addEvent" && o.event === "trigger"));
  // Toggle checked Signal getter updates as prop when signal changes.
  ops.length = 0;
  count.set(5);
  __flushForTests();
  const setProps = ops.filter((o) => o.op === "setProp");
  assert.ok(setProps.some((o) => o.key === "checked" && o.value === 5));
  assert.ok(setProps.some((o) => o.key === "text" && o.value === "badge-5"));
  // Custom widget helper emits a host descriptor of the registered name.
  reset();
  const MyWidget = widget("MyHostWidget");
  function Wrapper() {
    return MyWidget({ streamId: 7, label: "x" });
  }
  __mountComponent(Wrapper);
  assert.ok(ops.some((o) => o.op === "createNode" && o.type === "MyHostWidget" && o.props.streamId === 7));
}

// ---------------------------------------------------------------------------
// Phase 3 descriptors: declarative animation merge + graphics escape hatches

{
  reset();
  const style = signal({ w: 40 });
  function App() {
    return Column({
      children: [
        Box({
          label: "animated",
          enter: { opacity: 0, y: 8 },
          exit: { opacity: 0, y: -4 },
          animate: { spring: { preset: "snappy", duration: 200, bounce: 0.1 }, colors: true, opacity: true },
          matchId: "hero-card",
          style: { w: 120, h: 60, bg: "accent" },
        }),
        Box({
          label: "dynamic-animated",
          animate: { duration: 150, easing: "easeOut", opacity: true },
          style: () => style.get(),
        }),
        Box({
          label: "keyframed",
          keyframes: { duration: 800, repeat: "forever", rotate: [0, 360] },
          style: { w: 50, h: 50 },
        }),
        Svg({ svg: "<svg/>", fit: "contain" }),
        Svg({ content: "<svg/>" }),
        Canvas({
          commands: [["rect", 0, 0, 8, 8, "#ff0000"], ["line", 0, 0, 8, 8, 1, "accent"]],
          width: 16,
          height: 16,
        }),
        ShaderBox({ preset: "wave", uniforms: { speed: 1, colorA: "#ff0000" }, fps: 30, radius: 4 }),
      ],
    });
  }
  __mountComponent(App);
  const creates = ops.filter((o) => o.op === "createNode");
  const types = new Set(creates.map((o) => o.type));
  for (const name of ["Svg", "Canvas", "ShaderBox"]) {
    assert.ok(types.has(name), "missing descriptor for " + name + "; types=" + Array.from(types).join(",") + "; errors=" + JSON.stringify(errors));
  }
  const stylesRegistered = ops.filter((o) => o.op === "registerStyles").flatMap((o) => Object.values(o.styles));
  const animated = creates.find((o) => o.props.label === "animated");
  assert.ok(animated);
  // Animation props are compiled into the interned style bundle, not sent as
  // separate node props.
  assert.equal(animated.props.enter, undefined);
  assert.equal(animated.props.exit, undefined);
  assert.equal(animated.props.animate, undefined);
  assert.equal(animated.props.matchId, undefined);
  const animatedStyle = stylesRegistered.find((s) => s.matchId === "hero-card");
  assert.ok(animatedStyle, "matchId/animate merge missing from style spec");
  assert.deepEqual(animatedStyle.enter, { opacity: 0, y: 8 });
  assert.deepEqual(animatedStyle.exit, { opacity: 0, y: -4 });
  assert.equal(animatedStyle.animate.spring.preset, "snappy");
  assert.equal(animatedStyle.w, 120);

  const dyn = creates.find((o) => o.props.label === "dynamic-animated");
  assert.ok(dyn);
  const dynStyleId = dyn.props.style;
  const dynStyle = stylesRegistered.find((s) => s.w === 40);
  assert.ok(dynStyle && dynStyle.animate && dynStyle.animate.duration === 150);

  // keyframes shorthand merges into the style bundle like animate/matchId.
  const keyframed = creates.find((o) => o.props.label === "keyframed");
  assert.ok(keyframed);
  assert.equal(keyframed.props.keyframes, undefined);
  const keyframeStyle = stylesRegistered.find((s) => s.w === 50 && s.keyframes);
  assert.ok(keyframeStyle, "keyframes shorthand merge missing from style spec");
  assert.equal(keyframeStyle.keyframes.duration, 800);
  assert.equal(keyframeStyle.keyframes.repeat, "forever");
  assert.deepEqual(keyframeStyle.keyframes.rotate, [0, 360]);
  // Changing the style getter re-registers a merged style with the animation
  // intent intact (no JS frame callback / rAF).
  ops.length = 0;
  style.set({ w: 90 });
  __flushForTests();
  const setProp = ops.find((o) => o.op === "setProp" && o.key === "style");
  assert.ok(setProp && setProp.id === dyn.id && setProp.value !== dynStyleId);
  const newStyleReg = ops.find((o) => o.op === "registerStyles");
  assert.ok(newStyleReg);
  const newStyle = Object.values(newStyleReg.styles)[0];
  assert.equal(newStyle.w, 90);
  assert.equal(newStyle.animate.duration, 150);

  const svgs = creates.filter((o) => o.type === "Svg");
  assert.equal(svgs.length, 2);
  assert.equal(svgs[0].props.svg, "<svg/>");
  // Svg aliases content into svg, so the prop sent to Go is "svg", not "content".
  assert.equal(svgs[1].props.svg, "<svg/>");
  assert.equal(svgs[1].props.content, undefined);
  const canvas = creates.find((o) => o.type === "Canvas");
  assert.equal(canvas.props.width, 16);
  assert.equal(canvas.props.height, 16);
  assert.equal(canvas.props.commands.length, 2);
  assert.equal(canvas.props.children, undefined);
  const shader = creates.find((o) => o.type === "ShaderBox");
  assert.equal(shader.props.preset, "wave");
  assert.equal(shader.props.fps, 30);
  assert.equal(shader.props.uniforms.colorA, "#ff0000");
  assert.equal(shader.props.children, undefined);
}

// ---------------------------------------------------------------------------
// Declarative vector draw descriptors (Draw / DrawOver)

{
  reset();
  const layers = signal([{ shape: "rect", fill: "#ff0000" }]);
  function App() {
    return Column({
      children: [
        Draw({
          label: "vector-draw",
          layers: () => layers.get(),
          bounds: { x: 0.1, y: 0.1, w: 0.8, h: 0.8 },
          inset: 2,
          clip: { radius: 6 },
          motion: { duration: 200, easing: "easeOut" },
          style: { w: 40, h: 40 },
          children: Box({ label: "draw-child" }),
        }),
        DrawOver({
          label: "vector-over",
          layers: [{ shape: "circle", cx: 0.5, cy: 0.5, r: 0.4, fill: "accent" }],
          style: { w: 24, h: 24 },
        }),
      ],
    });
  }
  __mountComponent(App);
  assert.equal(errors.length, 0);
  const creates = ops.filter((o) => o.op === "createNode");
  const draw = creates.find((o) => o.type === "Draw" && o.props.label === "vector-draw");
  assert.ok(draw, "missing Draw descriptor");
  assert.equal(draw.props.over, undefined);
  assert.equal(draw.props.layers.length, 1);
  assert.deepEqual(draw.props.bounds, { x: 0.1, y: 0.1, w: 0.8, h: 0.8 });
  assert.equal(draw.props.inset, 2);
  assert.deepEqual(draw.props.clip, { radius: 6 });
  assert.deepEqual(draw.props.motion, { duration: 200, easing: "easeOut" });
  assert.ok(creates.some((o) => o.type === "Box" && o.props.label === "draw-child"), "Draw keeps children");
  const over = creates.find((o) => o.type === "Draw" && o.props.label === "vector-over");
  assert.ok(over, "missing DrawOver descriptor");
  assert.equal(over.props.over, true);
  assert.equal(over.props.layers[0].shape, "circle");

  // Reactive layers update through a normal prop set; no JS frame callback.
  ops.length = 0;
  layers.set([{ shape: "circle", fill: "#0000ff" }]);
  __flushForTests();
  const upd = ops.find((o) => o.op === "setProp" && o.key === "layers" && o.id === draw.id);
  assert.ok(upd, "layers signal did not emit setProp");
  assert.equal(upd.value[0].shape, "circle");
  assert.equal(upd.value[0].fill, "#0000ff");
  assert.equal(errors.length, 0);
}

// ---------------------------------------------------------------------------
// Controlled input rejection/transform writeback with native revisions
{
  reset();
  const value = signal("keep");
  function App() {
    return Input({
      value: () => value.get(),
      onChange: () => value.set("keep"),
    });
  }
  __mountComponent(App);
  const changeEvent = ops.find((o) => o.op === "addEvent" && o.event === "change");
  assert.ok(changeEvent);
  ops.length = 0;
  // Changing the signal to the same old value schedules no effect; the core
  // must still resync the native control with an explicit writeback.
  __dispatchEvent(changeEvent.cbId, JSON.stringify({ type: "change", target: changeEvent.id, value: "changed", nativeSeq: 1 }));
  assert.equal(value.get(), "keep");
  const back = ops.find((o) => o.op === "setProp" && o.key === "value");
  assert.ok(back, "rejected controlled change must write back");
  assert.equal(back.value, "keep");
  assert.equal(back.rev, 1);

  // A later event carries a higher native revision; the authoritative
  // writeback answers that revision.
  ops.length = 0;
  __dispatchEvent(changeEvent.cbId, JSON.stringify({ type: "change", target: changeEvent.id, value: "changed2", nativeSeq: 2 }));
  const back2 = ops.find((o) => o.op === "setProp" && o.key === "value");
  assert.ok(back2 && back2.value === "keep" && back2.rev === 2);

  // Controlled transforms send their transformed value for the same event.
  reset();
  const raw = signal("");
  function Upper() {
    return Input({
      value: () => raw.get(),
      onChange: (e) => raw.set(String(e.value || "").toUpperCase()),
    });
  }
  __mountComponent(Upper);
  const upperEvent = ops.find((o) => o.op === "addEvent" && o.event === "change");
  ops.length = 0;
  __dispatchEvent(upperEvent.cbId, JSON.stringify({ type: "change", target: upperEvent.id, value: "abc", nativeSeq: 1 }));
  __flushForTests();
  assert.equal(raw.get(), "ABC");
  const transformed = ops.find((o) => o.op === "setProp" && o.key === "value");
  assert.ok(transformed && transformed.value === "ABC" && transformed.rev === 1);

  // Range endpoints compare by value: unchanged [low, high] skips the native
  // writeback, but a rejection of a proposed interval restores both endpoints.
  reset();
  const span = signal([20, 80]);
  function Range() {
    return RangeSlider({
      label: "Price",
      value: () => span.get(),
      onChange: () => span.set([20, 80]),
    });
  }
  __mountComponent(Range);
  const rangeEvent = ops.find((o) => o.op === "addEvent" && o.event === "change");
  assert.ok(rangeEvent);
  ops.length = 0;
  __dispatchEvent(rangeEvent.cbId, JSON.stringify({ type: "change", target: rangeEvent.id, value: [20, 80], nativeSeq: 1 }));
  assert.equal(ops.filter((o) => o.op === "setProp" && o.key === "value").length, 0);
  __dispatchEvent(rangeEvent.cbId, JSON.stringify({ type: "change", target: rangeEvent.id, value: [45, 90], nativeSeq: 2 }));
  const restored = ops.find((o) => o.op === "setProp" && o.key === "value");
  assert.deepEqual(restored.value, [20, 80]);
  assert.equal(restored.rev, 2);
}

// ---------------------------------------------------------------------------
// Dynamic getters returning undefined restore defaults; style clears to 0
{
  reset();
  const active = signal(true);
  function App() {
    return Column({
      style: { p: 4, w: () => (active.get() ? 100 : undefined) },
      children: [
        Box({
          label: "target",
          disabled: () => (active.get() ? true : undefined),
          style: () => (active.get() ? { w: 40 } : undefined),
        }),
      ],
    });
  }
  __mountComponent(App);
  const box = ops.find((o) => o.op === "createNode" && o.type === "Box" && o.props.label === "target");
  assert.ok(box && box.props.disabled === true);
  assert.ok(box.props.style > 0);
  ops.length = 0;
  active.set(false);
  __flushForTests();
  const cleared = ops.filter((o) => o.op === "setProp");
  const disabledReset = cleared.find((o) => o.id === box.id && o.key === "disabled");
  assert.ok(disabledReset && disabledReset.value === null, "disabled must reset");
  const styleReset = cleared.find((o) => o.id === box.id && o.key === "style");
  assert.ok(styleReset && styleReset.value === 0, "style must clear to 0");
  const styles = ops.filter((o) => o.op === "registerStyles").flatMap((o) => Object.values(o.styles));
  assert.ok(styles.some((s) => s.p === 4 && !("w" in s)), "omitted getter field drops from style spec");
}

// ---------------------------------------------------------------------------
// Text/Button/Badge accept Signal children and reactive text
{
  reset();
  const label = signal("a");
  function App() {
    return Column({
      children: [
        Text({ children: label }),
        Button({ children: label }),
        Badge({ children: label }),
      ],
    });
  }
  __mountComponent(App);
  const creates = ops.filter((o) => o.op === "createNode");
  for (const type of ["Text", "Button", "Badge"]) {
    const node = creates.find((o) => o.type === type);
    assert.ok(node, "missing " + type);
    assert.equal(node.props.text, "a");
  }
  ops.length = 0;
  label.set("b");
  __flushForTests();
  const updates = ops.filter((o) => o.op === "setProp" && o.key === "text");
  assert.equal(updates.length, 3);
  assert.ok(updates.every((o) => o.value === "b"));
}

// ---------------------------------------------------------------------------
// StyleSpec field-level getters update reactively
{
  reset();
  const wide = signal(true);
  function App() {
    return Column({
      style: { w: () => (wide.get() ? 123 : 45), gap: () => 7, bg: "accent" },
      children: [Text({ children: "s" })],
    });
  }
  __mountComponent(App);
  const node = ops.find((o) => o.op === "createNode" && o.type === "Column");
  assert.ok(node);
  assert.ok(node.props.style > 0);
  const firstStyles = ops.filter((o) => o.op === "registerStyles").flatMap((o) => Object.values(o.styles));
  assert.ok(firstStyles.some((s) => s.w === 123 && s.gap === 7 && s.bg === "accent"));
  ops.length = 0;
  wide.set(false);
  __flushForTests();
  const nextReg = ops.filter((o) => o.op === "registerStyles").flatMap((o) => Object.values(o.styles));
  assert.ok(nextReg.some((s) => s.w === 45 && s.gap === 7 && s.bg === "accent"));
  const styleUpdate = ops.find((o) => o.op === "setProp" && o.id === node.id && o.key === "style");
  assert.ok(styleUpdate && styleUpdate.value !== node.props.style);
}

// ---------------------------------------------------------------------------
// Static getter props/styles skip reactive bindings; dynamic ones stay reactive
{
  reset();
  const active = signal(true);
  function App() {
    return Column({
      label: "root",
      style: () => ({ w: 100 }),
      children: [
        Text({ label: "static-text", children: "hello" }),
        Box({ label: "dyn-style", style: () => (active.get() ? { w: 20 } : { w: 30 }) }),
        Box({ label: "static-box", style: { w: 5 } }),
        Button({ label: "static-disabled", disabled: false, children: "go" }),
      ],
    });
  }
  __mountComponent(App);
  const creates = ops.filter((o) => o.op === "createNode");
  const root = creates.find((o) => o.props.label === "root");
  const staticText = creates.find((o) => o.props.label === "static-text");
  const dynStyle = creates.find((o) => o.props.label === "dyn-style");
  const staticBox = creates.find((o) => o.props.label === "static-box");
  const button = creates.find((o) => o.props.label === "static-disabled");
  assert.ok(root && staticText && dynStyle && staticBox && button);
  for (const node of [root, staticText, staticBox, button]) {
    assert.deepEqual(node.dynamic, [], "unexpected dynamic binding list");
  }
  assert.deepEqual(dynStyle.dynamic, ["style"]);
  ops.length = 0;
  active.set(false);
  __flushForTests();
  const update = ops.find((o) => o.op === "setProp" && o.id === dynStyle.id && o.key === "style");
  assert.ok(update && update.value !== dynStyle.props.style);
}

// ---------------------------------------------------------------------------
// Explicit dev state snapshot/injection (coarse-grained)
{
  reset();
  defineDevState(null);
  assert.equal(__mygo_export_dev_state(), undefined);
  // A snapshot injected before defineDevState becomes pending and is applied
  // during declaration, before the app renders.
  const seen = signal(0);
  __mygo_restore_dev_state({ count: 41 });
  defineDevState({
    snapshot: () => ({ count: seen.get() }),
    restore: (s) => seen.set(Number(s && s.count) || 0),
  });
  assert.equal(seen.get(), 41);
  assert.deepEqual(__mygo_export_dev_state(), { count: 41 });
  seen.set(42);
  assert.deepEqual(__mygo_export_dev_state(), { count: 42 });
  // Restore directly when a provider already exists.
  __mygo_restore_dev_state({ count: 7 });
  assert.equal(seen.get(), 7);
  defineDevState(null);
  assert.equal(__mygo_export_dev_state(), undefined);
}

// ---------------------------------------------------------------------------
// Generic Context/Provider/useContext and nested ThemeScope/custom tokens
{
  reset();
  const CounterCtx = createContext("default");
  assert.equal(useContext(CounterCtx), "default", "context default outside provider");
  let seen = [];
  function Reader(props) {
    const value = useContext(CounterCtx);
    seen.push(props.label + "=" + value);
    return Text({ label: props.label, text: props.label + "=" + value });
  }
  function App() {
    const value = signal("a");
    globalThis.__ctxSignal = value;
    return Column({
      label: "ctx-root",
      children: [
        jsx(Reader, { label: "outer" }),
        jsx(CounterCtx.Provider, {
          value: "root",
          children: jsx(CounterCtx.Provider, {
            value: () => value.get(),
            children: jsx(Reader, { label: "dynamic" }),
          }),
        }),
        jsx(CounterCtx.Provider, {
          value: "fixed",
          children: jsx(Reader, { label: "fixed" }),
        }),
      ],
    });
  }
  __mountComponent(App);
  const textNodes = () =>
    ops
      .filter((o) => o.op === "createNode" && o.type === "Text")
      .map((o) => String(o.props.text));
  const texts = textNodes();
  assert.ok(texts.includes("outer=default"), "outer default: " + texts.join(","));
  assert.ok(texts.includes("dynamic=a"), "dynamic initial: " + texts.join(","));
  assert.ok(texts.includes("fixed=fixed"), "nested sibling provider: " + texts.join(","));
  assert.equal(seen.filter((s) => s.startsWith("fixed=")).length, 1, "sibling provider isolated");
  ops.length = 0;
  globalThis.__ctxSignal.set("b");
  __flushForTests();
  const updatedTexts = textNodes();
  assert.ok(updatedTexts.includes("dynamic=b"), "reactive provider rerenders subtree: " + updatedTexts.join(","));
  assert.ok(ops.some((o) => o.op === "removeChild"), "old reactive provider child disposed");
  delete globalThis.__ctxSignal;
}

{
  reset();
  const brand = signal("#111111");
  function Reader(props) {
    const theme = useTheme();
    const tokens = useTokens();
    const brandToken = useThemeToken("brand");
    return jsx(Column, {
      label: props.label,
      children: [
        Text({
          label: props.label + "-meta",
          text: () =>
            props.label +
            "|" +
            theme.theme +
            ":" +
            (theme.accent || "-") +
            ":" +
            String(theme.spacing) +
            ":" +
            String(tokens.brand) +
            ":" +
            String(tokens.size) +
            ":" +
            String(tokens.extra) +
            ":" +
            String(brandToken),
        }),
        Box({
          label: props.label + "-box",
          style: () => ({ bg: tokens.brand, w: Number(tokens.size) || 10 }),
        }),
        Box({
          label: props.label + "-hook-style-box",
          // Calling a hook directly in a reactive getter must resolve the
          // nearest scope during initial capture and later effect reruns.
          style: () => {
            const live = useTokens();
            return { bg: live.brand, w: Number(live.size) || 10 };
          },
        }),
      ],
    });
  }
  function App() {
    return jsx(ThemeProvider, {
      theme: "light",
      tokens: { brand: "#aaaaaa", size: 42 },
      children: [
        jsx(Reader, { label: "outer" }),
        jsx(ThemeProvider, {
          theme: "dark",
          accent: "#ff0000",
          spacing: 7,
          tokens: () => ({ brand: () => brand.get() }),
          extendPalette: { extra: "y" },
          children: [
            jsx(Reader, { label: "inner" }),
            jsx(ThemeScope, {
              theme: "inherit",
              tokens: { nested: 42 },
              children: jsx(Reader, { label: "inherit" }),
            }),
          ],
        }),
      ],
    });
  }
  __mountComponent(App);
  const hosts = ops.filter((o) => o.op === "createNode" && o.type === "ThemeProvider");
  assert.equal(hosts.length, 3, "nested providers emit host descriptors");
  assert.equal(hosts[0].props.theme, "light");
  assert.equal(hosts[1].props.theme, "dark");
  assert.equal(hosts[1].props.spacing, 7);
  assert.equal(hosts[1].props.extendPalette.extra, "y");
  assert.equal(hosts[2].props.theme, "inherit");
  const metaTexts = () =>
    ops
      .filter((o) => o.op === "createNode" && o.type === "Text")
      .map((o) => String(o.props.text));
  const meta = metaTexts();
  assert.ok(
    meta.some((t) => t.startsWith("outer|light:-:undefined:#aaaaaa:42:undefined:#aaaaaa")),
    "outer scope values: " + JSON.stringify(meta)
  );
  assert.ok(
    meta.some((t) => t.startsWith("inner|dark:#ff0000:7:#111111:42:y:#111111")),
    "inner scope values with inherited tokens: " + JSON.stringify(meta)
  );
  assert.ok(
    meta.some((t) => t.startsWith("inherit|dark:#ff0000:7:#111111:42:y:#111111")),
    "inherit scope inherits parent theme/accent/spacing/tokens: " + JSON.stringify(meta)
  );
  const styles = ops.filter((o) => o.op === "registerStyles").flatMap((o) => Object.values(o.styles));
  assert.ok(styles.some((s) => s.bg === "#aaaaaa" && s.w === 42), "outer concrete token style");
  assert.ok(styles.some((s) => s.bg === "#111111" && s.w === 42), "inner custom token style");
  const innerBox = ops.find((o) => o.op === "createNode" && o.props.label === "inner-box");
  assert.ok(innerBox, "inner box node");
  const outerBox = ops.find((o) => o.op === "createNode" && o.props.label === "outer-box");
  assert.ok(outerBox, "outer box node");
  const innerHookBox = ops.find(
    (o) => o.op === "createNode" && o.props.label === "inner-hook-style-box"
  );
  assert.ok(innerHookBox, "inner hook style box node");
  assert.ok(styles.some((s) => s.bg === "#111111" && s.w === 42), "hook style resolves nearest scope");
  ops.length = 0;
  brand.set("#222222");
  __flushForTests();
  const updated = ops.filter((o) => o.op === "registerStyles").flatMap((o) => Object.values(o.styles));
  assert.ok(updated.some((s) => s.bg === "#222222" && s.w === 42), "custom token signal updates style");
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.id === innerBox.id && o.key === "style"),
    "inner box style updated"
  );
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.id === innerHookBox.id && o.key === "style"),
    "hook style getter updates with nearest scope"
  );
  assert.ok(
    !ops.some((o) => o.op === "setProp" && o.id === outerBox.id && o.key === "style"),
    "outer scope unaffected by inner token update"
  );
  assert.ok(
    ops.some(
      (o) => o.op === "setProp" && o.key === "text" && String(o.value).startsWith("inner|dark:#ff0000:7:#222222:")
    ),
    "inner meta text updated with dynamic token"
  );
}

// Generic ThemeScope palette merge for third-party theme libraries built only
// on @mygo-tsx/core.
{
  reset();
  function PaletteReader(props) {
    const theme = useTheme();
    const palette = theme.palette || {};
    return Text({
      label: props.label,
      text: `${props.label}|${theme.theme}|${String(palette.surface)}|${String(palette.accent)}`,
    });
  }
  function App() {
    return jsx(ThemeProvider, {
      theme: "light",
      palette: { surface: "#111111", accent: "#222222" },
      children: [
        jsx(PaletteReader, { label: "outer-palette" }),
        jsx(ThemeScope, {
          palette: { surface: "#333333" },
          children: jsx(PaletteReader, { label: "inner-palette" }),
        }),
      ],
    });
  }
  __mountComponent(App);
  const paletteTexts = ops
    .filter((o) => o.op === "createNode" && o.type === "Text")
    .map((o) => String(o.props.text));
  assert.ok(
    paletteTexts.includes("outer-palette|light|#111111|#222222"),
    "outer palette tokens: " + JSON.stringify(paletteTexts)
  );
  assert.ok(
    paletteTexts.includes("inner-palette|light|#333333|#222222"),
    "nested ThemeScope palette merges with parent: " + JSON.stringify(paletteTexts)
  );
}

// ---------------------------------------------------------------------------
// G25: consumable keydown, imperative refs/focus, pointer enter/leave/move
{
  reset();
  const log = signal("");
  let mode = "consume";
  function App() {
    return Box({
      label: "key-box",
      onKeyDown: (e) => {
        log.set(String(e.key) + ":" + String(e.mods) + ":" + String(e.repeat));
        if (e.key === "space") return true;
        if (e.key === "escape") {
          e.preventDefault();
          return;
        }
        if (e.key === "enter") {
          e.consume();
          return;
        }
        return false;
      },
    });
  }
  __mountComponent(App);
  const keyEvent = ops.find((o) => o.op === "addEvent" && o.event === "keydown");
  assert.ok(keyEvent);
  const payload = JSON.stringify({ type: "keydown", target: keyEvent.id, key: "space", mods: ["shift"], repeat: true });
  const r1 = __dispatchEvent(keyEvent.cbId, payload);
  assert.equal(r1, true);
  assert.equal(log.get(), "space:shift:true");
  assert.equal(
    __dispatchEvent(keyEvent.cbId, JSON.stringify({ type: "keydown", target: keyEvent.id, key: "escape", mods: [], repeat: false })),
    true
  );
  assert.equal(
    __dispatchEvent(keyEvent.cbId, JSON.stringify({ type: "keydown", target: keyEvent.id, key: "enter", mods: [], repeat: false })),
    true
  );
  assert.equal(
    __dispatchEvent(keyEvent.cbId, JSON.stringify({ type: "keydown", target: keyEvent.id, key: "a", mods: [], repeat: false })),
    false
  );
  // Observed payload is unchanged by consume helpers.
  assert.equal(log.get(), "a::false");
}

{
  reset();
  const inputRef = createRef();
  const inputRef2 = ref();
  const show = signal(true);
  const cbCalls = [];
  function App() {
    return Column({
      children: [
        Show({
          when: () => show.get(),
          children: Input({ ref: inputRef, label: "name-field", value: "x", onChange: () => {} }),
        }),
        Box({ ref: inputRef2, label: "second" }),
        Box({ ref: (h) => cbCalls.push(h ? h.id : null), label: "cb-box" }),
      ],
    });
  }
  __mountComponent(App);
  const creates = ops.filter((o) => o.op === "createNode");
  const inputNode = creates.find((o) => o.type === "Input");
  const secondNode = creates.find((o) => o.props.label === "second");
  const cbNode = creates.find((o) => o.props.label === "cb-box");
  assert.ok(inputNode && secondNode && cbNode);
  assert.equal(inputNode.props.ref, undefined, "ref must not be serialized as a prop");
  assert.ok(inputRef.current && inputRef.current.id === inputNode.id);
  assert.ok(inputRef2.current && inputRef2.current.id === secondNode.id);
  inputRef.current.focus({ preventScroll: true, focusVisible: true });
  assert.equal(focusCalls.length, 1);
  assert.equal(focusCalls[0].id, inputNode.id);
  assert.equal(focusCalls[0].options.preventScroll, true);
  assert.equal(focusCalls[0].options.focusVisible, true);
  inputRef.current.setChanged();
  assert.deepEqual(setChangedCalls, [inputNode.id]);
  assert.equal(cbCalls.length, 1);
  assert.equal(cbCalls[0], cbNode.id);

  show.set(false);
  __flushForTests();
  assert.equal(inputRef.current, null, "ref cleared on unmount");
}

{
  reset();
  const refs = [];
  const show = signal(true);
  function App() {
    return Show({
      when: () => show.get(),
      children: Box({ ref: (h) => refs.push(h ? h.id : null), label: "mounted-box" }),
    });
  }
  __mountComponent(App);
  const box = ops.find((o) => o.op === "createNode" && o.props.label === "mounted-box");
  assert.ok(box);
  assert.deepEqual(refs, [box.id]);
  show.set(false);
  __flushForTests();
  assert.deepEqual(refs, [box.id, null]);
}

{
  reset();
  function App() {
    return Box({
      label: "pointer-props",
      onPointer: () => {},
      onPointerEnter: () => {},
      onPointerLeave: () => {},
      onPointerMove: () => {},
    });
  }
  __mountComponent(App);
  const events = ops
    .filter((o) => o.op === "addEvent")
    .map((o) => o.event)
    .sort();
  assert.deepEqual(events, ["pointer", "pointerenter", "pointerleave", "pointermove"]);
}

// Reactive aria-activedescendant prop defers until option refs attach, flows
// on highlight changes and clears on null; NodeHandle action mirrors it.
{
  reset();
  const highlight = signal(0);
  const listRef = createRef();
  const optionRefs = [createRef(), createRef()];
  function App() {
    return Column({
      children: [
        Box({
          ref: listRef,
          role: "listbox",
          label: "Options",
          focusable: true,
          activeDescendant: () => optionRefs[highlight.get()]?.current ?? null,
        }),
        Box({ ref: optionRefs[0], role: "option", label: "One" }),
        Box({ ref: optionRefs[1], role: "option", label: "Two" }),
      ],
    });
  }
  __mountComponent(App);
  const creates = ops.filter((o) => o.op === "createNode");
  const list = creates.find((o) => o.props.label === "Options");
  const one = creates.find((o) => o.props.label === "One");
  const two = creates.find((o) => o.props.label === "Two");
  assert.ok(list && one && two);
  assert.equal(list.props.activeDescendant, undefined, "deferred prop not sent in createNode");
  assert.ok(list.dynamic.includes("activeDescendant"), "deferred prop marked dynamic");
  let activeSets = ops.filter(
    (o) => o.op === "setProp" && o.id === list.id && o.key === "activeDescendant"
  );
  assert.equal(activeSets.length, 1, "initial deferred activeDescendant write");
  assert.equal(activeSets[0].value.id, one.id);

  ops.length = 0;
  highlight.set(1);
  __flushForTests();
  activeSets = ops.filter(
    (o) => o.op === "setProp" && o.id === list.id && o.key === "activeDescendant"
  );
  assert.equal(activeSets.length, 1, "highlight change updates activeDescendant");
  assert.equal(activeSets[0].value.id, two.id);

  ops.length = 0;
  highlight.set(-1);
  __flushForTests();
  activeSets = ops.filter(
    (o) => o.op === "setProp" && o.id === list.id && o.key === "activeDescendant"
  );
  assert.equal(activeSets.length, 1, "null activeDescendant clears");
  assert.equal(activeSets[0].value, null);

  ops.length = 0;
  listRef.current.setActiveDescendant(optionRefs[1].current);
  listRef.current.setActiveDescendant(optionRefs[0]);
  listRef.current.setActiveDescendant(null);
  const actionOps = ops.filter((o) => o.op === "setActiveDescendantNode");
  assert.deepEqual(
    actionOps.map((o) => o.args),
    [
      [list.id, two.id],
      [list.id, one.id],
      [list.id, 0],
    ]
  );
}

// Generic style expansion, motion presets/spring objects, ARIA props and
// bounds/scrollIntoView node-handle queries.
{
  reset();
  __setNextBounds({ x: 1, y: 2, width: 3, height: 4, valid: true });
  const handleRef = createRef();
  function App() {
    return Box({ ref: handleRef, label: "measured-box" });
  }
  __mountComponent(App);
  const box = ops.find((o) => o.op === "createNode" && o.props.label === "measured-box");
  assert.ok(box);
  assert.deepEqual(handleRef.current.bounds(), { x: 1, y: 2, width: 3, height: 4 });
  assert.deepEqual(boundsCalls, [box.id]);
  __setNextBounds({ x: 0, y: 0, width: 0, height: 0, valid: false });
  assert.equal(handleRef.current.bounds(), null);
  handleRef.current.scrollIntoView({
    align: "center",
    nearestContainer: true,
    animation: { duration: 120, easing: "easeOut" },
  });
  assert.equal(scrollIntoViewCalls.length, 1);
  assert.equal(scrollIntoViewCalls[0].id, box.id);
  assert.equal(scrollIntoViewCalls[0].options.align, "center");
  assert.equal(scrollIntoViewCalls[0].options.nearestContainer, true);
  assert.equal(scrollIntoViewCalls[0].options.animation.duration, 120);
}

{
  reset();
  const now = signal(42);
  function App() {
    return Column({
      children: [
        Box({
          label: "range-box",
          role: "slider",
          range: () => ({ min: 0, max: 100, now: now.get() }),
          valueText: () => `${now.get()} percent`,
          step: 5,
        }),
        Input({ label: "email", labelledBy: { id: 2 }, describedBy: "Helpful hint" }),
        Box({
          label: "style-expanded",
          style: {
            borderStyle: "dashed",
            textAlign: "center",
            aspectRatio: 1.5,
            columns: "repeat(auto-fit, minmax(160px, 1fr))",
            basis: "auto",
            alignContent: "center",
            underline: true,
            singleLine: true,
            ellipsis: "…",
            tabSize: 4,
            m: 4,
            mx: 8,
            borderTopWidth: 1,
            borderRightWidth: 0,
            selectable: true,
            hover: { focusWithin: { borderColor: "accent" }, underline: true },
            groupHover: { bg: "accent" },
            groupPressed: { opacity: 0.9 },
            groupFocusWithin: { borderColor: "accent" },
            invalid: { borderColor: "danger" },
          },
        }),
        Box({
          label: "animation-generic",
          enter: { opacity: 0, y: 6 },
          exit: { opacity: 0, y: -4 },
          animate: {
            spring: { duration: 260, bounce: 0 },
            colors: true,
            pose: true,
            opacity: true,
            shadow: true,
            width: true,
            height: true,
          },
        }),
      ],
    });
  }
  __mountComponent(App);
  const creates = ops.filter((o) => o.op === "createNode");
  const rangeBox = creates.find((o) => o.props.label === "range-box");
  assert.ok(rangeBox);
  assert.deepEqual(rangeBox.props.range, { min: 0, max: 100, now: 42 });
  assert.equal(rangeBox.props.valueText, "42 percent");
  assert.equal(rangeBox.props.step, 5);
  assert.ok(rangeBox.dynamic.includes("range"));
  assert.ok(rangeBox.dynamic.includes("valueText"));
  const input = creates.find((o) => o.props.label === "email");
  assert.deepEqual(input.props.labelledBy, { id: 2 });
  assert.equal(input.props.describedBy, "Helpful hint");

  const writtenStyles = ops
    .filter((o) => o.op === "registerStyles")
    .flatMap((o) => Object.values(o.styles));
  const expanded = writtenStyles.find((s) => s.borderStyle === "dashed");
  assert.ok(expanded, "expanded style literal registered");
  assert.equal(expanded.textAlign, "center");
  assert.equal(expanded.aspectRatio, 1.5);
  assert.equal(expanded.columns, "repeat(auto-fit, minmax(160px, 1fr))");
  assert.equal(expanded.basis, "auto");
  assert.equal(expanded.alignContent, "center");
  assert.equal(expanded.underline, true);
  assert.equal(expanded.singleLine, true);
  assert.equal(expanded.ellipsis, "…");
  assert.equal(expanded.tabSize, 4);
  assert.equal(expanded.m, 4);
  assert.equal(expanded.mx, 8);
  assert.equal(expanded.borderTopWidth, 1);
  assert.equal(expanded.borderRightWidth, 0);
  assert.equal(expanded.selectable, true);
  assert.deepEqual(expanded.hover.focusWithin, { borderColor: "accent" });
  assert.deepEqual(expanded.invalid, { borderColor: "danger" });

  const anim = writtenStyles.find((s) => s.animate && s.animate.spring);
  assert.ok(anim, "generic animation style registered");
  assert.deepEqual(anim.animate.spring, { duration: 260, bounce: 0 });
  assert.equal(anim.animate.colors, true);
  assert.equal(anim.animate.pose, true);
  assert.equal(anim.animate.opacity, true);
  assert.equal(anim.animate.shadow, true);
  assert.equal(anim.animate.width, true);
  assert.equal(anim.animate.height, true);
  assert.deepEqual(anim.enter, { opacity: 0, y: 6 });
  assert.deepEqual(anim.exit, { opacity: 0, y: -4 });

  ops.length = 0;
  now.set(77);
  __flushForTests();
  const rangeUpdate = ops.find(
    (o) => o.op === "setProp" && o.id === rangeBox.id && o.key === "range"
  );
  assert.ok(rangeUpdate, "reactive range getter updates");
  assert.deepEqual(rangeUpdate.value, { min: 0, max: 100, now: 77 });
  const textUpdate = ops.find(
    (o) => o.op === "setProp" && o.id === rangeBox.id && o.key === "valueText"
  );
  assert.ok(textUpdate && textUpdate.value === "77 percent");
}

// Generic ScrollView observability: signal write-back props, metrics/edge
// callbacks, fadeEdges/followEnd forwarding and coalesced event handlers.
{
  reset();
  const offset = signal({ x: 0, y: 0 });
  const viewport = signal({ width: 0, height: 0 });
  const content = signal({ width: 0, height: 0 });
  const edges = signal({ top: false, bottom: false, left: false, right: false, atStart: true, atEnd: true });
  const calls = { scroll: [], metrics: [], edges: [], viewport: [], content: [] };
  let effectRuns = 0;
  effect(() => {
    effectRuns++;
    offset.get();
  });
  __mountComponent(() =>
    ScrollView({
      label: "scroll-view",
      fadeEdges: { size: 24, mode: "always" },
      followEnd: true,
      keepScrollbars: true,
      scrollOffset: offset,
      viewportSize: viewport,
      contentSize: content,
      edges,
      onScroll: (e) => calls.scroll.push(e),
      onScrollMetrics: (e) => calls.metrics.push(e),
      onEdgesChange: (e) => calls.edges.push(e),
      onViewportChange: (e) => calls.viewport.push(e),
      onContentChange: (e) => calls.content.push(e),
    })
  );
  const scrollNode = ops.find((o) => o.op === "createNode" && o.type === "ScrollView");
  assert.ok(scrollNode);
  for (const key of ["scrollOffset", "viewportSize", "contentSize", "edges"]) {
    assert.equal(scrollNode.props[key], undefined, key + " must not be serialized as a host prop");
  }
  assert.deepEqual(scrollNode.props.fadeEdges, { size: 24, mode: "always" });
  assert.equal(scrollNode.props.followEnd, true);
  const events = ops.filter((o) => o.op === "addEvent" && o.id === scrollNode.id);
  assert.deepEqual(
    events.map((e) => e.event).sort(),
    ["contentchange", "edgeschange", "scroll", "scrollmetrics", "viewportchange"]
  );
  const cb = (name) => events.find((e) => e.event === name).cbId;
  const payload = {
    type: "scrollmetrics",
    target: scrollNode.id,
    offset: { x: 0, y: 40 },
    maxOffset: { x: 0, y: 160 },
    viewport: { width: 200, height: 120 },
    content: { width: 200, height: 280 },
    edges: { top: true, bottom: true, left: false, right: false, atStart: false, atEnd: false },
    scrolling: false,
  };
  __dispatchEvent(cb("scrollmetrics"), JSON.stringify(payload));
  __flushForTests();
  assert.deepEqual(offset.get(), { x: 0, y: 40 });
  assert.deepEqual(viewport.get(), { width: 200, height: 120 });
  assert.deepEqual(content.get(), { width: 200, height: 280 });
  assert.deepEqual(edges.get(), { top: true, bottom: true, left: false, right: false, atStart: false, atEnd: false });
  assert.equal(calls.metrics.length, 1);
  const runsAfterFirst = effectRuns;
  // A duplicate metrics payload still reaches the user callback but does not
  // set identical signal values or retrigger effects.
  __dispatchEvent(cb("scrollmetrics"), JSON.stringify(payload));
  __flushForTests();
  assert.equal(effectRuns, runsAfterFirst);
  assert.equal(calls.metrics.length, 2);
  __dispatchEvent(cb("scroll"), JSON.stringify({ ...payload, type: "scroll" }));
  __dispatchEvent(cb("edgeschange"), JSON.stringify({ ...payload, type: "edgeschange" }));
  __dispatchEvent(cb("viewportchange"), JSON.stringify({ ...payload, type: "viewportchange" }));
  __dispatchEvent(cb("contentchange"), JSON.stringify({ ...payload, type: "contentchange" }));
  assert.equal(calls.scroll.length, 1);
  assert.equal(calls.scroll[0].offset.y, 40);
  assert.equal(calls.edges.length, 1);
  assert.equal(calls.viewport.length, 1);
  assert.equal(calls.content.length, 1);
}

// Generic NodeHandle scroll control and cached metrics queries.
{
  reset();
  __setNextScrollMetrics({
    valid: true,
    offset: { x: 2, y: 34 },
    maxOffset: { x: 10, y: 120 },
    viewport: { width: 100, height: 80 },
    content: { width: 110, height: 200 },
    edges: { top: true, bottom: true, left: false, right: true, atStart: false, atEnd: false },
    scrolling: true,
  });
  const handleRef = createRef();
  __mountComponent(() => ScrollView({ ref: handleRef, label: "ref-scroll" }));
  const node = ops.find((o) => o.op === "createNode" && o.type === "ScrollView");
  assert.ok(node);
  assert.ok(handleRef.current);
  handleRef.current.scrollTo({ y: 60, animated: true });
  handleRef.current.scrollBy({ x: 0, y: 20, animation: { duration: 80, easing: "easeOut" } });
  assert.equal(scrollToCalls.length, 1);
  assert.equal(scrollToCalls[0].id, node.id);
  assert.deepEqual(scrollToCalls[0].options, { y: 60, animated: true });
  assert.equal(scrollByCalls.length, 1);
  assert.equal(scrollByCalls[0].id, node.id);
  assert.equal(scrollByCalls[0].options.y, 20);
  assert.deepEqual(scrollByCalls[0].options.animation, { duration: 80, easing: "easeOut" });
  const metrics = handleRef.current.getScrollMetrics();
  assert.deepEqual(metrics, {
    offset: { x: 2, y: 34 },
    maxOffset: { x: 10, y: 120 },
    viewport: { width: 100, height: 80 },
    content: { width: 110, height: 200 },
    edges: { top: true, bottom: true, left: false, right: true, atStart: false, atEnd: false },
    scrolling: true,
  });
  assert.deepEqual(scrollMetricsCalls, [node.id]);
  __setNextScrollMetrics({ valid: false });
  assert.equal(handleRef.current.getScrollMetrics(), null);
}

// ---------------------------------------------------------------------------
// Generic RichText: inline runs, per-run callbacks and reactive run lists

{
  reset();
  const linkEvents = [];
  const runClicks = [];
  const runs = signal([
    { text: "Read ", key: "lead" },
    { text: "docs", link: "https://example.com/docs" },
    { text: "click", onClick: (e) => runClicks.push(e), key: "cta" },
  ]);
  function App() {
    return RichText({
      label: "rich",
      style: { w: 200, fontSize: 14 },
      runs: () => runs.get(),
      onLink: (e) => linkEvents.push(e),
    });
  }
  __mountComponent(App);
  const node = ops.find((o) => o.op === "createNode" && o.type === "RichText");
  assert.ok(node, "RichText host descriptor created");
  assert.equal(node.props.label, "rich");
  assert.ok(Array.isArray(node.props.runs));
  assert.equal(node.props.runs.length, 3);
  assert.equal(node.props.runs[0].text, "Read ");
  assert.equal(node.props.runs[0].key, "lead");
  assert.equal(node.props.runs[1].link, "https://example.com/docs");
  assert.equal(node.props.runs[1].clickable, true);
  assert.equal(node.props.runs[2].clickable, true);
  assert.equal(typeof node.props.runs[2].onClick, "undefined");
  assert.equal(JSON.stringify(node.props).includes("onClick"), false);
  const ev = ops.find((o) => o.op === "addEvent" && o.event === "runclick");
  assert.ok(ev, "RichText registers runclick event");
  __dispatchEvent(
    ev.cbId,
    JSON.stringify({
      type: "runclick",
      target: node.id,
      index: 1,
      url: "https://example.com/docs",
      text: "docs",
    })
  );
  assert.equal(linkEvents.length, 1);
  assert.equal(linkEvents[0].url, "https://example.com/docs");
  assert.equal(linkEvents[0].index, 1);
  __dispatchEvent(
    ev.cbId,
    JSON.stringify({ type: "runclick", target: node.id, index: 2, text: "click" })
  );
  assert.equal(runClicks.length, 1);
  assert.equal(runClicks[0].index, 2);
  assert.equal(runClicks[0].text, "click");
  ops.length = 0;
  runs.set([
    { text: "New " },
    { text: "bold", fontWeight: "bold", code: true },
  ]);
  __flushForTests();
  const update = ops.find((o) => o.op === "setProp" && o.key === "runs");
  assert.ok(update, "reactive runs update the node prop");
  assert.equal(update.value.length, 2);
  assert.equal(update.value[1].fontWeight, "bold");
  assert.equal(update.value[1].code, true);
}

// Generic Overlay/Popup host component: trigger slot wrapping, anchor
// descriptor -> trigger migration, ref handle open/close/toggle/isOpen and
// controlled open/onChange wiring.
{
  reset();
  const overlayRef = createRef();
  const open = signal(false);
  const changes = [];
  function App() {
    return Column({
      children: [
        Overlay({
          ref: overlayRef,
          open: () => open.get(),
          onChange: (e) => {
            const next = Boolean(e.value);
            open.set(next);
            changes.push(next);
          },
          trigger: ButtonBase({ label: "trigger", children: Text({ text: "trigger" }) }),
          placement: "bottom",
          align: "end",
          offset: 8,
          matchWidth: true,
          arrow: true,
          motion: { duration: 120, scale: 0.95, y: 4, opacity: 0 },
          label: "panel",
          children: Text({ text: "body" }),
        }),
        Popup({
          anchor: ButtonBase({ label: "anchor" }),
          label: "popup-panel",
          defaultOpen: true,
          children: Text({ text: "popup-body" }),
        }),
      ],
    });
  }
  __mountComponent(App);
  const creates = ops.filter((o) => o.op === "createNode");
  const overlayNode = creates.find((o) => o.type === "Overlay" && o.props.label === "panel");
  assert.ok(overlayNode, "Overlay host node created");
  assert.equal(overlayNode.props.trigger, undefined, "trigger slot is not serialized as a prop");
  assert.equal(overlayNode.props.defaultOpen, undefined, "defaultOpen is not serialized");
  assert.equal(overlayNode.props.placement, "bottom");
  assert.equal(overlayNode.props.align, "end");
  assert.equal(overlayNode.props.offset, 8);
  assert.equal(overlayNode.props.matchWidth, true);
  assert.equal(overlayNode.props.arrow, true);
  assert.deepEqual(overlayNode.props.motion, { duration: 120, scale: 0.95, y: 4, opacity: 0 });
  assert.ok(overlayNode.dynamic.includes("open"), "open is bound dynamically");
  const triggerNode = creates.find((o) => o.type === "OverlayTrigger");
  assert.ok(triggerNode, "OverlayTrigger wrapper child created");
  const overlayChildren = ops
    .filter((o) => o.op === "insertChild" && o.parent === overlayNode.id)
    .map((o) => o.child);
  assert.ok(overlayChildren.includes(triggerNode.id), "trigger wrapper is a child of Overlay");
  const bodyText = creates.find((o) => o.type === "Text" && o.props.text === "body");
  assert.ok(bodyText && overlayChildren.includes(bodyText.id), "panel child stays a child of Overlay");
  const popupNode = creates.find((o) => o.type === "Overlay" && o.props.label === "popup-panel");
  assert.ok(popupNode, "Popup alias creates Overlay host node");
  assert.equal(popupNode.props.anchor, undefined, "anchor descriptor moved to trigger slot");
  assert.equal(popupNode.props.open, true, "defaultOpen becomes the initial open value");
  const popupChildren = ops
    .filter((o) => o.op === "insertChild" && o.parent === popupNode.id)
    .map((o) => o.child);
  assert.ok(
    popupChildren.some((id) => creates.find((c) => c.id === id && c.type === "OverlayTrigger")),
    "Popup anchor descriptor wrapped in OverlayTrigger"
  );

  assert.ok(overlayRef.current, "overlay ref attached");
  assert.equal(overlayRef.current.isOpen(), false);
  assert.equal(typeof overlayRef.current.focus, "function");
  assert.equal(typeof overlayRef.current.bounds, "function");
  overlayRef.current.toggle();
  __flushForTests();
  assert.equal(overlayRef.current.isOpen(), true);
  assert.equal(open.get(), true);
  assert.deepEqual(changes, [true]);
  const openSet = ops.find(
    (o) => o.op === "setProp" && o.id === overlayNode.id && o.key === "open" && o.value === true
  );
  assert.ok(openSet, "ref toggle emits open prop update");
  overlayRef.current.close();
  __flushForTests();
  assert.equal(overlayRef.current.isOpen(), false);
  assert.deepEqual(changes, [true, false]);
}

// Text measurement, input selection/editing, virtual layout helpers, gesture
// math and the Portal host descriptor.
{
  reset();
  __setNextMeasureText({ width: 42, height: 18, lineCount: 2, truncated: false, lines: [
    { x: 0, y: 0, width: 42, height: 9, baseline: 7, ascent: 7, descent: 2, start: 0, end: 3 },
    { x: 0, y: 9, width: 20, height: 9, baseline: 16, ascent: 7, descent: 2, start: 3, end: 6 },
  ] });
  const m = measureText("abc def", { style: { fontSize: 14 }, maxWidth: 50 });
  assert.equal(m.width, 42);
  assert.equal(m.lineCount, 2);
  assert.equal(m.lines.length, 2);
  assert.equal(measureTextCalls.length, 1);
  assert.equal(measureTextCalls[0].text, "abc def");
  assert.equal(measureTextCalls[0].maxWidth, 50);
  assert.ok(measureTextCalls[0].style.includes("\"fontSize\":14"));
  // Cached identical query does not call the bridge again.
  const m2 = measureText("abc def", { style: { fontSize: 14 }, maxWidth: 50 });
  assert.equal(m2.width, 42);
  assert.equal(measureTextCalls.length, 1);
  // Mutating returned lines must not corrupt the cache.
  m2.lines[0].width = 999;
  assert.equal(measureText("abc def", { style: { fontSize: 14 }, maxWidth: 50 }).lines[0].width, 42);
}

{
  reset();
  __setNextInputSelection({ valid: true, start: 2, end: 4 });
  const inputRef = createRef();
  function App() {
    return Input({ ref: inputRef, label: "name" });
  }
  __mountComponent(App);
  const input = ops.find((o) => o.op === "createNode" && o.type === "Input");
  assert.ok(input);
  assert.deepEqual(inputRef.current.getSelection(), { start: 2, end: 4 });
  inputRef.current.setSelection(1, 3);
  inputRef.current.setCaret(5);
  inputRef.current.selectAll();
  inputRef.current.replaceText(0, 2, "Hi");
  inputRef.current.insertText("!");
  assert.deepEqual(inputSelectionCalls, [
    { kind: "get", id: input.id },
    { kind: "set", id: input.id, start: 1, end: 3 },
    { kind: "set", id: input.id, start: 5, end: 5 },
    { kind: "all", id: input.id },
    { kind: "replace", id: input.id, start: 0, end: 2, text: "Hi" },
    { kind: "insert", id: input.id, text: "!" },
  ]);
  __setNextInputSelection({ valid: false, start: 0, end: 0 });
  assert.equal(inputRef.current.getSelection(), null);
}

{
  // Virtual layout helpers.
  const fixed = buildVirtualOffsets(5, 20);
  assert.equal(fixed.total, 100);
  assert.deepEqual(fixed.offsets, [0, 20, 40, 60, 80, 100]);
  const r = virtualRange({ offset: 50, viewport: 40, count: 5, itemSize: 20, overscan: 1 });
  assert.equal(r.visibleStart, 2);
  assert.equal(r.visibleEnd, 5);
  assert.equal(r.start, 1);
  assert.equal(r.end, 5);
  assert.equal(r.top, 20);
  assert.equal(r.bottom, 0);
  assert.equal(r.maxOffset, 60);
  const varOffsets = buildVirtualOffsets(4, (i) => 10 + i * 10);
  assert.deepEqual(varOffsets.offsets, [0, 10, 30, 60, 100]);
  const rv = virtualRange({ offset: 35, viewport: 30, count: 4, offsets: varOffsets.offsets, overscan: 0 });
  assert.equal(rv.visibleStart, 2);
  assert.equal(rv.visibleEnd, 4);
  const grid = virtualGridRange({ offset: 50, viewport: 100, itemCount: 23, columns: 3, rowHeight: 50, overscan: 1 });
  assert.equal(grid.totalRows, 8);
  assert.equal(grid.startRow, 0);
  assert.equal(grid.endRow, 4);
  assert.equal(grid.startIndex, 0);
  assert.equal(grid.endIndex, 12);
  assert.equal(grid.top, 0);
  assert.equal(grid.bottom, 200);
  assert.equal(virtualScrollToIndex(3, { count: 10, viewport: 100, itemSize: 50, align: "center" }), 125);
  assert.equal(virtualScrollToIndex(3, { count: 10, viewport: 100, itemSize: 50, align: "start" }), 150);
  assert.equal(virtualScrollToIndex(3, { count: 10, viewport: 100, itemSize: 50, align: "end" }), 100);
  assert.equal(virtualScrollToIndex(1, { count: 10, viewport: 100, itemSize: 50, align: "nearest", currentOffset: 80 }), 50);
  assert.equal(virtualScrollToIndex(1, { count: 10, viewport: 100, itemSize: 50, align: "nearest", currentOffset: 200 }), 50);
}

{
  // Gesture math helpers.
  assert.ok(Math.abs(projectVelocity(100, 1000) - (100 + (1 * 0.998) / 0.002)) < 1e-6);
  assert.equal(projectVelocity(5, 0), 5);
  const lo = rubberBand(0, 0, 100, 100);
  const over = rubberBand(-50, 0, 100, 100);
  assert.equal(lo, 0);
  assert.ok(over > -50 && over < 0);
  assert.equal(rubberBand(40, 0, 100, 100), 40);
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }];
  assert.deepEqual(nearestPoint({ x: 8, y: 1 }, pts), { x: 10, y: 0 });
  assert.equal(nearestPoint({ x: 8, y: 1 }, []), null);
}

{
  reset();
  function App() {
    return Portal({ defaultOpen: true, modal: true, label: "portal-panel", children: Text({ text: "portal-body" }) });
  }
  __mountComponent(App);
  const node = ops.find((o) => o.op === "createNode" && o.type === "Portal");
  assert.ok(node, "Portal host node created");
  assert.equal(node.props.defaultOpen, undefined);
  assert.equal(node.props.open, true);
  assert.equal(node.props.modal, true);
  assert.ok(node.dynamic.includes("open"));
  assert.equal(typeof node.props.onChange, "undefined");
  // No onChange host prop is serialized; it is consumed into a callback id.
  assert.ok(ops.some((o) => o.op === "addEvent" && o.event === "change" && o.id === node.id));
  const body = ops.find((o) => o.op === "createNode" && o.type === "Text" && o.props.text === "portal-body");
  assert.ok(body);
}

// Node-level file/data drag events use the generic on* -> addEvent path and
// dispatch payload objects unchanged to the registered handler.
{
  reset();
  const log = signal("");
  let lastOffer = null;
  function App() {
    return Box({
      label: "drop-zone",
      onFileDragOver: (e) => log.set("file:" + e.value),
      onDataDragOver: (e) => {
        lastOffer = e.offer;
        log.set("data:" + e.value + ":" + (e.offer ? e.offer.formats.join(",") : ""));
      },
    });
  }
  __mountComponent(App);
  const fileEv = ops.find((o) => o.op === "addEvent" && o.event === "filedragover");
  const dataEv = ops.find((o) => o.op === "addEvent" && o.event === "datadragover");
  assert.ok(fileEv, "onFileDragOver registers filedragover via addEvent");
  assert.ok(dataEv, "onDataDragOver registers datadragover via addEvent");
  assert.equal(ops.some((o) => o.op === "createNode" && o.props && o.props.onFileDragOver !== undefined), false);
  __dispatchEvent(fileEv.cbId, JSON.stringify({ type: "filedragover", target: fileEv.id, value: true }));
  __flushForTests();
  assert.equal(log.get(), "file:true");
  __dispatchEvent(fileEv.cbId, JSON.stringify({ type: "filedragover", target: fileEv.id, value: false }));
  __flushForTests();
  assert.equal(log.get(), "file:false");
  __dispatchEvent(dataEv.cbId, JSON.stringify({
    type: "datadragover",
    target: dataEv.id,
    value: true,
    offer: { formats: ["text/plain"], operations: ["copy"], suggested: "copy", files: [] },
  }));
  __flushForTests();
  assert.equal(log.get(), "data:true:text/plain");
  assert.deepEqual(lastOffer, { formats: ["text/plain"], operations: ["copy"], suggested: "copy", files: [] });
}

// colorEffect shorthand merges into the style bundle like keyframes; dynamic
// active/style getters intern a new style with or without the effect intent
// and never install JS frame callbacks.
{
  reset();
  const active = signal(true);
  function App() {
    return Column({
      children: [
        Box({
          label: "color-effected",
          colorEffect: { kind: "shimmer", base: "#ff0000", highlight: "#00ff00", duration: 900 },
          style: { w: 60, h: 60 },
        }),
        Box({
          label: "dynamic-color-effect",
          style: () => ({ w: 44, colorEffect: active.get() ? { kind: "shimmer", duration: 600 } : undefined }),
        }),
      ],
    });
  }
  __mountComponent(App);
  const creates = ops.filter((o) => o.op === "createNode");
  const stylesRegistered = ops.filter((o) => o.op === "registerStyles").flatMap((o) => Object.values(o.styles));
  const shorthand = creates.find((o) => o.props.label === "color-effected");
  assert.ok(shorthand);
  assert.equal(shorthand.props.colorEffect, undefined);
  const shorthandStyle = stylesRegistered.find((s) => s.w === 60 && s.colorEffect);
  assert.ok(shorthandStyle, "colorEffect shorthand merge missing from style spec");
  assert.equal(shorthandStyle.colorEffect.kind, "shimmer");
  assert.equal(shorthandStyle.colorEffect.base, "#ff0000");
  assert.equal(shorthandStyle.colorEffect.highlight, "#00ff00");
  assert.equal(shorthandStyle.colorEffect.duration, 900);

  const dyn = creates.find((o) => o.props.label === "dynamic-color-effect");
  assert.ok(dyn);
  const dynStyleId = dyn.props.style;
  const dynStyle = stylesRegistered.find((s) => s.w === 44 && s.colorEffect);
  assert.ok(dynStyle && dynStyle.colorEffect.kind === "shimmer");
  ops.length = 0;
  active.set(false);
  __flushForTests();
  const setProp = ops.find((o) => o.op === "setProp" && o.key === "style" && o.id === dyn.id);
  assert.ok(setProp && setProp.value !== dynStyleId, "colorEffect active toggle did not set a new style handle");
  const newStyleReg = ops.find((o) => o.op === "registerStyles");
  assert.ok(newStyleReg);
  const newStyle = Object.values(newStyleReg.styles)[0];
  assert.equal(newStyle.w, 44);
  assert.equal(newStyle.colorEffect, undefined);
  assert.equal(ops.some((o) => o.op === "addEvent" && o.event === "frame"), false);
}

// Declarative paint-time live motion props serialize as plain reactive host
// props (no JS frame callbacks / rAF) and update their restart/retarget spec
// when the getter's signals change.
{
  reset();
  const replay = signal(0);
  function App() {
    return Text({
      label: "live-motion-text",
      text: "live",
      liveOpacity: () => ({
        from: 0,
        to: 1,
        duration: 240,
        easing: [0.16, 1, 0.3, 1],
        delay: 40,
        restart: replay.get(),
      }),
      livePose: () => ({
        from: { y: 8 },
        to: { y: 0 },
        spring: "smooth",
        delay: 40,
        restart: replay.get(),
      }),
      style: { fontSize: 18 },
    });
  }
  __mountComponent(App);
  assert.equal(errors.length, 0);
  const node = ops.find((o) => o.op === "createNode" && o.props.label === "live-motion-text");
  assert.ok(node, "live motion host node created");
  assert.deepEqual(node.props.liveOpacity, {
    from: 0,
    to: 1,
    duration: 240,
    easing: [0.16, 1, 0.3, 1],
    delay: 40,
    restart: 0,
  });
  assert.deepEqual(node.props.livePose, {
    from: { y: 8 },
    to: { y: 0 },
    spring: "smooth",
    delay: 40,
    restart: 0,
  });
  assert.ok(node.dynamic.includes("liveOpacity"));
  assert.ok(node.dynamic.includes("livePose"));
  ops.length = 0;
  replay.set(1);
  __flushForTests();
  const updates = ops.filter((o) => o.op === "setProp" && o.id === node.id);
  const opUpdate = updates.find((o) => o.key === "liveOpacity");
  const poseUpdate = updates.find((o) => o.key === "livePose");
  assert.ok(opUpdate && poseUpdate, "live motion getters emit setProp on restart signal");
  assert.equal(opUpdate.value.restart, 1);
  assert.equal(poseUpdate.value.restart, 1);
  assert.equal(ops.some((o) => o.op === "registerStyles"), false);
  assert.equal(errors.length, 0);
}

// Numeric contentTransition specs (including format) are serialized as props;
// the native adapter interpolates updates without JS emitting per-frame text.
{
  reset();
  const count = signal(49585);
  const format = signal({ decimals: 0, prefix: "$", grouping: true });
  function App() {
    return Text({
      contentTransition: () => ({ numeric: true, format: format.get() }),
      children: () => "$" + String(count.get()).replace(/\B(?=(\d{3})+(?!\d))/g, ","),
    });
  }
  __mountComponent(App);
  const node = ops.find((o) => o.op === "createNode" && o.type === "Text");
  assert.ok(node, "Text node created");
  assert.equal(node.props.text, "$49,585");
  assert.deepEqual(node.props.contentTransition, {
    numeric: true,
    format: { decimals: 0, prefix: "$", grouping: true },
  });
  assert.ok(node.dynamic.includes("text"));
  assert.ok(node.dynamic.includes("contentTransition"));

  ops.length = 0;
  count.set(51420);
  __flushForTests();
  const textUpdates = ops.filter((o) => o.op === "setProp" && o.id === node.id && o.key === "text");
  assert.equal(textUpdates.length, 1);
  assert.equal(textUpdates[0].value, "$51,420");

  ops.length = 0;
  format.set({ decimals: 2, prefix: "$", grouping: false });
  __flushForTests();
  const formatUpdate = ops.find(
    (o) => o.op === "setProp" && o.id === node.id && o.key === "contentTransition"
  );
  assert.ok(formatUpdate, "format update emits contentTransition setProp");
  assert.deepEqual(formatUpdate.value, {
    numeric: true,
    format: { decimals: 2, prefix: "$", grouping: false },
  });
  assert.equal(
    ops.some((o) => o.op === "setProp" && o.key === "text"),
    false,
    "native numeric interpolation must not require JS text updates"
  );
}

// animatedNumber(): native-clocked numeric values update a reactive Signal via
// frame callbacks; target changes retarget through the bridge and owner
// disposal destroys the binding. No JS timers/frame loops exist here.
{
  reset();
  const target = signal(67);
  const show = signal(true);
  let sweep = null;
  function Metric() {
    sweep = animatedNumber(() => target.get());
    return Text({ children: () => sweep.get().toFixed(1) });
  }
  function App() {
    return Column({
      children: [
        Text({ children: () => "host:" + target.get() }),
        Show({
          when: () => show.get(),
          children: { kind: "component", component: Metric, props: {} },
        }),
      ],
    });
  }
  __mountComponent(App);
  const create = ops.find((o) => o.op === "createAnimatedNumber");
  assert.ok(create, "createAnimatedNumber bridge call missing");
  assert.equal(create.args.length, 3);
  const cbId = create.args[0];
  assert.ok(cbId > 0);
  assert.equal(create.args[1], 67);
  assert.equal(create.args[2], null);
  assert.ok(sweep && sweep.get() === 67);
  assert.ok(ops.some((o) => o.op === "createNode" && o.props.text === "67.0"));

  ops.length = 0;
  target.set(76);
  __flushForTests();
  const retarget = ops.find((o) => o.op === "setAnimatedNumberTarget");
  assert.ok(retarget, "target update did not call setAnimatedNumberTarget");
  assert.deepEqual(retarget.args, [cbId, 76]);

  ops.length = 0;
  __dispatchEvent(cbId, JSON.stringify({ type: "animatednumber", target: cbId, value: 73.5 }));
  __flushForTests();
  assert.equal(sweep.get(), 73.5);
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "73.5"));
  // Malformed or non-finite callback payloads do not change the signal.
  __dispatchEvent(cbId, JSON.stringify({ type: "animatednumber", value: "bad" }));
  __dispatchEvent(cbId, "not json");
  __flushForTests();
  assert.equal(sweep.get(), 73.5);

  ops.length = 0;
  show.set(false);
  __flushForTests();
  const destroy = ops.find((o) => o.op === "destroyAnimatedNumber");
  assert.ok(destroy, "owner cleanup did not call destroyAnimatedNumber");
  assert.deepEqual(destroy.args, [cbId]);
  __dispatchEvent(cbId, JSON.stringify({ type: "animatednumber", value: 12 }));
  __flushForTests();
  assert.equal(sweep.get(), 73.5);
  assert.equal(errors.length, 0);

  // Static targets return a constant signal without bridge traffic.
  reset();
  const constant = animatedNumber(42);
  assert.equal(constant.get(), 42);
  assert.equal(ops.length, 0);
}

// HMR kernel unit tests live in hmr.test.mjs and run after the base tests so
// their mounted tree cannot observe/interfere with base reactive assertions.
runHmrTests();
runHmrM2CoreTests();
runHmrM3CoreTests();
runP0RegressionTests();
runP1HardeningTests();
runHostCoreTests();
runAfterFrameCoreTests();
console.log("core tests passed");
