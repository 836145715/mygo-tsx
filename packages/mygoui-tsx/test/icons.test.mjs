import assert from "node:assert/strict";
import { __mountComponent } from "@mygo-tsx/core";
import { ops, errors, __resetBridge } from "../../core/test/bridge-stub.mjs";
import { UIARC_ICONS, UIArcIcon, currentAppearance, themedTokens } from "../src/index.ts";

const registeredStyles = new Map();

function drainStyles() {
  for (const o of ops) {
    if (o.op !== "registerStyles") continue;
    for (const [id, spec] of Object.entries(o.styles)) registeredStyles.set(Number(id), spec);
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

function styleOf(node) {
  const map = new Map(registeredStyles);
  for (const o of ops) {
    if (o.op !== "registerStyles") continue;
    for (const [id, spec] of Object.entries(o.styles)) map.set(Number(id), spec);
  }
  return map.get(Number(node.props.style)) || {};
}

function resolved(v) {
  return typeof v === "function" ? v() : v;
}

const STROKE_ATTRS =
  'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const LUCIDE_COUNT = 2175 + 247;

// Complete generated set: every named icon is a standalone SVG with Lucide
// 24x24 viewBox/stroke defaults (search-large is the documented 32x32 outlier)
// and at least one drawn shape. Only Brand is custom non-Lucide markup.
{
  const keys = Object.keys(UIARC_ICONS);
  assert.equal(keys.length, LUCIDE_COUNT + 1, "all canonical Lucide icons, aliases and Brand are exported");
  for (const name of keys) {
    const markup = UIARC_ICONS[name];
    assert.equal(typeof markup, "string", name + " markup must be a string");
    assert.ok(markup.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), name + " root svg");
    assert.ok(markup.endsWith("</svg>"), name + " closing svg");
    if (name === "Brand") {
      assert.ok(markup.includes('viewBox="0 0 28 24"'), "Brand viewBox");
      continue;
    }
    const viewBox = name === "SearchLarge" ? "0 0 32 32" : "0 0 24 24";
    assert.ok(
      markup.startsWith(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" ${STROKE_ATTRS}>`),
      name + " viewBox/stroke defaults"
    );
    assert.ok(/<(path|circle|rect|line|polyline|polygon|ellipse|g)\b/.test(markup), name + " drawn shape");
  }
}

// Existing hand-written names remain available.
{
  const existing = [
    "Save", "Check", "Minus", "RotateCcw", "Search", "SlidersHorizontal", "Sun", "Moon",
    "ChevronRight", "ChevronDown", "X", "PanelLeftClose", "PanelLeftOpen", "Eye", "Code",
    "EyeOff", "Plus", "ChevronLeft", "ChevronUp", "Lock", "Info", "CheckCircle",
    "AlertTriangle", "Bold", "Italic", "Underline", "List", "LayoutGrid", "Kanban", "Star",
    "Copy", "Link", "Upload", "Scan", "Smartphone", "Maximize2", "ArrowLeft", "ArrowRight",
    "TrendingUp", "TrendingDown", "GitCompareArrows", "GripVertical", "ArrowUp", "ArrowDown",
    "ChevronsUpDown", "ChevronsDownUp", "LoaderCircle", "RotateCw", "Folder", "Brand",
  ];
  for (const name of existing) assert.ok(UIARC_ICONS[name], "existing icon " + name);
}

// Names missing before the generator and used by the mygoui reference,
// blocks, screens and gallery.
{
  const added = [
    "Calendar", "Inbox", "ArrowRight", "ArrowUpRight", "Maximize2", "Scan", "Smartphone",
    "CircleHelp", "CircleAlert", "CircleCheck", "CircleMinus", "FileCode2", "Hash", "Trash2",
    "ArrowDownToLine", "ChevronsUpDown", "ChevronsDownUp", "MoveHorizontal", "Bell", "BellDot",
    "CheckCheck", "Pencil", "File", "FileText", "FileImage", "FileArchive", "Command",
    "LoaderCircle", "RotateCw", "ChevronsLeftRight", "RefreshCw", "Sparkles", "Terminal",
    "Maximize", "Minimize2", "Settings", "UserCheck", "ShieldCheck", "Palette", "Globe",
  ];
  for (const name of added) assert.ok(UIARC_ICONS[name], "added icon " + name);
}

// Exact Lucide paths are preserved for representative existing and new icons.
{
  assert.ok(UIARC_ICONS.Check.includes('d="M20 6L9 17l-5-5"'), "Check path");
  assert.ok(UIARC_ICONS.ArrowRight.includes('d="M5 12h14m-7-7l7 7l-7 7"'), "ArrowRight path");
  assert.ok(
    UIARC_ICONS.Calendar.includes('<path d="M8 2v3m8-3v3"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/>'),
    "Calendar paths"
  );
  assert.ok(UIARC_ICONS.Inbox.includes('d="M22 12h-6l-2 3h-4l-2-3H2"'), "Inbox path");
  assert.ok(UIARC_ICONS.Hash.includes('d="M4 9h16M4 15h16M10 3L8 21m8-18l-2 18"'), "Hash path");
  assert.ok(UIARC_ICONS.LoaderCircle.includes('d="M21 12a9 9 0 1 1-6.219-8.56"'), "LoaderCircle path");
}

// Legacy aliases resolve to their canonical Lucide artwork.
{
  assert.equal(UIARC_ICONS.CheckCircle, UIARC_ICONS.CircleCheckBig);
  assert.equal(UIARC_ICONS.AlertTriangle, UIARC_ICONS.TriangleExclamationPoint);
  assert.equal(UIARC_ICONS.CircleHelp, UIARC_ICONS.CircleQuestionMark);
  assert.equal(UIARC_ICONS.CircleAlert, UIARC_ICONS.CircleExclamationPoint);
  assert.equal(UIARC_ICONS.Trash2, UIARC_ICONS.Trash);
  assert.equal(UIARC_ICONS.Bold, UIARC_ICONS.LetterB);
}

// UIArcIcon renders the requested generated icon with size and tone tokens.
{
  const tk = themedTokens(currentAppearance());
  reset();
  __mountComponent(() => UIArcIcon({ name: "Calendar", size: 20, tone: "danger", label: "Calendar" }));
  const icon = created("Icon");
  assert.ok(icon, "Icon host node created");
  const markup = resolved(icon.props.svg);
  assert.ok(markup.includes('viewBox="0 0 24 24"'), "Calendar viewBox");
  assert.ok(markup.includes('d="M8 2v3m8-3v3"'), "Calendar rendered svg nodes");
  assert.equal(icon.props.label, "Calendar");
  const style = styleOf(icon);
  assert.equal(style.w, 20);
  assert.equal(style.h, 20);
  assert.equal(style.shrink, 0);
  assert.equal(style.fg, tk.danger);

  reset();
  __mountComponent(() => UIArcIcon({ name: "Check" }));
  const defaultIcon = created("Icon");
  const defaultStyle = styleOf(defaultIcon);
  assert.equal(defaultStyle.w, 16, "default md icon size");
  assert.equal(defaultStyle.h, 16);
  assert.equal(defaultStyle.fg, undefined, "inherit tone leaves color unset");

  for (const [tone, token] of [
    ["foreground", "foreground"],
    ["secondary", "textSecondary"],
    ["muted", "textMuted"],
    ["accent", "accent"],
    ["accentForeground", "accentForeground"],
    ["danger", "danger"],
    ["success", "success"],
    ["warning", "warning"],
    ["inverse", "background"],
  ]) {
    reset();
    __mountComponent(() => UIArcIcon({ name: "Bell", tone }));
    assert.equal(styleOf(created("Icon")).fg, tk[token], "tone " + tone);
  }
}

// Explicit svg wins over name; unknown runtime names fall back to Check.
{
  reset();
  __mountComponent(() => UIArcIcon({ name: "Calendar", svg: UIARC_ICONS.Bell, size: 12 }));
  const icon = created("Icon");
  assert.equal(resolved(icon.props.svg), UIARC_ICONS.Bell);
  assert.equal(styleOf(icon).w, 12);

  reset();
  __mountComponent(() => UIArcIcon({ name: "NotARealIcon" }));
  assert.equal(resolved(created("Icon").props.svg), UIARC_ICONS.Check);
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx icons tests passed");
