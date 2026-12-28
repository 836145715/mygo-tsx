// Type declarations for @mygo-tsx/core (Phase 2 complete contract).
//
// Components are descriptors executed once on mount; props may be plain values
// or getters `() => T` (or Signal<T>, converted to a getter automatically)
// for fine-grained updates. See docs/AI_COMPONENT_SPEC.md for the concise
// component/token contract and docs/02-architecture.md for the runtime model.

export const Fragment: unique symbol;

export interface Signal<T> {
  get(): T;
  peek(): T;
  set(v: T): void;
  update(fn: (v: T) => T): void;
}

export function signal<T>(initial: T, opts?: { equals?: (a: T, b: T) => boolean }): Signal<T>;
export function memo<T>(fn: () => T): () => T;
export function effect(fn: () => void): void;
export function batch<T>(fn: () => T): T;
export function onCleanup(fn: () => void): void;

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

export interface StyleSpec {
  w?: number | (() => number);
  h?: number | (() => number);
  minW?: number | (() => number);
  minH?: number | (() => number);
  maxW?: number | (() => number);
  maxH?: number | (() => number);
  gap?: number | (() => number);
  gapX?: number | (() => number);
  gapY?: number | (() => number);
  grow?: number | (() => number);
  shrink?: number | (() => number);
  p?: number | (() => number);
  px?: number | (() => number);
  py?: number | (() => number);
  pt?: number | (() => number);
  pr?: number | (() => number);
  pb?: number | (() => number);
  pl?: number | (() => number);
  radius?: number | (() => number);
  opacity?: number | (() => number);
  fontSize?: number | (() => number);
  borderWidth?: number | (() => number);
  bg?: ColorToken;
  fg?: ColorToken;
  color?: ColorToken;
  textColor?: ColorToken;
  borderColor?: ColorToken;
  direction?: "horizontal" | "vertical" | "row" | "column";
  align?: AlignValue;
  justify?: AlignValue;
  hover?: ConstantStyleSpec;
  pressed?: ConstantStyleSpec;
  focused?: ConstantStyleSpec;
  disabled?: ConstantStyleSpec;
}

export interface ConstantStyleSpec {
  bg?: ColorToken;
  fg?: ColorToken;
  color?: ColorToken;
  borderColor?: ColorToken;
  borderWidth?: number;
  opacity?: number;
  radius?: number;
}

// ---------------------------------------------------------------------------
// Events

export interface EventPayload<T = any> {
  type: string;
  target: number;
  value?: T;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Common props

export interface CommonProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}

// ---------------------------------------------------------------------------
// Layout and virtualized/complex components

export interface BoxProps extends CommonProps {}
export interface ColumnProps extends CommonProps {}
export interface RowProps extends CommonProps {}
export interface ScrollViewProps extends CommonProps {}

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

export interface SplitProps extends CommonProps {
  /** First pane width (or height when vertical); controlled value is updated via onChange. */
  size?: Reactive<number>;
  orientation?: "horizontal" | "vertical";
  percent?: boolean;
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
  text?: string | number | (() => string | number);
}

export interface ButtonProps extends CommonProps {
  text?: string | number | (() => string | number);
  onClick?: (event: EventPayload) => void;
}

export interface ButtonBaseProps extends CommonProps {
  onClick?: (event: EventPayload) => void;
}

export interface InputProps extends CommonProps {
  value?: string | Signal<string> | (() => string);
  placeholder?: Reactive<string>;
  onChange?: (event: EventPayload & { value?: string }) => void;
  onSubmit?: (event: EventPayload & { value?: string }) => void;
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

export interface IconProps extends CommonProps {
  /** SVG markup; parsed with ui.ParseSVG. */
  svg?: Reactive<string>;
}

export interface ImageProps extends CommonProps {
  /** Data URL (image/png, image/jpeg, image/gif, image/svg+xml) or raw SVG markup. */
  src?: Reactive<string>;
  fit?: "contain" | "cover" | "fill" | "scale-down" | "natural";
}

export interface BadgeProps extends CommonProps {
  text?: string | number | (() => string | number);
}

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

export interface PopoverProps extends OverlayOpenProps {
  /** Anchor button text (alias: label). */
  anchor?: string;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
}

export interface PopoverBaseProps extends PopoverProps {}

export interface DialogProps extends OverlayOpenProps {}

export interface DialogBaseProps extends OverlayOpenProps {}

export interface MenuItemDef {
  label: string;
  value?: string;
  separator?: boolean;
  disabled?: boolean;
  checked?: boolean;
  danger?: boolean;
}

export interface MenuProps extends OverlayOpenProps {
  label?: string;
  anchor?: string;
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
export function Button(props?: ButtonProps): unknown;
export function ButtonBase(props?: ButtonBaseProps): unknown;
export function Input(props?: InputProps): unknown;
export function Select(props?: SelectProps): unknown;
export function ComboboxBase(props?: ComboboxBaseProps): unknown;
export function Toggle(props?: ToggleProps): unknown;
export function Checkbox(props?: CheckboxProps): unknown;
export function Switch(props?: SwitchProps): unknown;
export function Icon(props?: IconProps): unknown;
export function Image(props?: ImageProps): unknown;
export function Badge(props?: BadgeProps): unknown;
export function Divider(props?: DividerProps): unknown;
export function Progress(props?: ProgressProps): unknown;

export function Popover(props?: PopoverProps): unknown;
export function PopoverBase(props?: PopoverBaseProps): unknown;
export function Dialog(props?: DialogProps): unknown;
export function DialogBase(props?: DialogBaseProps): unknown;
export function Menu(props?: MenuProps): unknown;
export function Toast(props?: ToastProps): unknown;
export function Shortcut(props?: ShortcutProps): unknown;
export function ThemeProvider(props?: ThemeProviderProps): unknown;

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
