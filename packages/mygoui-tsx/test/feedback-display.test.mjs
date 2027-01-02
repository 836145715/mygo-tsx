import assert from "node:assert/strict";
import {
  signal,
  Box,
  Text,
  __mountComponent,
  __dispatchEvent,
  __flushForTests,
} from "@mygo-tsx/core";
import { ops, errors, __resetBridge } from "../../core/test/bridge-stub.mjs";
import {
  Palette,
  alpha,
  mix,
  mixOklab,
  NeutralScale,
  UIArcAlert,
  UIArcCallout,
  UIArcBanner,
  UIArcEmptyState,
  UIArcResult,
  UIArcProgress,
  UIArcProgressWith,
  UIArcProgressCircle,
  UIArcMeter,
  UIArcTimeline,
  UIArcSpinner,
  UIArcSkeleton,
  UIArcLoadingOverlay,
  UIArcAvatar,
  UIArcAvatarGroup,
  UIArcBadgeAnchor,
  UIArcStatusDot,
  UIArcTag,
  UIArcLink,
  UIArcSeparator,
  UIArcKbd,
  UIArcCard,
  UIArcSurface,
  UIArcBadge,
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

function styleMap() {
  const map = new Map(registeredStyles);
  for (const o of ops) {
    if (o.op !== "registerStyles") continue;
    for (const [id, spec] of Object.entries(o.styles)) map.set(Number(id), spec);
  }
  return map;
}

function styleOf(node) {
  return styleMap().get(Number(node.props.style)) || {};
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

// Alert: neutral Surface/Border + Resting shadow, p14/16 r18 gap12, 18px tone icon.
{
  reset();
  let dismissed = 0;
  __mountComponent(() =>
    UIArcAlert({
      tone: "success",
      title: "Done",
      description: "All good",
      dismissible: true,
      onDismiss: () => dismissed++,
    })
  );
  const row = created("Row", (o) => o.props.role === "alert");
  assert.ok(row);
  const s = styleOf(row);
  assert.equal(s.radius, 18);
  assert.equal(s.px, 16);
  assert.equal(s.py, 14);
  assert.equal(s.gap, 12);
  assert.equal(s.borderWidth, 1);
  assert.equal(s.bg, tk.surface);
  assert.equal(s.borderColor, tk.border);
  assert.deepEqual(s.shadow, tk.shadows.resting);
  const title = created("Text", (o) => o.props.text === "Done");
  assert.ok(title);
  assert.equal(styleOf(title).fontSize, 14);
  assert.equal(styleOf(title).fontWeight, 500);
  assert.equal(styleOf(title).fg, tk.foreground);
  const desc = created("Text", (o) => o.props.text === "All good");
  assert.ok(desc);
  assert.equal(styleOf(desc).fontSize, 12);
  assert.equal(styleOf(desc).lineHeight, undefined);
  assert.equal(styleOf(desc).fg, tk.textSecondary);
  const icon = created("Icon");
  assert.ok(icon);
  assert.equal(styleOf(icon).w, 18);
  assert.equal(styleOf(icon).alignSelf, "start");
  assert.equal(styleOf(icon).mt, 1);
  assert.equal(styleOf(icon).fg, tk.success);
  const dismiss = created("ButtonBase", (o) => o.props.label === "Dismiss");
  assert.ok(dismiss);
  assert.equal(styleOf(dismiss).w, 28);
  assert.equal(styleOf(dismiss).radius, 9999);
  clickNode(dismiss);
  assert.equal(dismissed, 1);
}

// Callout: tone-mixed Surface (.06/.22), no accent bar, p14/16 r18.
{
  reset();
  __mountComponent(() => UIArcCallout({ tone: "info", title: "Tip", description: "Inline note." }));
  const row = created("Row", (o) => o.props.role === "group");
  assert.ok(row);
  const s = styleOf(row);
  assert.equal(s.radius, 18);
  assert.equal(s.px, 16);
  assert.equal(s.py, 14);
  assert.equal(s.gap, 12);
  assert.equal(s.bg, mixOklab(tk.surface, tk.info, 0.06));
  assert.equal(s.borderColor, mixOklab(tk.surface, tk.info, 0.22));
  assert.equal(s.fg, tk.foreground);
  const desc = created("Text", (o) => o.props.text === "Inline note.");
  assert.ok(desc);
  assert.equal(styleOf(desc).lineHeight, undefined);
  const icon = created("Icon");
  assert.equal(styleOf(icon).fg, tk.info);
  assert.equal(styleOf(icon).w, 18);
  assert.equal(styleOf(icon).alignSelf, "start");
  assert.equal(styleOf(icon).mt, 1);
  assert.equal(
    allCreated("Box").some((b) => styleOf(b).w === 3),
    false,
    "callout must not render an accent bar"
  );
}

// Banner: intrinsic-width Row r0 p10/16 gap12 wrap with bottom rule; Inverted clears it.
{
  reset();
  __mountComponent(() => UIArcBanner({ tone: "warning", title: "Read only", dismissible: true }));
  const root = created("Row", (o) => o.props.role === "status");
  assert.ok(root);
  const s = styleOf(root);
  assert.equal(s.direction, "horizontal");
  assert.equal(s.align, "center");
  assert.equal(s.gap, 12);
  assert.equal(s.px, 16);
  assert.equal(s.py, 10);
  assert.equal(s.wrap, true);
  assert.equal(s.w, undefined, "banner keeps its natural width");
  assert.equal(s.radius, 0);
  assert.equal(s.borderWidth, 0);
  assert.equal(s.borderBottomWidth, 1);
  assert.equal(s.borderColor, tk.border);
  assert.equal(s.bg, tk.surfaceMuted);

  reset();
  __mountComponent(() => UIArcBanner({ tone: "info", inverted: true, title: "Maintenance" }));
  const inv = created("Row", (o) => o.props.role === "status");
  assert.ok(inv);
  const is = styleOf(inv);
  assert.equal(is.bg, tk.foreground);
  assert.equal(is.fg, tk.background);
  assert.equal(is.borderBottomWidth, 0, "inverted banner clears the bottom rule");
  assert.equal(is.borderColor, tk.border);
}

// EmptyState: no outer card, p28 gap14, 48 r16 SurfaceMuted icon box, Inbox default.
{
  reset();
  __mountComponent(() =>
    UIArcEmptyState({
      title: "No projects",
      description: "Create your first project.",
      action: Box({ label: "action" }),
    })
  );
  const root = created("Column", (o) => o.props.role === "group");
  assert.ok(root);
  const s = styleOf(root);
  assert.equal(s.p, 28);
  assert.equal(s.gap, 14);
  assert.equal(s.bg, undefined);
  assert.equal(s.borderWidth, undefined);
  const iconBox = allCreated("Box").find((b) => styleOf(b).w === 48);
  assert.ok(iconBox);
  const ibs = styleOf(iconBox);
  assert.equal(ibs.h, 48);
  assert.equal(ibs.radius, 16);
  assert.equal(ibs.bg, tk.surfaceMuted);
  assert.equal(ibs.borderColor, tk.border);
  const icon = created("Icon");
  assert.ok(icon);
  assert.equal(styleOf(icon).w, 20);
  assert.equal(styleOf(icon).fg, tk.textSecondary);
  const title = created("Text", (o) => o.props.text === "No projects");
  assert.equal(styleOf(title).fontSize, 16);
  assert.equal(styleOf(title).fontWeight, 500);
  const desc = created("Text", (o) => o.props.text === "Create your first project.");
  assert.equal(styleOf(desc).fontSize, 14);
  assert.equal(styleOf(desc).fg, tk.textSecondary);
}

// Result: p32/24 gap16, 56 r18 tone-mixed icon box, title 18/500.
{
  reset();
  __mountComponent(() =>
    UIArcResult({
      status: "success",
      title: "Workspace ready",
      description: "All checks passed.",
      actions: Box({ label: "action" }),
    })
  );
  const root = created("Column", (o) => o.props.role === "group");
  assert.ok(root);
  const s = styleOf(root);
  assert.equal(s.px, 24);
  assert.equal(s.py, 32);
  assert.equal(s.gap, 16);
  const iconBox = allCreated("Row").find((r) => styleOf(r).w === 56);
  assert.ok(iconBox);
  const ibs = styleOf(iconBox);
  assert.equal(ibs.h, 56);
  assert.equal(ibs.radius, 18);
  assert.equal(ibs.bg, mixOklab(tk.surface, tk.success, 0.1));
  assert.equal(ibs.borderColor, mixOklab(tk.surface, tk.success, 0.26));
  const icon = created("Icon");
  assert.equal(styleOf(icon).w, 26);
  assert.equal(styleOf(icon).fg, tk.success);
  const title = created("Text", (o) => o.props.text === "Workspace ready");
  assert.equal(styleOf(title).fontSize, 18);
  assert.equal(styleOf(title).fontWeight, 500);
  const desc = created("Text", (o) => o.props.text === "All checks passed.");
  assert.equal(styleOf(desc).fontSize, 14);
  assert.equal(styleOf(desc).fg, tk.textSecondary);
}

// Progress: 7px track via Draw, Control.Fill, Success at 100%, indeterminate sweep layer.
{
  reset();
  const value = signal(0.5);
  __mountComponent(() => UIArcProgress({ value, label: "Upload" }));
  const bar = created("Column", (o) => o.props.role === "progressbar");
  assert.ok(bar);
  const bs = styleOf(bar);
  assert.equal(bs.h, 7);
  assert.equal(bs.radius, 9999);
  assert.equal(bs.minW, 40);
  assert.equal(bar.props.label, "Upload");
  const draw = created("Draw");
  assert.ok(draw, "progress track painted via Draw");
  const layers = draw.props.layers;
  assert.equal(layers.length, 3);
  assert.equal(layers[0].shape, "rect");
  assert.equal(layers[0].fill, tk.surfaceMuted);
  assert.equal(layers[1].fill, tk.control.fill);
  assert.equal(layers[1].w, 0.5);
  assert.equal(layers[2].stroke, tk.border);
  assert.equal(layers[2].strokeWidth, 1);
  ops.length = 0;
  value.set(1);
  __flushForTests();
  const layerUpdate = ops
    .filter((o) => o.op === "setProp" && o.id === draw.id && o.key === "layers")
    .pop();
  assert.ok(layerUpdate, "layers updated");
  assert.equal(layerUpdate.value[1].fill, tk.success);
  assert.equal(layerUpdate.value[1].w, 1);
  ops.length = 0;
  value.set(-1);
  __flushForTests();
  const sweep = created("Progress", (o) => o.props.value === -1);
  assert.ok(sweep, "indeterminate delegates sweep to native Progress");
  assert.equal(sweep.props.accessHidden, true);
  const rangeUpdate = ops
    .filter((o) => o.op === "setProp" && o.id === bar.id && o.key === "range")
    .pop();
  assert.ok(rangeUpdate, "indeterminate progress range updates");
  assert.deepEqual(rangeUpdate.value, { min: 0, max: 1, now: -Number.MIN_VALUE });
}

// ProgressWith: optional header label/value with tabular nums and Success at 100%.
{
  reset();
  const value = signal(0.42);
  __mountComponent(() =>
    UIArcProgressWith({ value, label: "Asset upload", showValue: true })
  );
  assert.ok(created("Column", (o) => o.props.role === "progressbar"));
  const label = created("Text", (o) => o.props.text === "Asset upload");
  assert.ok(label);
  assert.equal(styleOf(label).fontSize, 14);
  assert.equal(styleOf(label).fontWeight, 500);
  assert.equal(styleOf(label).fg, tk.textSecondary);
  const pct = created("Text", (o) => o.props.text === "42%");
  assert.ok(pct);
  assert.equal(styleOf(pct).fontSize, 12);
  assert.equal(styleOf(pct).fontFeatures, "tnum");
  assert.equal(styleOf(pct).fg, tk.textMuted);
  value.set(1);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "100%"));
  value.set(-1);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "…"));
}

// ProgressCircle: 44/4 defaults, Draw rings, tone/font formula, opt-in value, spring motion.
{
  reset();
  __mountComponent(() => UIArcProgressCircle({ value: signal(0.5), label: "Sync" }));
  const root = created("Draw", (o) => o.props.role === "progressbar");
  assert.ok(root);
  const s = styleOf(root);
  assert.equal(s.w, 44);
  assert.equal(s.h, 44);
  assert.equal(created("Text"), undefined, "showValue defaults to false");
  const layers = root.props.layers;
  assert.equal(layers[0].shape, "ring");
  assert.equal(layers[0].fill, tk.surfaceMuted);
  assert.ok(Math.abs(layers[0].thickness - 4 / 44) < 1e-6);
  assert.equal(layers[1].fill, tk.border);
  assert.equal(layers[2].fill, tk.control.fill);
  assert.ok(Math.abs(layers[2].endAngle - 180) < 1e-6);
  assert.ok(root.props.motion && root.props.motion.spring, "smooth spring motion");

  reset();
  __mountComponent(() =>
    UIArcProgressCircle({
      value: signal(0.5),
      label: "Memory",
      size: 88,
      stroke: 6,
      showValue: true,
      tone: "sky",
    })
  );
  const pct = created("Text", (o) => o.props.text === "50%");
  assert.ok(pct);
  assert.equal(styleOf(pct).fontSize, 88 * 0.24);
  assert.equal(styleOf(pct).fontWeight, 500);
  assert.equal(styleOf(pct).fg, tk.foreground);
  const root2 = created("Draw", (o) => o.props.role === "progressbar");
  assert.ok(root2);
  const l2 = root2.props.layers;
  assert.ok(Math.abs(l2[0].thickness - 6 / 88) < 1e-6);
  assert.equal(l2[2].fill, tk.tones.sky);
}

// Spinner: neutral uses TextMuted.
{
  reset();
  __mountComponent(() => UIArcSpinner({ label: "Loading" }));
  const spinner = created("Spinner");
  assert.ok(spinner);
  assert.equal(styleOf(spinner).fg, tk.textMuted);
}

// Skeleton: 14px r6 Surface/BorderStrong mix, 1800ms easeInOut pulse keyframes repeat 10, hidden from AT.
{
  reset();
  __mountComponent(() => UIArcSkeleton({ width: 120 }));
  const block = created("Box", (o) => o.props.accessHidden === true);
  assert.ok(block);
  const s = styleOf(block);
  assert.equal(s.h, 14);
  assert.equal(s.radius, 6);
  assert.equal(s.bg, mixOklab(tk.surface, tk.borderStrong, 0.38));
  const kf = s.keyframes;
  assert.equal(kf.duration, 1800);
  assert.equal(kf.repeat, 10);
  assert.equal(kf.opacity.length, 3);
  assert.equal(kf.opacity[0].value, 1);
  assert.equal(kf.opacity[1].at, 0.5);
  assert.equal(kf.opacity[1].value, 0.52);
  assert.equal(kf.opacity[1].easing, "easeInOut");
  assert.equal(kf.opacity[2].value, 1);
  assert.equal(block.props.accessHidden, true);
  assert.equal(block.props.passThrough, true);
}

// LoadingOverlay: Surface.Alpha(.72) scrim, Large spinner, optional raised label card.
{
  reset();
  __mountComponent(() =>
    UIArcLoadingOverlay({
      loading: signal(true),
      label: "Syncing",
      showLabel: true,
      children: null,
    })
  );
  const presence = created("Presence");
  assert.ok(presence, "overlay fade uses generic Presence host");
  const ps = styleOf(presence);
  assert.equal(ps.position, "absolute");
  assert.equal(ps.top, 0);
  assert.deepEqual(presence.props.motion, {
    duration: 160,
    easing: [0.22, 1, 0.36, 1],
    nonMotion: true,
  });
  const cover = created("Box", (o) => o.props.role === "status");
  assert.ok(cover);
  assert.equal(cover.props.label, "Syncing");
  const cs = styleOf(cover);
  assert.equal(cs.position, "absolute");
  assert.equal(cs.top, 0);
  assert.equal(cs.bg, alpha(tk.surface, 0.72));
  assert.equal(cs.enter, undefined);
  assert.equal(cs.exit, undefined);
  assert.equal(cover.props.passThrough, false);
  assert.ok(allCreated("Column").some((c) => c.props.ignoreInput === true));
  const card = allCreated("Column").find((c) => styleOf(c).radius === 18);
  assert.ok(card);
  const cds = styleOf(card);
  assert.equal(cds.px, 18);
  assert.equal(cds.py, 14);
  assert.equal(cds.bg, tk.surfaceRaised);
  assert.equal(cds.borderColor, tk.border);
  assert.deepEqual(cds.shadow, tk.shadows.raised);
  const spinner = created("Spinner");
  assert.ok(spinner);
  assert.equal(styleOf(spinner).w, 24);
  const cardLabel = created("Text", (o) => o.props.text === "Syncing");
  assert.ok(cardLabel);
  assert.equal(styleOf(cardLabel).fontSize, 14);
  assert.equal(styleOf(cardLabel).fontWeight, 500);
  assert.equal(styleOf(cardLabel).fg, tk.textSecondary);

  reset();
  __mountComponent(() =>
    UIArcLoadingOverlay({ loading: signal(true), label: "Loading", children: null })
  );
  assert.equal(
    allCreated("Column").some((c) => styleOf(c).radius === 18),
    false,
    "showLabel false renders only the spinner"
  );
  assert.equal(created("Text", (o) => o.props.text === "Loading"), undefined);
  assert.ok(created("Spinner"));
}

// Meter: role meter range/unit readout, threshold dot/readout tone, Draw bar and hover tooltip.
{
  reset();
  const value = signal(55);
  __mountComponent(() =>
    UIArcMeter({
      value,
      label: "Disk quota",
      min: 0,
      max: 100,
      unit: "GB",
      warnAt: 0.5,
      dangerAt: 0.9,
    })
  );
  const meter = created("Draw", (o) => o.props.role === "meter");
  assert.ok(meter);
  assert.equal(meter.props.label, "Disk quota");
  assert.ok(created("Text", (o) => o.props.text === "Disk quota"));
  assert.ok(created("Text", (o) => o.props.text === "55 / 100 GB"));
  const dot = allCreated("Box").find(
    (b) => styleOf(b).w === 6 && styleOf(b).radius === 9999
  );
  assert.ok(dot);
  assert.equal(styleOf(dot).bg, tk.warning);
  value.set(95);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "95 / 100 GB"));
}

// Timeline: list ARIA, pending last-marker spinner, expandable button toggles content.
{
  reset();
  const items = signal([
    { id: "deploy", title: "Deploy", time: "10:00", expandable: true, content: Text({ text: "Release notes" }) },
  ]);
  __mountComponent(() => UIArcTimeline({ items, pending: signal(true), label: "Activity" }));
  assert.ok(created("Column", (o) => o.props.role === "list" && o.props.label === "Activity"));
  assert.ok(created("Spinner"), "pending marker renders spinner");
  const trigger = created("ButtonBase", (o) => o.props.label === "Deploy");
  assert.ok(trigger);
  assert.ok(trigger.props.accessExpanded !== undefined, "expandable trigger exposes expanded");
  assert.equal(created("Text", (o) => o.props.text === "Release notes"), undefined);
  clickNode(trigger);
  assert.ok(created("Text", (o) => o.props.text === "Release notes"));
  const beforeCollapse = ops.length;
  clickNode(trigger);
  assert.ok(
    ops.slice(beforeCollapse).some(
      (o) => o.op === "setProp" && o.key === "accessExpanded" && o.value === false
    ),
    "second click collapses the expandable entry"
  );
}

// Avatar: neutral SurfaceMuted/Border/Foreground presets 36/28/48/88 and presence dot.
{
  const cases = [
    ["sm", 28, 10, 8, 0],
    ["md", 36, 12, 10, 0],
    ["lg", 48, 14, 12, 0],
    ["xl", 88, 22, 14, 6],
  ];
  for (const [size, dim, font, dot, inset] of cases) {
    reset();
    __mountComponent(() =>
      UIArcAvatar({ name: "Ada Lovelace", size, presence: "online" })
    );
    const root = created("Box", (o) => o.props.role === "image" && o.props.label === "Ada Lovelace");
    assert.ok(root, "avatar root " + size);
    const s = styleOf(root);
    assert.equal(s.w, dim);
    assert.equal(s.h, dim);
    assert.equal(s.radius, 9999);
    const inner = allCreated("Box").find((b) => styleOf(b).w === "fill");
    assert.ok(inner);
    assert.equal(styleOf(inner).bg, tk.surfaceMuted);
    assert.equal(styleOf(inner).borderColor, tk.border);
    assert.equal(styleOf(inner).borderWidth, 1);
    const initials = created("Text", (o) => o.props.text === "AL");
    assert.ok(initials);
    assert.equal(initials.props.accessHidden, undefined, "initials are exposed to accessibility");
    assert.equal(styleOf(initials).fontSize, font);
    assert.equal(styleOf(initials).fontWeight, 500);
    assert.equal(styleOf(initials).fg, tk.foreground);
    const statusDot = allCreated("Box").find((b) => styleOf(b).position === "absolute");
    assert.ok(statusDot);
    const ds = styleOf(statusDot);
    assert.equal(ds.w, dot);
    assert.equal(ds.h, dot);
    assert.equal(ds.right, inset);
    assert.equal(ds.bottom, inset);
    assert.equal(ds.borderWidth, size === "sm" ? 1.5 : 2);
    assert.equal(ds.bg, tk.success);
    assert.equal(ds.borderColor, tk.surface);
  }
}

// Avatar initials follow reference first/last-word rule (single word uses one letter).
{
  reset();
  __mountComponent(() => UIArcAvatar({ name: "Nathan" }));
  assert.ok(created("Text", (o) => o.props.text === "N"));
  assert.equal(created("Text", (o) => o.props.text === "NA"), undefined);

  reset();
  __mountComponent(() => UIArcAvatar({ name: "  émilie du Châtelet " }));
  assert.ok(created("Text", (o) => o.props.text === "ÉC"));

  reset();
  __mountComponent(() => UIArcAvatar({ name: "  42" }));
  assert.ok(created("Text", (o) => o.props.text === "4"));
}

// AvatarGroup: overlap ring, max overflow +N chip with label "N more".
{
  reset();
  __mountComponent(() =>
    UIArcAvatarGroup({
      items: [
        { name: "Nathan" },
        { name: "Daniel" },
        { name: "Olivia" },
        { name: "Marcus" },
        { name: "Chloe" },
      ],
      max: 3,
      label: "Maintainers",
    })
  );
  const root = created("Row", (o) => o.props.role === "group");
  assert.ok(root);
  assert.equal(root.props.label, "Maintainers");
  assert.equal(styleOf(root).pl, 6);
  const avatarRoots = allCreated("Box", (o) => o.props.role === "image");
  assert.equal(avatarRoots.length, 3);
  const wrapper = allCreated("Box").find((b) => styleOf(b).ml === -6);
  assert.ok(wrapper);
  const ws = styleOf(wrapper);
  assert.equal(ws.borderWidth, 2);
  assert.equal(ws.borderColor, tk.surface);
  assert.deepEqual(ws.shadow, { spread: 1, color: tk.border });
  const more = created("Row", (o) => o.props.label === "2 more");
  assert.ok(more);
  assert.equal(styleOf(more).w, 36);
  assert.ok(created("Text", (o) => o.props.text === "+2"));

  reset();
  __mountComponent(() =>
    UIArcAvatarGroup({ items: [{ name: "Nathan" }, { name: "Daniel" }] })
  );
  const defaultGroup = created("Row", (o) => o.props.role === "group");
  assert.ok(defaultGroup);
  assert.equal(defaultGroup.props.label, "Team members");
}

// BadgeAnchor: dot 10/-4/2px Surface, count 18 pill with contrast ink, placements/hideZero.
{
  reset();
  const count = signal(7);
  __mountComponent(() => UIArcBadgeAnchor({ count, tone: "danger", children: null }));
  const pill = created("Row");
  assert.ok(pill);
  const ps = styleOf(pill);
  assert.equal(ps.minW, 18);
  assert.equal(ps.h, 18);
  assert.equal(ps.px, 5);
  assert.equal(ps.radius, 9999);
  assert.equal(ps.borderWidth, 2);
  assert.equal(ps.borderColor, tk.surface);
  assert.equal(ps.bg, tk.danger);
  assert.equal(ps.fg, NeutralScale[0]);
  assert.equal(ps.fontSize, 10);
  assert.equal(ps.top, -4);
  assert.equal(ps.right, -4);
  assert.ok(created("Text", (o) => o.props.text === "7"));
  count.set(120);
  __flushForTests();
  assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "99+"));

  reset();
  __mountComponent(() => UIArcBadgeAnchor({ dot: true, children: null }));
  const dot = created("Box", (o) => o.props.accessHidden === true);
  assert.ok(dot);
  const ds = styleOf(dot);
  assert.equal(ds.w, 10);
  assert.equal(ds.h, 10);
  assert.equal(ds.top, -4);
  assert.equal(ds.right, -4);
  assert.equal(ds.borderWidth, 2);
  assert.equal(ds.borderColor, tk.surface);
  assert.equal(ds.bg, tk.danger, "neutral dot defaults to danger");
  assert.equal(dot.props.accessHidden, true);

  reset();
  __mountComponent(() =>
    UIArcBadgeAnchor({
      count: 3,
      placement: "bottom-left",
      label: "New",
      tone: "success",
      children: null,
    })
  );
  const placed = created("Row");
  assert.equal(styleOf(placed).bottom, -4);
  assert.equal(styleOf(placed).left, -4);
  assert.ok(created("Text", (o) => o.props.text === "New"));

  reset();
  __mountComponent(() =>
    UIArcBadgeAnchor({ count: signal(0), hideZero: true, children: null })
  );
  assert.equal(created("Row"), undefined, "hideZero hides zero counts");
}

// StatusDot: row label + Draw dot (image role), tone ink, pulse/breathe layers.
{
  reset();
  __mountComponent(() => UIArcStatusDot({ tone: "success", label: "Operational" }));
  const row = created("Row");
  assert.ok(row);
  assert.equal(styleOf(row).gap, 8);
  assert.equal(styleOf(row).align, "center");
  const dot = created("Draw", (o) => o.props.role === "image");
  assert.ok(dot);
  const ds = styleOf(dot);
  assert.equal(ds.w, 8);
  assert.equal(ds.h, 8);
  assert.equal(dot.props.accessHidden, true);
  const dl = dot.props.layers;
  assert.equal(dl.length, 1);
  assert.equal(dl[0].shape, "circle");
  assert.equal(dl[0].fill, tk.tones.green);
  const label = created("Text", (o) => o.props.text === "Operational");
  assert.ok(label);
  assert.equal(styleOf(label).fontSize, 14);
  assert.equal(styleOf(label).fg, tk.foreground);

  reset();
  __mountComponent(() => UIArcStatusDot({ tone: "warning", size: 10 }));
  const unlabeled = created("Draw", (o) => o.props.role === "image");
  assert.ok(unlabeled);
  assert.equal(unlabeled.props.label, "Status");
  assert.equal(styleOf(unlabeled).w, 10);
  assert.equal(unlabeled.props.layers[0].fill, tk.tones.amber);
  assert.equal(created("Text"), undefined);

  reset();
  __mountComponent(() => UIArcStatusDot({ tone: "success", pulse: true, label: "Live" }));
  const pulse = created("Draw", (o) => o.props.role === "image");
  assert.ok(pulse);
  assert.equal(pulse.props.motion, undefined, "pulse loop is native, not Draw motion");
  assert.equal(pulse.props.layers.length, 1, "pulse dot layer only");
  const ring = allCreated("Box").find((b) => {
    const k = styleOf(b).keyframes;
    return k && k.scale;
  });
  assert.ok(ring, "pulse ring uses native keyframes");
  const rk = styleOf(ring).keyframes;
  assert.equal(rk.duration, 2000);
  assert.equal(rk.repeat, "forever");
  assert.equal(rk.easing, "easeOut");
  assert.deepEqual(rk.opacity, [0.38, 0]);
  assert.deepEqual(rk.scale, [1, 2.35]);

  reset();
  __mountComponent(() => UIArcStatusDot({ tone: "warning", breathe: true, label: "Syncing" }));
  const breathe = created("Draw", (o) => o.props.role === "image");
  assert.ok(breathe);
  assert.equal(breathe.props.motion, undefined, "breathe loop is native, not Draw motion");
  const bk = styleOf(breathe).keyframes;
  assert.ok(bk, "breathe dot uses native keyframes");
  assert.equal(bk.duration, 1600);
  assert.equal(bk.repeat, "forever");
  assert.equal(bk.opacity[0].value, 1);
  assert.equal(bk.opacity[4].value, 0.58);
  assert.equal(bk.opacity[bk.opacity.length - 1].value, 1);
}

// Tag: 24px r6 neutral SurfaceMuted, pill opt-in, tone mixes, close 16 X11.
{
  reset();
  let closed = 0;
  __mountComponent(() =>
    UIArcTag({ text: "Static", removable: true, onClose: () => closed++ })
  );
  const row = created("Row", (o) => o.props.label === "Static");
  assert.ok(row);
  const s = styleOf(row);
  assert.equal(s.minH, 24);
  assert.equal(s.radius, 6);
  assert.equal(s.pl, 8);
  assert.equal(s.pr, 4);
  assert.equal(s.gap, 4);
  assert.equal(s.borderWidth, 1);
  assert.equal(s.bg, tk.surfaceMuted);
  assert.equal(s.borderColor, tk.borderSubtle);
  assert.equal(s.fg, tk.foreground);
  assert.equal(s.fontSize, 12);
  assert.equal(s.fontWeight, 500);
  const close = created("ButtonBase", (o) => o.props.label === "Remove");
  assert.ok(close);
  const cs = styleOf(close);
  assert.equal(cs.w, 16);
  assert.equal(cs.h, 16);
  assert.equal(cs.radius, 9999);
  const x = created("Icon");
  assert.equal(styleOf(x).w, 11);
  clickNode(close);
  assert.equal(closed, 1);

  reset();
  __mountComponent(() => UIArcTag({ text: "Beta", tone: "sky", pill: true }));
  const pill = created("Row", (o) => o.props.label === "Beta");
  const bs = styleOf(pill);
  assert.equal(bs.radius, 9999);
  assert.equal(bs.pr, 8);
  assert.equal(bs.bg, mixOklab(tk.surface, tk.tones.sky, 0.1));
  assert.equal(bs.fg, mixOklab(tk.foreground, tk.tones.sky, 0.84));
  assert.equal(bs.borderColor, mixOklab(tk.borderSubtle, tk.tones.sky, 0.22));
}

// Link: Foreground Medium text, hover underline + mix ink, external ArrowUpRight 13.
{
  reset();
  __mountComponent(() =>
    UIArcLink({ text: "Docs", href: "https://example.com", external: true })
  );
  const link = created("ButtonBase", (o) => o.props.role === "link");
  assert.ok(link);
  const s = styleOf(link);
  assert.equal(s.fg, tk.foreground);
  assert.equal(s.fontSize, 14);
  assert.equal(s.fontWeight, 500);
  assert.equal(s.gap, 3);
  assert.equal(s.px, undefined);
  assert.equal(s.radius, undefined);
  assert.equal(s.bg, "#00000000");
  const arrow = created("Icon");
  assert.ok(arrow);
  assert.equal(styleOf(arrow).w, 13);
  assert.equal(styleOf(arrow).fg, tk.textMuted);
  assert.equal(arrow.props.accessHidden, true);
  assert.equal(eventFor(link, "pointerenter"), undefined);
  assert.equal(eventFor(link, "pointerleave"), undefined);
  assert.equal(s.hover.fg, mix(tk.foreground, tk.background, 0.15));
  const text = created("Text", (o) => o.props.accessHidden === true);
  assert.ok(text);
  assert.equal(styleOf(text).hover.underline, true);

  reset();
  __mountComponent(() => UIArcLink({ text: "Sky", tone: "sky" }));
  const sky = created("ButtonBase", (o) => o.props.role === "link");
  assert.equal(styleOf(sky).fg, mixOklab(tk.foreground, tk.tones.sky, 0.84));
}

// Separator: BorderSubtle rule.
{
  reset();
  __mountComponent(() => UIArcSeparator({ orientation: "horizontal", label: "sep" }));
  const sep = created("Box", (o) => o.props.role === "separator");
  assert.ok(sep);
  assert.equal(styleOf(sep).bg, tk.borderSubtle);
}

// Kbd: 22px r6 bordered keycap and borderless subtle hint.
{
  reset();
  __mountComponent(() => UIArcKbd({ text: "Ctrl K" }));
  const kbd = created("Row", (o) => o.props.label === "Ctrl K");
  assert.ok(kbd);
  const s = styleOf(kbd);
  assert.equal(s.minW, 22);
  assert.equal(s.h, 22);
  assert.equal(s.px, 6);
  assert.equal(s.gap, 3);
  assert.equal(s.radius, 6);
  assert.equal(s.borderWidth, 1);
  assert.equal(s.bg, tk.surfaceMuted);
  assert.equal(s.borderColor, tk.border);
  assert.equal(s.fg, tk.textMuted);
  assert.equal(s.fontSize, 12);
  assert.equal(s.fontWeight, 500);
  assert.equal(s.fontFeatures, "tnum");

  reset();
  __mountComponent(() => UIArcKbd({ text: "Esc", subtle: true }));
  const subtle = created("Row", (o) => o.props.label === "Esc");
  const ss = styleOf(subtle);
  assert.equal(ss.borderWidth, 0);
  assert.equal(ss.bg, "#00000000");
  assert.equal(ss.px, 0);
  assert.equal(ss.gap, 2);
}

// Card: p20 gap16 r26 Resting shadow, 18/500 title, 14 description; Surface variants.
{
  reset();
  __mountComponent(() =>
    UIArcCard({ title: "Project", description: "Core settings" })
  );
  const card = created("Column", (o) => styleOf(o).radius === 26);
  assert.ok(card);
  assert.equal(card.props.label, undefined, "card root is unnamed like reference");
  const heading = created("Row", (o) => o.props.label === "Project");
  assert.ok(heading, "card heading row carries the title label");
  const s = styleOf(card);
  assert.equal(s.w, undefined, "card hugs its content when nothing forces a width");
  assert.equal(s.p, 20);
  assert.equal(s.gap, 16);
  assert.equal(s.radius, 26);
  assert.equal(s.borderWidth, 1);
  assert.equal(s.bg, tk.surface);
  assert.equal(s.borderColor, tk.border);
  assert.deepEqual(s.shadow, tk.shadows.resting);
  const title = created("Text", (o) => o.props.text === "Project");
  assert.equal(styleOf(title).fontSize, 18);
  assert.equal(styleOf(title).fontWeight, 500);
  assert.equal(styleOf(title).fg, tk.foreground);
  const desc = created("Text", (o) => o.props.text === "Core settings");
  assert.equal(styleOf(desc).fontSize, 14);
  assert.equal(styleOf(desc).fg, tk.textSecondary);

  reset();
  __mountComponent(() => UIArcSurface({ label: "s" }));
  const surf = created("Column", (o) => o.props.role === "group");
  const ss = styleOf(surf);
  assert.equal(ss.w, undefined, "surface hugs its content like reference");
  assert.equal(ss.radius, 16);
  assert.equal(ss.borderWidth, 1);
  assert.equal(ss.bg, tk.surface);
  assert.equal(ss.borderColor, tk.border);
  assert.equal(ss.p, undefined);
  assert.equal(ss.gap, undefined);
  assert.equal(ss.overflow, undefined);

  reset();
  __mountComponent(() => UIArcSurface({ variant: "raised", label: "r" }));
  const raised = styleOf(created("Column", (o) => o.props.role === "group"));
  assert.equal(raised.radius, 26);
  assert.equal(raised.bg, tk.surfaceRaised);
  assert.deepEqual(raised.shadow, tk.shadows.raised);

  reset();
  __mountComponent(() => UIArcSurface({ variant: "muted", label: "m" }));
  const muted = styleOf(created("Column", (o) => o.props.role === "group"));
  assert.equal(muted.bg, tk.surfaceMuted);
  assert.equal(muted.borderColor, tk.borderSubtle);

  reset();
  __mountComponent(() => UIArcSurface({ padding: 14, radius: 14, label: "p" }));
  const padded = styleOf(created("Column", (o) => o.props.role === "group"));
  assert.equal(padded.p, 14);
  assert.equal(padded.radius, 14);
}

// Badge: dot/leading padding rules, Oklab tone, pill/outline.
{
  reset();
  __mountComponent(() => UIArcBadge({ tone: "success", dot: true, text: "Healthy" }));
  const badge = created("Row", (o) => o.props.label === "Healthy");
  assert.ok(badge);
  const s = styleOf(badge);
  assert.equal(s.minH, 24);
  assert.equal(s.pl, 9);
  assert.equal(s.pr, 10);
  assert.equal(s.gap, 5);
  assert.equal(s.radius, 6);
  assert.equal(s.fontFeatures, "tnum");
  assert.equal(s.bg, mixOklab(tk.surface, tk.tones.green, 0.1));
  assert.equal(s.fg, mixOklab(tk.foreground, tk.tones.green, 0.84));
  const dot = created("Box", (o) => o.props.accessHidden === true);
  assert.ok(dot);
  assert.equal(styleOf(dot).w, 6);
  assert.equal(styleOf(dot).bg, mixOklab(tk.foreground, tk.tones.green, 0.88));

  reset();
  __mountComponent(() =>
    UIArcBadge({
      tone: "danger",
      pill: true,
      outline: true,
      leading: Box({ label: "lead" }),
      text: "Failed",
    })
  );
  const led = created("Row", (o) => o.props.label === "Failed");
  const ls = styleOf(led);
  assert.equal(ls.pl, 8);
  assert.equal(ls.radius, 9999);
  assert.equal(ls.borderColor, mixOklab(tk.border, tk.tones.rose, 0.14));
  assert.equal(created("Box", (o) => styleOf(o).w === 6), undefined, "dot replaced by leading");
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx feedback/display parity tests passed");
