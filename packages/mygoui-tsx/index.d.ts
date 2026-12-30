// Type declarations for mygoui-tsx.

import type { EventPayload, MenuItemDef, Reactive, ScrollbarStyleSpec, ShadowSpec, Signal, StyleSpec } from "@mygo-tsx/core";

export type { ShadowSpec } from "@mygo-tsx/core";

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

export interface UIArcButtonProps extends ComponentBaseProps {
  text?: string | number | Signal<string | number> | (() => string | number);
  /** Rich children or plain text. Pass `label` for icon-only/rich children. */
  children?: unknown;
  /** Leading icon/slot rendered before the label. */
  leading?: unknown;
  /** Trailing icon/slot rendered after the label. */
  trailing?: unknown;
  variant?: ButtonVariant;
  size?: LooseSize;
  loading?: Reactive<boolean>;
  onClick?: (event: EventPayload) => void;
}

export type ButtonProps = UIArcButtonProps;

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

export interface SpacingTokens {
  none: number;
  xxs: number;
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  xl2: number;
  xl3: number;
  xl4: number;
  xl5: number;
}

export interface IconSizeTokens {
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  xl2: number;
}

export interface FocusRingTokens {
  width: number;
  offset: number;
}

export interface Tones {
  teal: string;
  sky: string;
  orchid: string;
  violet: string;
  rose: string;
  amber: string;
  green: string;
}

export interface ControlTokens {
  on: string;
  glyph: string;
  track: string;
  trackHover: string;
  thumb: string;
  thumbOn: string;
  fill: string;
  onSubtle: string;
  thumbShadow: ShadowSpec[];
}

export interface ShadowTokens {
  resting: ShadowSpec[];
  raised: ShadowSpec[];
  floating: ShadowSpec[];
}

export interface TypographyTokens {
  xs: number;
  sm: number;
  base: number;
  lg: number;
  xl: number;
  xl2: number;
  xl3: number;
  xl4: number;
  xl5: number;
  trackingDisplay: number;
  trackingBody: number;
  leadingDisplay: number;
  leadingBody: number;
  bodyWeight: number;
  labelWeight: number;
  headingWeight: number;
}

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
  control: ControlTokens;
  focus: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  tones: Tones;
  shadows: ShadowTokens;
  spacing: SpacingTokens;
  icons: IconSizeTokens;
  focusRing: FocusRingTokens;
  radius: typeof Radii;
  controlHeight: typeof ControlHeights;
  typography: TypographyTokens;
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
export const Spacing: SpacingTokens;
export const IconSizes: IconSizeTokens;
export const FocusRing: FocusRingTokens;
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
export function themedTokens(appearance: Appearance): Tokens;

export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}
export function parseColor(color: string): RGBA;
export function formatColor(c: RGBA): string;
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
  Input: typeof HeadlessInput;
  Field: typeof HeadlessField;
  Fieldset: typeof HeadlessFieldset;
  Form: typeof HeadlessForm;
  NumberField: typeof HeadlessNumberField;
  OTPField: typeof HeadlessOTPField;
  PasswordField: typeof HeadlessPasswordField;
  Select: typeof HeadlessSelect;
  Listbox: typeof HeadlessListbox;
  Combobox: typeof HeadlessCombobox;
  Autocomplete: typeof HeadlessAutocomplete;
  Calendar: typeof HeadlessCalendar;
  RangeCalendar: typeof HeadlessRangeCalendar;
  DatePicker: typeof HeadlessDatePicker;
  DateRangePicker: typeof HeadlessDateRangePicker;
  TimePicker: typeof HeadlessTimePicker;
  ColorPicker: typeof HeadlessColorPicker;
  ColorWell: typeof HeadlessColorWell;
  Accordion: typeof HeadlessAccordion;
  Collapsible: typeof HeadlessCollapsible;
  Tabs: typeof HeadlessTabs;
  NavigationMenu: typeof HeadlessNavigationMenu;
  Dialog: typeof HeadlessDialog;
  AlertDialog: typeof HeadlessAlertDialog;
  Drawer: typeof HeadlessDrawer;
  Popover: typeof HeadlessPopover;
  PreviewCard: typeof HeadlessPreviewCard;
  Tooltip: typeof HeadlessTooltip;
  Toast: typeof HeadlessToast;
  Menu: typeof HeadlessMenu;
  ContextMenu: typeof HeadlessContextMenu;
  Menubar: typeof HeadlessMenubar;
  Avatar: typeof HeadlessAvatar;
  Meter: typeof HeadlessMeter;
  Progress: typeof HeadlessProgress;
  ScrollArea: typeof HeadlessScrollArea;
  Separator: typeof HeadlessSeparator;
};

// ---------------------------------------------------------------------------
// UIArc styled controls layer (consumes Headless behavior + UIArc tokens)

export type UIArcIconName =
  | "Save"
  | "Check"
  | "Minus"
  | "RotateCcw"
  | "Search"
  | "SlidersHorizontal"
  | "Sun"
  | "Moon"
  | "ChevronRight"
  | "ChevronDown"
  | "X"
  | "PanelLeftClose"
  | "PanelLeftOpen"
  | "Eye"
  | "EyeOff"
  | "Code"
  | "Bold"
  | "Italic"
  | "Underline"
  | "List"
  | "LayoutGrid"
  | "Kanban"
  | "Plus"
  | "ChevronLeft"
  | "ChevronUp"
  | "Lock"
  | "Info"
  | "CheckCircle"
  | "AlertTriangle"
  | "Brand";
export type UIArcIconSize = keyof typeof IconSizes | number;
export type UIArcIconTone =
  | "inherit"
  | "foreground"
  | "secondary"
  | "muted"
  | "accent"
  | "accentForeground"
  | "danger"
  | "success"
  | "warning"
  | "inverse";
export const UIARC_ICONS: Record<UIArcIconName, string>;

export interface UIArcIconProps extends ComponentBaseProps {
  name?: UIArcIconName;
  svg?: Reactive<string>;
  size?: UIArcIconSize;
  tone?: UIArcIconTone;
  accessHidden?: Reactive<boolean>;
}
export function UIArcIcon(props?: UIArcIconProps): unknown;

export interface UIArcCheckboxProps extends HeadlessCheckboxProps {
  description?: Reactive<string>;
  markLabel?: string;
}
export interface UIArcTriStateCheckboxProps extends HeadlessTriStateCheckboxProps {
  description?: Reactive<string>;
  markLabel?: string;
}
export interface UIArcCheckboxGroupProps extends HeadlessCheckboxGroupProps {}
export interface UIArcSwitchProps extends HeadlessSwitchProps {
  description?: Reactive<string>;
  trackLabel?: string;
}
export interface UIArcToggleProps extends HeadlessToggleProps {}
export interface UIArcToggleGroupProps extends HeadlessToggleGroupProps {}
export interface UIArcRadioGroupProps extends HeadlessRadioGroupProps {}
export interface UIArcSliderProps extends HeadlessSliderProps {}
export interface UIArcToolbarProps extends HeadlessToolbarProps {}

export function UIArcButton(props?: UIArcButtonProps): unknown;
export function UIArcCheckbox(props?: UIArcCheckboxProps): unknown;
export function UIArcTriStateCheckbox(props?: UIArcTriStateCheckboxProps): unknown;
export function UIArcCheckboxGroup(props: UIArcCheckboxGroupProps): unknown;
export function UIArcSwitch(props?: UIArcSwitchProps): unknown;
export function UIArcToggle(props?: UIArcToggleProps): unknown;
export function UIArcToggleGroup(props?: UIArcToggleGroupProps): unknown;
export function UIArcRadioGroup(props?: UIArcRadioGroupProps): unknown;
export function UIArcSlider(props?: UIArcSliderProps): unknown;
export function UIArcToolbar(props?: UIArcToolbarProps): unknown;

export const UIArc: {
  Button: typeof UIArcButton;
  Checkbox: typeof UIArcCheckbox;
  TriStateCheckbox: typeof UIArcTriStateCheckbox;
  CheckboxGroup: typeof UIArcCheckboxGroup;
  Switch: typeof UIArcSwitch;
  Toggle: typeof UIArcToggle;
  ToggleGroup: typeof UIArcToggleGroup;
  RadioGroup: typeof UIArcRadioGroup;
  Slider: typeof UIArcSlider;
  Toolbar: typeof UIArcToolbar;
  Icon: typeof UIArcIcon;
  Input: typeof UIArcInput;
  Field: typeof UIArcField;
  Fieldset: typeof UIArcFieldset;
  Form: typeof UIArcForm;
  NumberField: typeof UIArcNumberField;
  OTPField: typeof UIArcOTPField;
  PasswordField: typeof UIArcPasswordField;
  Select: typeof UIArcSelect;
  Listbox: typeof UIArcListbox;
  Combobox: typeof UIArcCombobox;
  Autocomplete: typeof UIArcAutocomplete;
  Calendar: typeof UIArcCalendar;
  RangeCalendar: typeof UIArcRangeCalendar;
  DatePicker: typeof UIArcDatePicker;
  DateRangePicker: typeof UIArcDateRangePicker;
  TimePicker: typeof UIArcTimePicker;
  ColorPicker: typeof UIArcColorPicker;
  ColorWell: typeof UIArcColorWell;
  Accordion: typeof UIArcAccordion;
  Collapsible: typeof UIArcCollapsible;
  Tabs: typeof UIArcTabs;
  NavigationMenu: typeof UIArcNavigationMenu;
  Dialog: typeof UIArcDialog;
  AlertDialog: typeof UIArcAlertDialog;
  Drawer: typeof UIArcDrawer;
  Popover: typeof UIArcPopover;
  PreviewCard: typeof UIArcPreviewCard;
  Tooltip: typeof UIArcTooltip;
  Toast: typeof UIArcToast;
  Menu: typeof UIArcMenu;
  ContextMenu: typeof UIArcContextMenu;
  Menubar: typeof UIArcMenubar;
  Avatar: typeof UIArcAvatar;
  Meter: typeof UIArcMeter;
  Progress: typeof UIArcProgress;
  ScrollArea: typeof UIArcScrollArea;
  Separator: typeof UIArcSeparator;
};

export function uiarcMotion(reduceMotion?: boolean): Record<string, unknown>;
export function uiarcIndicatorMotion(reduceMotion?: boolean): Record<string, unknown>;
export function uiarcOptionRow(t: Tokens, reduceMotion?: boolean, overrides?: StyleSpec): StyleSpec;
export function uiarcInputFace(t: Tokens, reduceMotion?: boolean, overrides?: StyleSpec): StyleSpec;
export function uiarcPanelFace(t: Tokens, reduceMotion?: boolean, overrides?: StyleSpec): StyleSpec;
export function uiarcRowFace(t: Tokens, reduceMotion?: boolean, overrides?: StyleSpec): StyleSpec;
export function uiarcIconButton(t: Tokens, reduceMotion?: boolean, overrides?: StyleSpec): StyleSpec;
export function uiarcTrayStyle(t: Tokens, reduceMotion?: boolean, overrides?: StyleSpec): StyleSpec;
export function uiarcTrayItemStyle(t: Tokens, reduceMotion?: boolean, overrides?: StyleSpec): StyleSpec;
export function uiarcFieldLabelStyle(t: Tokens, overrides?: StyleSpec): StyleSpec;
export function uiarcTriggerStyle(overrides?: StyleSpec): StyleSpec;
export function uiarcAnchorFace(t: Tokens, reduceMotion?: boolean, overrides?: StyleSpec): StyleSpec;
export interface UIArcTheme {
  app: Appearance;
  t: () => Tokens;
  reduce: () => boolean;
}
export function uiarcTheme(): UIArcTheme;


// ---------------------------------------------------------------------------
// Headless inputs, pickers, disclosure, overlays and display (v0.6.0 parity)

// Internal model shape used by HeadlessFieldProps.control (core's shared
// ValueControlModel from src/headless/hooks.ts is not part of the barrel).
type ValueControlModel<T> = {
  read: () => T;
  write: (next: T) => void;
  sync: (next: T) => void;
};

export interface HeadlessInputProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  value?: Reactive<string>;
  defaultValue?: string;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  password?: Reactive<boolean>;
  multiline?: Reactive<boolean>;
  search?: Reactive<boolean>;
  maxLength?: Reactive<number>;
  readOnly?: Reactive<boolean>;
  rows?: Reactive<number>;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  onKeyDown?: (event: EventPayload) => void;
  onFocusChange?: (event: EventPayload) => void;
}

export interface HeadlessFieldProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  description?: Reactive<string>;
  error?: Reactive<string>;
  validate?: (value: string) => string;
  value?: Reactive<string>;
  defaultValue?: string;
  placeholder?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  controlStyle?: StyleSpec | (() => StyleSpec);
  errorStyle?: StyleSpec | (() => StyleSpec);
  onChange?: (value: string) => void;
  control?: (model: ValueControlModel<string>) => unknown;
  children?: unknown;
}

export interface HeadlessFieldsetProps {
  legend: Reactive<string>;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  legendStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface HeadlessFormProps {
  label: Reactive<string>;
  children?: unknown;
  submitLabel?: Reactive<string>;
  onSubmit?: () => void;
  status?: Reactive<string>;
  statusRole?: "status" | "alert";
  style?: StyleSpec | (() => StyleSpec);
  submitStyle?: StyleSpec | (() => StyleSpec);
  statusStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  submit?: (submit: () => void, label: () => string) => unknown;
}

export interface HeadlessNumberFieldProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  value?: Reactive<number>;
  defaultValue?: number;
  min?: Reactive<number>;
  max?: Reactive<number>;
  step?: Reactive<number>;
  precision?: number;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  format?: (value: number) => string;
  onChange?: (value: number) => void;
}

export interface HeadlessOTPFieldProps {
  style?: StyleSpec | (() => StyleSpec);
  slotStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  length?: Reactive<number>;
  value?: Reactive<string>;
  defaultValue?: string;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  filter?: (char: string) => boolean;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
}

export interface HeadlessPasswordFieldProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  toggleStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  value?: Reactive<string>;
  defaultValue?: string;
  revealed?: Reactive<boolean>;
  defaultRevealed?: boolean;
  toggleLabel?: Reactive<string>;
  placeholder?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  onRevealedChange?: (revealed: boolean) => void;
  toggle?: (revealed: () => boolean) => unknown;
}

export interface SelectTriggerState {
  value: () => string;
  open: () => boolean;
  placeholder: () => string;
}
export interface HeadlessSelectProps {
  options: Reactive<string[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  optionStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  onOpenChange?: (open: boolean) => void;
  renderTrigger?: (state: SelectTriggerState) => unknown;
}

export interface HeadlessListboxProps {
  options: Reactive<string[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  selected?: Reactive<string[]>;
  defaultSelected?: string[];
  multiple?: boolean;
  label?: Reactive<string>;
  orientation?: "vertical" | "horizontal";
  style?: StyleSpec | (() => StyleSpec);
  optionStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  onSelectionChange?: (values: string[]) => void;
}

export interface HeadlessComboboxProps {
  options: Reactive<string[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  query?: Reactive<string>;
  defaultQuery?: string;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  optionStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  onQueryChange?: (query: string) => void;
  onOpenChange?: (open: boolean) => void;
}

export interface HeadlessAutocompleteProps {
  suggestions: Reactive<string[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  optionStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  onOpenChange?: (open: boolean) => void;
}

// ---------------------------------------------------------------------------
// Pickers: Calendar / RangeCalendar / DatePicker / DateRangePicker / TimePicker
// / ColorPicker / ColorWell

export interface DateParts {
  year: number;
  month: number;
  day: number;
}
export interface CalendarDate extends DateParts {
  value: string;
  inMonth: boolean;
}
export interface DateRangeValue {
  start: string;
  end: string;
}
export type CalendarStyle = StyleSpec | (() => StyleSpec);
export interface CalendarDayState {
  selected: () => boolean;
  inRange: () => boolean;
  rangeStart: () => boolean;
  rangeEnd: () => boolean;
  today: () => boolean;
  disabled: () => boolean;
  focused: () => boolean;
}
export type CalendarDayStyle =
  | StyleSpec
  | (() => StyleSpec)
  | ((day: CalendarDate, state: CalendarDayState) => StyleSpec | (() => StyleSpec));

export interface CalendarBaseProps {
  month?: Reactive<string>;
  defaultMonth?: string;
  onMonthChange?: (month: string) => void;
  min?: Reactive<string>;
  max?: Reactive<string>;
  disabledDates?: Reactive<string[]>;
  disabledDate?: (value: string) => boolean;
  weekStartsOn?: 0 | 1;
  fixedWeeks?: boolean;
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  style?: CalendarStyle;
  headerStyle?: CalendarStyle;
  titleStyle?: CalendarStyle;
  navStyle?: CalendarStyle;
  navButtonStyle?: CalendarStyle;
  weekdayRowStyle?: CalendarStyle;
  weekdayStyle?: CalendarStyle;
  gridStyle?: CalendarStyle;
  weekRowStyle?: CalendarStyle;
  dayStyle?: CalendarDayStyle;
  dayTextStyle?: CalendarStyle;
  onEscape?: () => void;
  renderDay?: (day: CalendarDate, state: CalendarDayState) => unknown;
}

export interface HeadlessCalendarProps extends CalendarBaseProps {
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
}

export interface HeadlessRangeCalendarProps extends CalendarBaseProps {
  value?: Reactive<DateRangeValue>;
  defaultValue?: DateRangeValue;
  onChange?: (value: DateRangeValue) => void;
}

export interface HeadlessDatePickerProps {
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  placeholder?: Reactive<string>;
  label?: Reactive<string>;
  format?: (value: string) => string;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  style?: StyleSpec | (() => StyleSpec);
  anchorStyle?: StyleSpec | (() => StyleSpec);
  calendarStyle?: StyleSpec | (() => StyleSpec);
  defaultMonth?: string;
  min?: Reactive<string>;
  max?: Reactive<string>;
  disabledDates?: Reactive<string[]>;
  disabledDate?: (value: string) => boolean;
  weekStartsOn?: 0 | 1;
  fixedWeeks?: boolean;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  headerStyle?: CalendarStyle;
  titleStyle?: CalendarStyle;
  navStyle?: CalendarStyle;
  navButtonStyle?: CalendarStyle;
  weekdayRowStyle?: CalendarStyle;
  weekdayStyle?: CalendarStyle;
  gridStyle?: CalendarStyle;
  weekRowStyle?: CalendarStyle;
  dayStyle?: CalendarDayStyle;
  dayTextStyle?: CalendarStyle;
  renderDay?: (day: CalendarDate, state: CalendarDayState) => unknown;
  onMonthChange?: (month: string) => void;
}

export interface HeadlessDateRangePickerProps {
  value?: Reactive<DateRangeValue>;
  defaultValue?: DateRangeValue;
  onChange?: (value: DateRangeValue) => void;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  placeholder?: Reactive<string>;
  label?: Reactive<string>;
  formatRange?: (range: DateRangeValue) => string;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  style?: StyleSpec | (() => StyleSpec);
  anchorStyle?: StyleSpec | (() => StyleSpec);
  calendarStyle?: StyleSpec | (() => StyleSpec);
  defaultMonth?: string;
  min?: Reactive<string>;
  max?: Reactive<string>;
  disabledDates?: Reactive<string[]>;
  disabledDate?: (value: string) => boolean;
  weekStartsOn?: 0 | 1;
  fixedWeeks?: boolean;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  headerStyle?: CalendarStyle;
  titleStyle?: CalendarStyle;
  navStyle?: CalendarStyle;
  navButtonStyle?: CalendarStyle;
  weekdayRowStyle?: CalendarStyle;
  weekdayStyle?: CalendarStyle;
  gridStyle?: CalendarStyle;
  weekRowStyle?: CalendarStyle;
  dayStyle?: CalendarDayStyle;
  dayTextStyle?: CalendarStyle;
  renderDay?: (day: CalendarDate, state: CalendarDayState) => unknown;
  onMonthChange?: (month: string) => void;
}

export interface HeadlessTimePickerProps {
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
  showSeconds?: Reactive<boolean>;
  format?: Reactive<string>;
  hourCycle?: Reactive<number>;
  minuteStep?: number;
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  style?: StyleSpec | (() => StyleSpec);
  segmentStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  periodStyle?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  separatorStyle?: StyleSpec | (() => StyleSpec);
  onEscape?: () => void;
}

export type ColorSwatchStyle =
  | StyleSpec
  | (() => StyleSpec)
  | ((swatch: string, selected: boolean) => StyleSpec | (() => StyleSpec));

export interface HeadlessColorPickerProps {
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
  showAlpha?: Reactive<boolean>;
  swatches?: Reactive<string[]>;
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  style?: StyleSpec | (() => StyleSpec);
  previewStyle?: StyleSpec | (() => StyleSpec);
  sliderStyle?: StyleSpec | (() => StyleSpec);
  channelStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  swatchGridStyle?: StyleSpec | (() => StyleSpec);
  swatchStyle?: ColorSwatchStyle;
  onEscape?: () => void;
}

export interface HeadlessColorWellProps {
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
  showAlpha?: Reactive<boolean>;
  swatches?: Reactive<string[]>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  style?: StyleSpec | (() => StyleSpec);
  anchorStyle?: StyleSpec | (() => StyleSpec);
  pickerStyle?: StyleSpec | (() => StyleSpec);
  previewStyle?: StyleSpec | (() => StyleSpec);
  sliderStyle?: StyleSpec | (() => StyleSpec);
  channelStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  swatchGridStyle?: StyleSpec | (() => StyleSpec);
  swatchStyle?: ColorSwatchStyle;
  onEscape?: () => void;
}

export interface AccordionItem {
  value: string;
  title: string;
  content?: string;
  description?: string;
}
export interface HeadlessAccordionProps {
  items: Reactive<AccordionItem[]>;
  open?: Reactive<string[]>;
  defaultOpen?: string[];
  label?: Reactive<string>;
  multiple?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  indicatorStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (open: string[]) => void;
  renderPanel?: (item: AccordionItem, open: () => boolean) => unknown;
  renderIndicator?: (open: () => boolean) => unknown;
}

export interface HeadlessCollapsibleProps {
  label: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  indicatorStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
  renderIndicator?: (open: () => boolean) => unknown;
}

export interface TabItem {
  value: string;
  label: string;
  content?: string;
}
export interface HeadlessTabsProps {
  tabs: Reactive<TabItem[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  tabStyle?: StyleSpec | (() => StyleSpec);
  activeTabStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  renderPanel?: (item: TabItem) => unknown;
}

export interface NavMenuLink {
  value: string;
  label: string;
}
export interface NavMenuItem {
  value: string;
  label: string;
  content?: string;
  links?: NavMenuLink[];
}
export interface HeadlessNavigationMenuProps {
  items: Reactive<NavMenuItem[]>;
  active?: Reactive<string>;
  defaultValue?: string;
  openValue?: Reactive<string>;
  defaultOpenValue?: string;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  indicatorStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  panelTitleStyle?: StyleSpec | (() => StyleSpec);
  linkStyle?: StyleSpec | (() => StyleSpec);
  linkLabelStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  onOpenChange?: (value: string) => void;
}

export interface HeadlessDialogProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  title?: Reactive<string>;
  description?: Reactive<string>;
  label?: Reactive<string>;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
  showClose?: boolean;
  closeLabel?: Reactive<string>;
  actions?: unknown;
}

export interface HeadlessAlertDialogProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  title: Reactive<string>;
  message?: Reactive<string>;
  confirmLabel?: Reactive<string>;
  cancelLabel?: Reactive<string>;
  destructive?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
  onOpenChange?: (open: boolean) => void;
  style?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  messageStyle?: StyleSpec | (() => StyleSpec);
  actionsStyle?: StyleSpec | (() => StyleSpec);
  cancelStyle?: StyleSpec | (() => StyleSpec);
  confirmStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export type DrawerSide = "right" | "left" | "bottom";
export interface HeadlessDrawerProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  side?: DrawerSide;
  label?: Reactive<string>;
  title?: Reactive<string>;
  description?: Reactive<string>;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  backdropStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  showClose?: boolean;
  closeLabel?: Reactive<string>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
}

export interface HeadlessPopoverProps {
  anchor?: Reactive<string>;
  label?: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  style?: StyleSpec | (() => StyleSpec);
  anchorStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
  children?: unknown;
}

export interface HeadlessPreviewCardProps {
  triggerLabel: Reactive<string>;
  label?: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  placement?: "bottom" | "top";
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
  renderTrigger?: (state: { open: () => boolean; toggle: () => void }) => unknown;
}

export interface HeadlessTooltipProps {
  text: Reactive<string>;
  label?: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  placement?: "bottom" | "top";
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  textStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
  renderTrigger?: (state: { open: () => boolean; show: () => void; hide: () => void }) => unknown;
}

export interface HeadlessToastProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  title?: Reactive<string>;
  description?: Reactive<string>;
  type?: "info" | "success" | "warning" | "error" | string;
  timeout?: number;
  id?: string;
  style?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
}

export interface HeadlessMenuProps {
  items: Reactive<MenuItemDef[]>;
  label?: Reactive<string>;
  anchor?: string;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  style?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onSelect?: (value: string, item: MenuItemDef) => void;
  onOpenChange?: (open: boolean) => void;
}

export type MenuItemStyle =
  | StyleSpec
  | (() => StyleSpec)
  | ((item: MenuItemDef) => StyleSpec | (() => StyleSpec));
export function resolveMenuItemStyle(
  style: MenuItemStyle | undefined,
  item: MenuItemDef
): StyleSpec | (() => StyleSpec) | undefined;
export interface HeadlessContextMenuProps {
  targetLabel: Reactive<string>;
  items: Reactive<MenuItemDef[]>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  targetStyle?: StyleSpec | (() => StyleSpec);
  menuStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: MenuItemStyle;
  separatorStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
  onSelect?: (value: string, item: MenuItemDef) => void;
}

export interface MenubarMenu {
  id?: string;
  label: string;
  items: MenuItemDef[];
}
export interface HeadlessMenubarProps {
  label: Reactive<string>;
  menus: Reactive<MenubarMenu[]>;
  openMenu?: Reactive<string>;
  defaultOpenMenu?: string;
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  menuStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: MenuItemStyle;
  separatorStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenMenuChange?: (id: string) => void;
  onSelect?: (menu: MenubarMenu, value: string, item: MenuItemDef) => void;
}

export type AvatarStatus = "loading" | "loaded" | "error";
export interface HeadlessAvatarProps {
  name: Reactive<string>;
  src?: Reactive<string>;
  status?: Reactive<AvatarStatus>;
  style?: StyleSpec | (() => StyleSpec);
  imageStyle?: StyleSpec | (() => StyleSpec);
  initialsStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function avatarInitials(name: string): string;

export interface HeadlessMeterProps {
  value: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  label?: Reactive<string>;
  format?: (value: number, ratio: number) => string;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  trackStyle?: StyleSpec | (() => StyleSpec);
  fillStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface HeadlessProgressProps {
  value: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  label?: Reactive<string>;
  format?: (value: number, ratio: number) => string;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  trackStyle?: StyleSpec | (() => StyleSpec);
  fillStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface HeadlessScrollAreaProps {
  label?: Reactive<string>;
  children?: unknown;
  orientation?: "vertical" | "horizontal" | "both";
  keepScrollbars?: Reactive<boolean>;
  scrollbar?: ScrollbarStyleSpec | (() => ScrollbarStyleSpec);
  style?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface HeadlessSeparatorProps {
  orientation?: "horizontal" | "vertical";
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export function HeadlessInput(props: HeadlessInputProps): unknown;
export function HeadlessField(props?: HeadlessFieldProps): unknown;
export function HeadlessFieldset(props: HeadlessFieldsetProps): unknown;
export function HeadlessForm(props: HeadlessFormProps): unknown;
export function HeadlessNumberField(props?: HeadlessNumberFieldProps): unknown;
export function HeadlessOTPField(props?: HeadlessOTPFieldProps): unknown;
export function HeadlessPasswordField(props?: HeadlessPasswordFieldProps): unknown;
export function HeadlessSelect(props: HeadlessSelectProps): unknown;
export function HeadlessListbox(props: HeadlessListboxProps): unknown;
export function HeadlessCombobox(props: HeadlessComboboxProps): unknown;
export function HeadlessAutocomplete(props: HeadlessAutocompleteProps): unknown;
export function HeadlessCalendar(props?: HeadlessCalendarProps): unknown;
export function HeadlessRangeCalendar(props?: HeadlessRangeCalendarProps): unknown;
export function HeadlessDatePicker(props?: HeadlessDatePickerProps): unknown;
export function HeadlessDateRangePicker(props?: HeadlessDateRangePickerProps): unknown;
export function HeadlessTimePicker(props?: HeadlessTimePickerProps): unknown;
export function HeadlessColorPicker(props?: HeadlessColorPickerProps): unknown;
export function HeadlessColorWell(props?: HeadlessColorWellProps): unknown;
export function HeadlessAccordion(props: HeadlessAccordionProps): unknown;
export function HeadlessCollapsible(props: HeadlessCollapsibleProps): unknown;
export function HeadlessTabs(props: HeadlessTabsProps): unknown;
export function HeadlessNavigationMenu(props: HeadlessNavigationMenuProps): unknown;
export function HeadlessDialog(props?: HeadlessDialogProps): unknown;
export function HeadlessAlertDialog(props: HeadlessAlertDialogProps): unknown;
export function HeadlessDrawer(props?: HeadlessDrawerProps): unknown;
export function HeadlessPopover(props?: HeadlessPopoverProps): unknown;
export function HeadlessPreviewCard(props: HeadlessPreviewCardProps): unknown;
export function HeadlessTooltip(props: HeadlessTooltipProps): unknown;
export function HeadlessToast(props?: HeadlessToastProps): unknown;
export function HeadlessMenu(props: HeadlessMenuProps): unknown;
export function HeadlessContextMenu(props: HeadlessContextMenuProps): unknown;
export function HeadlessMenubar(props: HeadlessMenubarProps): unknown;
export function HeadlessAvatar(props: HeadlessAvatarProps): unknown;
export function HeadlessMeter(props: HeadlessMeterProps): unknown;
export function meterFraction(value: number, min: number, max: number): number;
export function HeadlessProgress(props: HeadlessProgressProps): unknown;
export function HeadlessScrollArea(props?: HeadlessScrollAreaProps): unknown;
export function HeadlessSeparator(props?: HeadlessSeparatorProps): unknown;

// UIArc new components
export interface UIArcInputProps extends HeadlessInputProps {}
export interface UIArcFieldProps extends HeadlessFieldProps {}
export interface UIArcFieldsetProps extends HeadlessFieldsetProps {}
export interface UIArcFormProps extends HeadlessFormProps {}
export interface UIArcNumberFieldProps extends HeadlessNumberFieldProps {}
export interface UIArcOTPFieldProps extends HeadlessOTPFieldProps {}
export interface UIArcPasswordFieldProps extends HeadlessPasswordFieldProps {}
export interface UIArcSelectProps extends HeadlessSelectProps {}
export interface UIArcListboxProps extends HeadlessListboxProps {}
export interface UIArcComboboxProps extends HeadlessComboboxProps {}
export interface UIArcAutocompleteProps extends HeadlessAutocompleteProps {}
export interface UIArcCalendarProps extends HeadlessCalendarProps {}
export interface UIArcRangeCalendarProps extends HeadlessRangeCalendarProps {}
export interface UIArcDatePickerProps extends HeadlessDatePickerProps {}
export interface UIArcDateRangePickerProps extends HeadlessDateRangePickerProps {}
export interface UIArcTimePickerProps extends HeadlessTimePickerProps {}
export interface UIArcColorPickerProps extends HeadlessColorPickerProps {}
export interface UIArcColorWellProps extends HeadlessColorWellProps {}
export interface UIArcAccordionProps extends HeadlessAccordionProps {}
export interface UIArcCollapsibleProps extends HeadlessCollapsibleProps {}
export interface UIArcTabsProps extends HeadlessTabsProps {}
export interface UIArcNavigationMenuProps extends HeadlessNavigationMenuProps {}
export interface UIArcDialogProps extends HeadlessDialogProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}
export interface UIArcAlertDialogProps extends HeadlessAlertDialogProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}
export interface UIArcDrawerProps extends HeadlessDrawerProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}
export interface UIArcPopoverProps extends HeadlessPopoverProps {
  title?: Reactive<string>;
  bodyStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
}
export interface UIArcPreviewCardProps extends HeadlessPreviewCardProps {}
export interface UIArcTooltipProps extends HeadlessTooltipProps {}
export interface UIArcToastProps extends HeadlessToastProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}
export interface UIArcMenuProps extends HeadlessMenuProps {}
export interface UIArcContextMenuProps extends HeadlessContextMenuProps {}
export interface UIArcMenubarProps extends HeadlessMenubarProps {}
export interface UIArcAvatarProps extends HeadlessAvatarProps {
  size?: "small" | "medium" | "large";
}
export interface UIArcMeterProps extends HeadlessMeterProps {}
export interface UIArcProgressProps extends HeadlessProgressProps {}
export interface UIArcScrollAreaProps extends HeadlessScrollAreaProps {}
export interface UIArcSeparatorProps extends HeadlessSeparatorProps {}

export function UIArcInput(props: UIArcInputProps): unknown;
export function UIArcField(props?: UIArcFieldProps): unknown;
export function UIArcFieldset(props: UIArcFieldsetProps): unknown;
export function UIArcForm(props: UIArcFormProps): unknown;
export function UIArcNumberField(props?: UIArcNumberFieldProps): unknown;
export function UIArcOTPField(props?: UIArcOTPFieldProps): unknown;
export function UIArcPasswordField(props?: UIArcPasswordFieldProps): unknown;
export function UIArcSelect(props: UIArcSelectProps): unknown;
export function UIArcListbox(props: UIArcListboxProps): unknown;
export function UIArcCombobox(props: UIArcComboboxProps): unknown;
export function UIArcAutocomplete(props: UIArcAutocompleteProps): unknown;
export function UIArcCalendar(props?: UIArcCalendarProps): unknown;
export function UIArcRangeCalendar(props?: UIArcRangeCalendarProps): unknown;
export function UIArcDatePicker(props?: UIArcDatePickerProps): unknown;
export function UIArcDateRangePicker(props?: UIArcDateRangePickerProps): unknown;
export function UIArcTimePicker(props?: UIArcTimePickerProps): unknown;
export function UIArcColorPicker(props?: UIArcColorPickerProps): unknown;
export function UIArcColorWell(props?: UIArcColorWellProps): unknown;
export function UIArcAccordion(props: UIArcAccordionProps): unknown;
export function UIArcCollapsible(props: UIArcCollapsibleProps): unknown;
export function UIArcTabs(props: UIArcTabsProps): unknown;
export function UIArcNavigationMenu(props: UIArcNavigationMenuProps): unknown;
export function UIArcDialog(props?: UIArcDialogProps): unknown;
export function UIArcAlertDialog(props: UIArcAlertDialogProps): unknown;
export function UIArcDrawer(props?: UIArcDrawerProps): unknown;
export function UIArcPopover(props?: UIArcPopoverProps): unknown;
export function UIArcPreviewCard(props: UIArcPreviewCardProps): unknown;
export function UIArcTooltip(props: UIArcTooltipProps): unknown;
export function UIArcToast(props?: UIArcToastProps): unknown;
export function UIArcMenu(props: UIArcMenuProps): unknown;
export function UIArcContextMenu(props: UIArcContextMenuProps): unknown;
export function UIArcMenubar(props: UIArcMenubarProps): unknown;
export function UIArcAvatar(props: UIArcAvatarProps): unknown;
export function UIArcMeter(props: UIArcMeterProps): unknown;
export function UIArcProgress(props: UIArcProgressProps): unknown;
export function UIArcScrollArea(props?: UIArcScrollAreaProps): unknown;
export function UIArcSeparator(props?: UIArcSeparatorProps): unknown;
export function uiarcInputFace(t: Tokens, reduceMotion?: boolean): StyleSpec;
export function uiarcPanelFace(t: Tokens, reduceMotion?: boolean): StyleSpec;
export function uiarcRowFace(t: Tokens, reduceMotion?: boolean): StyleSpec;
export function uiarcIconButton(t: Tokens, reduceMotion?: boolean): StyleSpec;
