// Type declarations for @mygo-tsx/core (Phase 3 complete contract).
//
// Components are descriptors executed once on mount; props may be plain values
// or getters `() => T` (or Signal<T>, converted to a getter automatically)
// for fine-grained updates. See docs/AI_COMPONENT_SPEC.md for the concise
// component/token contract and docs/02-architecture.md for the runtime model.

import type { StyleSpec, ConstantStyleSpec } from "./src/style.generated";
import type { CommonProps } from "./src/props.generated";
import type { EventPayload } from "./src/events.generated";
export type { StyleSpec, ConstantStyleSpec } from "./src/style.generated";
export type { CommonProps, EventPayload };

export const Fragment: unique symbol;

export interface Signal<T> {
  get(): T;
  peek(): T;
  set(v: T): void;
  update(fn: (v: T) => T): void;
}

export function signal<T>(initial: T, opts?: { equals?: (a: T, b: T) => boolean }): Signal<T>;

// ---------------------------------------------------------------------------
// Generic Context / Provider / useContext scoped values

export interface Context<T> {
  readonly defaultValue: T;
  /** Provider JSX component supplying `value` to descendants (value may be a getter or Signal). */
  Provider: (props?: { value?: Reactive<T>; children?: unknown; key?: string | number }) => unknown;
}

/** Create a lightweight context whose nearest Provider supplies its value. */
export function createContext<T>(defaultValue: T): Context<T>;
/** Read the nearest Provider value for ctx during component render/setup. */
export function useContext<T>(ctx: Context<T>): T;

// ---------------------------------------------------------------------------
// Theme scopes and custom semantic tokens

/** Theme scope value supplied by ThemeProvider/ThemeScope to descendants. */
export interface ThemeScopeValue {
  readonly theme: "light" | "dark" | "inherit";
  readonly accent?: string;
  readonly spacing?: number;
  readonly palette?: Record<string, string | number>;
  /** Flattened custom tokens (own + ancestor scopes), reactive on access. */
  readonly tokens: Readonly<Record<string, unknown>>;
  /** Look up one custom token merged from this scope and its ancestors. */
  token<T = unknown>(name: string): T | undefined;
}

/** Current nearest theme scope (defaults outside a ThemeProvider). */
export function useTheme(): ThemeScopeValue;
/** Custom semantic tokens from the nearest theme scope (reactive proxy). */
export function useTokens(): Readonly<Record<string, unknown>>;
/** Read one custom token from the nearest theme scope. */
export function useThemeToken<T = unknown>(name: string): T | undefined;

export interface WindowSize {
  width: number;
  height: number;
}

/** Reactive size of the hosting MyGo window content in DIPs (ui.Context.Size). */
export function windowSize(): Signal<WindowSize>;

/**
 * Run `fn` once after the next presented native frame (MyGo `ui.AfterFrame`,
 * after layout/present). The callback runs frame-synchronously so signal
 * updates and their UI ops commit before the following frame's motion tick and
 * layout. Returns a cancel function; inside a component/effect owner the
 * callback is also cancelled when that owner is disposed.
 */
export function afterNextFrame(fn: () => void): () => void;

/** Options for native-clocked animated numeric values. */
export interface AnimatedNumberOptions {
  /** Animation spec; omitted uses MyGo's 400 ms smooth spring. */
  animation?: AnimationSpec;
  /** Starting value; omitted starts at the current target value. */
  initial?: number;
}

/**
 * Follow a reactive numeric target on the native frame clock and return a
 * Signal holding its current value. Text/ARIA/Draw-threshold TSX consumers can
 * read the signal synchronously each frame without JS rAF or timers; reduced
 * motion snaps and owner disposal stops the native animation.
 */
export function animatedNumber(target: Reactive<number>, options?: AnimatedNumberOptions): Signal<number>;

// ---------------------------------------------------------------------------
// Generic host actions (clipboard, URL, file picker/drop, window state).
// Capabilities are opt-in per host via EngineOptions.EnableHostActions; when
// disabled every capability is false and async actions reject with a clear
// error instead of throwing synchronously.

export type HostPointerAccuracy = "fine" | "coarse" | "none";

export interface HostCapabilities {
  readonly available: boolean;
  readonly clipboard: boolean;
  readonly openURL: boolean;
  readonly pickFiles: boolean;
  readonly fileDrop: boolean;
  readonly window: boolean;
}

export interface HostWindowPreferences {
  readonly reduceMotion: boolean;
  readonly reduceTransparency: boolean;
  readonly highContrast: boolean;
  readonly alwaysShowScrollbars: boolean;
  /** Desktop accent color as #rrggbb/#rrggbbaa, or "" when unset. */
  readonly accent: string;
  readonly textScale: number;
  readonly pointer: HostPointerAccuracy;
  readonly anyPointer: HostPointerAccuracy;
  readonly noHover: boolean;
  readonly noAnyHover: boolean;
}

export interface HostFileFilter {
  name?: string;
  extensions?: string[];
  mimeTypes?: string[];
}

export interface HostPickFilesOptions {
  title?: string;
  defaultPath?: string;
  buttonLabel?: string;
  message?: string;
  directory?: boolean;
  multiple?: boolean;
  filters?: HostFileFilter[];
  showHiddenFiles?: boolean;
  createDirectories?: boolean;
  treatPackagesAsDirectories?: boolean;
}

export interface HostFileDropEvent {
  readonly paths: string[];
}

export interface HostClipboardAPI {
  writeText(text: string): Promise<void>;
  readText(): Promise<string>;
}

export interface HostWindowAPI {
  /** Reactive desktop preferences; updates when the system settings change. */
  preferences(): Signal<HostWindowPreferences>;
  /** Reactive whether the window is drawn/behaves active. */
  active(): Signal<boolean>;
  /** Reactive content zoom factor (1 = 100%). */
  zoom(): Signal<number>;
  /** Reactive whether the window shows a material behind transparent areas. */
  vibrancy(): Signal<boolean>;
  /** Reactive whether the window is hidden/occluded. */
  hidden(): Signal<boolean>;
  getPreferences(): Promise<HostWindowPreferences>;
  isActive(): Promise<boolean>;
  getZoom(): Promise<number>;
  /** Set content zoom (clamped by the host to 0.25..5) and resolve its value. */
  setZoom(zoom: number): Promise<number>;
}

export interface HostAPI {
  /** Which generic host actions the embedding host enabled. */
  capabilities(): HostCapabilities;
  readonly clipboard: HostClipboardAPI;
  /** Open an http/https/mailto/tel URL with the system handler. */
  openURL(url: string): Promise<void>;
  /** Open the native file/directory picker; resolves [] when canceled. */
  pickFiles(options?: HostPickFilesOptions): Promise<string[]>;
  /** Subscribe to OS file drops on the window content; returns unsubscribe. */
  onFileDrop(callback: (event: HostFileDropEvent) => void): () => void;
  readonly window: HostWindowAPI;
}

/** Generic host actions exposed to TSX (capability-gated by the host). */
export const host: HostAPI;

// ---------------------------------------------------------------------------
// Imperative node refs and focus

export interface FocusOptions {
  /** Leave surrounding scroll containers where they are (MyGo FocusOptions.PreventScroll). */
  preventScroll?: boolean;
  /** Show the focus ring as keyboard focus does, even after a pointer. */
  focusVisible?: boolean;
  /** Focus without a ring, FocusVisible style or tooltip. */
  noRing?: boolean;
}

/** Element bounds in host window DIPs at the last laid-out frame. */
export interface NodeBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ScrollIntoViewOptions {
  /** Where the element lands in its scroll containers (default "nearest"). */
  align?: "nearest" | "start" | "center" | "end";
  /** Scroll only the innermost scroll container around the element. */
  nearestContainer?: boolean;
  /** Declarative scroll animation (native MyGo ScrollIntoView Animation). */
  animation?: AnimationSpec;
}

export interface ScrollOffset {
  x: number;
  y: number;
}

export interface ScrollSize {
  width: number;
  height: number;
}

/**
 * Scroll edge reachability (DIPs, 0.5 DIP tolerance). top/bottom/left/right
 * are true when more content lies beyond that edge (top: content above the
 * viewport, bottom: content below, left/right along X); atStart/atEnd are true
 * when no content is hidden before/after the current offset on either axis.
 */
export interface ScrollEdges {
  top: boolean;
  bottom: boolean;
  left: boolean;
  right: boolean;
  atStart: boolean;
  atEnd: boolean;
}

/** Last-frame scroll metrics of a scroll container (DIPs). */
export interface ScrollMetrics {
  /** Current offset from the content start. */
  offset: ScrollOffset;
  /** Maximum reachable offset (content - viewport, clamped at 0). */
  maxOffset: ScrollOffset;
  /** Visible viewport box size. */
  viewport: ScrollSize;
  /** Content extent: viewport + maxOffset (scrollWidth/scrollHeight semantics). */
  content: ScrollSize;
  edges: ScrollEdges;
  /** True while a native animated scrollTo glide is in progress. */
  scrolling: boolean;
}

export interface ScrollToOptions {
  /** Target X offset in DIPs, "end" for the horizontal end, or omitted to keep X. */
  x?: number | "end";
  /** Target Y offset in DIPs, "end" for the vertical end, or omitted to keep Y. */
  y?: number | "end";
  /** Scroll smoothly with the native spring (MyGo honors reduced motion). */
  animated?: boolean;
  /** Declarative animation spec; takes precedence over animated. */
  animation?: AnimationSpec;
}

export interface ScrollByOptions {
  /** Horizontal delta in DIPs (default 0). */
  x?: number;
  /** Vertical delta in DIPs (default 0). */
  y?: number;
  /** Scroll smoothly with the native spring (MyGo honors reduced motion). */
  animated?: boolean;
  /** Declarative animation spec; takes precedence over animated. */
  animation?: AnimationSpec;
}

export interface ScrollFadeOptions {
  /** Maximum fade depth in DIPs (default 28). */
  size?: number;
  /**
   * "reachable" (default) fades only edges with content beyond them;
   * "always" keeps the configured edges faded regardless of scroll state.
   */
  mode?: "reachable" | "always";
  /** Edges that may fade: all (default), none, vertical, horizontal or a side list. */
  edges?: "all" | "none" | "vertical" | "horizontal" | Array<"top" | "bottom" | "left" | "right">;
  /** Set false to disable fading. */
  enabled?: boolean;
}

export type ScrollFadeSpec =
  | boolean
  | number
  | "reachable"
  | "always"
  | "none"
  | "vertical"
  | "horizontal"
  | ScrollFadeOptions;

export interface ScrollMetricsEvent extends EventPayload {
  offset: ScrollOffset;
  maxOffset: ScrollOffset;
  viewport: ScrollSize;
  content: ScrollSize;
  edges: ScrollEdges;
  scrolling: boolean;
}

/**
 * Cross-node reference accepted by LabelledBy/DescribedBy props: a numeric node
 * ID, a NodeHandle, a RefObject holding one, or an array of these.
 */
export type NodeReference =
  | number
  | NodeHandle
  | RefObject<NodeHandle>
  | null
  | undefined
  | Array<number | NodeHandle | RefObject<NodeHandle> | null | undefined>;

/** Rune selection of an Input/TextArea; start === end is the caret. */
export interface InputSelection {
  readonly start: number;
  readonly end: number;
}

export interface TextMeasureLine {
  x: number;
  y: number;
  width: number;
  height: number;
  baseline: number;
  ascent: number;
  descent: number;
  /** First rune index of the line. */
  start: number;
  /** End rune index (exclusive). */
  end: number;
}

export interface TextMetrics {
  /** Width of the longest line in DIPs. */
  width: number;
  /** Total height of all lines in DIPs. */
  height: number;
  lineCount: number;
  /** True when maxLines/singleLine cut the text. */
  truncated: boolean;
  lines: TextMeasureLine[];
}

export interface TextMeasureOptions {
  /** StyleSpec (or getter / Signal) providing typography and wrapping fields. */
  style?: StyleSpec | (() => StyleSpec) | Signal<StyleSpec> | ConstantStyleSpec;
  /** Wrap width in DIPs; 0 or omitted measures without wrapping. */
  maxWidth?: number;
}

/** Shape and measure text with the native text system (synchronous, cached). */
export function measureText(text: string, options?: TextMeasureOptions): TextMetrics;

// ---------------------------------------------------------------------------
// Virtualization layout helpers (pure; feed with ScrollView metrics)

export interface VirtualOffsets {
  count: number;
  /** Prefix offsets: offsets[i] is item i's start, offsets[count] == total. */
  offsets: number[];
  total: number;
}

export type VirtualSizeAt = number | ((index: number) => number);

/** Build prefix offsets for count items of fixed or per-index size (DIPs). */
export function buildVirtualOffsets(count: number, size?: VirtualSizeAt): VirtualOffsets;

export interface VirtualRangeOptions {
  offset: number;
  viewport: number;
  count: number;
  itemSize?: VirtualSizeAt;
  /** Prefix offsets from buildVirtualOffsets (overrides itemSize). */
  offsets?: ArrayLike<number>;
  overscan?: number;
}

export interface VirtualRange {
  start: number;
  end: number;
  visibleStart: number;
  visibleEnd: number;
  top: number;
  bottom: number;
  total: number;
  offset: number;
  maxOffset: number;
}

/** Mounted/visible row window and spacer heights for a vertical list. */
export function virtualRange(options: VirtualRangeOptions): VirtualRange;

export interface VirtualGridRangeOptions {
  offset: number;
  viewport: number;
  itemCount: number;
  columns: number;
  rowHeight: number;
  overscan?: number;
}

export interface VirtualGridRange {
  startRow: number;
  endRow: number;
  startIndex: number;
  endIndex: number;
  top: number;
  bottom: number;
  totalRows: number;
  totalHeight: number;
  rowHeight: number;
  columns: number;
  offset: number;
  maxOffset: number;
}

/** Mounted row/cell window for a fixed-geometry grid. */
export function virtualGridRange(options: VirtualGridRangeOptions): VirtualGridRange;

export interface VirtualScrollToIndexOptions {
  count: number;
  viewport: number;
  currentOffset?: number;
  itemSize?: VirtualSizeAt;
  offsets?: ArrayLike<number>;
  align?: "start" | "center" | "end" | "nearest";
}

/** Clamped scroll offset that reveals an item with the requested alignment. */
export function virtualScrollToIndex(index: number, options: VirtualScrollToIndexOptions): number;

// ---------------------------------------------------------------------------
// Gesture/drag math helpers matching native MyGo

/** Where a value moving at velocity (units/s) comes to rest (rate 0.998/ms). */
export function projectVelocity(value: number, velocity: number): number;
/** Rubber-band a value within [lo, hi] matching MyGo ui.Rubberband. */
export function rubberBand(value: number, lo: number, hi: number, dimension: number): number;
/** Nearest of x/y points to target (for snap lists). */
export function nearestPoint<T extends { x: number; y: number }>(
  target: { x: number; y: number },
  points: readonly T[]
): T | null;

export interface NodeHandle {
  /** Session-scoped node handle of the host element. */
  readonly id: number;
  /** Give this element keyboard focus (native ui.Element.Focus). */
  focus(options?: FocusOptions): void;
  /** Run the element's native change handler (native ui.Element.SetChanged). */
  setChanged(): void;
  /**
   * Set this element's aria-activedescendant to target (native
   * ui.Element.ActiveDescendant); null/undefined or 0 clears it. The target is
   * a NodeHandle, RefObject, numeric node id or array of those.
   */
  setActiveDescendant(target?: NodeReference | null): void;
  /**
   * Bounds of the element in window DIPs from the last laid-out frame, or null
   * before the first measurement frame. The first call starts measuring the
   * node on subsequent frames (native ui.Element.Bounds).
   */
  bounds(): NodeBounds | null;
  /** Scroll the element into view (native ui.Element.ScrollIntoView). */
  scrollIntoView(options?: ScrollIntoViewOptions): void;
  /**
   * Scroll this scroll container (native ui.Element.ScrollTo). Missing axes
   * keep their current offset; "end" reaches the scroll end; animated uses
   * the native spring and honors reduced motion.
   */
  scrollTo(options: ScrollToOptions): void;
  /** Scroll this scroll container by DIP deltas (tracked ScrollView). */
  scrollBy(options: ScrollByOptions): void;
  /**
   * Last-frame scroll metrics (offset/viewport/content/edges), or null before
   * the first layout frame. Cached on the UI thread; no frame loop.
   */
  getScrollMetrics(): ScrollMetrics | null;
  /**
   * Last-frame selection of an Input/TextArea in runes (start === end is the
   * caret), or null before the first measured frame. The first call marks the
   * input for measurement on the next frame.
   */
  getSelection(): InputSelection | null;
  /** Select runes [start, end) (omitted end = caret at start); clamped natively. */
  setSelection(start: number, end?: number): void;
  /** Put the caret at rune index (collapsed selection). */
  setCaret(index: number): void;
  /** Select the entire input text with the caret at its end. */
  selectAll(): void;
  /** Replace runes [start, end) with text as one native undoable edit. */
  replaceText(start: number, end: number, text: string): void;
  /** Replace the current selection (or insert at the caret) with text. */
  insertText(text: string): void;
}

export interface RefObject<T = NodeHandle> {
  current: T | null;
}

export type RefCallback<T = NodeHandle> = (handle: T | null) => void;

export type Ref<T = NodeHandle> = RefObject<T> | RefCallback<T>;

/** Create a mutable ref object to attach with `<Input ref={inputRef} />`. */
export function createRef<T = NodeHandle>(): RefObject<T>;
/** Shorthand alias for createRef(). */
export function ref<T = NodeHandle>(): RefObject<T>;
export function memo<T>(fn: () => T): () => T;
export function effect(fn: () => void): void;
export function batch<T>(fn: () => T): T;
export function onCleanup(fn: () => void): void;

// ---------------------------------------------------------------------------
// Development state snapshot/injection (coarse-grained, explicit; not HMR)

export interface DevStateProvider {
  /** Return JSON-compatible explicit JS state to keep across Reload. */
  snapshot?: () => unknown;
  /** Restore a snapshot produced by snapshot() (called before/after mount). */
  restore?: (state: any) => void;
}

/**
 * Declare explicit JS state for development Reload snapshot/injection.
 * This is a coarse-grained, explicitly declared contract for restoring some
 * development state after a whole-Session Reload; it does not preserve module
 * state automatically or provide fine-grained signal/store HMR.
 */
export function defineDevState(provider: DevStateProvider | null): void;

/** @internal Called by the runtime to export the declared JS state snapshot. */
export function __mygo_export_dev_state(): any;
/** @internal Called by the runtime with a snapshot before mount or on restore. */
export function __mygo_restore_dev_state(state: any): void;

/** @internal HMR bootstrap kernel factory (schema 1, Phase 5). */
export function __createHMRKernel(core: any): any;

// ---------------------------------------------------------------------------
// Instance-level stores, Provider scopes (Phase 5 M2)

export type StoreResetOn = "hmr" | "reload" | "never";

export interface StoreOptions<T> {
  /** Schema version of the stored value (default 1). */
  version?: number;
  migrate?: (value: any, fromVersion: number, toVersion: number) => T;
  /** When to reset to initial(): "hmr", "reload", or "never" (default). */
  resetOn?: StoreResetOn;
}

export interface Store<T> {
  readonly key: string;
  readonly version: number;
  get(): T;
  peek(): T;
  set(value: T | ((prev: T) => T)): void;
  update(fn: (prev: T) => T): void;
  reset(): void;
  subscribe(fn: (value: T) => void): () => void;
}

export interface ProviderScope {
  parent: ProviderScope | null;
  stores: Map<string, Store<any>>;
}

export function createStore<T>(
  key: string,
  initial: T | (() => T),
  options?: StoreOptions<T>
): Store<T>;
export function resetStore(key: string): boolean;
export function resetAllStores(): void;
export function listStores(): string[];
export function StoreProvider(props?: any): unknown;
export function useStore<T>(store: Store<T>): Store<T>;
export function useStore<T = any>(key: string): Store<T> | undefined;

/** @internal HMR top-level state cell helper injected by HMR builds. */
export function __mygo_hmr_state<T>(siteId: number, init: () => T): T;
/** @internal HMR static style-site helper injected by HMR builds. */
export function __mygo_hmr_style(site: string): any;
/** @internal Enable/disable lightweight DevTools runtime counters (DevMode). */
export function __mygo_devtools_set_enabled(enabled: boolean): void;
/** @internal JSON snapshot of lightweight DevTools runtime counters. */
export function __mygo_core_metrics(): string;
/** @internal Host Instance store injection hook (JSON {version,value}). */
export function __mygo_store_apply(key: string, entryJson: any): void;
/** @internal Host Instance store reset hook. */
export function __mygo_store_reset(key: string): void;

export type MaybeGetter<T> = T | (() => T);
export type Reactive<T> = T | Signal<T> | (() => T);

// ---------------------------------------------------------------------------
// Styles and semantic tokens

// Semantic color tokens map to MyGo style.Palette fields (plus "background"
// and hex strings such as "#1f2937").
export type ColorToken =
  | "bg"
  | "background"
  | "surface"
  | "surfaceHover"
  | "surfacePressed"
  | "border"
  | "fg"
  | "text"
  | "muted"
  | "textMuted"
  | "accent"
  | "accentHover"
  | "accentPressed"
  | "accentText"
  | "danger"
  | "warning"
  | "success"
  | "selection"
  | "focus"
  | "scrollbar"
  | "borderStrong"
  | "inverse"
  | "inverseText"
  | "menuHighlight"
  | "menuHighlightText"
  | (string & {});

export type AlignValue =
  | "start"
  | "center"
  | "end"
  | "stretch"
  | "spaceBetween"
  | "spaceAround"
  | "spaceEvenly"
  | "baseline";

export type LengthValue =
  | number
  | { percent: number }
  | "fill"
  | "fit"
  | "auto"
  | "minContent"
  | "maxContent";

/** Width and height shorthand: one length for a square or [width, height] / {w?, h?}. */
export type SizeSpec = LengthValue | [LengthValue, LengthValue] | { w?: LengthValue; h?: LengthValue };

/** Clip-path inset: number, [top, right, bottom, left] or an inset object. */
export type InsetSpec =
  | number
  | [number, number, number, number]
  | { top?: number; right?: number; bottom?: number; left?: number; percent?: boolean; radius?: number };

/** Hit slop edges in DIPs (number, CSS edge order, or named edges). */
export type EdgesSpec =
  | number
  | [number, number, number, number]
  | {
      all?: number;
      x?: number;
      y?: number;
      top?: number;
      right?: number;
      bottom?: number;
      left?: number;
      start?: number;
      end?: number;
    };

/** 2D point as [x, y] or {x, y}. */
export type PointSpec = [number, number] | { x: number; y: number };

export type AnchorName =
  | "topLeft"
  | "top"
  | "topCenter"
  | "topRight"
  | "center"
  | "middle"
  | "bottomLeft"
  | "bottom"
  | "bottomCenter"
  | "bottomRight"
  | "topStart"
  | "start"
  | "left"
  | "bottomStart"
  | "topEnd"
  | "end"
  | "right"
  | "bottomEnd";

/** Anchor an element to its parent's padding box (MyGo s.Attach). */
export interface AttachSpec {
  at: AnchorName;
  self?: AnchorName;
}

export type FontWeightValue = number | "thin" | "light" | "regular" | "normal" | "medium" | "semibold" | "semi-bold" | "bold" | "black";

export type OverflowValue = "visible" | "clip" | "scroll" | "scrollX" | "scrollBoth" | "clipX" | "clipY";

export interface ShadowSpec {
  x?: number;
  y?: number;
  blur?: number;
  spread?: number;
  color?: ColorToken;
  inset?: boolean;
}

/** Corner radii: uniform number, CSS-order [topLeft, topRight, bottomRight, bottomLeft], or an object (omitted corners are 0). */
export type CornersValue =
  | number
  | [number, number, number, number]
  | { topLeft?: number; topRight?: number; bottomRight?: number; bottomLeft?: number };

/** Per-element native focus ring override (MyGo Element.FocusRing/FocusRingColor/FocusRingOffset). */
export type FocusRingSpec =
  | boolean
  | {
      color?: ColorToken;
      /** Offset in DIPs outside the element edge (negative puts it inside). */
      offset?: number;
    };

/** One color stop of a gradient; at is 0..1 along the gradient. */
export interface GradientStopSpec {
  at: number;
  color: ColorToken;
}

/** Declarative background/border gradient (mapped to ui.GradientFill / ui.BorderGradient). */
export type GradientSpec =
  | {
      kind: "linear";
      /** Degrees clockwise from upwards (90 = left to right, 180 = top to bottom; default 180). */
      angle?: number;
      from?: ColorToken;
      to?: ColorToken;
      /** Position of from/to along the gradient, 0..1 (both 0 = full box). */
      start?: number;
      end?: number;
      oklab?: boolean;
      /** Two or more stops; takes the place of from/to. */
      stops?: GradientStopSpec[];
    }
  | {
      kind: "radial";
      /** Center fraction of width/height (default 0.5, 0.5). */
      centerX?: number;
      centerY?: number;
      /** Reach from center in DIPs; 0 reaches the farthest corner. */
      radius?: number;
      oklab?: boolean;
      stops: GradientStopSpec[];
    }
  | {
      kind: "conic";
      centerX?: number;
      centerY?: number;
      /** Starting angle in degrees clockwise from upwards. */
      angle?: number;
      oklab?: boolean;
      stops: GradientStopSpec[];
    };

/** Spring configuration: preset/object with perceptual (duration, bounce) or physical (mass, stiffness, damping) fields. */
export interface SpringOptionsSpec {
  preset?: "smooth" | "snappy" | "morph" | "bouncy";
  /** Spring period in milliseconds (MyGo duration; not the settle time). */
  duration?: number;
  bounce?: number;
  mass?: number;
  stiffness?: number;
  damping?: number;
  precision?: number;
}

export type EasingSpec =
  | "linear"
  | "easeIn"
  | "easeOut"
  | "easeInOut"
  | "ease"
  | "bounce"
  | [number, number, number, number];

/** Timing fields shared by declarative paint-time liveOpacity/livePose animations. */
export interface LiveMotionTimingSpec {
  /** Curve duration in ms (use this or spring, not both). */
  duration?: number;
  easing?: EasingSpec;
  /** Spring preset or configuration; omitted timing uses the native smooth spring. */
  spring?: "smooth" | "snappy" | "morph" | "bouncy" | SpringOptionsSpec;
  /** Hold before animating, in ms. */
  delay?: number;
  /** Keep animating under reduced motion (default false settles to the target). */
  nonMotion?: boolean;
  /** Set the target immediately without frames (also under reduced motion). */
  jump?: boolean;
  /**
   * Any scalar token. Changing it jumps back to `from` and plays the
   * animation to `to` again in place; the initial mount plays once as well.
   */
  restart?: string | number | boolean | null;
}

/** Declarative paint-time opacity (MyGo NewAnimated + LiveOpacity). */
export interface LiveOpacitySpec extends LiveMotionTimingSpec {
  /** Initial opacity before the first play (default 1). */
  from?: number;
  /** Target opacity (0..1); updates animate from the current value. */
  to: number;
}

/** Pose channels for livePose (omitted fields default to identity: 0,0,1,0). */
export interface LivePoseValueSpec {
  x?: number;
  y?: number;
  scale?: number;
  rotate?: number;
}

/** Declarative paint-time pose (MyGo NewAnimated + LivePose(AnimatedPose)). */
export interface LivePoseSpec extends LiveMotionTimingSpec {
  /** Initial pose channels before the first play (identity when omitted). */
  from?: LivePoseValueSpec;
  /** Target pose channels (identity when omitted); updates retarget in place. */
  to?: LivePoseValueSpec;
}

/** Native search-match highlighting for an element's texts. */
export interface HighlightTextSpec {
  /** Case-insensitive terms to mark; empty terms match nothing. */
  terms: string[];
  /** Index of the current match (-1/omitted = none). */
  current?: number;
  /** Match highlight color token/hex (default light yellow). */
  color?: ColorToken;
  /** Current match color token/hex (default orange). */
  currentColor?: ColorToken;
}

/** Formatting for native numeric text interpolation (contentTransition.numeric). */
export interface NumericFormatSpec {
  /** Decimal places (0..20); omitted infers from the target text. */
  decimals?: number;
  /** Fixed prefix, e.g. "$"; omitted infers from the target text. */
  prefix?: string;
  /** Fixed suffix, e.g. " ms"; omitted infers from the target text. */
  suffix?: string;
  /** Group thousands; omitted infers from separators in the target text. */
  grouping?: boolean;
  /** Thousands separator (default ","). */
  groupSeparator?: string;
  /** Decimal separator (default "."). */
  decimalSeparator?: string;
  /** BCP-47 locale for MyGo CLDR grouping/separators (e.g. "de-DE"). */
  locale?: string;
}

/** Native content transition for Text/RichText/Icon/Image (morph/numeric/fade). */
export interface ContentTransitionSpec {
  /**
   * On Text/Button/Badge, interpolate numeric text on the native frame clock
   * and format intermediate values (e.g. "$49,585" -> "$51,420", "17.9 ms").
   * Other content maps to MyGo ContentTransition.Numeric roll.
   */
  numeric?: boolean;
  /** Move shared characters from old to new positions (MyGo ContentTransition.Morph). */
  morph?: boolean;
  /** Transition animation; numeric defaults to a 400 ms smooth spring. */
  animation?: AnimationSpec;
  /** Format for numeric interpolation; omitted fields infer from target text. */
  format?: NumericFormatSpec;
}

/**
 * Whitelisted native ColorEffect glyph effect (MyGo Element.Effect +
 * ui/shader ColorEffect). kind "shimmer" sweeps base/highlight colors across
 * glyphs with a native linear phase loop (no JS frame callbacks, no custom
 * Kage trust required). Without motion the effect is removed and the static
 * inactiveColor/reducedColor fallback applies.
 */
export interface ColorEffectSpec {
  /** Whitelisted built-in effect; only "shimmer" is supported. */
  kind: "shimmer";
  /** Base glyph color token or hex (token defaults to the active theme's TextMuted). */
  base?: ColorToken;
  /** Highlight sweep color token or hex (token defaults to the active theme's Text). */
  highlight?: ColorToken;
  /** Phase loop duration in milliseconds (positive, default 1800). */
  duration?: number;
  /** Repeat count after the first play; "forever" (default) loops until unmounted. */
  repeat?: number | "forever";
  /** Phase offset 0..1 added to the native loop progress (default 0). */
  phase?: number;
  /** false removes the effect and restores the static inactiveColor fallback (default true). */
  active?: boolean;
  /** Static text color while active is false (default "fg", the theme foreground). */
  inactiveColor?: ColorToken;
  /** Static text color while ReduceMotion is requested (default "muted"). */
  reducedColor?: ColorToken;
}

/** Native draggable element configuration (MyGo Element.Draggable). */
export interface DraggableSpec {
  /** Drag axis: "both" (default), "horizontal"/"x" or "vertical"/"y". */
  axis?: "both" | "x" | "y" | "horizontal" | "vertical";
  /** Rest bounds for the offset, in DIPs from the element's layout place. */
  bounds?: { x?: number; y?: number; width?: number; height?: number } | [number, number, number, number];
  /** Stop at bounds instead of rubber-banding past them. */
  rigid?: boolean;
  /** Rest points (elements snap to the nearest after a fling). */
  snap?: Array<{ x: number; y: number } | [number, number]>;
  /** Settle/return animation; zero uses the native smooth spring. */
  animation?: AnimationSpec;
}

/** Declarative animation intent; durations/delays are milliseconds. */
/** One explicit keyframe stop; at is normalized 0..1 of the duration. */
export interface KeyframeStopSpec {
  at: number;
  value: number;
  easing?: EasingSpec;
}

/** Track values: evenly spaced numbers or explicit stops with easing. */
export type KeyframeTrackSpec = number[] | KeyframeStopSpec[];

/** One color keyframe stop; at is normalized 0..1 of the duration. */
export interface ColorKeyframeStopSpec {
  at: number;
  color: ColorToken;
  easing?: EasingSpec;
}

/** Color keyframe track: evenly spaced colors or explicit stops with easing. */
export type ColorKeyframeTrackSpec = ColorToken[] | ColorKeyframeStopSpec[];

/** One gradient keyframe stop; all frames must share kind and stop count. */
export interface GradientKeyframeStopSpec {
  at: number;
  gradient: GradientSpec;
  easing?: EasingSpec;
}

/** Gradient keyframe track: evenly spaced gradient specs or explicit stops. */
export type GradientKeyframeTrackSpec = GradientSpec[] | GradientKeyframeStopSpec[];

/**
 * Declarative keyframe loop animated natively (ui.Keyframes + LiveOpacity/LivePose).
 * No JS frame loop runs; Tester.Advance drives the clock deterministically.
 */
export interface KeyframeSpec {
  /** One cycle duration in milliseconds (positive). */
  duration: number;
  /** Default easing for frames arriving without their own (linear default). */
  easing?: EasingSpec;
  /** Repeat count after the first play; "forever" loops until unmounted. */
  repeat?: number | "forever";
  /** Play every other iteration backward. */
  alternate?: boolean;
  /** Hold the first value before playing, in ms. */
  delay?: number;
  /** Hold the end value between repeats, in ms. */
  repeatDelay?: number;
  /** Keep animating under reduced motion (for opacity-only pulses); motion channels rest by default. */
  nonMotion?: boolean;
  /** Mix color keyframes in Oklab instead of sRGB. */
  oklab?: boolean;
  opacity?: KeyframeTrackSpec;
  rotate?: KeyframeTrackSpec;
  scale?: KeyframeTrackSpec;
  x?: KeyframeTrackSpec;
  y?: KeyframeTrackSpec;
  bg?: ColorKeyframeTrackSpec;
  fg?: ColorKeyframeTrackSpec;
  borderColor?: ColorKeyframeTrackSpec;
  bgGradient?: GradientKeyframeTrackSpec;
  borderGradient?: GradientKeyframeTrackSpec;
}

export interface AnimationSpec {
  /** Curve duration in ms (use this or spring, not both). */
  duration?: number;
  easing?: EasingSpec;
  /** Spring preset or configuration (smooth=400ms, snappy=260ms, morph=420ms, bouncy). */
  spring?: "smooth" | "snappy" | "morph" | "bouncy" | SpringOptionsSpec;
  delay?: number;
  nonMotion?: boolean;
  oklab?: boolean;
  colors?: boolean;
  opacity?: boolean;
  radius?: boolean;
  shadow?: boolean;
  pose?: boolean;
  position?: boolean;
  size?: boolean;
  width?: boolean;
  height?: boolean;
  clipInset?: boolean;
  /** Negative exitDuration leaves immediately; negative exitDelay skips delay. */
  exitDuration?: number;
  exitEasing?: EasingSpec;
  exitDelay?: number;
  afterExits?: boolean;
  flip?: boolean;
  fly?: boolean;
  scaleContent?: boolean;
}

// Events payload and CommonProps are generated from schema/native/*.json in
// src/events.generated.d.ts and src/props.generated.d.ts (re-exported above).

// ---------------------------------------------------------------------------
// Layout and virtualized/complex components

export interface BoxProps extends CommonProps {}
export interface ColumnProps extends CommonProps {}
export interface RowProps extends CommonProps {}
export interface ScrollbarStyleSpec {
  /** Track (hit area) width in DIPs; 0 uses thumbWidth + 6. */
  trackWidth?: number;
  /** Thumb width in DIPs; 0 uses the theme default (6). */
  thumbWidth?: number;
  /** Corner radius of the thumb in DIPs. */
  radius?: number;
  /** Square thumb corners (VS Code style). */
  square?: boolean;
  /** Leave no gap between thumb and track ends. */
  flush?: boolean;
  /** Shortest thumb length in DIPs; 0 uses 24. */
  minLength?: number;
  /** Colors: semantic token or #rrggbb/#rrggbbaa. */
  track?: ColorToken;
  thumb?: ColorToken;
  hover?: ColorToken;
  active?: ColorToken;
}

export interface ScrollViewProps extends CommonProps {
  /** Keep scroll bars visible at rest while content overflows (native KeepScrollbars). */
  keepScrollbars?: Reactive<boolean>;
  /** Show or hide scroll bars entirely (native Scrollbars; false hides all bars/flashes). */
  scrollbars?: Reactive<boolean>;
  /** Native scroll snapping ("mandatory"/"proximity"/"paged"); children mark points with snapAlign. */
  scrollSnap?: Reactive<"none" | "mandatory" | "proximity" | "paged">;
  /** Optional per-container scroll bar style override. */
  scrollbar?: ScrollbarStyleSpec | (() => ScrollbarStyleSpec);
  /** Inset the overlay scroll bars from the viewport edges (native ScrollbarInsets). */
  scrollbarInsets?: { top?: number; right?: number; bottom?: number; left?: number };
  /**
   * Generic edge fades. true or a number sets the depth (default 28 DIPs);
   * an object selects mode ("reachable" default or "always" static), size and
   * edges. Reactive values are supported. Implemented with native gradient
   * masks so it works over any background and honors reduced motion.
   */
  fadeEdges?: Reactive<ScrollFadeSpec>;
  /**
   * Keep the content end in view as content grows or the viewport shrinks
   * (native ui.Element.FollowEnd). Enabling is one-way while mounted.
   */
  followEnd?: Reactive<boolean>;
  /** Write-back signal receiving the scroll offset (native-driven, coalesced). */
  scrollOffset?: Signal<ScrollOffset>;
  /** Write-back signal receiving the viewport size (DIPs). */
  viewportSize?: Signal<ScrollSize>;
  /** Write-back signal receiving the content extent (DIPs). */
  contentSize?: Signal<ScrollSize>;
  /** Write-back signal receiving edge reachability (top/bottom/left/right/atStart/atEnd). */
  edges?: Signal<ScrollEdges>;
  /** Fired when the scroll offset changes (once initially, then coalesced per frame). */
  onScroll?: (event: ScrollMetricsEvent) => void;
  /** Fired when any metric (offset/viewport/content/edges/scrolling) changes. */
  onScrollMetrics?: (event: ScrollMetricsEvent) => void;
  /** Fired when edge reachability changes. */
  onEdgesChange?: (event: ScrollMetricsEvent) => void;
  /** Fired when the viewport size changes. */
  onViewportChange?: (event: ScrollMetricsEvent) => void;
  /** Fired when the content extent changes. */
  onContentChange?: (event: ScrollMetricsEvent) => void;
}

export type TrackSpec =
  | number
  | string
  | {
      fixed?: number;
      fr?: number;
      percent?: number;
      fit?: boolean;
      min?: number;
      max?: number;
      minContent?: boolean;
    };

export interface GridProps extends CommonProps {
  /** Tracks: number n (= n x 1fr), CSS-like string ("minmax(220px,1fr) auto"), array, or track objects. */
  columns?: Reactive<TrackSpec | TrackSpec[]>;
  rows?: Reactive<TrackSpec | TrackSpec[]>;
}

export interface SplitLimitsSpec {
  firstMin?: number;
  firstMax?: number;
  secondMin?: number;
  secondMax?: number;
}

export interface SplitGripSpec {
  /** Keep the centered pill handle visible at rest. */
  always?: boolean;
  dividerColor?: string;
  dividerHoverColor?: string;
  gripColor?: string;
  gripActiveColor?: string;
}

export interface SplitProps extends CommonProps {
  /** First pane width (or height when vertical); controlled value is updated via onChange. */
  size?: Reactive<number>;
  orientation?: "horizontal" | "vertical";
  percent?: boolean;
  /** Pane size limits forwarded to MyGo SplitElement.Limits. */
  limits?: SplitLimitsSpec;
  /** Hide the sized pane and divider while the trailing pane fills the room. */
  collapsed?: Reactive<boolean>;
  /** Gap between panes in DIPs (no divider line while positive). */
  gap?: number;
  /** Double-click reset size in DIPs. */
  reset?: number;
  /** Measure and size the trailing pane instead of the leading one. */
  second?: boolean;
  /** Accessible name for the divider handle (default "Divider"). */
  dividerLabel?: Reactive<string>;
  /** Optional painted pill grip overlay for the divider handle. */
  grip?: SplitGripSpec | (() => SplitGripSpec);
  onChange?: (event: EventPayload<number>) => void;
}

export interface TabsProps extends CommonProps {
  labels: Reactive<string[]>;
  selected?: Reactive<number>;
  onChange?: (event: EventPayload<number>) => void;
}

export interface TabsBaseProps extends CommonProps {
  selected?: Reactive<number>;
  onChange?: (event: EventPayload<number>) => void;
}

export interface SidebarItem {
  id: string;
  label?: string;
  icon?: string;
  badge?: string;
}

export interface SidebarSection {
  title?: string;
  open?: boolean;
  items?: SidebarItem[];
}

export interface SidebarProps extends CommonProps {
  /** Flat items (one section) or an array of sections. */
  items?: Reactive<SidebarItem[] | SidebarSection[]>;
  selected?: Reactive<string>;
  onChange?: (event: EventPayload<string>) => void;
}

export interface ListItem {
  key?: string | number;
  id?: string | number;
  text?: string;
  detail?: string;
}

export interface ListProps extends CommonProps {
  items: Reactive<ListItem[]>;
  selected?: Reactive<string>;
  rowHeight?: number;
  onChange?: (event: EventPayload<string>) => void;
  onActivate?: (event: EventPayload<string>) => void;
}

export interface TableColumnDef {
  title: string;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  align?: AlignValue;
  sortable?: boolean;
  fixed?: boolean;
  frozen?: boolean;
  rowHeader?: boolean;
}

export interface TableItem {
  key?: string | number;
  id?: string | number;
  cells: Array<string | number>;
}

export interface TableProps extends CommonProps {
  columns: TableColumnDef[];
  items: Reactive<TableItem[]>;
  selected?: Reactive<string>;
  onChange?: (event: EventPayload<string>) => void;
  onActivate?: (event: EventPayload<string>) => void;
}

export interface TreeItem {
  key?: string | number;
  id?: string | number;
  text?: string;
  children?: TreeItem[];
}

export interface TreeProps extends CommonProps {
  items: Reactive<TreeItem[]>;
  expanded?: string[];
  selected?: Reactive<string>;
  onChange?: (event: EventPayload<string>) => void;
  onActivate?: (event: EventPayload<string>) => void;
}

// ---------------------------------------------------------------------------
// Basic and form components

export interface TextProps extends CommonProps {
  text?: string | number | Signal<string | number> | (() => string | number);
}

/**
 * One inline run of a RichText paragraph. Style tokens apply per run over the
 * paragraph's block style; text wraps across lines as one paragraph.
 */
export interface RichTextRun {
  /** Run text (static per run; update the runs array reactively). */
  text?: string | number;
  /** Font weight token or numeric weight (1..1000). */
  fontWeight?: FontWeightValue;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  /** Inline code look: monospace, subtle surface background, padding, radius. */
  code?: boolean;
  /** Monospace font without the code background. */
  monospace?: boolean;
  fontFamily?: string;
  fontSize?: number;
  lineHeight?: number;
  letterSpacing?: number;
  /** Text color token or hex string (aliases: fg, textColor). */
  color?: ColorToken;
  fg?: ColorToken;
  textColor?: ColorToken;
  /** Inline background/highlight token or hex string (alias: bg). */
  background?: ColorToken;
  bg?: ColorToken;
  /** Inline background padding and corner radius. */
  px?: number;
  py?: number;
  p?: number;
  mx?: number;
  radius?: number;
  opacity?: number;
  /** Link target; the run becomes a keyboard-focusable link. */
  link?: string;
  /** Optional accessible description / hover tip for the link run. */
  tooltip?: string;
  /** Run click handler; makes the run interactive and keyboard-focusable. */
  onClick?: (event: RichTextRunEvent) => void;
  /** Stable key echoed in run events. */
  key?: string | number;
}

export interface RichTextRunEvent extends EventPayload {
  /** Zero-based index of the activated run. */
  index: number;
  text?: string;
  url?: string;
  link?: string;
  key?: string | number;
}

export interface RichTextProps extends CommonProps {
  /** Inline runs of the paragraph; a signal/function updates the paragraph reactively. */
  runs: Reactive<RichTextRun[]>;
  /** Called when a run with `link` is activated (click, Enter or Space). */
  onLink?: (event: RichTextRunEvent) => void;
  /** Called when any interactive run is activated, after onLink/run.onClick. */
  onRunClick?: (event: RichTextRunEvent) => void;
  children?: unknown;
}

export interface ButtonProps extends CommonProps {
  text?: string | number | Signal<string | number> | (() => string | number);
  onClick?: (event: EventPayload) => void;
}

export interface ButtonBaseProps extends CommonProps {
  onClick?: (event: EventPayload) => void;
}

export interface InputProps extends CommonProps {
  value?: string | Signal<string> | (() => string);
  placeholder?: Reactive<string>;
  /** Mask the text as bullets (native TextInput.Password). */
  password?: Reactive<boolean>;
  /** Multi-line text area instead of a single-line input. */
  multiline?: Reactive<boolean>;
  /** Search-field a11y hint (native TextInput.Search). */
  search?: Reactive<boolean>;
  /** Maximum number of characters. */
  maxLength?: Reactive<number>;
  /** Read-only editor (text visible, not editable). */
  readOnly?: Reactive<boolean>;
  /** Fixed visible line count for multiline inputs (or the minimum lines when maxRows is set). */
  rows?: Reactive<number>;
  /**
   * Auto-growing multiline cap: with maxRows set, the text area grows with its
   * wrapped content from rows lines (default 3 if omitted) up to maxRows lines
   * and then scrolls (MyGo TextArea.Lines(min, max)). Omit for fixed rows.
   */
  maxRows?: Reactive<number>;
  onChange?: (event: EventPayload & { value?: string }) => void;
  onSubmit?: (event: EventPayload & { value?: string }) => void;
}

export interface OneTimeCodeInputProps extends CommonProps {
  /** Controlled code value. */
  value?: string | Signal<string> | (() => string);
  /** Number of code boxes (default 6). Ignored when groups is set. */
  length?: Reactive<number>;
  /** Box group sizes, e.g. [3, 3] for "123-456"; takes precedence over length. */
  groups?: Reactive<number[]>;
  /** Accept ASCII letters as well as digits (native Alphanumeric). */
  alphanumeric?: Reactive<boolean>;
  /**
   * Native character validation mode (default "numeric"). "alpha" accepts ASCII
   * letters, "alphanumeric" accepts ASCII letters and digits, "none" accepts any
   * non-space character; full-width ASCII is normalized by MyGo.
   */
  validation?: Reactive<"numeric" | "alpha" | "alphanumeric" | "none">;
  /**
   * Explicit accepted-character set (overrides validation/alphanumeric). The
   * adapter maps it to ui.OneTimeCodeElement.Accept.
   */
  accept?: Reactive<string>;
  /** Mask typed characters as password dots (native Masked). */
  masked?: Reactive<boolean>;
  onChange?: (event: EventPayload<string> & { nativeSeq?: number }) => void;
  /** Runs when user typing or paste fills the code (native OnComplete). */
  onComplete?: (event: EventPayload<string>) => void;
  /** Runs when Enter is pressed in the field (native OnSubmit). */
  onSubmit?: (event: EventPayload<string>) => void;
}

export interface SelectProps extends CommonProps {
  options: Reactive<string[]>;
  value?: Reactive<string>;
  onChange?: (event: EventPayload<string>) => void;
}

export interface ComboboxBaseProps extends CommonProps {
  options: Reactive<string[]>;
  value?: Reactive<string>;
  placeholder?: Reactive<string>;
  onChange?: (event: EventPayload<string>) => void;
}

export interface ToggleProps extends CommonProps {
  checked?: Reactive<boolean>;
  /** Alias for checked. */
  value?: Reactive<boolean>;
  onChange?: (event: EventPayload<boolean>) => void;
}

export interface CheckboxProps extends ToggleProps {}
export interface SwitchProps extends ToggleProps {}

export interface CheckboxBaseProps extends ToggleProps { children?: unknown; }
export interface SwitchBaseProps extends ToggleProps { children?: unknown; }
export interface ToggleBaseProps extends ToggleProps { children?: unknown; }

export interface RadioGroupProps extends CommonProps {
  /** Currently selected radio key. */
  value?: Reactive<string>;
  onChange?: (event: EventPayload<string>) => void;
  children?: unknown;
}

export interface RadioBaseProps extends CommonProps {
  /** Key chosen into the enclosing RadioGroup value. */
  value: string;
  children?: unknown;
}

import type { SliderAppearance, SliderInterval } from "./src/components/controls";
export type { SliderAppearance, SliderInterval };

export interface SliderProps extends CommonProps {
  value?: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  step?: Reactive<number>;
  orientation?: "horizontal" | "vertical";
  /** Customize the native track and thumb. The track axis is inset by half the thumb size. */
  sliderAppearance?: Reactive<SliderAppearance | undefined>;
  onChange?: (event: EventPayload<number>) => void;
}

/** Horizontal interval slider with two separately focusable thumbs. */
export interface RangeSliderProps extends CommonProps {
  value?: Reactive<SliderInterval>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  step?: Reactive<number>;
  sliderAppearance?: Reactive<SliderAppearance | undefined>;
  onChange?: (event: EventPayload<SliderInterval>) => void;
}

// CommonProps.role accepts any MyGo AccessRole name, including "image",
// "treegrid", "none", "scroll", "deletion", "insertion" and "popupbutton".

export interface IconProps extends CommonProps {
  /** SVG markup; parsed with ui.ParseSVG. */
  svg?: Reactive<string>;
}

export interface ImageProps extends CommonProps {
  /** Data URL (image/png, image/jpeg, image/gif, image/svg+xml) or raw SVG markup. */
  src?: Reactive<string>;
  fit?: "contain" | "cover" | "fill" | "scale-down" | "natural";
}

/** Graphics escape hatch: SVG markup rendered natively (ui.ParseSVG + ui.Image). */
export interface SvgProps extends CommonProps {
  /** SVG markup (alias: content / src). */
  svg?: Reactive<string>;
  content?: Reactive<string>;
  src?: Reactive<string>;
  fit?: "contain" | "cover" | "fill" | "scale-down" | "natural";
}

export type CanvasColor = ColorToken | string;

/** Compact Canvas drawing instruction; all coordinates/sizes are in canvas pixels. */
/** A run of a direct Canvas glyph line: text, color, weight (default 400), italic. */
export type CanvasGlyphRun = [
  text: string,
  color: CanvasColor,
  weight?: number,
  italic?: boolean
];

/** A virtual accessibility child of a Canvas element (bounds relative to it). */
export type CanvasAccessNode = [
  role: string,
  label: string,
  description: string,
  x: number,
  y: number,
  w: number,
  h: number,
  key: number
];

export type CanvasCommand =
  | ["rect" | "fill", number, number, number, number, CanvasColor, number?]
  | ["line", number, number, number, number, number, CanvasColor]
  | ["circle", number, number, number, CanvasColor]
  | ["stroke", string, number, CanvasColor]
  | ["fillPath", string, CanvasColor]
  | ["text", string, number, number, CanvasColor, number?]
  | ["glyphline", number, number, string, number, CanvasColor, CanvasGlyphRun[]]
  | ["access", CanvasAccessNode[]]
  | ["clip", number, number, number, number, number, CanvasCommand[]];

/**
 * Offscreen cached bitmap drawn by compact commands. width/height are canvas
 * pixel dimensions (1..2048, area <= 4M pixels); style w/h sizes the element.
 * The offscreen ui.Canvas is redrawn only when commands or size change.
 */
export interface CanvasProps extends CommonProps {
  commands?: Reactive<CanvasCommand[]>;
  width?: Reactive<number>;
  height?: Reactive<number>;
}

export type ShaderPreset = "shimmer" | "wave" | "meshGradient" | "blur";

/** Whitelisted ShaderBox uniforms; colors accept semantic tokens or hex. */
export interface ShaderUniforms {
  speed?: number;
  amplitude?: number;
  frequency?: number;
  blur?: number;
  colorA?: CanvasColor;
  colorB?: CanvasColor;
  colorC?: CanvasColor;
  tint?: CanvasColor;
  highlight?: CanvasColor;
}

/**
 * Controlled shader surface. Only whitelisted presets + uniforms are allowed
 * by default; Go injects Time and requests frames (capped fps). Custom Kage
 * `shader` source requires EngineOptions.TrustCustomShaders on the host.
 */
export interface ShaderBoxProps extends CommonProps {
  preset?: ShaderPreset;
  /** Custom Kage source; host must enable TrustCustomShaders explicitly. */
  shader?: string;
  uniforms?: Reactive<ShaderUniforms>;
  /** Frame pacing cap (1..60, default 60). */
  fps?: number;
  /** Corner radius passed to the shader (0..256). */
  radius?: number;
}

// ---------------------------------------------------------------------------
// Declarative vector drawing (native MyGo Painter; no JS paint callback)

/** Color accepted by drawing paints: semantic token, light/dark pair, or hex. */
export type DrawColor = CanvasColor;

/** One color stop of a linear/radial gradient; `at` is 0..1 along the gradient. */
export interface DrawGradientStop {
  at: number;
  color: DrawColor;
}

/**
 * Linear gradient across the shape's bounds. Angles are degrees clockwise from
 * upwards (0 = bottom-to-top, 90 = left-to-right, 180 = top-to-bottom).
 * `from`/`to` are used when `stops` is omitted; `start`/`end` place them 0..1.
 */
export interface DrawLinearGradient {
  type: "linear";
  from?: DrawColor;
  to?: DrawColor;
  /** Direction in degrees clockwise from upwards (default 180). */
  angle?: number;
  start?: number;
  end?: number;
  oklab?: boolean;
  stops?: DrawGradientStop[];
}

/**
 * Radial gradient from a normalized center. `radius` is in DIPs; 0 reaches the
 * farthest corner. `stops` (or `from`/`to`) list colors from center outward.
 */
export interface DrawRadialGradient {
  type: "radial";
  /** Center X as a fraction of the shape bounds width (default 0.5). */
  centerX?: number;
  /** Center Y as a fraction of the shape bounds height (default 0.5). */
  centerY?: number;
  radius?: number;
  from?: DrawColor;
  to?: DrawColor;
  oklab?: boolean;
  stops?: DrawGradientStop[];
}

/** Checkerboard fill pattern clipped to the shape; `cell` is in DIPs. */
export interface DrawCheckerPattern {
  type: "checker";
  /** Cell size in DIPs (default 8). */
  cell?: number;
  /** Base color (default #ffffff). */
  colorA?: DrawColor;
  /** Alternate cell color (default #d0d0d0). */
  colorB?: DrawColor;
}

export type DrawGradient = DrawLinearGradient | DrawRadialGradient;
export type DrawPattern = DrawCheckerPattern;
export type DrawPaint = DrawColor | DrawGradient | DrawPattern;

/** Drop shadow (or inset shadow) in DIPs; only rect/circle/ellipse cast one. */
export interface DrawShadow {
  x?: number;
  y?: number;
  /** Blur radius in DIPs (default 0). */
  blur?: number;
  /** Spread in DIPs (default 0). */
  spread?: number;
  color: DrawColor;
  inset?: boolean;
}

/** Clip rectangle normalized to the draw bounds; `radius` is in DIPs. */
export interface DrawClipRect {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  radius?: number;
}

/** Normalized sub-rectangle of the node box used as the draw bounds. */
export interface DrawBounds {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
}

/** Inset in DIPs shrinking the draw bounds (all sides or per side). */
export type DrawInset =
  | number
  | { top?: number; right?: number; bottom?: number; left?: number };

/**
 * Normalized path command. Coordinates are fractions of the draw bounds:
 * absolute commands use 0..1 positions; relative commands use 0..1 deltas.
 * Supported: M/m, L/l, H/h, V/v, Q/q, C/c, S/s, T/t, Z/z.
 */
export type DrawPathCommand =
  | ["M" | "m" | "L" | "l" | "T" | "t", number, number]
  | ["H" | "h" | "V" | "v", number]
  | ["Q" | "q" | "S" | "s", number, number, number, number]
  | ["C" | "c", number, number, number, number, number, number]
  | ["Z" | "z"];

export interface DrawShapeBase {
  fill?: DrawPaint | null;
  stroke?: DrawPaint | null;
  /** Stroke width in DIPs (default 1 when stroke is set). */
  strokeWidth?: number;
  lineCap?: "round" | "butt" | "square";
  lineJoin?: "round" | "miter" | "bevel";
  miterLimit?: number;
  /** Dash lengths and offset in DIPs. */
  dash?: number[];
  dashOffset?: number;
  fillRule?: "nonzero" | "evenodd";
  /** Visible fraction [from, to] of the path length, both 0..1. */
  trim?: [number, number];
  shadow?: DrawShadow | DrawShadow[];
  clip?: DrawClipRect;
  /** Layer opacity 0..1 multiplied into fills, strokes and shadows. */
  opacity?: number;
}

/** Rect/rounded-rect; x/y/w/h are fractions of the draw bounds, radius in DIPs. */
export interface DrawRectShape extends DrawShapeBase {
  shape: "rect";
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  /** Uniform corner radius in DIPs. */
  radius?: number;
  /** Per-corner radii [topLeft, topRight, bottomRight, bottomLeft] in DIPs. */
  radii?: [number, number, number, number];
}

/** Circle; center is normalized, r is a fraction of min(width, height). */
export interface DrawCircleShape extends DrawShapeBase {
  shape: "circle";
  cx?: number;
  cy?: number;
  r?: number;
}

/** Ellipse; center is normalized, rx/ry are fractions of width/height. */
export interface DrawEllipseShape extends DrawShapeBase {
  shape: "ellipse";
  cx?: number;
  cy?: number;
  rx?: number;
  ry?: number;
}

/** Line between two normalized points; stroke-only. */
export interface DrawLineShape extends DrawShapeBase {
  shape: "line";
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
}

/** Polyline through normalized points; optional closed subpath. */
export interface DrawPolylineShape extends DrawShapeBase {
  shape: "polyline";
  points: Array<[number, number]>;
  closed?: boolean;
}

/**
 * Circular arc around a normalized center; r is a fraction of min(width,height)
 * and angles are degrees clockwise from upwards (0 = up, 90 = right).
 */
export interface DrawArcShape extends DrawShapeBase {
  shape: "arc";
  cx?: number;
  cy?: number;
  r?: number;
  startAngle?: number;
  endAngle?: number;
}

/**
 * Annular ring/sector; r and thickness are fractions of min(width,height).
 * Angles are degrees clockwise from upwards; 0..360 is a full ring.
 */
export interface DrawRingShape extends DrawShapeBase {
  shape: "ring";
  cx?: number;
  cy?: number;
  r?: number;
  thickness?: number;
  startAngle?: number;
  endAngle?: number;
}

/** Normalized vector path from command tuples or SVG path data (`d`). */
export interface DrawPathShape extends DrawShapeBase {
  shape: "path";
  commands?: DrawPathCommand[];
  /** SVG path data in normalized coordinates (same command subset). */
  d?: string;
}

export type DrawLayer =
  | DrawRectShape
  | DrawCircleShape
  | DrawEllipseShape
  | DrawLineShape
  | DrawPolylineShape
  | DrawArcShape
  | DrawRingShape
  | DrawPathShape;

/**
 * Declarative vector layer list painted natively by MyGo's Painter. Geometry is
 * normalized to the node size; paint/effect lengths are in DIPs. Layers are
 * cached as a compiled display list and redrawn only when props change.
 * Optional `motion` animates numeric and color leaves natively via ui.Animated
 * / ui.AnimatedColor (no JS per-frame callback); structural layer changes jump.
 */
export interface DrawProps extends CommonProps {
  layers?: Reactive<DrawLayer[]>;
  /** Normalized sub-rectangle of the node box used as the drawing area. */
  bounds?: Reactive<DrawBounds>;
  /** Inset in DIPs shrinking the drawing area. */
  inset?: Reactive<DrawInset>;
  /** Clip all layers to the drawing area; object sets the corner radius in DIPs. */
  clip?: Reactive<boolean | { radius?: number }>;
  /** Native transition for numeric/color leaves when layers change. */
  motion?: AnimationSpec;
  /** Paint after children instead of under them (DrawOver sets this true). */
  over?: boolean;
}

export function Draw(props?: DrawProps): unknown;
export function DrawOver(props?: DrawProps): unknown;

export interface BadgeProps extends CommonProps {
  text?: string | number | Signal<string | number> | (() => string | number);
}

/** Native indeterminate progress indicator (MyGo ui.Spinner); continuous rotation lives in Go. */
export interface SpinnerProps extends CommonProps {}

export interface DividerProps extends CommonProps {}

export interface ProgressProps extends CommonProps {
  /** 0..1 fraction; negative shows indeterminate activity. */
  value?: Reactive<number>;
  onChange?: (event: EventPayload<number>) => void;
}

// ---------------------------------------------------------------------------
// Overlays and feedback

export interface OverlayOpenProps extends CommonProps {
  open?: Reactive<boolean>;
  onChange?: (event: EventPayload<boolean>) => void;
}

export type OverlayPlacement = "top" | "bottom" | "left" | "right";
export type OverlayAlign = "start" | "center" | "end";
export type OverlayTriggerMode = "click" | "hover" | "manual";

/** Generic enter/exit motion for an overlay panel (milliseconds). */
export interface OverlayMotionSpec {
  /** Enter transition duration in ms (use this or spring, not both). */
  duration?: number;
  easing?: EasingSpec;
  /** Enter spring preset or physical/duration spring options. */
  spring?: "smooth" | "snappy" | "morph" | "bouncy" | SpringOptionsSpec;
  delay?: number;
  exitDuration?: number;
  exitEasing?: EasingSpec;
  exitDelay?: number;
  /** Enter pose values (defaults: scale 0.96, y 4, opacity 0). */
  scale?: number;
  y?: number;
  x?: number;
  opacity?: number;
  /** Exit pose values (defaults: scale 0.98, y 2, opacity 0). */
  exitScale?: number;
  exitY?: number;
  exitX?: number;
  exitOpacity?: number;
  /** Mirror the enter/exit Y/X pose when the native layer flips (default true). */
  flip?: boolean;
}

/** Optional arrow drawn on the panel edge facing the anchor. */
export interface OverlayArrowSpec {
  /** Half-size of the arrow base in DIPs (default 6). */
  size?: number;
  /** Color token or hex string (default surface). */
  color?: string;
  /** Additional outward offset in DIPs (default 0). */
  offset?: number;
}

/** Imperative handle attached with `<Overlay ref={...} />`. */
export interface OverlayHandle extends NodeHandle {
  open(): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
}

/** Shared placement, dismissal, focus, backdrop and motion options. */
export interface OverlayBehaviorProps extends OverlayOpenProps {
  placement?: OverlayPlacement;
  align?: OverlayAlign;
  /** Gap between anchor and panel in DIPs (default 4). */
  offset?: number;
  /** Minimum distance kept from the window edges (default 4; negative = none). */
  edgeMargin?: number;
  /** Match the panel width to the anchor width. */
  matchWidth?: Reactive<boolean>;
  /** Take the outside press that dismisses the overlay (native layer swallow). */
  swallowOutside?: boolean;
  /** Draw an arrow on the edge facing the anchor. */
  arrow?: boolean | OverlayArrowSpec;
  /** How the trigger opens the overlay (default "click"). */
  triggerMode?: OverlayTriggerMode;
  /** Hover-open delay in ms for triggerMode="hover" (default 0). */
  hoverDelay?: number;
  /** Hover-close delay in ms for triggerMode="hover" (default 100). */
  leaveDelay?: number;
  /** Keep open while the pointer bridges trigger and panel (grace area). */
  safeHoverArea?: boolean | number;
  /** Dismiss when a wheel/touchpad scroll crosses the trigger or panel. */
  closeOnScroll?: boolean;
  /** Dismiss when the window is resized. */
  closeOnResize?: boolean;
  /** Modal layer mode: backdrop, focus trap and native focus restore. */
  modal?: boolean;
  /** Alias of modal focus trapping (uses the modal dialog layer). */
  focusTrap?: boolean;
  /** Focus the panel when a non-modal overlay opens (default false). */
  autoFocus?: boolean;
  /** Optional scrim behind the overlay; true uses a generic dim color. */
  backdrop?: boolean | string;
  /** Style spec for the scrim/backdrop (implies a scrim when present). */
  backdropStyle?: StyleSpec | (() => StyleSpec);
  /** Enter/exit transitions for the panel. */
  motion?: OverlayMotionSpec;
}

/** Window-level portal layer with optional modal focus scope. */
export interface PortalProps extends Omit<CommonProps, "ref"> {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onChange?: (event: EventPayload<boolean>) => void;
  onOpenChange?: (open: boolean) => void;
  /** Modal layer: focus trap, focus restore, inert background/AT. */
  modal?: Reactive<boolean>;
  /** Alias of modal focus trapping. */
  focusTrap?: Reactive<boolean>;
  /** Focus the panel on open (default false; modal layers focus automatically). */
  autoFocus?: Reactive<boolean>;
  /** Scrim behind the portal content; true uses a generic dim color. */
  backdrop?: boolean | ColorToken;
  /** Style spec for the scrim (implies a scrim when present). */
  backdropStyle?: StyleSpec | (() => StyleSpec);
  /** Dismiss on Escape (default true). */
  dismissOnEscape?: Reactive<boolean>;
  /** Dismiss on outside press (default true for modal, false otherwise). */
  dismissOnOutside?: Reactive<boolean>;
  /** Imperative handle: NodeHandle plus open/close/toggle/isOpen. */
  ref?: Ref<OverlayHandle> | Ref;
  children?: unknown;
}

export function Portal(props?: PortalProps): unknown;

/**
 * Generic animated presence container. While `open` is true children mount and
 * fade in; when false they stay mounted, painted and accessible through the
 * native opacity exit until motion settles, then unmount. Uses native
 * animation only (no JS timers or frame callbacks).
 */
export interface PresenceProps extends Omit<CommonProps, "ref"> {
  open?: Reactive<boolean>;
  /** AnimationSpec object (duration/easing or spring) for enter/exit opacity. */
  motion?: AnimationSpec;
  children?: unknown;
}
export function Presence(props?: PresenceProps): unknown;

export interface PopoverProps extends OverlayBehaviorProps {
  /** Anchor button text (alias: label) or a node reference to anchor on. */
  anchor?: Reactive<string> | NodeReference;
  /** Style spec for the anchor button itself. */
  anchorStyle?: StyleSpec | (() => StyleSpec);
}

export interface PopoverBaseProps extends PopoverProps {}

/**
 * Generic overlay/popup: arbitrary anchor (trigger slot or any node/ref) with
 * measured placement, optional scrim/arrow/motion, dismissal and focus return.
 */
export interface OverlayProps extends Omit<OverlayBehaviorProps, "ref"> {
  /**
   * Anchor node: NodeHandle, RefObject, node id, anchor label string, or a
   * JSX element (treated as the trigger slot).
   */
  anchor?: NodeReference | string | object | null;
  /** Trigger JSX slot; renders as the anchor and toggles the overlay. */
  trigger?: unknown;
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean;
  /** Convenience boolean change callback (in addition to onChange event). */
  onOpenChange?: (open: boolean) => void;
  /**
   * Dismiss a modal overlay on outside presses (default true). When false the
   * backdrop absorbs outside presses without dismissing the layer.
   */
  dismissOnOutside?: boolean;
  /** Imperative handle: NodeHandle plus open/close/toggle/isOpen. */
  ref?: Ref<OverlayHandle> | Ref;
  children?: unknown;
}

export interface DialogProps extends OverlayOpenProps {}

export interface DialogBaseProps extends OverlayBehaviorProps {
  /** Style for the dismissing backdrop (defaults to plain centered backdrop). */
  backdropStyle?: StyleSpec | (() => StyleSpec);
}

export interface MenuItemDef {
  label: string;
  value?: string;
  separator?: boolean;
  disabled?: boolean;
  checked?: boolean;
  danger?: boolean;
}

export interface MenuProps extends OverlayOpenProps {
  label?: Reactive<string>;
  anchor?: Reactive<string>;
  items: Reactive<MenuItemDef[]>;
  onSelect?: (event: EventPayload<string>) => void;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
}

export interface ToastProps extends CommonProps {
  id?: string;
  title?: string;
  message?: string;
  description?: string;
  type?: string;
  /** Milliseconds; negative keeps it until closed; omitted uses MyGo's default. */
  timeout?: number;
  onClose?: (event: EventPayload) => void;
}

export interface ShortcutProps extends CommonProps {
  /** Key name ("k", "escape", "f5", ...); "key" is reserved by JSX, so use keyName or hotkey. */
  keyName?: string;
  /** Combo such as "ctrl+k" or "shift+f1". */
  hotkey?: string;
  mods?: string[] | string;
  /** Explicit key name (for non-JSX hand-written descriptors). */
  key?: string;
  onTrigger?: (event: EventPayload) => void;
}

export interface ThemeProviderProps extends CommonProps {
  theme?: Reactive<"light" | "dark" | "inherit">;
  /** Semantic token or hex color override (uses ui.Theme.WithAccent). */
  accent?: Reactive<string>;
  /** Spacing override attached via ui.NewThemeKey/ThemeKey.With and Theme.Spacing. */
  spacing?: Reactive<number>;
  /**
   * Semantic palette override for native controls (hex/token colors for
   * background, surface, border, text, focus, danger..., plus numeric
   * focusRingWidth, focusRingOffset, radius, fontSize).
   */
  palette?: Reactive<Record<string, string | number>>;
  /**
   * Custom semantic tokens available to descendants via useTokens() /
   * useTheme().token(name) (and attached to the native theme extension).
   */
  tokens?: Reactive<Record<string, unknown>>;
  /** Alias/additional token map merged after `tokens` (later entries win). */
  extendPalette?: Reactive<Record<string, unknown>>;
  /** Window motion mode ("system" follows the desktop, "reduced"/"full" override). */
  motion?: Reactive<"system" | "reduced" | "full">;
  /** Convenience boolean mapping true -> reduced, false -> full motion. */
  reduceMotion?: Reactive<boolean>;
  /**
   * Apply this theme to the window itself (MyGo Context.SetTheme) instead of a
   * scoped subtree. Used by root providers; nested scopes stay scoped.
   */
  windowTheme?: boolean;
}

// ---------------------------------------------------------------------------
// Control flow

export interface ShowProps {
  when: boolean | (() => boolean) | Signal<boolean>;
  fallback?: unknown;
  otherwise?: unknown;
  children?: unknown;
}

export interface ForProps<T> {
  each: T[] | Signal<T[]> | (() => T[]);
  key?: (item: T, index: number) => string | number;
  children: (item: T, index: number) => unknown;
  render?: (item: T, index: number) => unknown;
}

export interface DynamicProps {
  component: ((props?: any) => unknown) | unknown;
  props?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Component constructors

export function Box(props?: BoxProps): unknown;
export function Column(props?: ColumnProps): unknown;
export function Row(props?: RowProps): unknown;
/** Hidden-titlebar drag row that clears the native window controls. */
export function TitleBar(props?: RowProps): unknown;
export function ScrollView(props?: ScrollViewProps): unknown;
export function Grid(props?: GridProps): unknown;
export function Split(props?: SplitProps): unknown;
export function Tabs(props?: TabsProps): unknown;
export function TabsBase(props?: TabsBaseProps): unknown;
export function Sidebar(props?: SidebarProps): unknown;
export function List(props?: ListProps): unknown;
export function Table(props?: TableProps): unknown;
export function Tree(props?: TreeProps): unknown;

export function Text(props?: TextProps): unknown;
/** Paragraph of inline styled runs mapped to MyGo ui.RichText. */
export function RichText(props?: RichTextProps): unknown;
export function Button(props?: ButtonProps): unknown;
export function ButtonBase(props?: ButtonBaseProps): unknown;
export function Input(props?: InputProps): unknown;
/** One-time-code input mapped to native MyGo ui.OneTimeCodeInput. */
export function OneTimeCodeInput(props?: OneTimeCodeInputProps): unknown;
export function Select(props?: SelectProps): unknown;
export function ComboboxBase(props?: ComboboxBaseProps): unknown;
export function Toggle(props?: ToggleProps): unknown;
export function Checkbox(props?: CheckboxProps): unknown;
export function Switch(props?: SwitchProps): unknown;
export function CheckboxBase(props?: CheckboxBaseProps): unknown;
export function SwitchBase(props?: SwitchBaseProps): unknown;
export function ToggleBase(props?: ToggleBaseProps): unknown;
export function RadioGroup(props?: RadioGroupProps): unknown;
export function RadioBase(props?: RadioBaseProps): unknown;
export function Slider(props?: SliderProps): unknown;
export function RangeSlider(props?: RangeSliderProps): unknown;
export function Icon(props?: IconProps): unknown;
export function Image(props?: ImageProps): unknown;
export function Svg(props?: SvgProps): unknown;
export function Canvas(props?: CanvasProps): unknown;
export function ShaderBox(props?: ShaderBoxProps): unknown;
export function Badge(props?: BadgeProps): unknown;
export function Spinner(props?: SpinnerProps): unknown;
export function Divider(props?: DividerProps): unknown;
export function Progress(props?: ProgressProps): unknown;

export function Popover(props?: PopoverProps): unknown;
export function PopoverBase(props?: PopoverBaseProps): unknown;
export function Overlay(props?: OverlayProps): unknown;
/** Alias of Overlay (generic popup host). */
export function Popup(props?: OverlayProps): unknown;
export function Dialog(props?: DialogProps): unknown;
export function DialogBase(props?: DialogBaseProps): unknown;
export function Menu(props?: MenuProps): unknown;
export function Toast(props?: ToastProps): unknown;
export function Shortcut(props?: ShortcutProps): unknown;
export function ThemeProvider(props?: ThemeProviderProps): unknown;
/** Subtree-scoped alias of ThemeProvider (same props; nested scopes inherit). */
export function ThemeScope(props?: ThemeProviderProps): unknown;

export function Show(props: ShowProps): unknown;
export function For<T>(props: ForProps<T>): unknown;
export function Dynamic(props: DynamicProps): unknown;
export function FragmentComponent(props?: { children?: unknown }): unknown;

/**
 * widget returns a TSX component for a custom widget registered on the Go
 * Engine via RegisterWidget(name). Example:
 *
 *   const StreamProbe = widget("StreamProbe");
 *   <StreamProbe streamId={1} label={...} onPing={...} />
 *
 * Host module specifiers (for example `dsh:files` or `chat:host`) are left
 * external by the CLI/compiler and resolved at Load time from
 * Engine.RegisterModule; declare them with TypeScript `declare module`:
 *
 *   declare module "host:add" {
 *     export function add(a: number, b: number): number;
 *   }
 */
export function widget(type: string): (props?: any) => unknown;

// JSX runtime support functions.
export function jsx(type: unknown, props: any, key?: any): unknown;
export const jsxs: typeof jsx;
export const jsxDEV: typeof jsx;

// Protocol diagnostic metadata export (pre-execution validation uses the CLI
// static header magic comment instead).
export const __mygo_tsx_meta__: {
  protocolVersion: number;
  minEngineVersion: string;
};

// Host module contract: exported functions receive JSON-compatible values and
// return JSON-compatible values (or throw/return an error, which surfaces as a
// structured RuntimeError/BridgeError).
export type HostValue = string | number | boolean | null | undefined | HostValue[] | { [key: string]: HostValue };
export type HostFunc = (...args: HostValue[]) => HostValue | void;

// CLI wrapper / runtime hooks.
export function __mountComponent(app: (props?: any) => unknown, props?: Record<string, unknown>): number;
export function __dispatchEvent(cbId: number, payloadJson: string): void;
// Test helper: run pending reactive flush synchronously (core unit tests stub bridge).
export function __flushForTests(): void;
