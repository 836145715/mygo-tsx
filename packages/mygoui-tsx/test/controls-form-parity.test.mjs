import assert from "node:assert/strict";
import {
  signal,
  jsx,
  Text,
  __mountComponent,
  __dispatchEvent,
  __flushForTests,
} from "@mygo-tsx/core";
import { useFieldContext } from "../src/shared/field-context.ts";
import {
  ops,
  errors,
  __resetBridge,
  __setHostCapabilities,
  __setHostPickFilesResult,
  hostCalls,
  hostFileDropSubscriptions,
} from "../../core/test/bridge-stub.mjs";
import {
  Palette,
  alpha,
  mix,
  mixOklab,
  UIArcButton,
  UIArcButtonGroup,
  UIArcActionButton,
  UIArcLink,
  UIArcCopyButton,
  UIArcCheckbox,
  UIArcCheckboxGroup,
  UIArcSwitch,
  UIArcRadioGroup,
  UIArcRadioCards,
  UIArcToggle,
  UIArcToggleGroup,
  UIArcChipGroup,
  UIArcTabs,
  UIArcTabsUnderline,
  UIArcSegmentedControl,
  UIArcInput,
  UIArcTextArea,
  UIArcSearchInput,
  UIArcPasswordField,
  UIArcField,
  UIArcFieldset,
  UIArcForm,
  NewField,
  NewForm,
  UIArcNumberField,
  UIArcStepper,
  UIArcRangeSlider,
  UIArcDecimalInput,
  UIArcScrubInput,
  UIArcOTPField,
  UIArcInlineEdit,
  UIArcShortcutRecorder,
  UIArcFileDropzone,
  UIArcFileUpload,
  UIArcToolbar,
  UIArcStatusBar,
  UIArcConfirmMorph,
  UIArcRating,
} from "../src/index.ts";

const tk = Palette(false, "Neutral");
const registeredStyles = new Map();

function drainStyles() {
  for (const o of ops) {
    if (o.op !== "registerStyles") continue;
    for (const [id, spec] of Object.entries(o.styles)) {
      registeredStyles.set(Number(id), spec);
    }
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
function resolved(v) {
  return typeof v === "function" ? v() : v;
}
function propOf(node, key) {
  let value = resolved(node.props ? node.props[key] : undefined);
  for (const o of ops) {
    if (o.op === "setProp" && o.id === node.id && o.key === key) value = o.value;
  }
  return value;
}
function styleMap() {
  const map = new Map(registeredStyles);
  for (const o of ops) {
    if (o.op !== "registerStyles") continue;
    for (const [id, spec] of Object.entries(o.styles)) map.set(Number(id), spec);
  }
  return map;
}
function styleOf(node) {
  const style = node.props.style;
  if (style && typeof style === "object" && typeof style !== "function") return style;
  return styleMap().get(Number(style)) || {};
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

// Buttons: sizes/faces/press scale (.97 / .95 icon-only) and snappy spring.
{
  reset();
  __mountComponent(() => UIArcButton({ label: "Small", text: "Small", size: "small", variant: "secondary" }));
  const small = created("ButtonBase");
  assert.ok(small);
  const s = styleOf(small);
  assert.equal(s.minH, 36);
  assert.equal(s.px, 12);
  assert.equal(s.radius, 18);
  assert.equal(s.gap, 8);
  assert.equal(s.borderWidth, 1);
  assert.equal(s.pressed.scale, 0.97);
  assert.equal(s.animate.spring.duration, 260);
  assert.equal(s.animate.colors, true);
  assert.equal(s.animate.pose, true);
  assert.equal(s.animate.shadow, true);
  assert.equal(s.animate.width, undefined);
  assert.equal(s.bg, tk.surface);
  assert.equal(s.borderColor, tk.border);
  assert.equal(s.hover.bg, tk.surfaceMuted);
  assert.equal(s.hover.borderColor, tk.borderStrong);
  assert.deepEqual(s.hover.shadow, tk.shadows.resting);
  assert.deepEqual(s.disabled.shadow, []);

  reset();
  __mountComponent(() => UIArcButton({ label: "Icon", children: null, variant: "ghost" }));
  const iconOnly = created("ButtonBase");
  assert.ok(iconOnly);
  assert.equal(styleOf(iconOnly).pressed.scale, 0.95);
  assert.equal(styleOf(iconOnly).fg, tk.textSecondary);

  reset();
  __mountComponent(() => UIArcButton({ label: "Large", text: "Large", size: "large" }));
  const large = created("ButtonBase");
  const ls = styleOf(large);
  assert.equal(ls.minH, 50);
  assert.equal(ls.px, 20);
  assert.equal(ls.bg, tk.foreground);
  assert.equal(ls.fg, tk.background);
  assert.equal(ls.hover.bg, mix(tk.foreground, tk.background, 0.09));
}

// ButtonGroup items: joined segments with solid/outline faces and overlap.
{
  reset();
  const clicks = [];
  __mountComponent(() =>
    UIArcButtonGroup({
      label: "Actions",
      variant: "solid",
      size: "large",
      items: [
        { label: "One", onClick: () => clicks.push(1) },
        { label: "Two", onClick: () => clicks.push(2) },
      ],
    })
  );
  const root = created("Box", (o) => o.props.role === "group" && resolved(o.props.label) === "Actions");
  assert.ok(root);
  const one = created("ButtonBase", (o) => resolved(o.props.label) === "One");
  const two = created("ButtonBase", (o) => resolved(o.props.label) === "Two");
  assert.ok(one && two);
  const s1 = styleOf(one);
  const s2 = styleOf(two);
  assert.equal(s1.minH, 50);
  assert.equal(s1.px, 20);
  assert.equal(s1.fg, tk.background);
  assert.equal(s1.borderWidth, 1, "border participates in layout like reference buttons");
  assert.equal(s1.bg, tk.foreground);
  assert.equal(s1.borderColor, mixOklab(tk.background, tk.foreground, 0.22));
  assert.deepEqual(s1.radius, [18, 0, 0, 18]);
  assert.deepEqual(s2.radius, [0, 18, 18, 0]);
  assert.equal(s1.hover.bg, mixOklab(tk.foreground, tk.background, 0.1));
  assert.equal(s1.hover.zIndex, 1);
  assert.equal(s1.pressed.bg, mixOklab(tk.foreground, tk.background, 0.18));
  assert.equal(s1.focused.borderColor, tk.focus);
  assert.equal(s1.focused.zIndex, 2);
  assert.equal(s1.disabled.opacity, 0.52);
  assert.equal(s1.animate.colors, true);
  assert.equal(s2.ml, -1);
  assert.equal(allCreated("Draw").length, 0, "segments paint natively, not via Draw overlay");
  clickNode(two);
  assert.deepEqual(clicks, [2]);

  // Outline face keeps border seam, hover/pressed surface + z lift, focus ring
  // border, and disabled muted surface.
  reset();
  __mountComponent(() =>
    UIArcButtonGroup({
      label: "Range",
      items: [
        { label: "Day", onClick: () => {} },
        { label: "Week", onClick: () => {} },
        { label: "Month", onClick: () => {} },
      ],
    })
  );
  const day = created("ButtonBase", (o) => resolved(o.props.label) === "Day");
  const week = created("ButtonBase", (o) => resolved(o.props.label) === "Week");
  const month = created("ButtonBase", (o) => resolved(o.props.label) === "Month");
  assert.ok(day && week && month);
  const ds = styleOf(day);
  const ws = styleOf(week);
  const ms = styleOf(month);
  assert.equal(ds.borderWidth, 1);
  assert.equal(ds.bg, tk.surface);
  assert.equal(ds.borderColor, tk.border);
  assert.equal(ds.hover.bg, tk.surfaceMuted);
  assert.equal(ds.hover.borderColor, tk.borderStrong);
  assert.equal(ds.hover.zIndex, 1);
  assert.equal(ds.pressed.bg, tk.surfaceMuted);
  assert.equal(ds.pressed.borderColor, tk.borderStrong);
  assert.equal(ds.focused.borderColor, tk.foreground);
  assert.equal(ds.focused.zIndex, 2);
  assert.equal(ds.disabled.bg, tk.surfaceMuted);
  assert.equal(ds.disabled.fg, tk.textMuted);
  assert.equal(ds.disabled.borderColor, tk.border);
  assert.deepEqual(ds.radius, [18, 0, 0, 18]);
  assert.deepEqual(ws.radius, [0, 0, 0, 0]);
  assert.deepEqual(ms.radius, [0, 18, 18, 0]);
  assert.equal(ws.ml, -1);
  assert.equal(ms.ml, -1);
}

// ActionButton async state machine: stable accessible label, busy loading and phase copy.
{
  reset();
  __mountComponent(() =>
    UIArcActionButton({
      label: "Save",
      text: "Save",
      action: () => {},
      successLabel: "Saved",
      minWidth: 140,
    })
  );
  const btn = created("ButtonBase");
  assert.ok(btn);
  assert.equal(styleOf(btn).minW, 140);
  assert.equal(propOf(btn, "label"), "Save");
  assert.equal(propOf(btn, "disabled"), false);
  assert.equal(propOf(btn, "busy"), false);
  clickNode(btn);
  assert.equal(propOf(btn, "label"), "Save", "accessible name keeps the base label");
  assert.ok(
    !ops.some((o) => o.op === "setProp" && o.key === "label" && o.value === "Saved"),
    "phase copy never rewrites the accessible label"
  );
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "Saved"));
  assert.ok(created("Icon"));
  assert.equal(errors.length, 0);
}
{
  reset();
  const phase = signal("loading");
  __mountComponent(() =>
    UIArcActionButton({
      label: "Publish release",
      text: "Publish release",
      variant: "primary",
      phase,
      loadingLabel: "Publishing...",
      successLabel: "Published",
      errorLabel: "Retry failed",
    })
  );
  const btn = created("ButtonBase");
  assert.ok(btn);
  assert.equal(propOf(btn, "label"), "Publish release");
  assert.equal(propOf(btn, "busy"), true, "loading uses native busy");
  assert.equal(propOf(btn, "disabled"), false, "busy loading stays enabled and focusable");
  assert.ok(created("Text", (o) => resolved(o.props.text) === "Publishing..."));
  phase.set("success");
  __flushForTests();
  assert.equal(propOf(btn, "label"), "Publish release");
  assert.equal(propOf(btn, "busy"), false);
  assert.equal(propOf(btn, "disabled"), false);
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "Published"));
  phase.set("error");
  __flushForTests();
  assert.equal(propOf(btn, "label"), "Publish release");
  assert.equal(propOf(btn, "busy"), false);
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "Retry failed"));
  assert.equal(errors.length, 0);
}
{
  reset();
  __mountComponent(() => UIArcButton({ label: "Loading", text: "Loading", loading: true }));
  const legacy = created("ButtonBase");
  assert.ok(legacy);
  assert.equal(propOf(legacy, "disabled"), true, "loading without busy keeps disabling");
}
{
  reset();
  __mountComponent(() => UIArcButton({ label: "Busy", text: "Busy", loading: true, busy: true }));
  const busy = created("ButtonBase");
  assert.ok(busy);
  assert.equal(propOf(busy, "busy"), true);
  assert.equal(propOf(busy, "disabled"), false);
}

// Link uses host.openURL and keeps hover underline/arrow.
{
  reset();
  __setHostCapabilities({ available: true, openURL: true });
  __mountComponent(() => UIArcLink({ text: "Docs", href: "https://example.com", external: true }));
  const link = created("ButtonBase", (o) => o.props.role === "link");
  assert.ok(link);
  const s = styleOf(link);
  assert.equal(s.fg, tk.foreground);
  assert.equal(s.px, undefined);
  assert.equal(s.radius, undefined);
  assert.equal(s.gap, 3);
  const arrow = created("Icon");
  assert.ok(arrow);
  assert.equal(styleOf(arrow).w, 13);
  clickNode(link);
  assert.ok(hostCalls.some((c) => c.name === "openURL" && c.url === "https://example.com"));
}

// CopyButton uses host.clipboard, icon swap and copied label.
{
  reset();
  __setHostCapabilities({ available: true, clipboard: true });
  let copied = "";
  __mountComponent(() =>
    UIArcCopyButton({ text: "hello", onCopy: (text) => (copied = text) })
  );
  const btn = created("ButtonBase");
  assert.ok(btn);
  clickNode(btn);
  assert.equal(copied, "hello");
  assert.ok(hostCalls.some((c) => c.name === "clipboardWriteText" && c.text === "hello"));
  assert.equal(resolved(btn.props.label), "Copy");
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "Copied"));
  assert.ok(
    !ops.some((o) => o.op === "setProp" && o.id === btn.id && o.key === "label" && o.value === "Copied")
  );
}

// Checkbox mark / description optical top / group geometry.
{
  reset();
  __mountComponent(() => UIArcCheckbox({ label: "Accept", description: "Terms apply", markLabel: "mark" }));
  const row = created("CheckboxBase", (o) => resolved(o.props.label) === "Accept");
  assert.ok(row);
  assert.equal(styleOf(row).gap, 9);
  assert.equal(styleOf(row).minH, 28);
  assert.equal(styleOf(row).radius, 6);
  assert.equal(styleOf(row).align, "start");
  const mark = created("Box", (o) => resolved(o.props.label) === "mark");
  assert.ok(mark);
  const ms = styleOf(mark);
  assert.equal(ms.w, 18);
  assert.equal(ms.h, 18);
  assert.equal(ms.radius, 5);
  assert.equal(ms.mt, 1);
  assert.equal(ms.borderColor, tk.borderStrong);
  assert.equal(ms.bg, tk.surface);
  assert.equal(ms.checked.bg, tk.control.on);
  assert.equal(ms.checked.borderColor, undefined, "active border follows the base colour so hover wins");
  assert.equal(ms.groupHover.borderColor, tk.textMuted);
  assert.equal(ms.groupPressed.scale, 0.95);
  const glyph = created("Draw");
  assert.ok(glyph, "check path uses Draw");
  const gs = styleOf(glyph);
  assert.equal(gs.w, 18);
  assert.equal(gs.h, 18);
  const layers = typeof glyph.props.layers === "function" ? glyph.props.layers() : glyph.props.layers;
  assert.ok(layers.length >= 1);
  assert.equal(layers[0].strokeWidth, 1.85);
  assert.equal(layers[0].stroke, tk.control.glyph);

  reset();
  __mountComponent(() =>
    UIArcCheckboxGroup({
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      value: signal(["a"]),
    })
  );
  const group = created("Column", (o) => o.props.role === "group");
  assert.ok(group);
  assert.equal(styleOf(group).gap, 4);
  assert.equal(styleOf(group).align, undefined, "group stretches rows to its width");
  assert.equal(allCreated("Column").some((c) => styleOf(c).pl === 27), false, "no nested indent column");
  const rows = allCreated("CheckboxBase");
  assert.equal(rows.length, 3);
  assert.equal(styleOf(rows[0]).marginStart, undefined, "parent row is not indented");
  for (const row of rows.slice(1)) {
    const rs = styleOf(row);
    assert.equal(rs.marginStart, 27, "item rows use margin-start 27 like the reference");
    assert.equal(rs.w, undefined, "item rows stretch instead of shrinking to content");
    assert.equal(rs.alignSelf, undefined);
    assert.equal(rs.minH, 28);
    assert.equal(rs.radius, 6);
  }
  // Parent mixed state counts all visible keys, including disabled ones.
  reset();
  __mountComponent(() =>
    UIArcCheckboxGroup({
      items: [
        { value: "a", label: "A", disabled: true },
        { value: "b", label: "B", disabled: true },
      ],
      value: signal(["a"]),
    })
  );
  const disabledParent = created("CheckboxBase");
  assert.ok(disabledParent);
  assert.equal(resolved(disabledParent.props.mixed), true, "disabled partial selection stays mixed");
}

// RadioGroup bordered / RadioCards geometry.
{
  reset();
  __mountComponent(() =>
    UIArcRadioGroup({
      label: "Plain",
      defaultValue: "alpha",
      items: [
        { value: "alpha", label: "Alpha" },
        { value: "beta", label: "Beta" },
      ],
    })
  );
  const plainGroup = created("RadioGroup", (o) => resolved(o.props.label) === "Plain");
  assert.ok(plainGroup);
  assert.equal(plainGroup.props.orientation, undefined);
  assert.equal(plainGroup.props.focusGroup, undefined);
  const pgs = styleOf(plainGroup);
  assert.equal(pgs.gap, 8);
  assert.equal(pgs.align, undefined, "vertical group relies on default stretch rows");
  const plainRow = allCreated("RadioBase")[0];
  assert.ok(plainRow);
  const prs = styleOf(plainRow);
  assert.equal(prs.direction, "horizontal");
  assert.equal(prs.gap, 9);
  assert.equal(prs.minH, 28);
  assert.equal(prs.w, undefined, "plain radio rows stretch to the widest label");
  assert.equal(prs.alignSelf, undefined);

  reset();
  __mountComponent(() =>
    UIArcRadioGroup({
      label: "Digest",
      bordered: true,
      defaultValue: "daily",
      items: [
        { value: "daily", label: "Daily", meta: "9:00" },
        { value: "never", label: "Never" },
      ],
    })
  );
  const card = allCreated("Row").find((r) => styleOf(r).radius === 18 && styleOf(r).borderWidth === 1);
  assert.ok(card, "bordered radio row r18");
  const cs = styleOf(card);
  assert.equal(cs.px, 12);
  assert.equal(cs.py, 12);
  assert.equal(cs.gap, 12);
  assert.equal(cs.borderColor, tk.control.on);
  assert.equal(cs.bg, mixOklab(tk.surface, tk.control.on, 0.05));
  const ring = allCreated("Box").find((b) => styleOf(b).w === 18 && styleOf(b).radius === 9);
  assert.ok(ring);
  assert.equal(styleOf(ring).borderColor, tk.control.on);
  assert.equal(styleOf(ring).bg, tk.control.on);
  assert.equal(styleOf(ring).groupPressed.scale, 0.9);
  const dot = allCreated("Box").find((b) => styleOf(b).w === 7);
  assert.ok(dot);
  assert.equal(styleOf(dot).bg, tk.control.glyph);
  assert.equal(styleOf(dot).radius, 3.5);

  reset();
  __mountComponent(() =>
    UIArcRadioCards({
      label: "Plan",
      defaultValue: "pro",
      items: [
        { value: "pro", label: "Pro", description: "Teams" },
        { value: "free", label: "Free" },
      ],
    })
  );
  const cardsGroup = created("RadioGroup", (o) => resolved(o.props.label) === "Plan");
  assert.ok(cardsGroup);
  assert.equal(styleOf(cardsGroup).w, undefined, "radio card stack sizes to its widest card");
  const pcard = allCreated("RadioBase").find((r) => styleOf(r).radius === 20);
  assert.ok(pcard, "card face is the RadioBase row itself");
  assert.equal(allCreated("Row").some((r) => styleOf(r).radius === 20), false, "no nested card row");
  const ps = styleOf(pcard);
  assert.equal(ps.px, 16);
  assert.equal(ps.py, 14);
  assert.equal(ps.gap, 12);
  assert.equal(ps.borderColor, tk.border);
  assert.equal(ps.bg, tk.surface);
  assert.equal(ps.checked.borderColor, tk.control.on);
  assert.equal(ps.checked.bg, mix(tk.surface, tk.control.on, 0.04));
  assert.deepEqual(ps.checked.shadow, { inset: true, spread: 1, color: tk.control.on });
  assert.equal(ps.hover.borderColor, tk.borderStrong);
  assert.equal(ps.disabled.bg, tk.surfaceMuted);
  const pring = allCreated("Box").find((b) => styleOf(b).w === 18 && styleOf(b).radius === 9);
  assert.ok(pring);
  const pringS = styleOf(pring);
  assert.equal(pringS.borderWidth, 1.5);
  assert.equal(pringS.borderColor, tk.borderStrong);
  assert.equal(pringS.checked.bg, tk.control.on);
  assert.equal(pringS.checked.borderColor, tk.control.on);
  assert.equal(pringS.groupPressed.scale, 0.9);
  const pdot = allCreated("Box").find((b) => styleOf(b).w === 6);
  assert.ok(pdot);
  const pds = styleOf(pdot);
  assert.equal(pds.radius, 3);
  assert.equal(pds.scale, 0);
  assert.equal(pds.checked.scale, 1);
}

// Toggle / ToggleGroup / ChipGroup.
{
  reset();
  __mountComponent(() => UIArcToggle({ label: "Pin", defaultChecked: true }));
  const toggle = created("ToggleBase");
  assert.ok(toggle);
  const ts = styleOf(toggle);
  assert.equal(ts.minH, 36);
  assert.equal(ts.px, 14);
  assert.equal(ts.radius, 9999);
  assert.equal(ts.checked.bg, tk.accentSubtle);
  assert.equal(ts.checked.borderColor, tk.accentBorder);
  assert.equal(ts.checked.fg, tk.accentStrong);
  assert.deepEqual(ts.checked.shadow, { inset: true, spread: 0.5, color: tk.accentBorder });
  assert.equal(created("Icon"), undefined, "toggle has no check icon");

  reset();
  __mountComponent(() =>
    UIArcToggleGroup({
      label: "View",
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      defaultValue: "a",
    })
  );
  const tray = created("Row", (o) => resolved(o.props.label) === "View");
  assert.ok(tray);
  const trs = styleOf(tray);
  assert.equal(trs.p, 3);
  assert.equal(trs.gap, 2);
  assert.equal(trs.radius, 18);
  assert.equal(trs.borderWidth, 1);
  assert.equal(trs.bg, tk.surface);
  assert.equal(trs.borderColor, tk.border);
  const itemA = created("ToggleBase", (o) => resolved(o.props.label) === "A");
  assert.ok(itemA);
  const is = styleOf(itemA);
  assert.equal(is.radius, 15);
  assert.equal(is.fg, tk.foreground);
  assert.equal(is.checked.fg, tk.foreground);
  assert.equal(is.checked.bg, mixOklab(tk.surface, tk.control.on, 0.11));
  assert.deepEqual(is.checked.radius, [15, 15, 15, 15]);
  assert.equal(created("Draw"), undefined, "active toggle fill uses the checked face style");

  // Adjacent active items square their shared inner corners.
  reset();
  __mountComponent(() =>
    UIArcToggleGroup({
      label: "Joined",
      mode: "multiple",
      defaultValue: ["a", "b"],
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
    })
  );
  const joinedA = styleOf(created("ToggleBase", (o) => resolved(o.props.label) === "A"));
  const joinedB = styleOf(created("ToggleBase", (o) => resolved(o.props.label) === "B"));
  assert.deepEqual(joinedA.checked.radius, [15, 0, 0, 15]);
  assert.deepEqual(joinedB.checked.radius, [0, 15, 15, 0]);
  assert.equal(created("Draw"), undefined);

  reset();
  __mountComponent(() =>
    UIArcChipGroup({
      label: "Topics",
      items: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      defaultValue: ["a"],
    })
  );
  const chip = created("ToggleBase", (o) => resolved(o.props.label) === "A");
  assert.ok(chip);
  const cs = styleOf(chip);
  assert.equal(cs.minH, 36);
  assert.equal(cs.px, 14);
  assert.equal(cs.radius, 9999);
  assert.equal(cs.bg, tk.surface);
  assert.equal(cs.borderColor, tk.border);
  assert.equal(cs.fg, tk.textSecondary);
  assert.equal(cs.hover.borderColor, tk.borderStrong);
  assert.equal(cs.hover.fg, tk.foreground);
  assert.equal(cs.pressed.scale, 0.97);
  assert.equal(cs.checked.bg, tk.accentSubtle);
  assert.equal(cs.checked.borderColor, tk.accentBorder);
  assert.equal(cs.checked.fg, tk.accentStrong);
  assert.equal(cs.disabled.opacity, 0.5);
  assert.equal(created("Icon"), undefined, "chips do not reserve a leading check cap");
  assert.equal(
    created("Box", (o) => resolved(o.props.accessHidden) === true),
    undefined,
    "chip content has no hidden check-cap box"
  );
}

// Tabs / TabsUnderline / SegmentedControl.
{
  const tabs = [
    { value: "a", label: "Alpha", content: "A" },
    { value: "b", label: "Beta", content: "B" },
  ];
  reset();
  __mountComponent(() => UIArcTabs({ label: "Sections", tabs, defaultValue: "a" }));
  const list = created("Row", (o) => o.props.role === "tablist");
  assert.ok(list);
  const lstyle = styleOf(list);
  assert.equal(lstyle.p, 4);
  assert.equal(lstyle.gap, 4);
  assert.equal(lstyle.radius, 18);
  assert.equal(lstyle.borderWidth, 1);
  assert.equal(lstyle.bg, tk.surfaceMuted);
  assert.equal(lstyle.borderColor, tk.border);
  const tab = created("ButtonBase", (o) => o.props.role === "tab" && resolved(o.props.label) === "Alpha");
  assert.ok(tab);
  const tstyle = styleOf(tab);
  assert.equal(tstyle.minH, 36);
  assert.equal(tstyle.px, 12);
  assert.equal(tstyle.radius, 14);
  assert.equal(tstyle.checked.fg, tk.accentStrong);
  assert.equal(tstyle.checked.bg, undefined);
  assert.equal(tstyle.animate.spring.duration, 260);
  const tabIndicator = created("Box", (o) => styleOf(o).position === "absolute" && styleOf(o).radius === 14);
  assert.ok(tabIndicator, "measured raised sliding indicator");
  const ind = styleOf(tabIndicator);
  assert.equal(ind.bg, tk.surface);
  assert.equal(ind.borderColor, tk.border);
  assert.equal(ind.borderWidth, 1);
  assert.deepEqual(ind.shadow, tk.shadows.resting);
  assert.equal(ind.animate.spring.duration, 260);
  assert.equal(ind.animate.position, true);

  reset();
  __mountComponent(() => UIArcTabsUnderline({ label: "Sections", tabs, defaultValue: "b" }));
  const ulist = created("Row", (o) => o.props.role === "tablist");
  assert.ok(ulist);
  const us = styleOf(ulist);
  assert.equal(us.gap, 4);
  assert.equal(us.borderBottomWidth, 1);
  assert.equal(us.borderColor, tk.borderSubtle);
  assert.equal(us.position, "relative");
  const utab = created("ButtonBase", (o) => o.props.role === "tab" && resolved(o.props.label) === "Beta");
  assert.ok(utab);
  const uts = styleOf(utab);
  assert.equal(uts.borderBottomWidth, 2);
  assert.equal(uts.checked.fg, tk.foreground);
  assert.equal(uts.checked.borderColor, undefined);
  assert.equal(uts.checked.bg, undefined);
  const underlineIndicator = created("Box", (o) => styleOf(o).position === "absolute" && styleOf(o).h === 2);
  assert.ok(underlineIndicator, "measured underline sliding indicator");
  const uind = styleOf(underlineIndicator);
  assert.equal(uind.bg, tk.foreground);
  assert.ok(uind.left > 0, "underline indicator tracks selected tab geometry");
  assert.equal(uind.bottom, 0);

  reset();
  __mountComponent(() =>
    UIArcSegmentedControl({
      label: "Mode",
      defaultValue: "List",
      items: [
        { value: "List", label: "List" },
        { value: "Grid", label: "Grid" },
      ],
    })
  );
  const segTray = created("RadioGroup", (o) => resolved(o.props.label) === "Mode");
  assert.ok(segTray, "segmented control uses radio group semantics");
  assert.equal(created("ToggleBase"), undefined, "segments must not be toggle buttons");
  const sts = styleOf(segTray);
  assert.equal(sts.p, 3);
  assert.equal(sts.gap, 2);
  assert.equal(sts.radius, 18);
  assert.equal(sts.bg, tk.surfaceMuted);
  const seg = created("RadioBase", (o) => resolved(o.props.label) === "List");
  assert.ok(seg, "segments are radio bases");
  assert.equal(seg.props.value, "List");
  assert.equal(seg.props.group, true);
  const segs = styleOf(seg);
  assert.equal(segs.radius, 15);
  assert.equal(segs.minH, 36);
  assert.equal(segs.px, 12);
  assert.equal(segs.borderWidth, 1);
  assert.equal(segs.checked.fg, tk.foreground);
  assert.equal(segs.checked.bg, undefined);
  const segIndicator = created("Box", (o) => styleOf(o).position === "absolute" && styleOf(o).bg === tk.surface);
  assert.ok(segIndicator, "measured segmented sliding indicator");
  const sind = styleOf(segIndicator);
  assert.equal(sind.radius, 15);
  assert.equal(sind.bg, tk.surface);
  assert.equal(sind.borderColor, tk.border);
  assert.deepEqual(sind.shadow, tk.shadows.resting);

  // Controlled radio change flows through the group's single change channel.
  reset();
  const mode = signal("List");
  __mountComponent(() =>
    UIArcSegmentedControl({
      label: "Mode",
      value: mode,
      items: [
        { value: "List", label: "List" },
        { value: "Grid", label: "Grid" },
      ],
    })
  );
  const tray2 = created("RadioGroup", (o) => resolved(o.props.label) === "Mode");
  const ev = eventFor(tray2, "change");
  assert.ok(ev);
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "change", target: tray2.id, value: "Grid" }));
  __flushForTests();
  assert.equal(mode.get(), "Grid");

  // Blocks-style custom itemStyle/renderItem keeps state.checked alias.
  reset();
  let seenChecked = false;
  __mountComponent(() =>
    UIArcSegmentedControl({
      label: "Compact",
      defaultValue: "A",
      items: [
        { value: "A", label: "A" },
        { value: "B", label: "B" },
      ],
      style: () => ({ p: 2, gap: 2 }),
      itemStyle: () => ({ minH: 26, h: 26, px: 10, borderWidth: 0 }),
      renderItem: (_item, state) => {
        seenChecked = state.checked() === state.selected();
        return null;
      },
    })
  );
  assert.equal(seenChecked, true);
}

// Inputs / Search / Password.
{
  reset();
  __mountComponent(() => UIArcInput({ label: "Name", placeholder: "Type" }));
  const input = created("Input", (o) => resolved(o.props.label) === "Name");
  assert.ok(input);
  const s = styleOf(input);
  assert.equal(s.minH, 44);
  assert.equal(s.px, 12);
  assert.equal(s.radius, 18);
  assert.equal(s.borderWidth, 1);
  assert.equal(s.borderColor, tk.borderStrong);
  assert.equal(s.bg, tk.surface);
  assert.equal(s.hover.borderColor, tk.foreground);
  assert.equal(s.focused.borderColor, tk.foreground);
  assert.equal(s.invalid.borderColor, tk.danger);
  assert.equal(s.animate.duration, 160);
  assert.deepEqual(s.animate.easing, [0.22, 1, 0.36, 1]);
  assert.equal(s.animate.colors, true);

  reset();
  __mountComponent(() => UIArcInput({ label: "Bad", invalid: true }));
  const bad = created("Input");
  assert.equal(resolved(bad.props.invalid), true);
  assert.equal(styleOf(bad).invalid.borderColor, tk.danger);

  reset();
  __mountComponent(() => UIArcTextArea({ label: "Notes" }));
  const ta = created("Input");
  const tas = styleOf(ta);
  assert.equal(tas.minH, 110);
  assert.equal(tas.py, 12);
  assert.equal(tas.px, 12);
  // Reference textAreaFace is inputBaseFace + Padding(12) + MinHeight(110) only:
  // no explicit fit height or line-height override, which shifted the first
  // text line by 1px in L3 deep parity (tileDiff > threshold).
  assert.equal(tas.h, undefined);
  assert.equal(tas.lineHeight, undefined);
  assert.equal(tas.noWrap, undefined);
  assert.equal(tas.borderWidth, 1);
  assert.equal(tas.radius, 18);
  assert.equal(tas.bg, tk.surface);
  assert.equal(tas.borderColor, tk.borderStrong);
  assert.equal(tas.animate.duration, 160);
  assert.deepEqual(tas.animate.easing, [0.22, 1, 0.36, 1]);
  assert.equal(tas.animate.colors, true);
  // Reference TextArea uses Lines(3, 8): rows=3 min, maxRows=8 growth cap.
  assert.equal(resolved(ta.props.multiline), true);
  assert.equal(resolved(ta.props.rows), 3);
  assert.equal(resolved(ta.props.maxRows), 8);

  reset();
  __mountComponent(() => UIArcTextArea({ label: "Notes", rows: 2, maxRows: 5 }));
  const capped = created("Input");
  assert.equal(resolved(capped.props.rows), 2);
  assert.equal(resolved(capped.props.maxRows), 5);

  reset();
  __mountComponent(() =>
    UIArcSearchInput({ label: "Search", value: signal("design"), clearable: true })
  );
  const shell = created("Row", (o) => o.props.role === "group" && o.props.label === undefined);
  assert.ok(shell);
  assert.ok(eventFor(shell, "click"), "shell click focuses the editor");
  const ss = styleOf(shell);
  assert.equal(ss.minH, 44);
  assert.equal(ss.radius, 18);
  assert.equal(ss.px, 12);
  assert.equal(ss.gap, 8);
  assert.equal(ss.focusWithin.borderColor, tk.foreground);
  const searchInput = created("Input", (o) => resolved(o.props.label) === "Search");
  assert.ok(searchInput);
  assert.equal(resolved(searchInput.props.invalid), false);
  const searchIcon = created("Icon");
  assert.ok(searchIcon);
  assert.equal(styleOf(searchIcon).w, 15);
  assert.equal(styleOf(searchIcon).fg, tk.foreground);
  const clear = created("ButtonBase", (o) => resolved(o.props.label) === "Clear");
  assert.ok(clear);
  assert.equal(resolved(clear.props.keepFocus), true);
  assert.equal(styleOf(clear).w, 24);
  assert.equal(styleOf(clear).radius, 9999);
  assert.equal(styleOf(clear).hitSlop, 4);

  reset();
  __mountComponent(() =>
    UIArcPasswordField({ label: "Password", value: signal("hunter2"), revealed: signal(false) })
  );
  const pwRow = created("Row");
  assert.ok(pwRow);
  const pws = styleOf(pwRow);
  assert.equal(pws.minH, 44);
  assert.equal(pws.radius, 18);
  assert.equal(pws.pr, 6);
  assert.equal(pws.pl, 12);
  assert.equal(pws.gap, 6);
  assert.equal(pws.focusWithin.borderColor, tk.foreground);
  assert.equal(pwRow.props.role, "group");
  assert.equal(pwRow.props.label, undefined);
  const toggle = created("ButtonBase", (o) => resolved(o.props.label) === "Show password");
  assert.ok(toggle);
  assert.equal(toggle.props.role, "togglebutton");
  assert.equal(resolved(toggle.props.keepFocus), true);
  const tg = styleOf(toggle);
  assert.equal(tg.w, 30);
  assert.equal(tg.h, 30);
  assert.equal(tg.radius, 12);
  assert.equal(tg.pressed.scale, 0.94);
  assert.equal(tg.pressed.bg, tk.surfaceMuted);
  assert.equal(tg.pressed.fg, tk.foreground);
  assert.equal(tg.checked.fg, tk.foreground);
}

// Forms: Field/Fieldset/Form geometry and FieldState/FormState gating.
{
  reset();
  __mountComponent(() => UIArcField({ label: "Name", description: "Helper" }));
  const field = created("Column", (o) => o.props.role === "group" && resolved(o.props.label) === "Name");
  assert.ok(field);
  assert.equal(styleOf(field).gap, 8);
  const label = created("Text", (o) => o.props.text === "Name");
  assert.ok(label);
  assert.equal(styleOf(label).fontSize, 14);
  assert.equal(styleOf(label).fontWeight, 500);
  assert.equal(field.props.description, undefined, "field group does not own description ARIA");
  assert.equal(field.props.error, undefined, "field group does not own error ARIA");
  const content = allCreated("Column", (o) => styleOf(o).gap === 6)[0];
  assert.ok(content, "field control column uses reference gap 6");
  assert.equal(styleOf(content).minW, 0);
  const input = created("Input");
  assert.ok(input);
  const desc = created("Text", (o) => o.props.text === "Helper");
  assert.ok(desc);
  assert.equal(styleOf(desc).fontSize, 12);
  assert.equal(styleOf(desc).fg, tk.textMuted);
  const opIndex = (node) => ops.findIndex((o) => o.op === "createNode" && o.id === node.id);
  assert.ok(opIndex(input) < opIndex(desc), "description renders below the control");

  reset();
  __mountComponent(() => UIArcFieldset({ legend: "Billing", children: [] }));
  const fs = created("Column", (o) => o.props.role === "group" && resolved(o.props.label) === "Billing");
  assert.ok(fs);
  const fss = styleOf(fs);
  assert.equal(fss.gap, 12);
  assert.equal(fss.borderWidth, undefined);
  assert.equal(fss.bg, undefined);
  assert.equal(fss.p, undefined);
  const legend = created("Text", (o) => o.props.text === "Billing");
  assert.ok(legend);
  assert.equal(styleOf(legend).fontSize, 14);
  assert.equal(styleOf(legend).fontWeight, 500);

  reset();
  __mountComponent(() => UIArcForm({ label: "Plain", children: [] }));
  const form = created("Column", (o) => o.props.role === "form");
  assert.ok(form);
  assert.equal(styleOf(form).gap, 16);
  assert.equal(styleOf(form).maxW, undefined);
  assert.equal(created("ButtonBase"), undefined, "plain form has no invented submit");
  assert.equal(errors.length, 0);

  // Disabled form disables its submit control and blocks submission.
  reset();
  let submitted = 0;
  __mountComponent(() =>
    UIArcForm({
      label: "Email check",
      submitLabel: "Check email",
      disabled: true,
      onSubmit: () => submitted++,
    })
  );
  const disabledSubmit = created("ButtonBase", (o) => resolved(o.props.label) === "Check email");
  assert.ok(disabledSubmit);
  assert.equal(resolved(disabledSubmit.props.disabled), true);
  clickNode(disabledSubmit);
  assert.equal(submitted, 0, "disabled form submit does not fire");

  // FieldState gates errors on touch and resets value/touched.
  reset();
  const name = signal("ab");
  const fieldState = NewField(name, (v) => (v.length < 4 ? "Too short" : ""));
  assert.equal(fieldState.valid(), false);
  assert.equal(fieldState.error(), "");
  __mountComponent(() => UIArcField({ label: "Name", value: name, state: fieldState }));
  assert.equal(created("Text", (o) => o.props.text === "Too short"), undefined);
  fieldState.touch();
  __flushForTests();
  assert.equal(fieldState.touched(), true);
  const fieldError = created("Text", (o) => o.props.text === "Too short");
  assert.ok(fieldError);
  assert.equal(fieldError.props.role, undefined, "field error is plain reference text, not role=alert");

  // Custom field children receive label/description/error/invalid through
  // FieldContext so controls can wire MyGo Field semantics onto their own
  // native editors (name, description, invalid state and danger styling).
  reset();
  const probeValue = signal("ab");
  const probeState = NewField(probeValue, (v) => (v.length < 4 ? "Too short" : ""));
  let probeContext = null;
  function FieldProbe() {
    const ctx = useFieldContext();
    probeContext = ctx;
    return Text({ text: () => [ctx.label(), ctx.description(), ctx.error(), ctx.invalid() ? "1" : "0"].join("|") });
  }
  __mountComponent(() =>
    UIArcField({ label: "Name", description: "Helper", state: probeState, children: jsx(FieldProbe, {}) })
  );
  assert.ok(probeContext, "custom child reads FieldContext");
  assert.equal(probeContext.label(), "Name");
  assert.equal(probeContext.description(), "Helper");
  assert.equal(probeContext.error(), "");
  assert.equal(probeContext.invalid(), false);
  const probeText = allCreated("Text").find((o) => String(o.props.text).startsWith("Name|Helper|"));
  assert.ok(probeText, "custom child renders FieldContext values");
  assert.equal(propOf(probeText, "text"), "Name|Helper||0");
  probeState.touch();
  __flushForTests();
  assert.equal(probeContext.error(), "Too short");
  assert.equal(probeContext.invalid(), true);
  assert.equal(propOf(probeText, "text"), "Name|Helper|Too short|1");
  probeValue.set("river");
  __flushForTests();
  assert.equal(probeContext.error(), "");
  assert.equal(probeContext.invalid(), false);
  assert.equal(propOf(probeText, "text"), "Name|Helper||0");

  fieldState.reset();
  __flushForTests();
  assert.equal(name.get(), "ab");
  assert.equal(fieldState.touched(), false);
  name.set("river");
  assert.equal(fieldState.dirty(), true);
  assert.equal(fieldState.valid(), true);
  assert.equal(fieldState.error(), "");
  const other = signal("x");
  const otherField = NewField(other, (v) => (v.length < 2 ? "Bad" : ""));
  const formState = NewForm(fieldState, otherField);
  assert.equal(formState.valid(), false);
  assert.equal(formState.validate(), false);
  assert.equal(otherField.touched(), true);
  assert.equal(formState.pending(), false);
  formState.reset();
  assert.equal(otherField.touched(), false);
  assert.equal(formState.valid(), false);
  name.set("river");
  assert.equal(formState.valid(), false);
  other.set("ok");
  assert.equal(formState.valid(), true);
}

// Numeric inputs: NumberField, DecimalInput, ScrubInput.
{
  reset();
  __mountComponent(() =>
    UIArcNumberField({ label: "Qty", defaultValue: 2, min: 0, max: 5, step: 1, prefix: "$", suffix: "kg" })
  );
  const shell = created("Row", (o) => o.props.role === "group" && styleOf(o).w === 180);
  assert.ok(shell);
  assert.equal(shell.props.label, undefined, "shell group is not named; the editor carries the label");
  const ns = styleOf(shell);
  assert.equal(ns.w, 180);
  assert.equal(ns.minW, 112);
  assert.equal(ns.minH, 44);
  assert.equal(ns.p, 4);
  assert.equal(ns.gap, 2);
  assert.equal(ns.radius, 18);
  assert.equal(ns.borderColor, tk.borderStrong);
  const mid = created(
    "Row",
    (o) => o.props.role === "group" && styleOf(o).grow === 1 && styleOf(o).justify === "center"
  );
  assert.ok(mid, "clickable input group wrapper");
  const dec = created("Box", (o) => resolved(o.props.label) === "Decrease");
  assert.ok(dec);
  assert.equal(dec.props.keepFocus, true);
  assert.equal(dec.props.focusable, undefined);
  const ds = styleOf(dec);
  assert.equal(ds.w, 34);
  assert.equal(ds.h, 34);
  assert.equal(ds.radius, 13);
  assert.equal(ds.pressed.scale, 0.92);
  const editor = created("Input", (o) => resolved(o.props.label) === "Qty");
  assert.ok(editor);
  const es = styleOf(editor);
  assert.equal(es.fg, tk.foreground);
  assert.equal(es.borderWidth, 0);
  assert.equal(es.bg, "#00000000");
  assert.equal(es.px, 3);
  assert.ok(created("Text", (o) => o.props.text === "$"));
  assert.ok(created("Text", (o) => o.props.text === "kg"));
  const decKey = eventFor(editor, "keydown");
  assert.ok(decKey, "NumberField editor keydown binding");
  assert.equal(String(resolved(editor.props.value)), "2");
  // Plain Up/Down step; modifier keys are left to text navigation.
  __dispatchEvent(decKey.cbId, JSON.stringify({ type: "keydown", target: editor.id, key: "up", mods: [] }));
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "value" && String(typeof o.value === "function" ? o.value() : o.value) === "3"));

  reset();
  const amount = signal("1.50");
  __mountComponent(() =>
    UIArcDecimalInput({
      label: "Amount",
      value: amount,
      min: "0.00",
      max: "10.00",
      step: "0.25",
      decimals: 2,
    })
  );
  const inc = created("Box", (o) => resolved(o.props.label) === "Increase");
  assert.ok(inc);
  assert.equal(inc.props.keepFocus, true);
  clickNode(inc);
  assert.equal(amount.get(), "1.75");
  const din = created("Input", (o) => resolved(o.props.label) === "Amount");
  assert.ok(din);
  const decShell = created("Row", (o) => o.props.role === "group" && styleOf(o).w === 180);
  assert.ok(decShell, "DecimalInput shell group");
  assert.equal(decShell.props.label, undefined);
  const rootKey = eventFor(decShell, "keydown");
  assert.ok(rootKey, "DecimalInput root keydown binding");
  __dispatchEvent(rootKey.cbId, JSON.stringify({ type: "keydown", target: decShell.id, key: "up", mods: [] }));
  __flushForTests();
  assert.equal(amount.get(), "2.00");
  const change = eventFor(din, "change");
  __dispatchEvent(change.cbId, JSON.stringify({ type: "change", target: din.id, value: "12.00" }));
  __flushForTests();
  assert.equal(amount.get(), "2.00");
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.key === "error" && o.value === "Enter at most 10.00")
  );
  ops.length = 0;
  __dispatchEvent(change.cbId, JSON.stringify({ type: "change", target: din.id, value: "1.234" }));
  __flushForTests();
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.key === "error" && o.value === "Enter at most 2 decimal places")
  );
  ops.length = 0;
  __dispatchEvent(change.cbId, JSON.stringify({ type: "change", target: din.id, value: "abc" }));
  __flushForTests();
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.key === "error" && o.value === "Enter a valid number")
  );

  reset();
  __mountComponent(() => UIArcScrubInput({ label: "Opacity", defaultValue: 40, min: 0, max: 100, unit: "%" }));
  const scrubRow = created("Row", (o) => o.props.role === "group");
  assert.ok(scrubRow);
  assert.equal(scrubRow.props.label, undefined, "root group is unnamed; the editor carries the label");
  const scs = styleOf(scrubRow);
  assert.equal(scs.w, 200);
  assert.equal(scs.minW, 120);
  assert.equal(scs.h, 36);
  assert.equal(scs.radius, 12);
  assert.equal(scs.pr, 10);
  assert.equal(scs.bg, tk.surfaceMuted);
  assert.equal(scs.borderColor, "#00000000");
  assert.equal(scs.hover.borderColor, tk.border);
  assert.equal(scs.focusWithin.borderColor, tk.borderStrong);
  assert.equal(scs.focusWithin.bg, tk.surface);
  const grip = created("Box", (o) => o.props.role === "group" && resolved(o.props.label) === "Adjust Opacity");
  assert.ok(grip, "grip is a non-focusable labelled group");
  assert.equal(grip.props.focusable, undefined);
  const gs = styleOf(grip);
  assert.equal(gs.minW, 30);
  assert.equal(gs.pl, 10);
  assert.equal(gs.pr, 6);
  assert.equal(gs.fg, tk.textMuted);
  assert.equal(gs.hover.fg, tk.foreground);
  assert.equal(gs.cursor, "ew-resize");
  const scrubEditor = created("Input", (o) => resolved(o.props.label) === "Opacity");
  assert.ok(scrubEditor);
  assert.equal(scrubEditor.props.disabled, undefined, "disabled cascades from the root group");
  const scrubRange = resolved(scrubEditor.props.range);
  assert.equal(scrubRange.min, 0);
  assert.equal(scrubRange.max, 100);
  assert.equal(scrubRange.now, 40);
  const unitText = created("Text", (o) => o.props.text === "%");
  assert.ok(unitText);
  const unitStyle = styleOf(unitText);
  assert.equal(unitStyle.fontSize, 12);
  assert.equal(unitStyle.fg, tk.textMuted);
  const overd = created("Draw");
  assert.ok(overd, "scrub progress fill Draw overlay");
  assert.equal(styleOf(overd).position, "absolute");
}

// OTP / InlineEdit / ShortcutRecorder.
{
  reset();
  __mountComponent(() =>
    UIArcOTPField({ label: "Code", length: 4, error: "Wrong code" })
  );
  const field = created("OneTimeCodeInput");
  assert.ok(field, "OTP field uses native OneTimeCodeInput");
  assert.equal(resolved(field.props.label), "Code");
  assert.equal(propOf(field, "length"), 4);
  assert.equal(propOf(field, "invalid"), true);
  assert.equal(propOf(field, "error"), undefined);
  assert.equal(allCreated("Input").length, 0, "no digit-slot Input hacks");
  const ss = styleOf(field);
  assert.equal(ss.gap, 8);
  assert.equal(ss.radius, 12);
  assert.equal(ss.borderColor, tk.danger);
  assert.equal(ss.fontSize, 18);
  assert.equal(ss.fontWeight, 500);
  assert.equal(ss.fontFeatures, "tnum");
  assert.equal(ss.hover.borderColor, tk.danger);
  assert.equal(ss.invalid.borderColor, tk.danger);
  assert.ok(created("Text", (o) => o.props.text === "Wrong code"));

  reset();
  __mountComponent(() =>
    UIArcInlineEdit({
      label: "Title",
      defaultValue: "Draft",
      variant: "body",
      editLabel: "Edit title",
      showActions: true,
    })
  );
  const trigger = created("ButtonBase", (o) => resolved(o.props.label) === "Edit title");
  assert.ok(trigger);
  const trs = styleOf(trigger);
  assert.equal(trs.minH, 36);
  assert.equal(trs.px, 10);
  assert.equal(trs.radius, 18);
  assert.equal(trs.bg, "#00000000");
  assert.equal(trs.hover.bg, tk.surfaceMuted);
  assert.equal(trs.hover.borderColor, tk.border);
  assert.equal(trs.focused.borderColor, tk.foreground);
  clickNode(trigger);
  const input = created("Input", (o) => resolved(o.props.label) === "Title");
  assert.ok(input);
  assert.equal(styleOf(input).fontSize, 14);
  const save = created("ButtonBase", (o) => resolved(o.props.label) === "Save");
  const cancel = created("ButtonBase", (o) => resolved(o.props.label) === "Cancel");
  assert.ok(save && cancel);
  assert.equal(styleOf(save).w, 26);
  assert.equal(styleOf(save).radius, 9999);
  assert.equal(styleOf(save).bg, tk.foreground);
  assert.equal(styleOf(cancel).w, 26);
  assert.equal(styleOf(cancel).radius, 9999);
  const panel = created("Row", (o) => styleOf(o).attach !== undefined);
  assert.ok(panel, "actions/error panel is attached as a bottom overlay");
  const panelStyle = styleOf(panel);
  assert.deepEqual(panelStyle.attach, { at: "bottomStart", self: "topStart" });
  assert.equal(panelStyle.top, 4);
  assert.equal(panelStyle.w, "maxContent");
  assert.equal(panelStyle.bg, tk.surfaceRaised);
  assert.equal(panelStyle.zIndex, 20);
  assert.equal(propOf(trigger, "valueText") !== undefined, true, "trigger exposes committed value");
  assert.equal(propOf(save, "keepFocus"), true);
  assert.equal(propOf(cancel, "keepFocus"), true);
  assert.equal(propOf(save, "disabled"), undefined, "disabled cascades from the root");
  assert.equal(propOf(trigger, "disabled"), undefined, "disabled cascades from the root");

  // Without showActions no Save/Cancel panel is rendered while editing.
  reset();
  __mountComponent(() =>
    UIArcInlineEdit({ label: "Body", defaultValue: "x", editLabel: "Edit body", showActions: false })
  );
  const bodyTrigger = created("ButtonBase", (o) => resolved(o.props.label) === "Edit body");
  clickNode(bodyTrigger);
  assert.equal(created("ButtonBase", (o) => resolved(o.props.label) === "Save"), undefined);

  // Regression: without editLabel the trigger uses the field label and a
  // disabled root cascades without per-child disabled props.
  reset();
  __mountComponent(() =>
    UIArcInlineEdit({ label: "Service title", defaultValue: "Edge Gateway v2", disabled: true })
  );
  const serviceTrigger = created("ButtonBase", (o) => resolved(o.props.label) === "Service title");
  assert.ok(serviceTrigger);
  assert.equal(propOf(serviceTrigger, "disabled"), undefined);
  const rootColumn = created("Column", (o) => styleOf(o).minW === 0);
  assert.ok(rootColumn);
  assert.equal(propOf(rootColumn, "disabled"), true);

  reset();
  __mountComponent(() => UIArcShortcutRecorder({ label: "Shortcut", clearable: true }));
  const shell = created("Row", (o) => o.props.style !== undefined);
  assert.ok(shell);
  const shs = styleOf(shell);
  assert.equal(shs.minW, 210);
  assert.equal(shs.minH, 44);
  assert.equal(shs.pl, 12);
  assert.equal(shs.pr, 34);
  assert.equal(shs.gap, 8);
  assert.equal(shs.radius, 18);
  assert.equal(shs.borderColor, tk.borderStrong);
  const rec = created("Box", (o) => o.props.role === "button");
  assert.ok(rec);
  const keyEv = eventFor(rec, "keydown");
  clickNode(rec);
  __dispatchEvent(keyEv.cbId, JSON.stringify({ type: "keydown", target: rec.id, key: "k", mods: ["ctrl"], repeat: false }));
  __flushForTests();
  const clear = created("ButtonBase", (o) => resolved(o.props.label) === "Clear shortcut");
  assert.ok(clear);
  assert.equal(styleOf(clear).w, 24);
  assert.equal(styleOf(clear).radius, 9999);
}

// Toolbar / StatusBar.
{
  reset();
  __mountComponent(() => UIArcToolbar({ label: "Actions", children: [] }));
  const toolbar = created("Row", (o) => o.props.role === "toolbar" && resolved(o.props.label) === "Actions");
  assert.ok(toolbar);
  const ts = styleOf(toolbar);
  assert.equal(ts.minH, 48);
  assert.equal(ts.py, 8);
  assert.equal(ts.px, 12);
  assert.equal(ts.gap, 8);
  assert.equal(ts.borderBottomWidth, 1);
  assert.equal(ts.borderColor, tk.border);
  assert.equal(ts.bg, tk.background);
  assert.equal(ts.fg, tk.foreground);

  reset();
  __mountComponent(() =>
    UIArcStatusBar({ label: "Status", items: [{ id: "a", label: "Ready" }] })
  );
  const status = created("Row", (o) => o.props.role === "status" && resolved(o.props.label) === "Status");
  assert.ok(status);
  const sts = styleOf(status);
  assert.equal(sts.py, 6);
  assert.equal(sts.px, 12);
  assert.equal(sts.gap, 10);
  assert.equal(sts.borderTopWidth, 1);
  assert.equal(sts.borderColor, tk.border);
  assert.equal(sts.bg, tk.background);
  assert.equal(sts.fg, tk.textMuted);
  assert.equal(sts.fontSize, 12);
  assert.equal(sts.fontFeatures, "tnum");
  assert.equal(sts.wrap, true);
}

// ConfirmMorph and Rating.
{
  reset();
  let confirmed = 0;
  __mountComponent(() =>
    UIArcConfirmMorph({
      label: "Delete workspace",
      icon: "Trash2",
      confirmLabel: "Confirm delete",
      cancelLabel: "Cancel",
      prompt: "Sure?",
      destructive: true,
      onConfirm: () => confirmed++,
    })
  );
  const pill = created("Row", (o) => o.props.role === "group");
  assert.ok(pill);
  const ps = styleOf(pill);
  assert.equal(ps.h, 40);
  assert.equal(ps.radius, 9999);
  assert.equal(ps.borderWidth, 1);
  assert.equal(ps.bg, tk.surfaceRaised);
  assert.deepEqual(ps.shadow, tk.shadows.resting);
  const idle = created("ButtonBase", (o) => resolved(o.props.label) === "Delete workspace");
  assert.ok(idle);
  const idleStyle = styleOf(idle);
  assert.equal(idleStyle.gap, 8);
  assert.equal(idleStyle.px, 14);
  assert.equal(idleStyle.pressed.bg, alpha(tk.foreground, 0.09));
  const idleIcon = created("Icon");
  assert.ok(idleIcon);
  assert.equal(styleOf(idleIcon).fg, tk.textSecondary);
  clickNode(idle);
  const confirm = created("ButtonBase", (o) => resolved(o.props.label) === "Confirm delete");
  assert.ok(confirm);
  assert.ok(created("Text", (o) => o.props.text === "Sure?"));
  assert.equal(styleOf(confirm).bg, tk.danger);
  clickNode(confirm);
  assert.equal(confirmed, 1);
  assert.ok(created("Text", (o) => o.props.text === "Done"));
}
{
  reset();
  __mountComponent(() => UIArcConfirmMorph({ label: "Delete workspace", disabled: true }));
  const pill = created("Row", (o) => o.props.role === "group");
  assert.ok(pill);
  assert.equal(propOf(pill, "disabled"), true, "disabled propagates from the pill root");
  const idle = created("ButtonBase", (o) => resolved(o.props.label) === "Delete workspace");
  assert.ok(idle);
  assert.ok(propOf(idle, "disabled") !== true, "inner button inherits disabled without own flag");
}
{
  reset();
  __mountComponent(() =>
    UIArcConfirmMorph({
      label: "Delete workspace",
      confirmLabel: "Confirm delete",
      destructive: true,
      onConfirm: () => {
        throw new Error("boom");
      },
    })
  );
  const idle = created("ButtonBase", (o) => resolved(o.props.label) === "Delete workspace");
  assert.ok(idle);
  clickNode(idle);
  const confirm = created("ButtonBase", (o) => resolved(o.props.label) === "Confirm delete");
  assert.ok(confirm);
  clickNode(confirm);
  const errorRow = allCreated("Row").find((o) => {
    const s = styleOf(o);
    return s && s.pl === 12 && s.pr === 4 && s.gap === 6;
  });
  assert.ok(errorRow, "error row uses reference left12/right4 padding");
  const retry = created("ButtonBase", (o) => resolved(o.props.label) === "Retry");
  assert.ok(retry);
  assert.equal(styleOf(retry).px, 10);
  assert.ok(created("Text", (o) => o.props.text === "Failed"));
  assert.equal(errors.length, 0);
}
{
  reset();
  const stars = signal(2);
  __mountComponent(() => UIArcRating({ label: "Rating", value: stars }));
  const root = created("Row", (o) => o.props.role === "slider" && resolved(o.props.label) === "Rating");
  assert.ok(root, "root is a focusable slider");
  assert.equal(root.props.focusable, true);
  const ratingRange = resolved(root.props.range);
  assert.equal(ratingRange.min, 0);
  assert.equal(ratingRange.max, 5);
  assert.equal(ratingRange.now, 2);
  assert.equal(root.props.step, 1);
  const starBoxes = allCreated("Box").filter((o) => styleOf(o).w === 32);
  assert.equal(starBoxes.length, 5, "plain star cells, no button roles");
  assert.equal(created("ButtonBase"), undefined);
  const star = starBoxes[1];
  const ss = styleOf(star);
  assert.equal(ss.w, 32);
  assert.equal(ss.h, 32);
  assert.equal(ss.radius, 12);
  assert.equal(ss.hover.scale, 1.12);
  assert.equal(ss.pressed.scale, 0.88);
  const starIcon = created("Icon");
  assert.ok(starIcon);
  assert.equal(styleOf(starIcon).w, 24);
  assert.equal(typeof styleOf(starIcon).fg, "string");
  const hoverEv = eventFor(star, "pointerenter");
  const leaveEv = eventFor(star, "pointerleave");
  assert.ok(hoverEv && leaveEv);
  __dispatchEvent(hoverEv.cbId, JSON.stringify({ type: "pointer", target: star.id, kind: "enter" }));
  __flushForTests();
  __dispatchEvent(leaveEv.cbId, JSON.stringify({ type: "pointer", target: star.id, kind: "leave" }));
  __flushForTests();
  clickNode(star);
  assert.equal(stars.get(), 0, "clicking current rating resets to 0");
}

// FileDropzone host.onFileDrop + host.pickFiles.
{
  reset();
  __setHostCapabilities({ available: true, fileDrop: true, pickFiles: true });
  __setHostPickFilesResult(["/picked/a.png"]);
  const files = signal(["/init.txt"]);
  const added = [];
  __mountComponent(() =>
    UIArcFileDropzone({ label: "Files", files, multiple: true, onAdd: (paths) => added.push(...paths) })
  );
  assert.equal(hostFileDropSubscriptions.length, 1, "subscribes to host file drop");
  const dropCb = hostFileDropSubscriptions[0];
  __dispatchEvent(dropCb, JSON.stringify({ paths: ["/dropped/b.pdf"] }));
  __flushForTests();
  assert.deepEqual(files.get(), ["/init.txt", "/dropped/b.pdf"]);
  assert.ok(added.includes("/dropped/b.pdf"));
  const browse = created("ButtonBase", (o) => resolved(o.props.label) === "Files");
  assert.ok(browse, "dropzone button uses the visible label as its accessible name");
  clickNode(browse);
  assert.ok(hostCalls.some((c) => c.name === "pickFiles"));
  assert.deepEqual(files.get(), ["/init.txt", "/dropped/b.pdf", "/picked/a.png"]);
  const zone = styleOf(browse);
  assert.equal(zone.radius, 26);
  assert.equal(zone.borderStyle, "dashed");
  assert.equal(zone.minH, 96);
  assert.equal(zone.py, 24);
  assert.equal(zone.px, 20);

  // Reference button name is the visible label; hidden-list dropped state
  // does not keep preview chips for attached paths.
  reset();
  __setHostCapabilities({ available: true, fileDrop: true });
  const dropped = signal([]);
  __mountComponent(() =>
    UIArcFileDropzone({
      label: "Drop files or click to browse",
      files: dropped,
      showList: false,
    })
  );
  const namedZone = created(
    "ButtonBase",
    (o) => resolved(o.props.label) === "Drop files or click to browse"
  );
  assert.ok(namedZone, "dropzone button uses label as accessible name");
  const dragEvent = ops.find(
    (o) => o.op === "addEvent" && o.event === "filedragover" && o.id === namedZone.id
  );
  assert.ok(dragEvent, "dropzone binds node-level onFileDragOver");
  __dispatchEvent(
    dragEvent.cbId,
    JSON.stringify({ type: "filedragover", target: dragEvent.id, value: true })
  );
  __flushForTests();
  const overStyle = [...styleMap().values()].find(
    (s) =>
      s &&
      s.borderStyle === "solid" &&
      s.borderColor === tk.focus &&
      s.bg === mixOklab(tk.surface, tk.accent, 0.025)
  );
  assert.ok(overStyle, "dragover applies reference solid focus/tinted zone style");
  __dispatchEvent(
    dragEvent.cbId,
    JSON.stringify({ type: "filedragover", target: dragEvent.id, value: false })
  );
  __flushForTests();
  const dropHandler = hostFileDropSubscriptions[0];
  __dispatchEvent(dropHandler, JSON.stringify({ paths: ["/tmp/a", "/tmp/b"] }));
  __flushForTests();
  assert.deepEqual(dropped.get(), ["/tmp/a", "/tmp/b"]);
  assert.equal(
    created("Text", (o) => o.props.text === "a" || o.props.text === "b"),
    undefined,
    "attached files are not rendered as drag-preview chips"
  );
}

// FileUpload composes FileDropzone + queue rows, not a separate browse button.
{
  reset();
  __setHostCapabilities({ available: true, pickFiles: true });
  __setHostPickFilesResult(["/tmp/report.pdf"]);
  const files = signal([]);
  __mountComponent(() => UIArcFileUpload({ label: "Uploads", files }));
  const dropzone = created("ButtonBase", (o) => resolved(o.props.label) === "Uploads");
  assert.ok(dropzone, "FileUpload renders the FileDropzone");
  clickNode(dropzone);
  assert.equal(files.get().length, 1);
  assert.equal(files.get()[0].name, "report.pdf");
  const remove = created("ButtonBase", (o) => resolved(o.props.label) === "Remove report.pdf");
  assert.ok(remove);
  clickNode(remove);
  assert.equal(files.get().length, 0);
  assert.equal(created("ButtonBase", (o) => resolved(o.props.label) === "Clear uploads"), undefined);
}

// Stepper: focusable native-style stepper with arrow/Home/End keys, 36px shell,
// 34px cells and 1px divider.
{
  reset();
  const value = signal(3);
  __mountComponent(() =>
    UIArcStepper({ label: "Stepper", value, min: 0, max: 5, step: 2 })
  );
  const shell = created("Row", (o) => o.props.role === "stepper" && resolved(o.props.label) === "Stepper");
  assert.ok(shell);
  assert.equal(shell.props.focusable, true);
  assert.equal(shell.props.step, 2);
  assert.deepEqual(resolved(shell.props.range), { min: 0, max: 5, now: 3 });
  const shellKey = eventFor(shell, "keydown");
  assert.ok(shellKey);
  __dispatchEvent(shellKey.cbId, JSON.stringify({ type: "keydown", target: shell.id, key: "right", mods: [] }));
  __flushForTests();
  assert.equal(value.get(), 5, "root arrow key steps within bounds");
  const ss = styleOf(shell);
  assert.equal(ss.h, 36);
  assert.equal(ss.radius, 12);
  assert.equal(ss.borderColor, tk.borderStrong);
  assert.equal(ss.bg, tk.surface);
  assert.equal(ss.hover.borderColor, tk.foreground);
  const inc = created("ButtonBase", (o) => resolved(o.props.label) === "Increase");
  const dec = created("ButtonBase", (o) => resolved(o.props.label) === "Decrease");
  assert.ok(inc && dec);
  assert.equal(styleOf(inc).w, 34);
  assert.equal(styleOf(inc).pressed.scale, 0.92);
  clickNode(inc);
  assert.equal(value.get(), 5);
  clickNode(inc);
  assert.equal(value.get(), 5, "clamped at max");
  clickNode(dec);
  assert.equal(value.get(), 3);
}

// RangeSlider: the native node owns input and reports both endpoints together.
{
  reset();
  const low = signal(20);
  const high = signal(80);
  __mountComponent(() =>
    UIArcRangeSlider({ label: "Range", low, high, min: 0, max: 100, step: 1 })
  );
  const root = created("RangeSlider");
  assert.ok(root);
  const rs = styleOf(root);
  assert.equal(rs.h, 28);
  assert.deepEqual(root.props.value, [20, 80]);
  assert.equal(root.props.sliderAppearance.trackColor, tk.control.track);
  assert.equal(root.props.sliderAppearance.thumbSize, 22);
  assert.equal(root.props.sliderAppearance.thumbShadow.length, 3);
  assert.equal(eventFor(root, "keydown"), undefined);
  assert.equal(eventFor(root, "pointermove"), undefined);
  const change = eventFor(root, "change");
  assert.ok(change);
  __dispatchEvent(change.cbId, JSON.stringify({ type: "change", target: root.id, value: [21, 80], nativeSeq: 1 }));
  __flushForTests();
  assert.equal(low.get(), 21);
  assert.equal(high.get(), 80);
}

// DecimalInput keeps exact BigInt values beyond float precision.
{
  reset();
  const amount = signal("9999999999999999.99");
  __mountComponent(() =>
    UIArcDecimalInput({
      label: "Big",
      value: amount,
      min: "0.00",
      max: "9999999999999999.99",
      step: "0.01",
      decimals: 2,
    })
  );
  const dec = created("Box", (o) => resolved(o.props.label) === "Decrease");
  const inc = created("Box", (o) => resolved(o.props.label) === "Increase");
  clickNode(dec);
  assert.equal(amount.get(), "9999999999999999.98");
  clickNode(inc);
  assert.equal(amount.get(), "9999999999999999.99");
}

// ShortcutRecorder stores shortcuts as per-token flat Kbd caps.
{
  reset();
  __mountComponent(() =>
    UIArcShortcutRecorder({ label: "Shortcut", value: signal("Ctrl+Shift+P") })
  );
  const caps = allCreated("Row").filter((r) => {
    const st = styleOf(r);
    return st.minH === 22 && st.radius === 6;
  });
  assert.equal(caps.length, 3, "one Kbd per shortcut token");
  const clear = created("ButtonBase", (o) => resolved(o.props.label) === "Clear shortcut");
  assert.ok(clear);
  assert.equal(styleOf(clear).w, 24);
  assert.equal(styleOf(clear).radius, 9999);
}

// ShortcutRecorder overlay: single labelled trigger, native clear semantics,
// and cancel state without expanded mismatch.
{
  reset();
  const value = signal("Ctrl+Shift+P");
  let recordingEvents = 0;
  __mountComponent(() =>
    UIArcShortcutRecorder({
      label: "Quick action shortcut",
      recordLabel: "Record shortcut",
      value,
      onRecordingChange: () => recordingEvents++,
    })
  );
  const triggers = allCreated("Box", (o) => o.props.role === "button");
  const trigger = triggers.find(
    (o) => resolved(o.props.label) === "Quick action shortcut"
  );
  assert.ok(trigger, "trigger uses the field label");
  assert.equal(resolved(propOf(trigger, "valueText")), "Ctrl+Shift+P");
  assert.equal(trigger.props.accessExpanded, undefined);
  const ts = styleOf(trigger);
  assert.equal(ts.py, 6);
  assert.equal(ts.borderWidth, 1);
  assert.equal(ts.opacity, 0);
  const nativeClear = triggers.find((o) => resolved(o.props.label) === "Clear");
  assert.ok(nativeClear, "native clear role button");
  assert.equal(styleOf(nativeClear).w, 16);
  const clear = created(
    "ButtonBase",
    (o) => resolved(o.props.label) === "Clear shortcut"
  );
  assert.ok(clear, "clear shortcut button");
  clickNode(trigger);
  assert.equal(recordingEvents, 1);
  assert.equal(resolved(propOf(trigger, "valueText")), "Press Shortcut");
  assert.equal(resolved(propOf(nativeClear, "label")), "Cancel");
  assert.equal(resolved(propOf(clear, "label")), "Cancel recording");
}

// FileUpload: root is not a labelled group, progress carries 0..1 range and
// 4px height, and queue files are not duplicated as dropzone preview chips.
{
  reset();
  __mountComponent(() =>
    UIArcFileUpload({
      label: "Release assets",
      defaultValue: [{ name: "a.zip", progress: 50, status: "uploading" }],
    })
  );
  const progress = created("Column", (o) => o.props.role === "progressbar");
  assert.ok(progress);
  assert.deepEqual(resolved(progress.props.range), { min: 0, max: 1, now: 0.5 });
  assert.equal(styleOf(progress).h, 4);
  assert.equal(
    allCreated("Column").some(
      (c) =>
        c.props.role === "group" &&
        resolved(c.props.label) === "Release assets"
    ),
    false,
    "upload root is not a labelled group"
  );
  assert.equal(
    allCreated("Text", (o) => resolved(o.props.text) === "a.zip").length,
    1,
    "queue file not duplicated as preview chip"
  );
}

// Rating exposes a focusable slider root with keyboard stepping.
{
  reset();
  const stars = signal(2);
  __mountComponent(() => UIArcRating({ label: "Rating", value: stars }));
  const root = created("Row", (o) => resolved(o.props.label) === "Rating");
  assert.ok(root);
  assert.equal(root.props.role, "slider");
  assert.equal(root.props.focusable, true);
  const keyEv = eventFor(root, "keydown");
  assert.ok(keyEv);
  __dispatchEvent(keyEv.cbId, JSON.stringify({ type: "keydown", target: root.id, key: "ArrowRight" }));
  __flushForTests();
  assert.equal(stars.get(), 3);
  __dispatchEvent(keyEv.cbId, JSON.stringify({ type: "keydown", target: root.id, key: "Home" }));
  __flushForTests();
  assert.equal(stars.get(), 0);
  __dispatchEvent(keyEv.cbId, JSON.stringify({ type: "keydown", target: root.id, key: "End" }));
  __flushForTests();
  assert.equal(stars.get(), 5);
}

// Checkbox/radio/toggle rows are style groups so mark groupHover/groupPressed work.
{
  reset();
  __mountComponent(() => UIArcCheckbox({ label: "Accept" }));
  const cb = created("CheckboxBase");
  assert.ok(cb, "checkbox base");
  assert.equal(cb.props.group, true);
  reset();
  __mountComponent(() => UIArcRadioGroup({ label: "R", items: [{ value: "a", label: "A" }] }));
  const rb = created("RadioBase");
  assert.ok(rb, "radio base");
  assert.equal(rb.props.group, true);
  reset();
  __mountComponent(() => UIArcSwitch({ label: "S" }));
  const sb = created("SwitchBase");
  assert.ok(sb, "switch base");
  assert.equal(sb.props.group, true);
}






