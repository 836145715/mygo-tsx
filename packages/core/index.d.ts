// Type declarations for @mygo-tsx/core (manual contract for Phase 1).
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

// A minimal style subset supported by adapter/mygo in Phase 1. Values are
// logical pixels (numbers) or semantic theme tokens / hex strings.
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

export interface EventPayload {
  type: string;
  target: number;
  value?: string;
  [key: string]: unknown;
}

export interface CommonProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: string | (() => string);
  disabled?: boolean | (() => boolean);
  hidden?: boolean | (() => boolean);
  key?: string | number;
  children?: unknown;
}

export interface BoxProps extends CommonProps {}
export interface ColumnProps extends CommonProps {}
export interface RowProps extends CommonProps {}
export interface ScrollViewProps extends CommonProps {}

export interface TextProps extends CommonProps {
  text?: string | number | (() => string | number);
}
export interface ButtonProps extends CommonProps {
  text?: string | number | (() => string | number);
  onClick?: (event: EventPayload) => void;
}
export interface InputProps extends CommonProps {
  value?: string | Signal<string> | (() => string);
  placeholder?: string | (() => string);
  onChange?: (event: EventPayload) => void;
  onSubmit?: (event: EventPayload) => void;
}

export interface ShowProps {
  when: boolean | (() => boolean);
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

export function Box(props?: BoxProps): unknown;
export function Column(props?: ColumnProps): unknown;
export function Row(props?: RowProps): unknown;
export function ScrollView(props?: ScrollViewProps): unknown;
export function Text(props?: TextProps): unknown;
export function Button(props?: ButtonProps): unknown;
export function Input(props?: InputProps): unknown;
export function Show(props: ShowProps): unknown;
export function For<T>(props: ForProps<T>): unknown;
export function Dynamic(props: DynamicProps): unknown;
export function FragmentComponent(props?: { children?: unknown }): unknown;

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

// CLI wrapper / runtime hooks.
export function __mountComponent(app: (props?: any) => unknown, props?: Record<string, unknown>): number;
export function __dispatchEvent(cbId: number, payloadJson: string): void;
