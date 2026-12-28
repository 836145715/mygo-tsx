// Type declarations for mygoui-tsx.

import type { EventPayload, Reactive, ShadowSpec, Signal, StyleSpec } from "@mygo-tsx/core";

export type Size = "small" | "medium" | "large";
export type LooseSize = Size | "sm" | "md" | "lg";

export interface ComponentBaseProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface Appearance {
  dark: Signal<boolean>;
  accent: Signal<AccentName>;
  reduceMotion: Signal<boolean>;
  spacing: Signal<number>;
}

export interface AppearanceInit {
  dark?: boolean;
  accent?: AccentName;
  reduceMotion?: boolean;
  spacing?: number;
}

export function createAppearance(init?: AppearanceInit): Appearance;
export function currentAppearance(): Appearance;

export interface BadgeProps extends ComponentBaseProps {
  text?: string | number | (() => string | number);
  children?: string | number | (() => string | number) | unknown[];
  tone?: BadgeTone;
  size?: LooseSize;
  outline?: boolean;
  pill?: boolean;
  dot?: boolean;
}

export interface KbdProps extends ComponentBaseProps {
  text?: string | number | (() => string | number);
  children?: string | number | (() => string | number) | unknown[];
  subtle?: boolean;
}

export interface SeparatorProps extends ComponentBaseProps {
  orientation?: "horizontal" | "vertical";
}

export interface SpinnerProps extends ComponentBaseProps {
  size?: LooseSize;
  /** Accessible progress name; defaults to "Loading". */
  label?: Reactive<string>;
}

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface ButtonProps extends ComponentBaseProps {
  text?: string | number | (() => string | number);
  children?: string | number | (() => string | number) | unknown[];
  variant?: ButtonVariant;
  size?: LooseSize;
  loading?: Reactive<boolean>;
  onClick?: (event: EventPayload) => void;
}

export interface ThemeProviderProps {
  appearance?: Appearance;
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  key?: string | number;
  children?: unknown;
}

export type AccentName = "Neutral" | "Violet" | "Blue" | "Green" | "Amber" | "Orange" | "Coral" | "Rose";
export type BadgeTone =
  | "neutral"
  | "info"
  | "success"
  | "warning"
  | "danger"
  | "teal"
  | "sky"
  | "orchid"
  | "violet"
  | "rose"
  | "amber"
  | "green";

export interface Tokens {
  dark: boolean;
  background: string;
  surface: string;
  surfaceRaised: string;
  surfaceMuted: string;
  surfaceHover: string;
  surfacePressed: string;
  borderSubtle: string;
  border: string;
  borderStrong: string;
  foreground: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentStrong: string;
  accentSubtle: string;
  accentForeground: string;
  accentBorder: string;
  control: {
    on: string;
    glyph: string;
    track: string;
    trackHover: string;
    thumb: string;
    thumbOn: string;
    fill: string;
    onSubtle: string;
    thumbShadow: ShadowSpec[];
  };
  focus: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  tones: { teal: string; sky: string; orchid: string; violet: string; rose: string; amber: string; green: string };
  shadows: { resting: ShadowSpec[]; raised: ShadowSpec[]; floating: ShadowSpec[] };
  radius: typeof Radii;
  controlHeight: typeof ControlHeights;
  typography: typeof TypeScale;
}

export const Accents: readonly AccentName[];
export const BadgeTones: readonly BadgeTone[];
export const NeutralScale: readonly string[];
export const Radii: {
  readonly control: number;
  readonly panel: number;
  readonly surface: number;
  readonly pill: number;
  readonly checkbox: number;
  readonly badge: number;
};
export const ControlHeights: { readonly small: number; readonly medium: number; readonly large: number };
export const TypeScale: {
  readonly xs: number;
  readonly sm: number;
  readonly base: number;
  readonly lg: number;
  readonly xl: number;
  readonly xl2: number;
  readonly xl3: number;
  readonly xl4: number;
  readonly xl5: number;
  readonly trackingDisplay: number;
  readonly trackingBody: number;
  readonly leadingDisplay: number;
  readonly leadingBody: number;
  readonly bodyWeight: number;
  readonly labelWeight: number;
  readonly headingWeight: number;
};
export const MotionTokens: {
  duration: { instant: number; fast: number; exit: number; standard: number; considered: number };
  ease: { enter: [number, number, number, number]; exit: [number, number, number, number]; standard: [number, number, number, number]; inOut: [number, number, number, number] };
  spring: Record<string, unknown>;
  stagger: Record<string, number>;
  blur: Record<string, number>;
};

export function Palette(isDark: boolean, accent?: AccentName): Tokens;
export function nativePalette(t: Tokens): Record<string, string | number>;

export function oklch(l: number, c: number, hDeg: number, alpha?: number): string;
export function alpha(color: string, amount: number): string;
export function mix(colorA: string, colorB: string, t: number): string;
export function mixOklab(colorA: string, colorB: string, t: number): string;

export function ThemeProvider(props?: ThemeProviderProps): unknown;
export function Badge(props?: BadgeProps): unknown;
export function Kbd(props?: KbdProps): unknown;
export const KbdText: typeof Kbd;
export const KbdSubtle: (props?: Omit<KbdProps, "subtle">) => unknown;
export function Separator(props?: SeparatorProps): unknown;
export const SeparatorHorizontal: (props?: Omit<SeparatorProps, "orientation">) => unknown;
export const SeparatorVertical: (props?: Omit<SeparatorProps, "orientation">) => unknown;
export function Spinner(props?: SpinnerProps): unknown;
export function Button(props?: ButtonProps): unknown;

// ---------------------------------------------------------------------------
// Headless controls (mygoui/headless parity, Controls group)

export type HeadlessCheckState = "off" | "on" | "mixed";

export interface HeadlessControlState {
  checked: () => boolean;
  mixed: () => boolean;
  disabled: () => boolean;
}

export interface HeadlessTriStateControlState extends HeadlessControlState {
  state: () => HeadlessCheckState;
}

export interface HeadlessButtonProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
  onClick?: (event: EventPayload) => void;
}

export interface HeadlessCheckboxProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  checked?: Reactive<boolean>;
  value?: Reactive<boolean>;
  defaultChecked?: boolean;
  mixed?: Reactive<boolean>;
  onChange?: (checked: boolean) => void;
  children?: unknown;
}

export interface HeadlessTriStateCheckboxProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  state?: Reactive<HeadlessCheckState>;
  defaultValue?: HeadlessCheckState;
  onChange?: (state: HeadlessCheckState) => void;
  children?: unknown;
}

export interface HeadlessSwitchProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  checked?: Reactive<boolean>;
  value?: Reactive<boolean>;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  children?: unknown;
}

export interface HeadlessToggleProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  checked?: Reactive<boolean>;
  value?: Reactive<boolean>;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  children?: unknown;
}

export interface HeadlessRadioOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface HeadlessRadioRenderState {
  selected: () => boolean;
  value: () => string;
  select: () => void;
}

export interface HeadlessRadioGroupProps {
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
  orientation?: "horizontal" | "vertical";
  items?: HeadlessRadioOption[];
  renderItem?: (item: HeadlessRadioOption, state: HeadlessRadioRenderState) => unknown;
  children?: unknown;
}

export interface HeadlessToggleOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface HeadlessToggleRenderState {
  checked: () => boolean;
  select: () => void;
}

export interface HeadlessToggleGroupProps {
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  orientation?: "horizontal" | "vertical";
  mode?: "single" | "multiple";
  value?: Reactive<string | string[]>;
  defaultModeValue?: string | string[];
  defaultValue?: string | string[];
  allowEmpty?: boolean;
  onChange?: (value: string | string[]) => void;
  items?: HeadlessToggleOption[];
  renderItem?: (item: HeadlessToggleOption, state: HeadlessToggleRenderState) => unknown;
  children?: unknown;
}

export interface HeadlessCheckboxOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface HeadlessCheckboxGroupState {
  all: () => boolean;
  some: () => boolean;
  mixed: () => boolean;
  selected: () => string[];
  toggleAll: () => void;
  toggle: (value: string) => void;
}

export interface HeadlessCheckboxGroupProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  parentLabel?: string;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  items: HeadlessCheckboxOption[];
  parentStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  indent?: number;
  value?: Reactive<string[]>;
  defaultValue?: string[];
  onChange?: (selected: string[]) => void;
  renderParent?: (state: HeadlessCheckboxGroupState) => unknown;
  renderItem?: (
    item: HeadlessCheckboxOption,
    state: HeadlessCheckboxGroupState & { checked: () => boolean }
  ) => unknown;
  children?: unknown;
}

export interface HeadlessSliderProps {
  style?: StyleSpec | (() => StyleSpec);
  controlStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  value?: Reactive<number>;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  orientation?: "horizontal" | "vertical";
  format?: (value: number) => string;
  showValue?: boolean;
  showLabel?: boolean;
  onChange?: (value: number) => void;
}

export interface HeadlessToolbarProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  orientation?: "horizontal" | "vertical";
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  noLoop?: boolean;
  children?: unknown;
}

export function HeadlessButton(props?: HeadlessButtonProps): unknown;
export function HeadlessCheckbox(props?: HeadlessCheckboxProps): unknown;
export function HeadlessTriStateCheckbox(props?: HeadlessTriStateCheckboxProps): unknown;
export function HeadlessSwitch(props?: HeadlessSwitchProps): unknown;
export function HeadlessToggle(props?: HeadlessToggleProps): unknown;
export function HeadlessRadioGroup(props?: HeadlessRadioGroupProps): unknown;
export function HeadlessToggleGroup(props?: HeadlessToggleGroupProps): unknown;
export function HeadlessCheckboxGroup(props: HeadlessCheckboxGroupProps): unknown;
export function HeadlessSlider(props?: HeadlessSliderProps): unknown;
export function HeadlessToolbar(props?: HeadlessToolbarProps): unknown;

export const Headless: {
  Button: typeof HeadlessButton;
  Checkbox: typeof HeadlessCheckbox;
  TriStateCheckbox: typeof HeadlessTriStateCheckbox;
  CheckboxGroup: typeof HeadlessCheckboxGroup;
  Switch: typeof HeadlessSwitch;
  Toggle: typeof HeadlessToggle;
  ToggleGroup: typeof HeadlessToggleGroup;
  RadioGroup: typeof HeadlessRadioGroup;
  Slider: typeof HeadlessSlider;
  Toolbar: typeof HeadlessToolbar;
};
