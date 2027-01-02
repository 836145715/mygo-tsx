// Internal shared pieces for UIArc content viewers (CodeBlock, Snippet,
// JSONViewer, MarkdownView, DiffViewer, LogViewer). Not re-exported.

import { Box, ButtonBase, Input, Row, Show, Text, createRef, effect, host, measureText, onCleanup, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, Signal, StyleSpec } from "@mygo-tsx/core";
import { HeadlessCopyButton, type HeadlessCopyButtonState } from "../headless/controls/index";
import { HeadlessToast } from "../headless/overlays/index";
import { useStringControl } from "../headless/hooks";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { mergeStyle } from "../shared/style";
import { isSignalLike, readReactive } from "../shared/reactive";
import { MotionTokens, Palette, TypeScale, alpha, type Tokens } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";
import { raisedTabStyle, trayStyle } from "./choices-helpers";
import { createSlidingIndicator } from "./sliding-indicator";

const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

/** Extra Lucide-compatible glyphs used by the viewer family. */
export const VIEWER_ICONS = {
  FileCode2: svg(
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4"/><path d="M14 2v4a2 2 0 0 0 2 2h4M5 12l-3 3l3 3m4 0l3-3l-3-3"/></g>'
  ),
  FileText: svg(
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5M10 9H8m8 4H8m8 4H8"/></g>'
  ),
  Hash: svg(
    '<line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/>'
  ),
  ChevronsUpDown: svg('<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>'),
  ChevronsDownUp: svg('<path d="m7 20 5-5 5 5"/><path d="m7 4 5 5 5-5"/>'),
  ArrowDownToLine: svg('<path d="M12 17V3"/><path d="m6 11 6 6 6-6"/><path d="M19 21H5"/>'),
  Trash2: svg(
    '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>'
  ),

  FileImage: svg(
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><circle cx="10" cy="12" r="2"/><path d="m20 17l-1.296-1.296a2.41 2.41 0 0 0-3.408 0L9 22"/></g>'
  ),
  FileArchive: svg(
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M13.659 22H18a2 2 0 0 0 2-2V8a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v11.5"/><path d="M14 2v5a1 1 0 0 0 1 1h5M8 12v-1m0 7v-2m0-9V6"/><circle cx="8" cy="20" r="2"/></g>'
  ),
  File: svg(
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/></g>'
  ),
  Copy: svg(
    '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>'
  ),
  Check: svg('<path d="M20 6 9 17l-5-5"/>'),
  X: svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
  Search: svg('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
  ChevronUp: svg('<path d="m18 15-6-6-6 6"/>'),
  ChevronDown: svg('<path d="m6 9 6 6 6-6"/>'),
  ChevronRight: svg('<path d="m9 18 6-6-6-6"/>'),
} as const;

export type ViewerIconName = keyof typeof VIEWER_ICONS;

/** Lucide-compatible file type icon used by DiffViewer headers. */
export function viewerFileIconName(filename: string): ViewerIconName {
  const lower = filename.toLowerCase();
  const dot = lower.lastIndexOf(".");
  const ext = dot >= 0 ? lower.slice(dot) : "";
  if ([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"].includes(ext)) return "FileImage";
  if ([".zip", ".gz", ".tar", ".tgz", ".rar", ".7z"].includes(ext)) return "FileArchive";
  if ([".txt", ".md", ".json", ".yaml", ".yml", ".go", ".ts", ".tsx", ".csv", ".log"].includes(ext)) {
    return "FileText";
  }
  return "File";
}

/** Reference input motion: 160ms Standard with Oklab color interpolation. */
export function viewerInputMotion(reduceMotion: boolean): StyleSpec["animate"] {
  return {
    duration: reduceMotion ? 0 : MotionTokens.duration.fast,
    easing: MotionTokens.ease.standard,
    oklab: true,
    colors: true,
  };
}

/** Reference Snappy spring (260ms, bounce 0) with pose/color/shadow channels. */
export function viewerSnappyMotion(reduceMotion: boolean): StyleSpec["animate"] {
  if (reduceMotion) return { duration: 0, colors: true, pose: true, opacity: true, shadow: true, width: true };
  return {
    spring: { ...MotionTokens.spring.snappy },
    colors: true,
    pose: true,
    opacity: true,
    shadow: true,
    width: true,
  };
}

/** Reference Smooth spring (400ms, bounce 0). */
export function viewerSmoothMotion(reduceMotion: boolean): StyleSpec["animate"] {
  if (reduceMotion) return { duration: 0, colors: true, pose: true, opacity: true };
  return {
    spring: { ...MotionTokens.spring.smooth },
    colors: true,
    pose: true,
    opacity: true,
  };
}

/** Shared viewer panel: radius 26, Surface/Border, resting shadow, clipped. */
export function viewerPanelStyle(t: Tokens, overrides?: StyleSpec): StyleSpec {
  const base: StyleSpec = {
    w: "fill",
    minW: 0,
    direction: "vertical",
    gap: 0,
    radius: 26,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surface,
    fg: t.foreground,
    overflow: "clip",
    shadow: t.shadows.resting,
  };
  return overrides ? { ...base, ...overrides } : base;
}

/** Ghost icon button face (reference shellIconButtonFace). */
export function viewerIconButtonStyle(
  t: Tokens,
  reduceMotion: boolean,
  size = 32,
  radius = 10,
  overrides?: StyleSpec
): StyleSpec {
  const base: StyleSpec = {
    w: size,
    h: size,
    minW: size,
    minH: size,
    p: 0,
    px: 0,
    py: 0,
    radius,
    borderWidth: 0,
    bg: "#00000000",
    fg: t.textMuted,
    cursor: "pointer",
    alignSelf: "center",
    hover: { bg: t.surfaceMuted, fg: t.foreground },
    pressed: { bg: t.surfaceMuted, fg: t.foreground },
    disabled: { opacity: 0.4, cursor: "default" },
    animate: viewerInputMotion(reduceMotion),
  };
  return overrides ? { ...base, ...overrides } : base;
}

/** Oklab match highlight color for search terms. */
export function matchHighlightColor(t: Tokens): string {
  // Neutral accent uses a foreground tint; chromatic accents use the accent.
  if (t.accent === Palette(t.dark, "Neutral").accent) {
    return alpha(t.foreground, 0.13);
  }
  return alpha(t.accent, t.dark ? 0.24 : 0.18);
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

/** Split text into plain/matched runs for a case-insensitive search term. */
export function highlightSegments(text: string, query: string): HighlightSegment[] {
  const needle = query.trim().toLowerCase();
  if (!needle || !text) return [{ text, match: false }];
  const hay = text.toLowerCase();
  const out: HighlightSegment[] = [];
  let last = 0;
  let idx = hay.indexOf(needle, last);
  while (idx >= 0) {
    if (idx > last) out.push({ text: text.slice(last, idx), match: false });
    out.push({ text: text.slice(idx, idx + needle.length), match: true });
    last = idx + needle.length;
    idx = hay.indexOf(needle, last);
  }
  if (last < text.length) out.push({ text: text.slice(last), match: false });
  return out.length ? out : [{ text, match: false }];
}

/** Render text with search matches highlighted via native TextHighlight. */
export function ViewerHighlightedText(props: {
  text: string;
  query?: string;
  style: () => StyleSpec;
  key?: string | number;
}): unknown {
  const { t } = uiarcTheme();
  const query = () => (props.query || "").trim();
  const highlight = () => ({
    terms: query() ? [query()] : [],
    color: matchHighlightColor(t()),
  });
  return (
    <Text
      style={props.style}
      highlightText={highlight}
      key={props.key}
    >
      {props.text}
    </Text>
  );
}

/**
 * Resolve a reactive prop into a writable signal. Signal-like inputs are
 * used directly; getters are mirrored into a local signal; static values seed
 * a local signal.
 */
export function viewerSignal<T>(
  prop: Reactive<T> | undefined,
  fallback: T,
  normalize?: (raw: unknown) => T
): Signal<T> {
  const norm = normalize || ((raw: unknown) => raw as T);
  if (prop !== undefined && typeof prop !== "function" && typeof prop === "object" && prop !== null && typeof (prop as any).get === "function" && typeof (prop as any).set === "function") {
    return prop as Signal<T>;
  }
  if (typeof prop === "function") {
    const external = prop as () => T;
    const sig = signal<T>(norm(external()));
    effect(() => {
      sig.set(norm(external()));
    });
    return sig;
  }
  return signal<T>(norm(prop === undefined ? fallback : prop));
}

export interface ViewerCopyButtonProps {
  text: () => string;
  label: Reactive<string>;
  variant?: "icon" | "secondary";
  size?: number;
  radius?: number;
  iconSize?: number;
  iconTone?: "muted" | "foreground";
  onCopy?: (text: string) => void;
  /** Show the native toast confirmation after a copy (reference NotifyToast). */
  notifyToast?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  resetAfter?: number;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/**
 * Copy action used by viewers. Writes through host.clipboard when the host
 * grants the clipboard capability; otherwise `onCopy` reports the payload
 * (fallback for hosts/tests without the capability) while this component owns
 * the copied check state and 2s reset.
 */
export function ViewerCopyButton(props: ViewerCopyButtonProps): unknown {
  const { t, reduce } = uiarcTheme();
  const copied = signal(false);
  const toastOpen = signal(false);
  let timer: TimerHandle = null;
  onCleanup(() => {
    cancelTimer(timer);
    timer = null;
  });
  const finishCopy = (value: string) => {
    if (props.onCopy) props.onCopy(value);
    copied.set(true);
    if (props.notifyToast) toastOpen.set(true);
    cancelTimer(timer);
    timer = scheduleTimer(() => {
      timer = null;
      copied.set(false);
    }, props.resetAfter === undefined ? 2000 : props.resetAfter);
  };
  const handleCopy = (value: string) => {
    let clipboardEnabled = false;
    try {
      clipboardEnabled = Boolean(host.capabilities().clipboard);
    } catch (_) {
      clipboardEnabled = false;
    }
    if (clipboardEnabled) {
      try {
        const pending = host.clipboard.writeText(value);
        if (pending && typeof (pending as any).then === "function") {
          (pending as Promise<void>).then(
            () => finishCopy(value),
            () => finishCopy(value)
          );
        } else {
          finishCopy(value);
        }
        return;
      } catch (_) {
        // Fall through to the callback-only fallback below.
      }
    }
    finishCopy(value);
  };
  const isIcon = (props.variant || "icon") === "icon";
  const size = props.size === undefined ? 30 : props.size;
  const radius = props.radius === undefined ? (isIcon ? 10 : 12) : props.radius;
  const iconSize = props.iconSize === undefined ? (isIcon ? 16 : 15) : props.iconSize;
  const render = (state: HeadlessCopyButtonState) => {
    const copiedNow = () => state.copied();
    const style = mergeStyle(
      (): StyleSpec => {
        const tk = t();
        const red = reduce();
        if (isIcon) {
          return {
            ...viewerIconButtonStyle(tk, red, size, radius),
            fg: tk.textSecondary,
            pressed: { bg: tk.surfaceMuted, fg: tk.foreground, scale: red ? 1 : 0.95 },
          };
        }
        return {
          direction: "horizontal",
          align: "center",
          justify: "center",
          w: "fit",
          h: "fit",
          minH: 36,
          px: 12,
          py: 0,
          gap: 8,
          shrink: 0,
          radius: 18,
          borderWidth: 1,
          borderColor: tk.border,
          bg: tk.surface,
          fg: tk.foreground,
          fontSize: TypeScale.sm,
          fontWeight: TypeScale.labelWeight,
          cursor: "pointer",
          alignSelf: "center",
          hover: { bg: tk.surfaceMuted, borderColor: tk.borderStrong, shadow: tk.shadows.resting },
          pressed: { bg: tk.surfaceMuted, borderColor: tk.borderStrong, scale: red ? 1 : 0.97 },
          animate: viewerSnappyMotion(red),
        };
      },
      props.style
    );
    return (
      <ButtonBase
        label={props.label}
        disabled={false}
        hidden={props.hidden}
        style={style}
        onClick={state.copy}
      >
        <UIArcIcon
          svg={() => (copiedNow() ? VIEWER_ICONS.Check : VIEWER_ICONS.Copy)}
          size={iconSize}
          style={(): StyleSpec => ({
            fg: copiedNow()
              ? t().success
              : props.iconTone === "foreground"
              ? t().foreground
              : undefined,
            shrink: 0,
          })}
        />
        <Show when={() => !isIcon}>
          <Text style={() => ({ shrink: 0, noWrap: true })}>{() => state.label()}</Text>
        </Show>
      </ButtonBase>
    );
  };
  return (
    <>
      <HeadlessCopyButton
        text={props.text}
        label={props.label}
        copiedLabel="Copied"
        copied={copied}
        onCopy={handleCopy}
        render={render}
        key={props.key}
      />
      {props.notifyToast ? (
        <Box passThrough style={{ position: "absolute", w: 0, h: 0, minW: 0, minH: 0 }}>
          <HeadlessToast
            open={toastOpen}
            title="Copied"
            type=""
            onOpenChange={(open: boolean) => toastOpen.set(open)}
          />
        </Box>
      ) : null}
    </>
  );
}

export interface ViewerIconButtonProps {
  label: string;
  icon: ViewerIconName;
  size?: number;
  radius?: number;
  iconSize?: number;
  tone?: "muted" | "foreground" | "secondary";
  disabled?: Reactive<boolean>;
  onClick?: (event: EventPayload) => void;
  style?: StyleSpec | (() => StyleSpec);
  key?: string | number;
}

/** Shell icon button with muted glyph and hover surface. */
export function ViewerIconButton(props: ViewerIconButtonProps): unknown {
  const { t, reduce } = uiarcTheme();
  const size = props.size === undefined ? 32 : props.size;
  const radius = props.radius === undefined ? 10 : props.radius;
  const style = mergeStyle(
    (): StyleSpec => viewerIconButtonStyle(t(), reduce(), size, radius),
    props.style
  );
  return (
    <ButtonBase
      label={props.label}
      disabled={props.disabled}
      style={style}
      onClick={props.onClick}
      key={props.key}
    >
      <UIArcIcon
        svg={VIEWER_ICONS[props.icon]}
        size={props.iconSize === undefined ? 15 : props.iconSize}
        style={() => ({
          fg:
            props.tone === "foreground"
              ? t().foreground
              : props.tone === "secondary"
              ? t().textSecondary
              : t().textMuted,
          shrink: 0,
        })}
      />
    </ButtonBase>
  );
}

export interface ViewerSearchInputProps {
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onClear?: () => void;
  onEnter?: (shift: boolean) => void;
  onKeyDown?: (event: EventPayload) => boolean | void;
  label: string;
  placeholder?: string;
  height?: number;
  radius?: number;
  minW?: number;
  clearable?: boolean;
  clearLabel?: string;
  style?: StyleSpec | (() => StyleSpec);
  key?: string | number;
}

/**
 * Compact SearchInput used inside viewer toolbars (30-32px, radius 10):
 * search glyph, native editor, clear pill and Escape-to-clear.
 */
export function ViewerSearchInput(props: ViewerSearchInputProps): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  const focused = signal(false);
  const inputRef = createRef<NodeHandle>();
  const height = props.height === undefined ? 32 : props.height;
  const radius = props.radius === undefined ? 10 : props.radius;
  const clearLabel = props.clearLabel || "Clear";
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "center",
        w: "fill",
        minW: 0,
        h: height,
        minH: height,
        px: 12,
        py: 0,
        gap: 8,
        radius,
        borderWidth: 1,
        borderColor: focused.get() ? tk.foreground : tk.borderStrong,
        bg: tk.surface,
        fg: tk.foreground,
        hover: { borderColor: tk.foreground },
        animate: viewerInputMotion(reduce()),
      };
    },
    props.style
  );
  const inputStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      grow: 1,
      h: height - 2,
      minH: height - 2,
      px: 0,
      py: 0,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      placeholderColor: t().textMuted,
      fontSize: TypeScale.sm,
      cursor: "text",
    })
  );
  const clear = () => {
    ctrl.sync("");
    if (props.onClear) props.onClear();
    const handle = inputRef.current;
    if (handle && typeof handle.focus === "function") handle.focus({ preventScroll: true });
  };
  const onKeyDown = (e: EventPayload): boolean | void => {
    const key = String(e.key || "");
    if (key === "escape" && ctrl.read() !== "") {
      clear();
      if (e.preventDefault) e.preventDefault();
      return true;
    }
    if (key === "enter" && props.onEnter) {
      const mods = Array.isArray(e.mods) ? (e.mods as string[]) : [];
      props.onEnter(mods.includes("shift"));
      if (e.preventDefault) e.preventDefault();
      return true;
    }
    return props.onKeyDown ? props.onKeyDown(e) : undefined;
  };
  return (
    <Row
      role="group"
      style={style}
      key={props.key}
      onClick={() => {
        const handle = inputRef.current;
        if (handle && typeof handle.focus === "function") handle.focus({ preventScroll: true });
      }}
    >
      <UIArcIcon
        svg={VIEWER_ICONS.Search}
        size={15}
        style={(): StyleSpec => ({
          fg: ctrl.read() !== "" ? t().foreground : t().textMuted,
          shrink: 0,
        })}
      />
      <Input
        ref={inputRef}
        label={props.label}
        placeholder={props.placeholder}
        value={ctrl.read}
        style={inputStyle}
        onChange={(e: EventPayload) => ctrl.sync(e.value === undefined ? "" : String(e.value))}
        onKeyDown={onKeyDown}
        onFocusChange={(e: EventPayload) => focused.set(Boolean(e.value))}
      />
      <Show when={() => props.clearable !== false && ctrl.read() !== ""}>
        <ButtonBase
          label={clearLabel}
          style={(): StyleSpec => ({
            w: 24,
            h: 24,
            minW: 24,
            minH: 24,
            p: 0,
            px: 0,
            py: 0,
            radius: 9999,
            borderWidth: 0,
            bg: "#00000000",
            fg: t().textMuted,
            cursor: "pointer",
            alignSelf: "center",
            shrink: 0,
            hover: { bg: t().surfaceMuted, fg: t().foreground },
            pressed: { bg: t().surfaceMuted, fg: t().foreground },
            animate: viewerInputMotion(reduce()),
          })}
          onClick={clear}
        >
          <UIArcIcon svg={VIEWER_ICONS.X} size={14} tone="inherit" />
        </ButtonBase>
      </Show>
    </Row>
  );
}

export interface ViewerSegmentedItem {
  value: string;
  label: string;
}

export interface ViewerSegmentedProps {
  items: ViewerSegmentedItem[];
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  key?: string | number;
}

function numberOr(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/**
 * Reference compact SegmentedControl: measured sliding face over a p2/r10 tray.
 * Uses clickable role=radio buttons (not native RadioGroup change delivery) so
 * the DiffViewer layout switch commits in the click frame, matching the
 * reference segmented selection while keeping native RadioGroup behavior
 * (radio-cards one-frame indicator lag) untouched elsewhere.
 */
export function ViewerSegmented(props: ViewerSegmentedProps): unknown {
  const { t, reduce } = uiarcTheme();
  const rawItems = props.items || [];
  const items = rawItems.map((item) => ({ value: item.value, label: item.label }));
  const initial =
    props.defaultValue !== undefined
      ? props.defaultValue
      : rawItems[0]
      ? rawItems[0].value
      : "";
  const local = signal(initial);
  const read = (): string =>
    props.value !== undefined ? String(readReactive<string>(props.value, "")) : local.get();
  const handleChange = (next: string): void => {
    if (props.value === undefined) local.set(next);
    else if (props.onChange === undefined && isSignalLike<string>(props.value)) {
      (props.value as any).set(next);
    }
    if (props.onChange) props.onChange(next);
  };
  const activeIndex = (): number => {
    if (items.length === 0) return -1;
    const idx = items.findIndex((it) => it.value === read());
    return idx >= 0 ? idx : 0;
  };
  const trayBase = (): StyleSpec =>
    trayStyle(t(), reduce(), 3, 2, t().surfaceMuted, {
      align: "center",
      position: "relative",
    });
  const itemBase = (): StyleSpec =>
    raisedTabStyle(t(), reduce(), t().foreground, 15, true);
  const trayOverride = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    gap: 2,
    p: 2,
    h: 30,
    minH: 30,
    radius: 10,
    borderWidth: 1,
    borderColor: t().border,
    bg: t().surfaceMuted,
    w: "fit",
    shrink: 0,
  });
  const itemOverride = (): StyleSpec => ({
    h: 24,
    minH: 24,
    minW: 0,
    px: 10,
    py: 0,
    gap: 0,
    radius: 8,
    borderWidth: 1,
    fontSize: TypeScale.xs,
    fontWeight: TypeScale.labelWeight,
  });
  const resolvedTray = (): StyleSpec => ({ ...trayBase(), ...trayOverride() });
  const resolvedItem = (): StyleSpec => ({ ...itemBase(), ...itemOverride() });
  const measureIndicator = () => {
    const idx = activeIndex();
    if (idx < 0 || idx >= items.length) return null;
    const tray = resolvedTray();
    const item = resolvedItem();
    const trayPad = numberOr(tray.p, 0);
    const padX = numberOr(tray.px, trayPad);
    const padY = numberOr(tray.py, trayPad);
    const gap = numberOr(tray.gap, 0);
    const itemPad = numberOr(item.p, 0);
    const itemPadX = numberOr(item.px, itemPad);
    const itemBorder = numberOr(item.borderWidth, 0);
    const itemHeight = numberOr(item.h, numberOr(item.minH, 36));
    const fontSize = numberOr(item.fontSize, 14);
    const fontWeight = numberOr(item.fontWeight, 500);
    const widths = items.map((it) => {
      const metrics = measureText(String(it.label ?? ""), {
        style: { fontSize, fontWeight, noWrap: true },
      });
      return metrics.width + itemPadX * 2 + itemBorder * 2;
    });
    let left = padX;
    for (let i = 0; i < idx; i++) left += widths[i] + gap;
    return {
      left,
      top: padY,
      width: widths[idx],
      height: itemHeight,
    };
  };
  const indicator = createSlidingIndicator({
    kind: "raised",
    activeIndex,
    count: () => items.length,
    radius: 15,
    measure: measureIndicator,
  });
  const itemHandles: Array<NodeHandle | null> = [];
  const focusItem = (idx: number): void => {
    const handle = itemHandles[idx];
    if (handle && typeof handle.focus === "function") {
      handle.focus({ preventScroll: true });
    }
  };
  const onItemKeyDown = (e: EventPayload, idx: number): boolean | void => {
    const key = String(e.key || "");
    const n = items.length;
    let next = -1;
    if (key === "ArrowRight" || key === "ArrowDown") next = (idx + 1) % n;
    else if (key === "ArrowLeft" || key === "ArrowUp") next = (idx - 1 + n) % n;
    else if (key === "Home") next = 0;
    else if (key === "End") next = n - 1;
    if (next < 0 || next >= n) return;
    handleChange(items[next].value);
    focusItem(next);
    if (e.preventDefault) e.preventDefault();
    return true;
  };
  const tray = (): StyleSpec => ({ ...trayBase(), ...trayOverride() });
  const itemStyle = (): StyleSpec => ({ ...itemBase(), ...itemOverride() });
  return (
    <Box
      role="radiogroup"
      label={props.label || "Options"}
      ref={indicator.listRef}
      style={tray}
      key={props.key}
    >
      {indicator.node}
      {items.map((item, index) => (
        <ButtonBase
          key={item.value}
          role="radio"
          label={item.label}
          checked={() => read() === item.value}
          tabStop={() => read() === item.value}
          ref={(node: any) => {
            itemHandles[index] = node;
            indicator.itemRef(index)(node);
          }}
          onClick={() => handleChange(item.value)}
          onKeyDown={(e: EventPayload) => onItemKeyDown(e, index)}
          style={itemStyle}
        >
          <Text
            style={{ fontSize: TypeScale.xs, fontWeight: TypeScale.labelWeight, noWrap: true, zIndex: 1 }}
          >
            {item.label}
          </Text>
        </ButtonBase>
      ))}
    </Box>
  );
}
