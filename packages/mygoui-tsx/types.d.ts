// Type declarations for mygoui-tsx.

import type { AnimationSpec, DrawLayer, EventPayload, MenuItemDef, NodeHandle, OverlayMotionSpec, Reactive, RefObject, ScrollFadeSpec, ScrollbarStyleSpec, ShadowSpec, Signal, SliderAppearance, SplitGripSpec, SplitLimitsSpec, SpringOptionsSpec, StyleSpec } from "@mygo-tsx/core";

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

export interface ThemeScopeProps {
  /** Light/dark override for this subtree ("inherit" follows the parent scope). */
  theme?: Reactive<"light" | "dark" | "inherit">;
  /** Boolean light/dark shorthand (used when `theme` is omitted). */
  dark?: Reactive<boolean>;
  accent?: Reactive<AccentName>;
  spacing?: Reactive<number>;
  reduceMotion?: Reactive<boolean>;
  /** Partial built-in palette override (e.g. { surface, accent, danger }). */
  palette?: Reactive<Record<string, unknown>>;
  /** Custom semantic tokens merged over built-in Palette/Tokens. */
  tokens?: Reactive<Record<string, unknown>>;
  /** Alias/additional custom token map merged after `tokens`. */
  extendPalette?: Reactive<Record<string, unknown>>;
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  key?: string | number;
  children?: unknown;
}

export interface ThemeProviderProps extends ThemeScopeProps {
  /** Window-level Appearance bound at the root (or base for nested scopes). */
  appearance?: Appearance;
}

/**
 * Nearest theme scope handle returned by useTheme(): appearance signals,
 * reactive built-in/custom tokens and custom token lookup.
 */
export interface ThemeHandle {
  appearance: Appearance;
  tokens: Tokens;
  dark: () => boolean;
  accent: () => AccentName;
  spacing: () => number;
  reduceMotion: () => boolean;
  token<T = unknown>(name: string, fallback?: T): T | undefined;
  nativePalette: () => Record<string, string | number>;
}

/** Current scoped tokens (alias of useTokens for imperative/test use). */
export function tokens(): Tokens;
/** Nearest theme scope handle: appearance signals, tokens and custom lookup. */
export function useTheme(): ThemeHandle;
/** Nearest theme tokens including built-in Palette and custom tokens. */
export function useTokens(): Tokens;
/** Read one custom token from the nearest theme scope. */
export function useToken<T = unknown>(name: string, fallback?: T): T | undefined;
/** Whether reduced motion is requested in the nearest theme scope. */
export function useReduceMotion(): boolean;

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
  /** Custom semantic tokens registered via ThemeProvider/ThemeScope tokens or extendPalette. */
  [token: string]: unknown;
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
/**
 * Subtree-scoped theme/palette/accent/spacing/custom-token override. Does not
 * affect the window Appearance or sibling subtrees; nested scopes inherit.
 */
export function ThemeScope(props?: ThemeScopeProps): unknown;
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
  /** Mirror controlled state on the native click's frame-synchronous event. */
  syncOnClick?: boolean;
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

export type HeadlessRadioItemStyle =
  | StyleSpec
  | (() => StyleSpec)
  | ((
      state: HeadlessRadioRenderState,
      item: HeadlessRadioOption
    ) => StyleSpec | (() => StyleSpec));

export interface HeadlessRadioGroupProps {
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: HeadlessRadioItemStyle;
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
  leading?: unknown;
  itemRef?: (item: HeadlessRadioOption, index: number) => any;
  rootRef?: (node: any) => void;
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

export type HeadlessToggleItemStyle =
  | StyleSpec
  | (() => StyleSpec)
  | ((
      state: HeadlessToggleRenderState,
      item: HeadlessToggleOption,
      index: number
    ) => StyleSpec | (() => StyleSpec));

export interface HeadlessToggleGroupProps {
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: HeadlessToggleItemStyle;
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
  renderItem?: (
    item: HeadlessToggleOption,
    state: HeadlessToggleRenderState,
    index?: number
  ) => unknown;
  leading?: unknown;
  itemRef?: (item: HeadlessToggleOption, index: number) => any;
  rootRef?: (node: any) => void;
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
  /** Native track/thumb appearance; pointer and keyboard behavior stay native. */
  sliderAppearance?: Reactive<SliderAppearance | undefined>;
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
  ToastStack: typeof HeadlessToastStack;
  Menu: typeof HeadlessMenu;
  ContextMenu: typeof HeadlessContextMenu;
  Menubar: typeof HeadlessMenubar;
  Avatar: typeof HeadlessAvatar;
  Carousel: typeof HeadlessCarousel;
  Meter: typeof HeadlessMeter;
  Progress: typeof HeadlessProgress;
  ScrollArea: typeof HeadlessScrollArea;
  Separator: typeof HeadlessSeparator;
  CopyButton: typeof HeadlessCopyButton;
  ConfirmMorph: typeof HeadlessConfirmMorph;
  InputGroup: typeof HeadlessInputGroup;
  ScrubInput: typeof HeadlessScrubInput;
  InlineEdit: typeof HeadlessInlineEdit;
  ShortcutRecorder: typeof HeadlessShortcutRecorder;
  SearchTokens: typeof HeadlessSearchTokens;
  TagInput: typeof HeadlessTagInput;
  Rating: typeof HeadlessRating;
  FileDropzone: typeof HeadlessFileDropzone;
  FileUpload: typeof HeadlessFileUpload;
  MultiSelect: typeof HeadlessMultiSelect;
  CommandPalette: typeof HeadlessCommandPalette;
  CommandMenu: typeof HeadlessCommandMenu;
  CommandScope: typeof HeadlessCommandScope;
  ContextActions: typeof HeadlessContextActions;
  KeyboardHint: typeof HeadlessKeyboardHint;
  FindBar: typeof HeadlessFindBar;
  UndoRedo: typeof HeadlessUndoRedo;
  Workspace: typeof HeadlessWorkspace;
  SplitPane: typeof HeadlessSplitPane;
  ResizableGroup: typeof HeadlessResizableGroup;
  Sidebar: typeof HeadlessSidebar;
  Inspector: typeof HeadlessInspector;
  NavigationSplitView: typeof HeadlessNavigationSplitView;
  TitleBar: typeof HeadlessTitleBar;
  NavigationStack: typeof HeadlessNavigationStack;
  DocumentTabs: typeof HeadlessDocumentTabs;
  Breadcrumb: typeof HeadlessBreadcrumb;
  BottomSheet: typeof HeadlessBottomSheet;
  ActionSheet: typeof HeadlessActionSheet;
  FloatingPanel: typeof HeadlessFloatingPanel;
  QuickPreview: typeof HeadlessQuickPreview;
  TaskCenter: typeof HeadlessTaskCenter;
  VirtualList: typeof HeadlessVirtualList;
  VirtualGrid: typeof HeadlessVirtualGrid;
  TreeView: typeof HeadlessTreeView;
  BoxSelect: typeof HeadlessBoxSelect;
  ReorderableList: typeof HeadlessReorderableList;
  DataGrid: typeof HeadlessDataGrid;
  SwipeActions: typeof HeadlessSwipeActions;
  LongPress: typeof HeadlessLongPress;
  PullToRefresh: typeof HeadlessPullToRefresh;
  PanZoom: typeof HeadlessPanZoom;
  DropZone: typeof HeadlessDropZone;
  MotionGroup: typeof HeadlessMotionGroup;
  TextMorph: typeof HeadlessTextMorph;
};

// ---------------------------------------------------------------------------
// UIArc styled controls layer (consumes Headless behavior + UIArc tokens)

export type UIArcIconName =
  | "AArrowDown"
  | "AArrowUp"
  | "ALargeSmall"
  | "Accessibility"
  | "Activity"
  | "ActivitySquare"
  | "Ad"
  | "AirVent"
  | "Airplay"
  | "AlarmCheck"
  | "AlarmClock"
  | "AlarmClockCheck"
  | "AlarmClockMinus"
  | "AlarmClockOff"
  | "AlarmClockPlus"
  | "AlarmMinus"
  | "AlarmPlus"
  | "AlarmSmoke"
  | "Album"
  | "AlertCircle"
  | "AlertOctagon"
  | "AlertTriangle"
  | "AlignCenter"
  | "AlignCenterHorizontal"
  | "AlignCenterVertical"
  | "AlignEndHorizontal"
  | "AlignEndVertical"
  | "AlignHorizonalDistributeCenter"
  | "AlignHorizonalDistributeEnd"
  | "AlignHorizonalDistributeStart"
  | "AlignHorizontalDistributeCenter"
  | "AlignHorizontalDistributeEnd"
  | "AlignHorizontalDistributeStart"
  | "AlignHorizontalJustifyCenter"
  | "AlignHorizontalJustifyEnd"
  | "AlignHorizontalJustifyStart"
  | "AlignHorizontalSpaceAround"
  | "AlignHorizontalSpaceBetween"
  | "AlignJustify"
  | "AlignLeft"
  | "AlignRight"
  | "AlignStartHorizontal"
  | "AlignStartVertical"
  | "AlignVerticalDistributeCenter"
  | "AlignVerticalDistributeEnd"
  | "AlignVerticalDistributeStart"
  | "AlignVerticalJustifyCenter"
  | "AlignVerticalJustifyEnd"
  | "AlignVerticalJustifyStart"
  | "AlignVerticalSpaceAround"
  | "AlignVerticalSpaceBetween"
  | "Ambulance"
  | "Ampersand"
  | "Ampersands"
  | "Amphora"
  | "Anchor"
  | "Angle"
  | "Angry"
  | "Annoyed"
  | "Antenna"
  | "Anvil"
  | "Aperture"
  | "AppWindow"
  | "AppWindowMac"
  | "Apple"
  | "Archive"
  | "ArchiveArrowDown"
  | "ArchiveArrowUp"
  | "ArchiveRestore"
  | "ArchiveX"
  | "AreaChart"
  | "Armchair"
  | "ArmenianDram"
  | "ArrowBigDown"
  | "ArrowBigDownDash"
  | "ArrowBigLeft"
  | "ArrowBigLeftDash"
  | "ArrowBigRight"
  | "ArrowBigRightDash"
  | "ArrowBigUp"
  | "ArrowBigUpDash"
  | "ArrowDown"
  | "ArrowDown01"
  | "ArrowDown0_1"
  | "ArrowDown10"
  | "ArrowDown1_0"
  | "ArrowDownAZ"
  | "ArrowDownAz"
  | "ArrowDownCircle"
  | "ArrowDownFromLine"
  | "ArrowDownLeft"
  | "ArrowDownLeftFromCircle"
  | "ArrowDownLeftFromSquare"
  | "ArrowDownLeftSquare"
  | "ArrowDownNarrowWide"
  | "ArrowDownRight"
  | "ArrowDownRightFromCircle"
  | "ArrowDownRightFromSquare"
  | "ArrowDownRightSquare"
  | "ArrowDownSquare"
  | "ArrowDownToDot"
  | "ArrowDownToLine"
  | "ArrowDownUp"
  | "ArrowDownWideNarrow"
  | "ArrowDownZA"
  | "ArrowDownZa"
  | "ArrowLeft"
  | "ArrowLeftCircle"
  | "ArrowLeftFromLine"
  | "ArrowLeftRight"
  | "ArrowLeftSquare"
  | "ArrowLeftToLine"
  | "ArrowRight"
  | "ArrowRightCircle"
  | "ArrowRightFromLine"
  | "ArrowRightLeft"
  | "ArrowRightSquare"
  | "ArrowRightToLine"
  | "ArrowUp"
  | "ArrowUp01"
  | "ArrowUp0_1"
  | "ArrowUp10"
  | "ArrowUp1_0"
  | "ArrowUpAZ"
  | "ArrowUpAz"
  | "ArrowUpCircle"
  | "ArrowUpDown"
  | "ArrowUpFromDot"
  | "ArrowUpFromLine"
  | "ArrowUpLeft"
  | "ArrowUpLeftFromCircle"
  | "ArrowUpLeftFromSquare"
  | "ArrowUpLeftSquare"
  | "ArrowUpNarrowWide"
  | "ArrowUpRight"
  | "ArrowUpRightFromCircle"
  | "ArrowUpRightFromSquare"
  | "ArrowUpRightSquare"
  | "ArrowUpSquare"
  | "ArrowUpToLine"
  | "ArrowUpWideNarrow"
  | "ArrowUpZA"
  | "ArrowUpZa"
  | "ArrowsFromAxisDashedHorizontal"
  | "ArrowsFromAxisDashedVertical"
  | "ArrowsFromAxisHorizontal"
  | "ArrowsFromAxisVertical"
  | "ArrowsToAxisDashedHorizontal"
  | "ArrowsToAxisDashedVertical"
  | "ArrowsToAxisHorizontal"
  | "ArrowsToAxisVertical"
  | "ArrowsUpFromLine"
  | "Asterisk"
  | "AsteriskSquare"
  | "Asterism"
  | "Astroid"
  | "AtSign"
  | "Atom"
  | "AudioLines"
  | "AudioLinesOff"
  | "AudioLinesX"
  | "AudioWaveform"
  | "Avocado"
  | "Award"
  | "Axe"
  | "Axis3D"
  | "Axis3d"
  | "AzerbaijaniManat"
  | "Baby"
  | "Backpack"
  | "Bacon"
  | "Badge"
  | "BadgeAlert"
  | "BadgeCent"
  | "BadgeCheck"
  | "BadgeDollarSign"
  | "BadgeEuro"
  | "BadgeExclamationPoint"
  | "BadgeHelp"
  | "BadgeIndianRupee"
  | "BadgeInfo"
  | "BadgeJapaneseYen"
  | "BadgeMinus"
  | "BadgePercent"
  | "BadgePlus"
  | "BadgePoundSterling"
  | "BadgeQuestionMark"
  | "BadgeRussianRuble"
  | "BadgeSwissFranc"
  | "BadgeTurkishLira"
  | "BadgeX"
  | "BaggageClaim"
  | "BallWave"
  | "Balloon"
  | "Ban"
  | "Banana"
  | "Bandage"
  | "BangladeshiTaka"
  | "Banknote"
  | "BanknoteArrowDown"
  | "BanknoteArrowUp"
  | "BanknoteCheck"
  | "BanknoteX"
  | "BarChart"
  | "BarChart2"
  | "BarChart3"
  | "BarChart4"
  | "BarChartBig"
  | "BarChartHorizontal"
  | "BarChartHorizontalBig"
  | "Barcode"
  | "Barrel"
  | "Baseline"
  | "Bath"
  | "Battery"
  | "BatteryCharging"
  | "BatteryExclamationPoint"
  | "BatteryFull"
  | "BatteryLow"
  | "BatteryMedium"
  | "BatteryPlus"
  | "BatteryWarning"
  | "Beaker"
  | "Bean"
  | "BeanOff"
  | "Bed"
  | "BedDouble"
  | "BedSingle"
  | "Beef"
  | "BeefOff"
  | "Beer"
  | "BeerOff"
  | "BelarusianRuble"
  | "Bell"
  | "BellCheck"
  | "BellDot"
  | "BellElectric"
  | "BellMinus"
  | "BellOff"
  | "BellPlus"
  | "BellRing"
  | "BetweenHorizonalEnd"
  | "BetweenHorizonalStart"
  | "BetweenHorizontalEnd"
  | "BetweenHorizontalStart"
  | "BetweenVerticalEnd"
  | "BetweenVerticalStart"
  | "BicepsFlexed"
  | "Bike"
  | "Binary"
  | "Binoculars"
  | "Biohazard"
  | "Bird"
  | "Birdhouse"
  | "Bitcoin"
  | "Blend"
  | "Blender"
  | "Blinds"
  | "Blocks"
  | "Bluetooth"
  | "BluetoothConnected"
  | "BluetoothOff"
  | "BluetoothSearching"
  | "Bold"
  | "Bolt"
  | "Bomb"
  | "Bone"
  | "BoneFracture"
  | "Book"
  | "BookA"
  | "BookAlert"
  | "BookAudio"
  | "BookBookmark"
  | "BookCheck"
  | "BookCopy"
  | "BookDashed"
  | "BookDown"
  | "BookExclamationPoint"
  | "BookHeadphones"
  | "BookHeart"
  | "BookImage"
  | "BookKey"
  | "BookLock"
  | "BookMarked"
  | "BookMinus"
  | "BookOpen"
  | "BookOpenCheck"
  | "BookOpenText"
  | "BookPlus"
  | "BookSearch"
  | "BookTemplate"
  | "BookText"
  | "BookType"
  | "BookUp"
  | "BookUp2"
  | "BookUser"
  | "BookX"
  | "Bookmark"
  | "BookmarkCheck"
  | "BookmarkMinus"
  | "BookmarkOff"
  | "BookmarkPlus"
  | "BookmarkX"
  | "BoomBox"
  | "Bot"
  | "BotCheck"
  | "BotMessageSquare"
  | "BotMinus"
  | "BotOff"
  | "BotPlus"
  | "BotX"
  | "BottleWine"
  | "BowArrow"
  | "Box"
  | "BoxSelect"
  | "Boxes"
  | "BoxesLinked"
  | "Braces"
  | "Brackets"
  | "Brain"
  | "BrainCircuit"
  | "BrainCog"
  | "BrainOff"
  | "Brand"
  | "BrickWall"
  | "BrickWallFire"
  | "BrickWallShield"
  | "Bridge"
  | "Briefcase"
  | "BriefcaseBusiness"
  | "BriefcaseConveyorBelt"
  | "BriefcaseMedical"
  | "BriefcasePlus"
  | "BringToFront"
  | "Broccoli"
  | "Broom"
  | "BroomSparkles"
  | "Brush"
  | "BrushCleaning"
  | "Bubbles"
  | "Bug"
  | "BugOff"
  | "BugPlay"
  | "Building"
  | "Building2"
  | "BuildingComplex"
  | "BuildingComplexPlus"
  | "Bus"
  | "BusFront"
  | "CPU"
  | "CPUAi"
  | "Cable"
  | "CableCar"
  | "Cake"
  | "CakeSlice"
  | "Calculator"
  | "Calendar"
  | "Calendar1"
  | "CalendarArrowDown"
  | "CalendarArrowLeft"
  | "CalendarArrowRight"
  | "CalendarArrowUp"
  | "CalendarCheck"
  | "CalendarCheck2"
  | "CalendarChevronsLeft"
  | "CalendarChevronsRight"
  | "CalendarClock"
  | "CalendarCog"
  | "CalendarDays"
  | "CalendarFold"
  | "CalendarHeart"
  | "CalendarMinus"
  | "CalendarMinus2"
  | "CalendarOff"
  | "CalendarPlus"
  | "CalendarPlus2"
  | "CalendarRange"
  | "CalendarSearch"
  | "CalendarSync"
  | "CalendarX"
  | "CalendarX2"
  | "Calendars"
  | "Camera"
  | "CameraOff"
  | "Can"
  | "CanSoda"
  | "CandlestickChart"
  | "Candy"
  | "CandyCane"
  | "CandyOff"
  | "Cannabis"
  | "CannabisOff"
  | "Cap"
  | "Captions"
  | "CaptionsOff"
  | "Car"
  | "CarBattery"
  | "CarFront"
  | "CarTaxiFront"
  | "Caravan"
  | "CardSim"
  | "CaretsFromAxisDashedHorizontal"
  | "CaretsFromAxisDashedVertical"
  | "CaretsFromAxisHorizontal"
  | "CaretsFromAxisVertical"
  | "CaretsToAxisDashedHorizontal"
  | "CaretsToAxisDashedVertical"
  | "CaretsToAxisHorizontal"
  | "CaretsToAxisVertical"
  | "Carrot"
  | "Carton"
  | "CartonOff"
  | "CaseLower"
  | "CaseSensitive"
  | "CaseUpper"
  | "CassetteTape"
  | "Cast"
  | "Castle"
  | "Cat"
  | "Cctv"
  | "CctvOff"
  | "Certificate"
  | "ChartArea"
  | "ChartBar"
  | "ChartBarBig"
  | "ChartBarDecreasing"
  | "ChartBarIncreasing"
  | "ChartBarStacked"
  | "ChartBellCurve"
  | "ChartCandlestick"
  | "ChartColumn"
  | "ChartColumnBig"
  | "ChartColumnDecreasing"
  | "ChartColumnIncreasing"
  | "ChartColumnStacked"
  | "ChartGantt"
  | "ChartLine"
  | "ChartNetwork"
  | "ChartNoAxesColumn"
  | "ChartNoAxesColumnDecreasing"
  | "ChartNoAxesColumnIncreasing"
  | "ChartNoAxesCombined"
  | "ChartNoAxesGantt"
  | "ChartPie"
  | "ChartQuadrant"
  | "ChartRadar"
  | "ChartScatter"
  | "ChartSpline"
  | "Check"
  | "CheckCheck"
  | "CheckCircle"
  | "CheckCircle2"
  | "CheckLine"
  | "CheckSquare"
  | "CheckSquare2"
  | "Cheese"
  | "ChefHat"
  | "Cherry"
  | "ChessBishop"
  | "ChessKing"
  | "ChessKnight"
  | "ChessPawn"
  | "ChessQueen"
  | "ChessRook"
  | "ChevronDown"
  | "ChevronDownCircle"
  | "ChevronDownSquare"
  | "ChevronFirst"
  | "ChevronLast"
  | "ChevronLeft"
  | "ChevronLeftCircle"
  | "ChevronLeftSquare"
  | "ChevronRight"
  | "ChevronRightCircle"
  | "ChevronRightSquare"
  | "ChevronUp"
  | "ChevronUpCircle"
  | "ChevronUpSquare"
  | "ChevronsDown"
  | "ChevronsDownUp"
  | "ChevronsFromAxisDashedHorizontal"
  | "ChevronsFromAxisDashedVertical"
  | "ChevronsFromAxisHorizontal"
  | "ChevronsFromAxisVertical"
  | "ChevronsLeft"
  | "ChevronsLeftRight"
  | "ChevronsLeftRightEllipsis"
  | "ChevronsRight"
  | "ChevronsRightLeft"
  | "ChevronsToAxisDashedHorizontal"
  | "ChevronsToAxisDashedVertical"
  | "ChevronsToAxisHorizontal"
  | "ChevronsToAxisVertical"
  | "ChevronsUp"
  | "ChevronsUpDown"
  | "Chrome"
  | "Chromium"
  | "Church"
  | "Cigarette"
  | "CigaretteOff"
  | "Cinema"
  | "Circle"
  | "CircleAlert"
  | "CircleArrowDown"
  | "CircleArrowDownLeftExit"
  | "CircleArrowDownRightExit"
  | "CircleArrowLeft"
  | "CircleArrowOutDownLeft"
  | "CircleArrowOutDownRight"
  | "CircleArrowOutUpLeft"
  | "CircleArrowOutUpRight"
  | "CircleArrowRight"
  | "CircleArrowUp"
  | "CircleArrowUpLeftExit"
  | "CircleArrowUpRightExit"
  | "CircleBounce"
  | "CircleCheck"
  | "CircleCheckBig"
  | "CircleChevronDown"
  | "CircleChevronLeft"
  | "CircleChevronRight"
  | "CircleChevronUp"
  | "CircleChevronsDown"
  | "CircleChevronsLeft"
  | "CircleChevronsRight"
  | "CircleChevronsUp"
  | "CircleDashed"
  | "CircleDashedCheck"
  | "CircleDivide"
  | "CircleDollarSign"
  | "CircleDot"
  | "CircleDotDashed"
  | "CircleEllipsis"
  | "CircleEqual"
  | "CircleEuro"
  | "CircleExclamationPoint"
  | "CircleFadingArrowUp"
  | "CircleFadingCheck"
  | "CircleFadingPlay"
  | "CircleFadingPlus"
  | "CircleGauge"
  | "CircleHelp"
  | "CircleLetterA"
  | "CircleLetterB"
  | "CircleLetterC"
  | "CircleLetterD"
  | "CircleLetterE"
  | "CircleLetterF"
  | "CircleLetterG"
  | "CircleLetterH"
  | "CircleLetterI"
  | "CircleLetterJ"
  | "CircleLetterK"
  | "CircleLetterL"
  | "CircleLetterM"
  | "CircleLetterN"
  | "CircleLetterO"
  | "CircleLetterP"
  | "CircleLetterPOff"
  | "CircleLetterQ"
  | "CircleLetterR"
  | "CircleLetterS"
  | "CircleLetterT"
  | "CircleLetterU"
  | "CircleLetterV"
  | "CircleLetterW"
  | "CircleLetterX"
  | "CircleLetterY"
  | "CircleLetterZ"
  | "CircleMinus"
  | "CircleOff"
  | "CircleParking"
  | "CircleParkingOff"
  | "CirclePause"
  | "CirclePercent"
  | "CirclePersonArmsSpread"
  | "CirclePile"
  | "CirclePlay"
  | "CirclePlus"
  | "CirclePoundSterling"
  | "CirclePower"
  | "CircleQuestionMark"
  | "CircleSlash"
  | "CircleSlash2"
  | "CircleSlashed"
  | "CircleSmall"
  | "CircleStar"
  | "CircleStop"
  | "CircleUser"
  | "CircleUserRound"
  | "CircleX"
  | "CircuitBoard"
  | "Citrus"
  | "Clapperboard"
  | "ClefAlto"
  | "ClefBass"
  | "ClefTreble"
  | "Clipboard"
  | "ClipboardCheck"
  | "ClipboardClock"
  | "ClipboardCopy"
  | "ClipboardEdit"
  | "ClipboardList"
  | "ClipboardMinus"
  | "ClipboardPaste"
  | "ClipboardPen"
  | "ClipboardPenLine"
  | "ClipboardPlus"
  | "ClipboardSignature"
  | "ClipboardType"
  | "ClipboardX"
  | "Clock"
  | "Clock1"
  | "Clock10"
  | "Clock11"
  | "Clock12"
  | "Clock2"
  | "Clock3"
  | "Clock4"
  | "Clock5"
  | "Clock6"
  | "Clock7"
  | "Clock8"
  | "Clock9"
  | "ClockAlert"
  | "ClockArrowDown"
  | "ClockArrowLeft"
  | "ClockArrowRight"
  | "ClockArrowUp"
  | "ClockCheck"
  | "ClockExclamationPoint"
  | "ClockFading"
  | "ClockPlus"
  | "ClosedCaption"
  | "Cloud"
  | "CloudAlert"
  | "CloudBackup"
  | "CloudCheck"
  | "CloudCog"
  | "CloudDownload"
  | "CloudDrizzle"
  | "CloudExclamationPoint"
  | "CloudFog"
  | "CloudHail"
  | "CloudLightning"
  | "CloudMoon"
  | "CloudMoonRain"
  | "CloudOff"
  | "CloudRain"
  | "CloudRainWind"
  | "CloudSnow"
  | "CloudSun"
  | "CloudSunRain"
  | "CloudSync"
  | "CloudUpload"
  | "Cloudy"
  | "Clover"
  | "Club"
  | "Code"
  | "Code2"
  | "CodeSquare"
  | "CodeXML"
  | "Codepen"
  | "Codesandbox"
  | "Coffee"
  | "Cog"
  | "Coins"
  | "Columns"
  | "Columns2"
  | "Columns3"
  | "Columns3Cog"
  | "Columns4"
  | "ColumnsSettings"
  | "Combine"
  | "Command"
  | "Compass"
  | "Component"
  | "Computer"
  | "ConciergeBell"
  | "Cone"
  | "Construction"
  | "Contact"
  | "Contact2"
  | "ContactRound"
  | "Container"
  | "Contrast"
  | "Cookie"
  | "CookingPot"
  | "Copy"
  | "CopyCheck"
  | "CopyMinus"
  | "CopyPlus"
  | "CopySlash"
  | "CopyX"
  | "Copyleft"
  | "Copyright"
  | "CornerDownLeft"
  | "CornerDownRight"
  | "CornerLeftDown"
  | "CornerLeftUp"
  | "CornerRightDown"
  | "CornerRightUp"
  | "CornerUpLeft"
  | "CornerUpRight"
  | "CreativeCommons"
  | "CreditCard"
  | "CreditCardCheck"
  | "CreditCardMinus"
  | "CreditCardPlus"
  | "CreditCardReader"
  | "CreditCardX"
  | "Croissant"
  | "Crop"
  | "Cross"
  | "Crosshair"
  | "Crown"
  | "Cuboid"
  | "CupSoda"
  | "Cupcake"
  | "CurlyBraces"
  | "Currency"
  | "Cylinder"
  | "Dam"
  | "Database"
  | "DatabaseArrowDown"
  | "DatabaseArrowUp"
  | "DatabaseBackup"
  | "DatabaseCheck"
  | "DatabaseCog"
  | "DatabaseMinus"
  | "DatabasePlus"
  | "DatabaseSearch"
  | "DatabaseX"
  | "DatabaseZap"
  | "DecimalsArrowLeft"
  | "DecimalsArrowRight"
  | "Delete"
  | "Dessert"
  | "DiagramFlowHorizontal"
  | "DiagramFlowVertical"
  | "Diameter"
  | "Diamond"
  | "DiamondMinus"
  | "DiamondPercent"
  | "DiamondPlus"
  | "Dice1"
  | "Dice2"
  | "Dice3"
  | "Dice4"
  | "Dice5"
  | "Dice6"
  | "Dices"
  | "Diff"
  | "Disc"
  | "Disc2"
  | "Disc3"
  | "DiscAlbum"
  | "Divide"
  | "DivideCircle"
  | "DivideSquare"
  | "Dna"
  | "DnaOff"
  | "Dock"
  | "Dog"
  | "Doghouse"
  | "DollarSign"
  | "Dome"
  | "Donut"
  | "DoorClosed"
  | "DoorClosedCog"
  | "DoorClosedLocked"
  | "DoorClosedPackage"
  | "DoorOpen"
  | "DoorStairwell"
  | "Dot"
  | "DotSquare"
  | "Download"
  | "DownloadCloud"
  | "DraftingCompass"
  | "Drama"
  | "Dribbble"
  | "Drill"
  | "Drone"
  | "Droplet"
  | "DropletOff"
  | "Droplets"
  | "Drum"
  | "Drumstick"
  | "Dumbbell"
  | "Ear"
  | "EarOff"
  | "Earbuds"
  | "EarbudsOff"
  | "Earth"
  | "EarthLock"
  | "Eclipse"
  | "Edit"
  | "Edit2"
  | "Edit3"
  | "Egg"
  | "EggFried"
  | "EggOff"
  | "EighthNote"
  | "EighthNotes"
  | "Eject"
  | "Ellipse"
  | "Ellipsis"
  | "EllipsisVertical"
  | "EmiratiDirham"
  | "Engine"
  | "Equal"
  | "EqualApproximately"
  | "EqualApproximatelyNot"
  | "EqualNot"
  | "EqualSquare"
  | "Eraser"
  | "EthernetPort"
  | "Euro"
  | "EvCharger"
  | "ExclamationMark"
  | "Expand"
  | "ExternalLink"
  | "Eye"
  | "EyeClosed"
  | "EyeDashed"
  | "EyeOff"
  | "FaceAngry"
  | "FaceExpressionless"
  | "FaceGrinning"
  | "FaceNeutral"
  | "FaceSlightlyFrowning"
  | "FaceSlightlySmiling"
  | "FaceSlightlySmilingPlus"
  | "Facebook"
  | "Factory"
  | "Fan"
  | "FastForward"
  | "Faucet"
  | "Feather"
  | "Fence"
  | "FerrisWheel"
  | "Figma"
  | "File"
  | "FileArchive"
  | "FileAudio"
  | "FileAudio2"
  | "FileAxis3D"
  | "FileAxis3d"
  | "FileBadge"
  | "FileBadge2"
  | "FileBarChart"
  | "FileBarChart2"
  | "FileBox"
  | "FileBraces"
  | "FileBracesCorner"
  | "FileChartColumn"
  | "FileChartColumnIncreasing"
  | "FileChartLine"
  | "FileChartPie"
  | "FileCheck"
  | "FileCheck2"
  | "FileCheckCorner"
  | "FileClock"
  | "FileCode"
  | "FileCode2"
  | "FileCodeCorner"
  | "FileCog"
  | "FileCog2"
  | "FileDatabase"
  | "FileDiff"
  | "FileDigit"
  | "FileDown"
  | "FileEdit"
  | "FileExclamationPoint"
  | "FileHeadphone"
  | "FileHeart"
  | "FileImage"
  | "FileInput"
  | "FileJSON"
  | "FileJSON2"
  | "FileKey"
  | "FileKey2"
  | "FileLineChart"
  | "FileLock"
  | "FileLock2"
  | "FileMinus"
  | "FileMinus2"
  | "FileMinusCorner"
  | "FileMusic"
  | "FileOutput"
  | "FilePen"
  | "FilePenLine"
  | "FilePieChart"
  | "FilePlay"
  | "FilePlus"
  | "FilePlus2"
  | "FilePlusCorner"
  | "FileQuestion"
  | "FileQuestionMark"
  | "FileScan"
  | "FileSearch"
  | "FileSearch2"
  | "FileSearchCorner"
  | "FileSignal"
  | "FileSignature"
  | "FileSliders"
  | "FileSpreadsheet"
  | "FileStack"
  | "FileSymlink"
  | "FileTerminal"
  | "FileText"
  | "FileType"
  | "FileType2"
  | "FileTypeCorner"
  | "FileUp"
  | "FileUser"
  | "FileVideo"
  | "FileVideo2"
  | "FileVideoCamera"
  | "FileVolume"
  | "FileVolume2"
  | "FileWarning"
  | "FileX"
  | "FileX2"
  | "FileXCorner"
  | "Files"
  | "Film"
  | "Filter"
  | "FilterX"
  | "Fingerprint"
  | "FingerprintPattern"
  | "FireExtinguisher"
  | "Fish"
  | "FishOff"
  | "FishSymbol"
  | "FishingHook"
  | "FishingRod"
  | "Flag"
  | "FlagOff"
  | "FlagTriangleLeft"
  | "FlagTriangleRight"
  | "Flame"
  | "FlameKindling"
  | "Flashlight"
  | "FlashlightOff"
  | "FlaskConical"
  | "FlaskConicalOff"
  | "FlaskRound"
  | "FlipHorizontal"
  | "FlipHorizontal2"
  | "FlipVertical"
  | "FlipVertical2"
  | "Flower"
  | "Flower2"
  | "Focus"
  | "FoldHorizontal"
  | "FoldVertical"
  | "Folder"
  | "FolderArchive"
  | "FolderBookmark"
  | "FolderCheck"
  | "FolderClock"
  | "FolderClosed"
  | "FolderCode"
  | "FolderCog"
  | "FolderCog2"
  | "FolderDot"
  | "FolderDown"
  | "FolderEdit"
  | "FolderGit"
  | "FolderGit2"
  | "FolderHeart"
  | "FolderInput"
  | "FolderKanban"
  | "FolderKey"
  | "FolderLock"
  | "FolderMinus"
  | "FolderOpen"
  | "FolderOpenDot"
  | "FolderOutput"
  | "FolderPen"
  | "FolderPlus"
  | "FolderRoot"
  | "FolderSearch"
  | "FolderSearch2"
  | "FolderSymlink"
  | "FolderSync"
  | "FolderTree"
  | "FolderUp"
  | "FolderUser"
  | "FolderUsers"
  | "FolderX"
  | "Folders"
  | "Footprints"
  | "ForkKnife"
  | "ForkKnifeCrossed"
  | "Forklift"
  | "Form"
  | "FormInput"
  | "Forward"
  | "Frame"
  | "Framer"
  | "Frown"
  | "Fuel"
  | "Fullscreen"
  | "FunctionSquare"
  | "Funnel"
  | "FunnelPlus"
  | "FunnelX"
  | "GPU"
  | "Galaxy"
  | "GalleryHorizontal"
  | "GalleryHorizontalEnd"
  | "GalleryThumbnails"
  | "GalleryVertical"
  | "GalleryVerticalEnd"
  | "Gamepad"
  | "Gamepad2"
  | "GamepadDirectional"
  | "GanttChart"
  | "GanttChartSquare"
  | "GapHorizontal"
  | "GapVertical"
  | "Gauge"
  | "GaugeCircle"
  | "Gavel"
  | "Gem"
  | "GeorgianLari"
  | "Germ"
  | "GermOff"
  | "Ghost"
  | "Gift"
  | "GitBranch"
  | "GitBranchMinus"
  | "GitBranchPlus"
  | "GitCommit"
  | "GitCommitHorizontal"
  | "GitCommitVertical"
  | "GitCompare"
  | "GitCompareArrows"
  | "GitFork"
  | "GitGraph"
  | "GitMerge"
  | "GitMergeConflict"
  | "GitPullRequest"
  | "GitPullRequestArrow"
  | "GitPullRequestClosed"
  | "GitPullRequestCreate"
  | "GitPullRequestCreateArrow"
  | "GitPullRequestDraft"
  | "Github"
  | "Gitlab"
  | "GlassWater"
  | "Glasses"
  | "Globe"
  | "Globe2"
  | "GlobeBan"
  | "GlobeCheck"
  | "GlobeCode"
  | "GlobeLock"
  | "GlobeOff"
  | "GlobePlus"
  | "GlobeX"
  | "Goal"
  | "Grab"
  | "GraduationCap"
  | "Grape"
  | "GraphHub"
  | "GraphRing"
  | "GraphStar"
  | "Grid"
  | "Grid2X2"
  | "Grid2X2Check"
  | "Grid2X2Plus"
  | "Grid2X2X"
  | "Grid2x2"
  | "Grid2x2Check"
  | "Grid2x2Plus"
  | "Grid2x2X"
  | "Grid3X3"
  | "Grid3x2"
  | "Grid3x3"
  | "Grid3x3Off"
  | "Grip"
  | "GripHorizontal"
  | "GripVertical"
  | "Groceries"
  | "Group"
  | "Guitar"
  | "GuitarElectric"
  | "HalfNote"
  | "Ham"
  | "Hamburger"
  | "Hammer"
  | "Hand"
  | "HandCoins"
  | "HandFist"
  | "HandGrab"
  | "HandHeart"
  | "HandHelping"
  | "HandMetal"
  | "HandPlatter"
  | "HandTruck"
  | "Handbag"
  | "HandleBottomRight"
  | "Handshake"
  | "HardDrive"
  | "HardDriveDownload"
  | "HardDriveUpload"
  | "HardHat"
  | "Hash"
  | "HatGlasses"
  | "Haze"
  | "Hd"
  | "HdmiPort"
  | "Heading"
  | "Heading1"
  | "Heading2"
  | "Heading3"
  | "Heading4"
  | "Heading5"
  | "Heading6"
  | "HeadphoneOff"
  | "Headphones"
  | "Headset"
  | "Heart"
  | "HeartCrack"
  | "HeartHandshake"
  | "HeartMinus"
  | "HeartOff"
  | "HeartPlus"
  | "HeartPulse"
  | "HeartX"
  | "Heater"
  | "Helicopter"
  | "HelpCircle"
  | "HelpingHand"
  | "Hexagon"
  | "Highlighter"
  | "HikingStick"
  | "History"
  | "HockeyStick"
  | "Home"
  | "Hop"
  | "HopOff"
  | "Hospital"
  | "HotAirBalloon"
  | "Hotel"
  | "Hourglass"
  | "HourglassCog"
  | "House"
  | "HouseArrowLeft"
  | "HouseArrowRight"
  | "HouseCog"
  | "HouseHeart"
  | "HousePlug"
  | "HousePlus"
  | "HouseWifi"
  | "Houses"
  | "IDCard"
  | "IDCardLanyard"
  | "IceCream"
  | "IceCream2"
  | "IceCreamBowl"
  | "IceCreamCone"
  | "Image"
  | "ImageDown"
  | "ImageMinus"
  | "ImageOff"
  | "ImagePlay"
  | "ImagePlus"
  | "ImageUp"
  | "ImageUpscale"
  | "Images"
  | "Import"
  | "Inbox"
  | "Indent"
  | "IndentDecrease"
  | "IndentIncrease"
  | "IndianRupee"
  | "Infinity"
  | "Info"
  | "Inspect"
  | "InspectionPanel"
  | "Instagram"
  | "Italic"
  | "IterationCcw"
  | "IterationCw"
  | "IvBag"
  | "JapaneseYen"
  | "JerseyPound"
  | "Joystick"
  | "Kanban"
  | "KanbanSquare"
  | "KanbanSquareDashed"
  | "Kayak"
  | "KazakhTenge"
  | "Key"
  | "KeyRound"
  | "KeySquare"
  | "Keyboard"
  | "KeyboardMusic"
  | "KeyboardOff"
  | "Lambda"
  | "Lamp"
  | "LampCeiling"
  | "LampDesk"
  | "LampFloor"
  | "LampWallDown"
  | "LampWallUp"
  | "LandPlot"
  | "Landmark"
  | "Languages"
  | "Laptop"
  | "Laptop2"
  | "LaptopMinimal"
  | "LaptopMinimalCheck"
  | "Laser"
  | "Lasso"
  | "LassoSelect"
  | "Laugh"
  | "LayerArrowDown"
  | "LayerArrowUp"
  | "Layers"
  | "Layers2"
  | "Layers3"
  | "LayersArrowDown"
  | "LayersArrowUp"
  | "LayersMinus"
  | "LayersPlus"
  | "Layout"
  | "LayoutArrowDown"
  | "LayoutArrowRight"
  | "LayoutDashboard"
  | "LayoutFreeform"
  | "LayoutGrid"
  | "LayoutGridCircles"
  | "LayoutGridPlus"
  | "LayoutList"
  | "LayoutPanelLeft"
  | "LayoutPanelTop"
  | "LayoutTemplate"
  | "Leaf"
  | "LeafyGreen"
  | "Lectern"
  | "Lens"
  | "LensConcave"
  | "LensConvex"
  | "LetterA"
  | "LetterB"
  | "LetterC"
  | "LetterD"
  | "LetterE"
  | "LetterF"
  | "LetterG"
  | "LetterH"
  | "LetterI"
  | "LetterJ"
  | "LetterK"
  | "LetterL"
  | "LetterM"
  | "LetterN"
  | "LetterO"
  | "LetterP"
  | "LetterQ"
  | "LetterR"
  | "LetterS"
  | "LetterSpacing"
  | "LetterT"
  | "LetterText"
  | "LetterU"
  | "LetterV"
  | "LetterW"
  | "LetterX"
  | "LetterY"
  | "LetterZ"
  | "Letters"
  | "Library"
  | "LibraryBig"
  | "LibrarySquare"
  | "LifeBuoy"
  | "Ligature"
  | "Lightbulb"
  | "LightbulbOff"
  | "Lighthouse"
  | "LineChart"
  | "LineDotBottomVertical"
  | "LineDotLeftHorizontal"
  | "LineDotRightHorizontal"
  | "LineDotTopVertical"
  | "LineHeight"
  | "LineSquiggle"
  | "LineStyle"
  | "Link"
  | "Link2"
  | "Link2Off"
  | "Linkedin"
  | "List"
  | "ListCheck"
  | "ListChecks"
  | "ListChevronsDownUp"
  | "ListChevronsUpDown"
  | "ListClock"
  | "ListCollapse"
  | "ListEnd"
  | "ListFilter"
  | "ListFilterPlus"
  | "ListIndentDecrease"
  | "ListIndentIncrease"
  | "ListMinus"
  | "ListMusic"
  | "ListOrdered"
  | "ListPlus"
  | "ListRestart"
  | "ListSortAscending"
  | "ListSortDescending"
  | "ListStart"
  | "ListTodo"
  | "ListTree"
  | "ListVideo"
  | "ListX"
  | "Loader"
  | "Loader2"
  | "LoaderCircle"
  | "LoaderPinwheel"
  | "Locate"
  | "LocateFixed"
  | "LocateOff"
  | "LocationEdit"
  | "Lock"
  | "LockKeyhole"
  | "LockKeyholeOpen"
  | "LockOpen"
  | "LogIn"
  | "LogOut"
  | "Logs"
  | "Lollipop"
  | "Luggage"
  | "MSquare"
  | "Magnet"
  | "Mail"
  | "MailBadge"
  | "MailCheck"
  | "MailClock"
  | "MailDot"
  | "MailExclamationPoint"
  | "MailMinus"
  | "MailOpen"
  | "MailPen"
  | "MailPlus"
  | "MailQuestion"
  | "MailQuestionMark"
  | "MailSearch"
  | "MailWarning"
  | "MailX"
  | "Mailbox"
  | "Mails"
  | "Mango"
  | "Map"
  | "MapMinus"
  | "MapPin"
  | "MapPinCheck"
  | "MapPinCheckInside"
  | "MapPinHouse"
  | "MapPinMinus"
  | "MapPinMinusInside"
  | "MapPinOff"
  | "MapPinPen"
  | "MapPinPlus"
  | "MapPinPlusInside"
  | "MapPinSearch"
  | "MapPinX"
  | "MapPinXInside"
  | "MapPinned"
  | "MapPlus"
  | "Margin"
  | "MarginBottom"
  | "MarginHorizontal"
  | "MarginLeft"
  | "MarginRight"
  | "MarginTop"
  | "MarginVertical"
  | "Mars"
  | "MarsStroke"
  | "Martini"
  | "Maximize"
  | "Maximize2"
  | "Medal"
  | "Megaphone"
  | "MegaphoneOff"
  | "Meh"
  | "MemoryStick"
  | "Menu"
  | "MenuSquare"
  | "Merge"
  | "MessageCircle"
  | "MessageCircleCheck"
  | "MessageCircleCode"
  | "MessageCircleDashed"
  | "MessageCircleDashedCheck"
  | "MessageCircleExclamationPoint"
  | "MessageCircleHeart"
  | "MessageCircleMore"
  | "MessageCircleOff"
  | "MessageCirclePlus"
  | "MessageCircleQuestion"
  | "MessageCircleQuestionMark"
  | "MessageCircleReply"
  | "MessageCircleText"
  | "MessageCircleWarning"
  | "MessageCircleX"
  | "MessageSquare"
  | "MessageSquareCheck"
  | "MessageSquareCode"
  | "MessageSquareDashed"
  | "MessageSquareDiff"
  | "MessageSquareDot"
  | "MessageSquareExclamationPoint"
  | "MessageSquareHeart"
  | "MessageSquareLock"
  | "MessageSquareMore"
  | "MessageSquareOff"
  | "MessageSquarePlus"
  | "MessageSquareQuote"
  | "MessageSquareReply"
  | "MessageSquareShare"
  | "MessageSquareText"
  | "MessageSquareWarning"
  | "MessageSquareX"
  | "MessagesCircle"
  | "MessagesSquare"
  | "Metronome"
  | "Mic"
  | "Mic2"
  | "MicAudioLines"
  | "MicOff"
  | "MicSignal"
  | "MicVocal"
  | "Microchip"
  | "Microscope"
  | "Microwave"
  | "MidiPort"
  | "Milestone"
  | "Milk"
  | "MilkOff"
  | "Minimize"
  | "Minimize2"
  | "Minus"
  | "MinusCircle"
  | "MinusSquare"
  | "MirrorRectangular"
  | "MirrorRound"
  | "Monitor"
  | "MonitorActivity"
  | "MonitorCheck"
  | "MonitorCloud"
  | "MonitorCog"
  | "MonitorDot"
  | "MonitorDown"
  | "MonitorOff"
  | "MonitorPause"
  | "MonitorPc"
  | "MonitorPlay"
  | "MonitorSmartphone"
  | "MonitorSpeaker"
  | "MonitorStop"
  | "MonitorUp"
  | "MonitorX"
  | "Moon"
  | "MoonStar"
  | "Mop"
  | "MopSparkles"
  | "Moped"
  | "MoreHorizontal"
  | "MoreVertical"
  | "Mosque"
  | "Motorbike"
  | "MoundShovel"
  | "Mountain"
  | "MountainSnow"
  | "Mouse"
  | "MouseLeft"
  | "MouseOff"
  | "MousePointer"
  | "MousePointer2"
  | "MousePointer2Off"
  | "MousePointerBan"
  | "MousePointerClick"
  | "MousePointerSquare"
  | "MousePointerSquareDashed"
  | "MouseRight"
  | "Mouth"
  | "MouthOff"
  | "Move"
  | "Move3D"
  | "Move3d"
  | "MoveDiagonal"
  | "MoveDiagonal2"
  | "MoveDown"
  | "MoveDownLeft"
  | "MoveDownRight"
  | "MoveHorizontal"
  | "MoveLeft"
  | "MoveRight"
  | "MoveUp"
  | "MoveUpLeft"
  | "MoveUpRight"
  | "MoveVertical"
  | "Music"
  | "Music2"
  | "Music3"
  | "Music4"
  | "NFC"
  | "Navigation"
  | "Navigation2"
  | "Navigation2Off"
  | "NavigationOff"
  | "NepaliRupee"
  | "Network"
  | "Newspaper"
  | "NigerianNaira"
  | "NonBinary"
  | "Notebook"
  | "NotebookDot"
  | "NotebookPen"
  | "NotebookTabs"
  | "NotebookText"
  | "NotepadText"
  | "NotepadTextDashed"
  | "Numbers"
  | "Nut"
  | "NutOff"
  | "Octagon"
  | "OctagonAlert"
  | "OctagonExclamationPoint"
  | "OctagonMinus"
  | "OctagonPause"
  | "OctagonX"
  | "Omega"
  | "Opacity"
  | "Option"
  | "Orbit"
  | "Origami"
  | "Outdent"
  | "Package"
  | "Package2"
  | "PackageCheck"
  | "PackageMinus"
  | "PackageOpen"
  | "PackagePen"
  | "PackagePlus"
  | "PackageQuestionMark"
  | "PackageSearch"
  | "PackageX"
  | "PaintBucket"
  | "PaintRoller"
  | "Paintbrush"
  | "Paintbrush2"
  | "PaintbrushVertical"
  | "Palette"
  | "Palmtree"
  | "Panda"
  | "PanelBottom"
  | "PanelBottomClose"
  | "PanelBottomDashed"
  | "PanelBottomInactive"
  | "PanelBottomOpen"
  | "PanelLeft"
  | "PanelLeftClose"
  | "PanelLeftDashed"
  | "PanelLeftInactive"
  | "PanelLeftOpen"
  | "PanelLeftRightDashed"
  | "PanelRight"
  | "PanelRightClose"
  | "PanelRightDashed"
  | "PanelRightInactive"
  | "PanelRightOpen"
  | "PanelTop"
  | "PanelTopBottomDashed"
  | "PanelTopClose"
  | "PanelTopDashed"
  | "PanelTopInactive"
  | "PanelTopOpen"
  | "PanelsLeftBottom"
  | "PanelsLeftRight"
  | "PanelsRightBottom"
  | "PanelsTopBottom"
  | "PanelsTopLeft"
  | "PaperBag"
  | "Paperclip"
  | "Parasol"
  | "Parentheses"
  | "Park"
  | "ParkingCircle"
  | "ParkingCircleOff"
  | "ParkingMeter"
  | "ParkingSquare"
  | "ParkingSquareOff"
  | "PartyPopper"
  | "Pause"
  | "PauseCircle"
  | "PauseOctagon"
  | "PawPrint"
  | "PcCase"
  | "Pen"
  | "PenBox"
  | "PenLine"
  | "PenOff"
  | "PenSquare"
  | "PenTool"
  | "Pencil"
  | "PencilLine"
  | "PencilOff"
  | "PencilRuler"
  | "PencilSparkles"
  | "Pentagon"
  | "Percent"
  | "PercentCircle"
  | "PercentDiamond"
  | "PercentSquare"
  | "PerfumeBottle"
  | "PersonStanding"
  | "Phi"
  | "PhilippinePeso"
  | "Phone"
  | "PhoneCall"
  | "PhoneForwarded"
  | "PhoneIncoming"
  | "PhoneLog"
  | "PhoneMissed"
  | "PhoneOff"
  | "PhoneOutgoing"
  | "Pi"
  | "PiSquare"
  | "Piano"
  | "Pickaxe"
  | "PictureInPicture"
  | "PictureInPicture2"
  | "PieChart"
  | "PiggyBank"
  | "Pilcrow"
  | "PilcrowLeft"
  | "PilcrowRight"
  | "PilcrowSquare"
  | "Pill"
  | "PillBottle"
  | "Pin"
  | "PinOff"
  | "Pipette"
  | "Pizza"
  | "Plane"
  | "PlaneLanding"
  | "PlaneTakeoff"
  | "PlantPot"
  | "Play"
  | "PlayCircle"
  | "PlayOff"
  | "PlaySquare"
  | "PlayingCard"
  | "PlayingCards"
  | "PlayingCardsFan"
  | "Plug"
  | "Plug2"
  | "PlugZap"
  | "PlugZap2"
  | "Plus"
  | "PlusCircle"
  | "PlusSquare"
  | "Pocket"
  | "PocketKnife"
  | "Podcast"
  | "Podium"
  | "Pointer"
  | "PointerOff"
  | "Popcorn"
  | "Popsicle"
  | "PoundSterling"
  | "Power"
  | "PowerCircle"
  | "PowerOff"
  | "PowerSquare"
  | "Presentation"
  | "Printer"
  | "Printer3d"
  | "PrinterCheck"
  | "PrinterX"
  | "Projector"
  | "Proportions"
  | "Puzzle"
  | "Pyramid"
  | "QRCode"
  | "QuestionMark"
  | "Quote"
  | "Rabbit"
  | "Radar"
  | "Radiation"
  | "Radical"
  | "Radio"
  | "RadioOff"
  | "RadioReceiver"
  | "RadioTower"
  | "Radius"
  | "RailSymbol"
  | "Rainbow"
  | "Rat"
  | "Ratio"
  | "Receipt"
  | "ReceiptCent"
  | "ReceiptEuro"
  | "ReceiptIndianRupee"
  | "ReceiptJapaneseYen"
  | "ReceiptPoundSterling"
  | "ReceiptRussianRuble"
  | "ReceiptSwissFranc"
  | "ReceiptText"
  | "ReceiptTurkishLira"
  | "RectangleCircle"
  | "RectangleEllipsis"
  | "RectangleGoggles"
  | "RectangleHorizontal"
  | "RectangleVertical"
  | "Recycle"
  | "Redo"
  | "Redo2"
  | "RedoDot"
  | "RefreshCcw"
  | "RefreshCcwDot"
  | "RefreshCw"
  | "RefreshCwOff"
  | "Refrigerator"
  | "Regex"
  | "RemoveFormatting"
  | "Repeat"
  | "Repeat1"
  | "Repeat2"
  | "RepeatOff"
  | "Replace"
  | "ReplaceAll"
  | "Reply"
  | "ReplyAll"
  | "Rewind"
  | "Ribbon"
  | "Road"
  | "RobotArm"
  | "RobotVacuum"
  | "Rocket"
  | "RockingChair"
  | "RollerCoaster"
  | "Rose"
  | "Rotate3D"
  | "Rotate3d"
  | "RotateCcw"
  | "RotateCcwClock"
  | "RotateCcwKey"
  | "RotateCcwSquare"
  | "RotateCw"
  | "RotateCwClock"
  | "RotateCwFadingClock"
  | "RotateCwSquare"
  | "Route"
  | "RouteArrowRight"
  | "RouteOff"
  | "Router"
  | "Rows"
  | "Rows2"
  | "Rows3"
  | "Rows4"
  | "Rss"
  | "RugbyBall"
  | "Ruler"
  | "RulerDimensionLine"
  | "RussianRuble"
  | "Sailboat"
  | "Salad"
  | "Sandwich"
  | "Satellite"
  | "SatelliteDish"
  | "SaudiRiyal"
  | "Save"
  | "SaveAll"
  | "SaveCheck"
  | "SaveOff"
  | "SavePen"
  | "SavePlus"
  | "Scale"
  | "Scale3D"
  | "Scale3d"
  | "Scaling"
  | "Scan"
  | "ScanBarcode"
  | "ScanBox"
  | "ScanEye"
  | "ScanFace"
  | "ScanHeart"
  | "ScanLine"
  | "ScanQRCode"
  | "ScanSearch"
  | "ScanSquare"
  | "ScanText"
  | "ScatterChart"
  | "School"
  | "School2"
  | "Scissors"
  | "ScissorsLineDashed"
  | "ScissorsSquare"
  | "ScissorsSquareDashedBottom"
  | "Scooter"
  | "ScratchBlocks"
  | "ScreenShare"
  | "ScreenShareOff"
  | "Screw"
  | "Scroll"
  | "ScrollText"
  | "Search"
  | "SearchAlert"
  | "SearchCheck"
  | "SearchCode"
  | "SearchExclamationPoint"
  | "SearchLarge"
  | "SearchSlash"
  | "SearchX"
  | "Section"
  | "Send"
  | "SendHorizonal"
  | "SendHorizontal"
  | "SendToBack"
  | "SeparatorHorizontal"
  | "SeparatorVertical"
  | "Server"
  | "ServerCog"
  | "ServerCrash"
  | "ServerNas"
  | "ServerOff"
  | "ServerPlus"
  | "Settings"
  | "Settings2"
  | "Shapes"
  | "Share"
  | "Share2"
  | "Sheet"
  | "Shell"
  | "ShelvingUnit"
  | "Shield"
  | "ShieldAlert"
  | "ShieldBan"
  | "ShieldCheck"
  | "ShieldClose"
  | "ShieldCog"
  | "ShieldCogCorner"
  | "ShieldEllipsis"
  | "ShieldExclamationPoint"
  | "ShieldHalf"
  | "ShieldHouse"
  | "ShieldKeyhole"
  | "ShieldLock"
  | "ShieldMinus"
  | "ShieldOff"
  | "ShieldPlus"
  | "ShieldQuestion"
  | "ShieldQuestionMark"
  | "ShieldUser"
  | "ShieldX"
  | "Ship"
  | "ShipCargo"
  | "ShipWheel"
  | "Shirt"
  | "ShoppingBag"
  | "ShoppingBasket"
  | "ShoppingCart"
  | "ShoppingCartMinus"
  | "ShoppingCartPlus"
  | "Shovel"
  | "ShowerHead"
  | "Shredder"
  | "Shrimp"
  | "ShrimpOff"
  | "Shrink"
  | "Shrub"
  | "Shuffle"
  | "Sidebar"
  | "SidebarClose"
  | "SidebarOpen"
  | "Sigma"
  | "SigmaSquare"
  | "Signal"
  | "SignalHigh"
  | "SignalLow"
  | "SignalMedium"
  | "SignalZero"
  | "Signature"
  | "Signpost"
  | "SignpostBig"
  | "Siren"
  | "SirenOff"
  | "SixteenthNotes"
  | "SkipBack"
  | "SkipForward"
  | "Skull"
  | "Slack"
  | "Slash"
  | "SlashSquare"
  | "Slice"
  | "Sliders"
  | "SlidersHorizontal"
  | "SlidersVertical"
  | "Smartphone"
  | "SmartphoneCharging"
  | "SmartphoneNFC"
  | "SmartphoneUserRound"
  | "Smile"
  | "SmilePlus"
  | "Snail"
  | "Snowflake"
  | "SoapDispenserDroplet"
  | "Sofa"
  | "SolarPanel"
  | "SortAsc"
  | "SortDesc"
  | "Soup"
  | "Space"
  | "Spade"
  | "Sparkle"
  | "Sparkles"
  | "Speaker"
  | "Speech"
  | "SpellCheck"
  | "SpellCheck2"
  | "Spline"
  | "SplinePointer"
  | "Split"
  | "SplitSquareHorizontal"
  | "SplitSquareVertical"
  | "Spool"
  | "SportShoe"
  | "Spotlight"
  | "SprayCan"
  | "Sprout"
  | "Square"
  | "SquareActivity"
  | "SquareArrowDown"
  | "SquareArrowDownEnter"
  | "SquareArrowDownExit"
  | "SquareArrowDownLeft"
  | "SquareArrowDownLeftEnter"
  | "SquareArrowDownLeftExit"
  | "SquareArrowDownRight"
  | "SquareArrowDownRightEnter"
  | "SquareArrowDownRightExit"
  | "SquareArrowLeft"
  | "SquareArrowLeftEnter"
  | "SquareArrowLeftExit"
  | "SquareArrowOutDownLeft"
  | "SquareArrowOutDownRight"
  | "SquareArrowOutUpLeft"
  | "SquareArrowOutUpRight"
  | "SquareArrowRight"
  | "SquareArrowRightEnter"
  | "SquareArrowRightExit"
  | "SquareArrowUp"
  | "SquareArrowUpEnter"
  | "SquareArrowUpExit"
  | "SquareArrowUpLeft"
  | "SquareArrowUpLeftEnter"
  | "SquareArrowUpLeftExit"
  | "SquareArrowUpRight"
  | "SquareArrowUpRightEnter"
  | "SquareArrowUpRightExit"
  | "SquareAsterisk"
  | "SquareAxisDashedHorizontal"
  | "SquareAxisDashedVertical"
  | "SquareAxisHorizontal"
  | "SquareAxisVertical"
  | "SquareBookmark"
  | "SquareBottomDashedScissors"
  | "SquareCenterlineDashedHorizontal"
  | "SquareCenterlineDashedVertical"
  | "SquareChartGantt"
  | "SquareCheck"
  | "SquareCheckBig"
  | "SquareChevronDown"
  | "SquareChevronLeft"
  | "SquareChevronRight"
  | "SquareChevronUp"
  | "SquareChevronsDown"
  | "SquareChevronsLeft"
  | "SquareChevronsRight"
  | "SquareChevronsUp"
  | "SquareCode"
  | "SquareDashed"
  | "SquareDashedBottom"
  | "SquareDashedBottomCode"
  | "SquareDashedKanban"
  | "SquareDashedMousePointer"
  | "SquareDashedPlus"
  | "SquareDashedSearch"
  | "SquareDashedText"
  | "SquareDashedTopSolid"
  | "SquareDashedX"
  | "SquareDashedXCorner"
  | "SquareDimensions"
  | "SquareDivide"
  | "SquareDot"
  | "SquareEqual"
  | "SquareExclamationPoint"
  | "SquareFunction"
  | "SquareGantt"
  | "SquareGanttChart"
  | "SquareKanban"
  | "SquareKanbanDashed"
  | "SquareKanbanPlus"
  | "SquareLetterA"
  | "SquareLetterB"
  | "SquareLetterC"
  | "SquareLetterD"
  | "SquareLetterE"
  | "SquareLetterF"
  | "SquareLetterG"
  | "SquareLetterH"
  | "SquareLetterI"
  | "SquareLetterJ"
  | "SquareLetterK"
  | "SquareLetterL"
  | "SquareLetterM"
  | "SquareLetterN"
  | "SquareLetterO"
  | "SquareLetterP"
  | "SquareLetterPOff"
  | "SquareLetterQ"
  | "SquareLetterR"
  | "SquareLetterS"
  | "SquareLetterT"
  | "SquareLetterU"
  | "SquareLetterV"
  | "SquareLetterW"
  | "SquareLetterX"
  | "SquareLetterY"
  | "SquareLetterZ"
  | "SquareLibrary"
  | "SquareM"
  | "SquareMenu"
  | "SquareMinus"
  | "SquareMousePointer"
  | "SquareOff"
  | "SquarePadding"
  | "SquarePaddingBottom"
  | "SquarePaddingHorizontal"
  | "SquarePaddingLeft"
  | "SquarePaddingRight"
  | "SquarePaddingTop"
  | "SquarePaddingVertical"
  | "SquareParking"
  | "SquareParkingOff"
  | "SquarePause"
  | "SquarePen"
  | "SquarePercent"
  | "SquarePi"
  | "SquarePilcrow"
  | "SquarePlay"
  | "SquarePlus"
  | "SquarePower"
  | "SquareRadical"
  | "SquareRoundCorner"
  | "SquareScissors"
  | "SquareSigma"
  | "SquareSlash"
  | "SquareSparkles"
  | "SquareSplitHorizontal"
  | "SquareSplitVertical"
  | "SquareSquare"
  | "SquareStack"
  | "SquareStar"
  | "SquareStop"
  | "SquareTerminal"
  | "SquareText"
  | "SquareUser"
  | "SquareUserRound"
  | "SquareX"
  | "SquaresExclude"
  | "SquaresIntersect"
  | "SquaresSubtract"
  | "SquaresUnite"
  | "Squircle"
  | "SquircleDashed"
  | "Squirrel"
  | "Stamp"
  | "Star"
  | "StarCheck"
  | "StarHalf"
  | "StarMinus"
  | "StarOff"
  | "StarPlus"
  | "StarX"
  | "Stars"
  | "StepBack"
  | "StepForward"
  | "Stethoscope"
  | "Sticker"
  | "StickyNote"
  | "StickyNoteCheck"
  | "StickyNoteMinus"
  | "StickyNoteOff"
  | "StickyNotePlus"
  | "StickyNoteX"
  | "StickyNotes"
  | "Stone"
  | "StopCircle"
  | "Store"
  | "StretchHorizontal"
  | "StretchVertical"
  | "Strikethrough"
  | "StrokeLineCapButt"
  | "StrokeLineCapRound"
  | "StrokeLineCapSquare"
  | "StrokeLineJoinBevel"
  | "StrokeLineJoinMiter"
  | "StrokeLineJoinRound"
  | "StrokeWidth"
  | "Subscript"
  | "Subtitles"
  | "Summary"
  | "Sun"
  | "SunDim"
  | "SunMedium"
  | "SunMoon"
  | "SunSnow"
  | "Sunrise"
  | "Sunset"
  | "Superscript"
  | "SwatchBook"
  | "SwissFranc"
  | "SwitchCamera"
  | "Sword"
  | "Swords"
  | "Syringe"
  | "TV"
  | "TV2"
  | "TVMinimal"
  | "TVMinimalPlay"
  | "Table"
  | "Table2"
  | "TableCellsMerge"
  | "TableCellsSplit"
  | "TableColumnsSplit"
  | "TableConfig"
  | "TableOfContents"
  | "TableProperties"
  | "TableRowsSplit"
  | "Tablet"
  | "TabletSmartphone"
  | "Tablets"
  | "Tag"
  | "TagPlus"
  | "TagX"
  | "Tags"
  | "Tally1"
  | "Tally2"
  | "Tally3"
  | "Tally4"
  | "Tally5"
  | "Tangent"
  | "Target"
  | "Telescope"
  | "Tent"
  | "TentTree"
  | "Terminal"
  | "TerminalSquare"
  | "TestTube"
  | "TestTube2"
  | "TestTubeDiagonal"
  | "TestTubes"
  | "Text"
  | "TextAlignCenter"
  | "TextAlignEnd"
  | "TextAlignJustify"
  | "TextAlignJustifyCenter"
  | "TextAlignJustifyEnd"
  | "TextAlignJustifyStart"
  | "TextAlignStart"
  | "TextCursor"
  | "TextCursorInput"
  | "TextInitial"
  | "TextPen"
  | "TextQuote"
  | "TextSearch"
  | "TextSelect"
  | "TextSelection"
  | "TextWrap"
  | "Theater"
  | "Thermometer"
  | "ThermometerSnowflake"
  | "ThermometerSun"
  | "ThumbsDown"
  | "ThumbsUp"
  | "TicTacToe"
  | "Ticket"
  | "TicketCheck"
  | "TicketMinus"
  | "TicketPercent"
  | "TicketPlus"
  | "TicketSlash"
  | "TicketX"
  | "Tickets"
  | "TicketsPlane"
  | "Timeline"
  | "Timer"
  | "TimerOff"
  | "TimerReset"
  | "ToggleLeft"
  | "ToggleRight"
  | "Toilet"
  | "Tombstone"
  | "ToolCase"
  | "Toolbox"
  | "Toothbrush"
  | "ToothbrushSparkles"
  | "Tornado"
  | "Torus"
  | "Touchpad"
  | "TouchpadOff"
  | "TowelRack"
  | "TowerControl"
  | "ToyBrick"
  | "Tractor"
  | "TrafficCone"
  | "Trailer"
  | "Train"
  | "TrainFront"
  | "TrainFrontTunnel"
  | "TrainTrack"
  | "TramFront"
  | "Transgender"
  | "Trash"
  | "Trash2"
  | "TrashOff"
  | "TreeDeciduous"
  | "TreePalm"
  | "TreePine"
  | "Trees"
  | "Trello"
  | "TrendingDown"
  | "TrendingUp"
  | "TrendingUpDown"
  | "Triangle"
  | "TriangleAlert"
  | "TriangleDashed"
  | "TriangleExclamationPoint"
  | "TriangleRight"
  | "TrianglesCenterlineDashedHorizontal"
  | "TrianglesCenterlineDashedVertical"
  | "Trophy"
  | "Truck"
  | "TruckElectric"
  | "TubeLotion"
  | "TurkishLira"
  | "Turntable"
  | "Turtle"
  | "Twitch"
  | "Twitter"
  | "Type"
  | "TypeOutline"
  | "USB"
  | "USBCPort"
  | "Umbrella"
  | "UmbrellaOff"
  | "Underline"
  | "Undo"
  | "Undo2"
  | "UndoDot"
  | "UnfoldHorizontal"
  | "UnfoldVertical"
  | "Ungroup"
  | "University"
  | "Unlink"
  | "Unlink2"
  | "Unlock"
  | "UnlockKeyhole"
  | "Unplug"
  | "Upload"
  | "UploadCloud"
  | "User"
  | "User2"
  | "UserCheck"
  | "UserCheck2"
  | "UserCircle"
  | "UserCircle2"
  | "UserCog"
  | "UserCog2"
  | "UserExclamationPoint"
  | "UserGroup"
  | "UserKey"
  | "UserLock"
  | "UserMinus"
  | "UserMinus2"
  | "UserPen"
  | "UserPlus"
  | "UserPlus2"
  | "UserRound"
  | "UserRoundArrowLeft"
  | "UserRoundCheck"
  | "UserRoundCog"
  | "UserRoundExclamationPoint"
  | "UserRoundGroup"
  | "UserRoundKey"
  | "UserRoundMinus"
  | "UserRoundPen"
  | "UserRoundPlus"
  | "UserRoundSearch"
  | "UserRoundShield"
  | "UserRoundStar"
  | "UserRoundX"
  | "UserSearch"
  | "UserShield"
  | "UserSquare"
  | "UserSquare2"
  | "UserStar"
  | "UserX"
  | "UserX2"
  | "Users"
  | "Users2"
  | "UsersCollaboration"
  | "UsersRound"
  | "UsersRoundCollaboration"
  | "Utensils"
  | "UtensilsCrossed"
  | "UtilityPole"
  | "Van"
  | "Variable"
  | "Vault"
  | "VectorPolygon"
  | "VectorSquare"
  | "Vegan"
  | "VenetianMask"
  | "Venus"
  | "VenusAndMars"
  | "Verified"
  | "Vibrate"
  | "VibrateOff"
  | "Video"
  | "VideoOff"
  | "Videotape"
  | "View"
  | "Virus"
  | "VirusOff"
  | "Voicemail"
  | "Volleyball"
  | "Volume"
  | "Volume1"
  | "Volume2"
  | "VolumeOff"
  | "VolumeX"
  | "Vote"
  | "Wallet"
  | "Wallet2"
  | "WalletCards"
  | "WalletMinimal"
  | "Wallpaper"
  | "Wand"
  | "Wand2"
  | "WandSparkles"
  | "Warehouse"
  | "WarehouseWaves"
  | "WashingMachine"
  | "Watch"
  | "Waves"
  | "WavesArrowDown"
  | "WavesArrowUp"
  | "WavesHorizontal"
  | "WavesLadder"
  | "WavesVertical"
  | "Waypoints"
  | "Webcam"
  | "WebcamOff"
  | "Webhook"
  | "WebhookOff"
  | "Weight"
  | "WeightTilde"
  | "Wheat"
  | "WheatOff"
  | "Whistle"
  | "WholeWord"
  | "Wifi"
  | "WifiCog"
  | "WifiHigh"
  | "WifiLock"
  | "WifiLow"
  | "WifiOff"
  | "WifiPen"
  | "WifiSync"
  | "WifiZero"
  | "Wind"
  | "WindArrowDown"
  | "WindArrowUp"
  | "Wine"
  | "WineOff"
  | "Workflow"
  | "Worm"
  | "WrapText"
  | "Wrench"
  | "WrenchOff"
  | "X"
  | "XCircle"
  | "XLineTop"
  | "XOctagon"
  | "XSquare"
  | "Youtube"
  | "Zap"
  | "ZapOff"
  | "ZodiacAquarius"
  | "ZodiacAries"
  | "ZodiacCancer"
  | "ZodiacCapricorn"
  | "ZodiacGemini"
  | "ZodiacLeo"
  | "ZodiacLibra"
  | "ZodiacOphiuchus"
  | "ZodiacPisces"
  | "ZodiacSagittarius"
  | "ZodiacScorpio"
  | "ZodiacTaurus"
  | "ZodiacVirgo"
  | "ZoomIn"
  | "ZoomOut";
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
export type UIArcCheckboxStateProps = UIArcTriStateCheckboxProps;
export interface UIArcCheckboxGroupProps extends HeadlessCheckboxGroupProps {}
export interface UIArcRadioOption extends HeadlessRadioOption {
  description?: string;
  meta?: string;
}
export interface UIArcSwitchProps extends HeadlessSwitchProps {
  description?: Reactive<string>;
  trackLabel?: string;
}
export interface UIArcToggleProps extends HeadlessToggleProps {}
export interface UIArcToggleGroupProps extends HeadlessToggleGroupProps {}
export interface UIArcRadioGroupProps extends HeadlessRadioGroupProps {
  bordered?: boolean;
  items?: UIArcRadioOption[];
  renderItem?: HeadlessRadioGroupProps["renderItem"];
}
export interface UIArcSliderProps extends HeadlessSliderProps {}
export interface UIArcRangeSliderProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  low?: Reactive<number>;
  high?: Reactive<number>;
  defaultLow?: number;
  defaultHigh?: number;
  min?: number;
  max?: number;
  step?: number;
  sliderAppearance?: Reactive<SliderAppearance | undefined>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  format?: (value: number) => string;
  onLowChange?: (value: number) => void;
  onHighChange?: (value: number) => void;
  onChange?: (low: number, high: number) => void;
}
export interface UIArcStepperProps {
  style?: StyleSpec | (() => StyleSpec);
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
  onChange?: (value: number) => void;
}
export interface UIArcToolbarProps extends HeadlessToolbarProps {}

export function UIArcButton(props?: UIArcButtonProps): unknown;
export function UIArcCheckbox(props?: UIArcCheckboxProps): unknown;
export function UIArcTriStateCheckbox(props?: UIArcTriStateCheckboxProps): unknown;
export const UIArcCheckboxState: typeof UIArcTriStateCheckbox;
export function UIArcCheckboxGroup(props: UIArcCheckboxGroupProps): unknown;
export function UIArcSwitch(props?: UIArcSwitchProps): unknown;
export function UIArcToggle(props?: UIArcToggleProps): unknown;
export function UIArcToggleGroup(props?: UIArcToggleGroupProps): unknown;
export function UIArcRadioGroup(props?: UIArcRadioGroupProps): unknown;
export function UIArcSlider(props?: UIArcSliderProps): unknown;
export function UIArcRangeSlider(props?: UIArcRangeSliderProps): unknown;
export function UIArcToolbar(props?: UIArcToolbarProps): unknown;

export const UIArc: {
  Button: typeof UIArcButton;
  Checkbox: typeof UIArcCheckbox;
  TriStateCheckbox: typeof UIArcTriStateCheckbox;
  CheckboxState: typeof UIArcTriStateCheckbox;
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
  NumberInput: typeof UIArcNumberField;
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
  TabsUnderline: typeof UIArcTabsUnderline;
  NavigationMenu: typeof UIArcNavigationMenu;
  Dialog: typeof UIArcDialog;
  AlertDialog: typeof UIArcAlertDialog;
  Drawer: typeof UIArcDrawer;
  Popover: typeof UIArcPopover;
  PreviewCard: typeof UIArcPreviewCard;
  HoverCard: typeof UIArcHoverCard;
  Tooltip: typeof UIArcTooltip;
  Toast: typeof UIArcToast;
  ToastStack: typeof UIArcToastStack;
  Menu: typeof UIArcMenu;
  ContextMenu: typeof UIArcContextMenu;
  DrawnContextMenu: typeof UIArcDrawnContextMenu;
  Menubar: typeof UIArcMenubar;
  Avatar: typeof UIArcAvatar;
  AvatarGroup: typeof UIArcAvatarGroup;
  Meter: typeof UIArcMeter;
  Progress: typeof UIArcProgress;
  ProgressWith: typeof UIArcProgressWith;
  ProgressCircle: typeof UIArcProgressCircle;
  Spinner: typeof UIArcSpinner;
  ScrollArea: typeof UIArcScrollArea;
  Separator: typeof UIArcSeparator;
  SearchInput: typeof UIArcSearchInput;
  TextArea: typeof UIArcTextArea;
  DecimalInput: typeof UIArcDecimalInput;
  ScrubInput: typeof UIArcScrubInput;
  Rating: typeof UIArcRating;
  FileDropzone: typeof UIArcFileDropzone;
  FileUpload: typeof UIArcFileUpload;
  InlineEdit: typeof UIArcInlineEdit;
  ShortcutRecorder: typeof UIArcShortcutRecorder;
  MultiSelect: typeof UIArcMultiSelect;
  TagInput: typeof UIArcTagInput;
  CopyButton: typeof UIArcCopyButton;
  Link: typeof UIArcLink;
  ButtonGroup: typeof UIArcButtonGroup;
  ActionButton: typeof UIArcActionButton;
  SegmentedControl: typeof UIArcSegmentedControl;
  ChipGroup: typeof UIArcChipGroup;
  RadioCards: typeof UIArcRadioCards;
  ConfirmMorph: typeof UIArcConfirmMorph;
  Badge: typeof UIArcBadge;
  BadgeAnchor: typeof UIArcBadgeAnchor;
  Kbd: typeof UIArcKbd;
  Tag: typeof UIArcTag;
  StatusDot: typeof UIArcStatusDot;
  Alert: typeof UIArcAlert;
  Callout: typeof UIArcCallout;
  Banner: typeof UIArcBanner;
  Skeleton: typeof UIArcSkeleton;
  LoadingOverlay: typeof UIArcLoadingOverlay;
  EmptyState: typeof UIArcEmptyState;
  Result: typeof UIArcResult;
  Card: typeof UIArcCard;
  Surface: typeof UIArcSurface;
  ExpandableCard: typeof UIArcExpandableCard;
  CodeBlock: typeof UIArcCodeBlock;
  Snippet: typeof UIArcSnippet;
  Timeline: typeof UIArcTimeline;
  AnimatedCounter: typeof UIArcAnimatedCounter;
  TextShimmer: typeof UIArcTextShimmer;
  TextReveal: typeof UIArcTextReveal;
  TextMorph: typeof UIArcTextMorph;
  SlotText: typeof UIArcSlotText;
  JsonViewer: typeof UIArcJsonViewer;
  MarkdownView: typeof UIArcMarkdownView;
  MarkdownStream: typeof UIArcMarkdownStream;
  DiffViewer: typeof UIArcDiffViewer;
  LogViewer: typeof UIArcLogViewer;
  ChatThread: typeof UIArcChatThread;
  CommentThread: typeof UIArcCommentThread;
  NotificationCenter: typeof UIArcNotificationCenter;
  Carousel: typeof UIArcCarousel;
  ImageCompare: typeof UIArcImageCompare;
  Sheet: typeof UIArcSheet;
  Popconfirm: typeof UIArcPopconfirm;
  DropdownMenu: typeof UIArcDropdownMenu;
  SplitButton: typeof UIArcSplitButton;
  CommandPalette: typeof UIArcCommandPalette;
  Flyout: typeof UIArcFlyout;
  VirtualList: typeof UIArcVirtualList;
  TreeView: typeof UIArcTreeView;
  DataTable: typeof UIArcDataTable;
  ReorderableList: typeof UIArcReorderableList;
  TreeTable: typeof UIArcTreeTable;
  FilterToolbar: typeof UIArcFilterToolbar;
  FilterableCollection: typeof UIArcFilterableCollection;
  Breadcrumb: typeof UIArcBreadcrumb;
  Pagination: typeof UIArcPagination;
  Steps: typeof UIArcSteps;
  DocumentTabs: typeof UIArcDocumentTabs;
  TitleBar: typeof UIArcTitleBar;
  Scaffold: typeof UIArcScaffold;
  Sidebar: typeof UIArcSidebar;
  SplitPane: typeof UIArcSplitPane;
  ToolbarBar: typeof UIArcToolbarBar;
  StatusBar: typeof UIArcStatusBar;
  ThemeUtilities: typeof UIArcThemeUtilities;
  BlocksChrome: typeof UIArcBlocksChrome;
  LineChart: typeof UIArcLineChart;
  BarChart: typeof UIArcBarChart;
  DonutChart: typeof UIArcDonutChart;
  Sparkline: typeof UIArcSparkline;
  Gauge: typeof UIArcGauge;
  ActivityHeatmap: typeof UIArcActivityHeatmap;
};

export function uiarcSpring(name: "responsive" | "gentle" | "snappy" | "smooth" | "morph"): SpringOptionsSpec;
export function uiarcSpringMs(ms: number): SpringOptionsSpec;
export function uiarcMotion(reduceMotion?: boolean): Record<string, unknown>;
export function uiarcInputMotion(reduceMotion?: boolean): Record<string, unknown>;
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
  inputStyle?: StyleSpec | (() => StyleSpec);
  /** Backwards-compatible alias for inputStyle. */
  slotStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  errorStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  length?: Reactive<number>;
  groups?: Reactive<number[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  alphanumeric?: boolean;
  validation?: "numeric" | "alpha" | "alphanumeric" | "none";
  masked?: Reactive<boolean>;
  filter?: (char: string) => boolean;
  error?: Reactive<string>;
  invalid?: Reactive<boolean>;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  onSubmit?: () => void;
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
  invalid?: Reactive<boolean>;
  error?: Reactive<string>;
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
  rangeLeft?: () => boolean;
  rangeRight?: () => boolean;
  inMonth?: () => boolean;
  hideOutside?: () => boolean;
  atCursor?: () => boolean;
}
export interface CalendarDayInteraction {
  hovered: () => boolean;
  pressed: () => boolean;
}
export type CalendarDayStyle =
  | StyleSpec
  | (() => StyleSpec)
  | ((day: CalendarDate, state: CalendarDayState) => StyleSpec | (() => StyleSpec));

export interface CalendarBaseProps {
  month?: Reactive<string>;
  defaultMonth?: string;
  onMonthChange?: (month: string) => void;
  months?: Reactive<number>;
  defaultMonths?: number;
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
  todayButtonStyle?: CalendarStyle;
  weekdayRowStyle?: CalendarStyle;
  weekdayStyle?: CalendarStyle;
  gridStyle?: CalendarStyle;
  weekRowStyle?: CalendarStyle;
  dayStyle?: CalendarDayStyle;
  dayTextStyle?: CalendarStyle;
  browse?: boolean;
  showToday?: boolean;
  showHeader?: boolean;
  role?: string;
  headerLayout?: "uiarc" | "centered";
  framed?: boolean;
  dayLayers?: (day: CalendarDate, state: CalendarDayState, interaction: CalendarDayInteraction) => DrawLayer[];
  dayMotion?: AnimationSpec;
  footer?: unknown;
  onToday?: () => void;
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

export interface RangeCalendarController {
  model: unknown;
  selection: unknown;
  onSelect: (value: string) => void;
  onHover: (value: string) => void;
  escape: () => boolean;
  viewProps: CalendarBaseProps;
}
export function useRangeCalendar(props: HeadlessRangeCalendarProps, valueCtrl: unknown): RangeCalendarController;
export function isCompleteRange(range: DateRangeValue): boolean;
export function isRangeEndpoint(range: DateRangeValue, value: string): boolean;

export interface PickerTriggerContext {
  summary: () => string;
  open: () => boolean;
  empty: () => boolean;
  label: () => string;
  onKeyDown: (event: EventPayload) => boolean;
  openPopup: () => void;
  /** Trigger activation handler for manual-anchor overlays. */
  onClick?: () => void;
  /** Attach to the rendered trigger so close restores focus to it. */
  triggerRef?: RefObject<NodeHandle>;
  /** Resolved field invalid state. */
  invalid?: () => boolean;
  /** Resolved field error text. */
  error?: () => string;
  /** Resolved field description text. */
  description?: () => string;
}

export interface DateRangePickerTriggerContext extends PickerTriggerContext {
  /** Toggle the popup (reference Popup Trigger click). */
  toggle: () => void;
  /** Anchor ref attached to the trigger button. */
  triggerRef: RefObject;
}
export const PICKER_POPUP_MOTION: OverlayMotionSpec;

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
  invalid?: Reactive<boolean>;
  error?: Reactive<string>;
  description?: Reactive<string>;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  matchWidth?: Reactive<boolean>;
  style?: StyleSpec | (() => StyleSpec);
  anchorStyle?: StyleSpec | (() => StyleSpec);
  calendarStyle?: StyleSpec | (() => StyleSpec);
  footerStyle?: StyleSpec | (() => StyleSpec);
  footerButtonStyle?: StyleSpec | (() => StyleSpec);
  showFooter?: boolean;
  triggerRender?: (ctx: PickerTriggerContext) => unknown;
  panelLabel?: string;
  todayButtonStyle?: CalendarStyle;
  dayLayers?: (day: CalendarDate, state: CalendarDayState, interaction: CalendarDayInteraction) => DrawLayer[];
  dayMotion?: AnimationSpec;
  browse?: boolean;
  showToday?: boolean;
  role?: string;
  headerLayout?: "uiarc" | "centered";
  framed?: boolean;
  onToday?: () => void;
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
  matchWidth?: Reactive<boolean>;
  style?: StyleSpec | (() => StyleSpec);
  anchorStyle?: StyleSpec | (() => StyleSpec);
  calendarStyle?: StyleSpec | (() => StyleSpec);
  footerStyle?: StyleSpec | (() => StyleSpec);
  footerButtonStyle?: StyleSpec | (() => StyleSpec);
  footerDaysStyle?: StyleSpec | (() => StyleSpec);
  presetStyle?: StyleSpec | (() => StyleSpec);
  presetRailStyle?: StyleSpec | (() => StyleSpec);
  subheadingStyle?: CalendarStyle;
  rangeBandStyle?: (day: CalendarDate, state: CalendarDayState) => StyleSpec;
  showFooter?: boolean;
  showPresets?: boolean;
  triggerRender?: (ctx: DateRangePickerTriggerContext) => unknown;
  panelLabel?: string;
  months?: Reactive<number>;
  defaultMonths?: number;
  todayButtonStyle?: CalendarStyle;
  dayLayers?: (day: CalendarDate, state: CalendarDayState, interaction: CalendarDayInteraction) => DrawLayer[];
  dayMotion?: AnimationSpec;
  browse?: boolean;
  showHeader?: boolean;
  showToday?: boolean;
  role?: string;
  headerLayout?: "uiarc" | "centered";
  framed?: boolean;
  onToday?: () => void;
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
  rowStyle?: StyleSpec | (() => StyleSpec);
  valueTextStyle?: StyleSpec | (() => StyleSpec);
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
  showHsv?: boolean;
  showRgb?: boolean;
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
  itemStyle?: StyleSpec | (() => StyleSpec);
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
  listLeading?: unknown;
  tabRef?: (tab: TabItem, index: number) => any;
  listRef?: (node: any) => void;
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
  triggerOpenStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  indicatorStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  panelMotion?: OverlayMotionSpec;
  panelTitleStyle?: StyleSpec | (() => StyleSpec);
  linkStyle?: StyleSpec | (() => StyleSpec);
  linkLabelStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  hoverDelay?: number;
  closeDelay?: number;
  renderIndicator?: (open: () => boolean) => unknown;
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

export type DrawerSide = "right" | "left" | "bottom" | "top";
export interface HeadlessDrawerProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  side?: DrawerSide;
  label?: Reactive<string>;
  title?: Reactive<string>;
  description?: Reactive<string>;
  children?: unknown;
  actions?: unknown;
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
  /** Override the popup panel accessibility role (e.g. "dialog"). */
  role?: string;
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

// Commands, contextual actions and panel family (Wave 2 overlays/menus)
export interface CommandItem {
  id?: string;
  value?: string;
  label: string;
  group?: string;
  description?: string;
  shortcut?: string;
  keywords?: string[];
  disabled?: boolean;
  danger?: boolean;
  recent?: boolean;
}
export type CommandItemStyle =
  | StyleSpec
  | (() => StyleSpec)
  | ((item: CommandItem) => StyleSpec | (() => StyleSpec));
export function resolveCommandItemStyle(
  style: CommandItemStyle | undefined,
  item: CommandItem
): StyleSpec | (() => StyleSpec) | undefined;
export interface CommandItemView {
  item: CommandItem;
  key: string;
  group: string;
  activeIndex: number;
}
export interface CommandGroupView {
  title: string;
  recent: boolean;
  items: CommandItemView[];
}
export interface CommandScopeEntry {
  id: string;
  parent?: string;
  label: string;
  commands: CommandItem[];
}
export interface CommandScopeRegistration {
  id: string;
  parent?: string;
  label: () => string;
  commands: () => CommandItem[];
}
export interface CommandScope {
  version: Signal<number>;
  register(entry: CommandScopeRegistration): () => void;
  entries(): CommandScopeEntry[];
  pathOf(id: string): string;
}
export function createCommandScope(): CommandScope;
export function asCommandItems(raw: unknown): CommandItem[];
export function commandKey(item: CommandItem): string;
export function commandValue(item: CommandItem): string;
export function collectCommands(
  direct: Reactive<CommandItem[]> | undefined,
  scope: CommandScope | undefined
): CommandItem[];
export function commandMatches(item: CommandItem, query: string): boolean;
export interface CommandGroupingInput {
  items: CommandItem[];
  query: string;
  recentIds: string[];
}
export function groupCommands(input: CommandGroupingInput): CommandGroupView[];
export function selectableCommands(groups: CommandGroupView[]): CommandItem[];

export interface HeadlessCommandScopeProps {
  scope: CommandScope;
  id: string;
  parent?: string;
  label?: Reactive<string>;
  commands: Reactive<CommandItem[]>;
  disabled?: Reactive<boolean>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}
export interface HeadlessCommandPaletteProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  commands?: Reactive<CommandItem[]>;
  scope?: CommandScope;
  label?: Reactive<string>;
  title?: Reactive<string>;
  description?: Reactive<string>;
  inputLabel?: Reactive<string>;
  placeholder?: Reactive<string>;
  query?: Reactive<string>;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  recentIds?: Reactive<string[]>;
  onRecentChange?: (ids: string[]) => void;
  maxRecent?: number;
  onSelect?: (value: string, item: CommandItem) => void;
  emptyText?: Reactive<string>;
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
  role?: string;
  style?: StyleSpec | (() => StyleSpec);
  backdropStyle?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  groupStyle?: StyleSpec | (() => StyleSpec);
  groupLabelStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: CommandItemStyle;
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  shortcutStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionTextStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}
export interface HeadlessCommandMenuProps {
  label?: Reactive<string>;
  menuLabel?: Reactive<string>;
  commands?: Reactive<CommandItem[]>;
  scope?: CommandScope;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  query?: Reactive<string>;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  inputLabel?: Reactive<string>;
  placeholder?: Reactive<string>;
  recentIds?: Reactive<string[]>;
  onRecentChange?: (ids: string[]) => void;
  maxRecent?: number;
  onSelect?: (value: string, item: CommandItem) => void;
  emptyText?: Reactive<string>;
  onOpenChange?: (open: boolean) => void;
  anchorStyle?: StyleSpec | (() => StyleSpec);
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  groupStyle?: StyleSpec | (() => StyleSpec);
  groupLabelStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: CommandItemStyle;
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  shortcutStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export interface ContextActionItem extends MenuItemDef {
  description?: string;
  shortcut?: string;
  radio?: boolean;
  submenu?: ContextActionItem[];
}
export interface ContextActionsTargetState {
  open: () => boolean;
  toggle: () => void;
  openNow: () => void;
}
export interface HeadlessContextActionsProps {
  targetLabel: Reactive<string>;
  items: Reactive<ContextActionItem[]>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  openOn?: "click" | "context" | "both";
  renderTarget?: (state: ContextActionsTargetState) => unknown;
  onOpenChange?: (open: boolean) => void;
  onSelect?: (value: string, item: ContextActionItem) => void;
  style?: StyleSpec | (() => StyleSpec);
  targetStyle?: StyleSpec | (() => StyleSpec);
  menuStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: CommandItemStyle;
  separatorStyle?: StyleSpec | (() => StyleSpec);
  shortcutStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  backdropStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export type BottomSheetSide = "bottom" | "right" | "left";
export interface HeadlessBottomSheetProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  side?: BottomSheetSide;
  label?: Reactive<string>;
  title?: Reactive<string>;
  description?: Reactive<string>;
  children?: unknown;
  actions?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  backdropStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  showClose?: boolean;
  closeLabel?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
}
export interface ActionSheetItem {
  label: string;
  value?: string;
  description?: string;
  danger?: boolean;
  disabled?: boolean;
  separator?: boolean;
}
export interface HeadlessActionSheetProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  title?: Reactive<string>;
  message?: Reactive<string>;
  actions: Reactive<ActionSheetItem[]>;
  cancelLabel?: Reactive<string>;
  showCancel?: boolean;
  onSelect?: (value: string, item: ActionSheetItem) => void;
  onCancel?: () => void;
  onOpenChange?: (open: boolean) => void;
  style?: StyleSpec | (() => StyleSpec);
  backdropStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  messageStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: CommandItemStyle;
  itemLabelStyle?: StyleSpec | (() => StyleSpec);
  itemDescriptionStyle?: StyleSpec | (() => StyleSpec);
  cancelStyle?: StyleSpec | (() => StyleSpec);
  separatorStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export interface FloatingPanelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface FloatingPanelSize {
  width?: number;
  height?: number;
}
export interface HeadlessFloatingPanelProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  bounds?: Reactive<FloatingPanelRect>;
  defaultBounds?: Partial<FloatingPanelRect>;
  onBoundsChange?: (bounds: FloatingPanelRect) => void;
  minimum?: FloatingPanelSize;
  label?: Reactive<string>;
  title?: Reactive<string>;
  triggerLabel?: Reactive<string>;
  triggerContent?: unknown;
  closeLabel?: Reactive<string>;
  showClose?: boolean;
  showTrigger?: boolean;
  triggerStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  moveStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  resizeStyle?: StyleSpec | (() => StyleSpec);
  resizeContent?: unknown;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}
export interface HeadlessQuickPreviewProps {
  triggerLabel: Reactive<string>;
  label?: Reactive<string>;
  title?: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "end";
  offset?: number;
  openOnHover?: boolean;
  showClose?: boolean;
  closeLabel?: Reactive<string>;
  onOpenChange?: (open: boolean) => void;
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}
export interface TaskItem {
  id?: string;
  title: string;
  description?: string;
  status?: string;
  progress?: number;
}
export interface HeadlessTaskCenterProps {
  tasks: Reactive<TaskItem[]>;
  label?: Reactive<string>;
  title?: Reactive<string>;
  triggerLabel?: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  placement?: "bottom" | "top";
  align?: "start" | "end";
  offset?: number;
  emptyText?: Reactive<string>;
  showClose?: boolean;
  closeLabel?: Reactive<string>;
  renderTask?: (task: TaskItem) => unknown;
  onOpenChange?: (open: boolean) => void;
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  itemTitleStyle?: StyleSpec | (() => StyleSpec);
  itemDescriptionStyle?: StyleSpec | (() => StyleSpec);
  itemStatusStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}

export function HeadlessCommandScope(props: HeadlessCommandScopeProps): unknown;
export function HeadlessCommandPalette(props?: HeadlessCommandPaletteProps): unknown;
export function HeadlessCommandMenu(props?: HeadlessCommandMenuProps): unknown;
export function HeadlessContextActions(props: HeadlessContextActionsProps): unknown;
export function HeadlessBottomSheet(props?: HeadlessBottomSheetProps): unknown;
export function HeadlessActionSheet(props: HeadlessActionSheetProps): unknown;
export function HeadlessFloatingPanel(props?: HeadlessFloatingPanelProps): unknown;
export function HeadlessQuickPreview(props: HeadlessQuickPreviewProps): unknown;
export function HeadlessTaskCenter(props: HeadlessTaskCenterProps): unknown;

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
export class UIArcFieldState<T> {
  constructor(value: Signal<T>, validate: (value: T) => string, pending?: () => boolean);
  touched(): boolean;
  touch(): void;
  dirty(): boolean;
  pending(): boolean;
  valid(): boolean;
  error(): string;
  reset(): void;
}
export function NewField<T>(value: Signal<T>, validate: (value: T) => string, pending?: () => boolean): UIArcFieldState<T>;
export class UIArcFormState {
  constructor(...fields: Array<UIArcFieldState<any>>);
  dirty(): boolean;
  pending(): boolean;
  valid(): boolean;
  validate(): boolean;
  reset(): void;
}
export function NewForm(...fields: Array<UIArcFieldState<any>>): UIArcFormState;
export interface UIArcFieldProps extends HeadlessFieldProps {
  state?: UIArcFieldState<any>;
  gate?: boolean;
}
export interface UIArcFieldsetProps extends HeadlessFieldsetProps {}
export interface UIArcFormProps extends HeadlessFormProps {}
export interface UIArcNumberFieldProps extends HeadlessNumberFieldProps {
  prefix?: string;
  suffix?: string;
}
export interface UIArcOTPFieldProps extends HeadlessOTPFieldProps {}
export interface UIArcPasswordFieldProps extends HeadlessPasswordFieldProps {}
export interface UIArcSelectProps extends HeadlessSelectProps {
  placement?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  name?: (value: string) => string;
}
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
export function UIArcTabsUnderline(props: UIArcTabsProps): unknown;
export interface UIArcNavigationMenuProps extends HeadlessNavigationMenuProps {}
export interface UIArcDialogProps extends HeadlessDialogProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}
export interface UIArcAlertDialogProps extends HeadlessAlertDialogProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
  backdropStyle?: StyleSpec | (() => StyleSpec);
  /** Visual/accessibility order of action buttons; default keeps Cancel left of Confirm. */
  buttonOrder?: "cancel-confirm" | "confirm-cancel";
}
export interface UIArcDrawerProps extends HeadlessDrawerProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}
export interface UIArcPopoverProps extends HeadlessPopoverProps {
  title?: Reactive<string>;
  bodyStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  trigger?: unknown;
}
export interface UIArcPreviewCardProps extends Omit<HeadlessPreviewCardProps, "triggerLabel"> {
  /** Built-in trigger caption; optional when a custom trigger is supplied. */
  triggerLabel?: Reactive<string>;
  /** Hover/focus-open delay in ms (reference PreviewCard default 600). */
  delay?: number;
  /** Hover/focus-close delay in ms (reference PreviewCard default 300). */
  closeDelay?: number;
  trigger?: unknown;
}
export type UIArcHoverCardProps = UIArcPreviewCardProps;
export interface UIArcTooltipProps extends HeadlessTooltipProps {
  trigger?: unknown;
  hoverDelay?: number;
  leaveDelay?: number;
  onTriggerClick?: () => void;
  /** Follow the pointer over the anchor (reference TooltipOptions.FollowsPointer). */
  followsPointer?: boolean;
}
export interface UIArcToastProps extends HeadlessToastProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}
export interface UIArcMenuEntry extends MenuItemDef {
  description?: string;
  shortcut?: string;
  radio?: boolean;
  submenu?: UIArcMenuEntry[];
}
export interface UIArcMenuProps extends Omit<HeadlessMenuProps, "items" | "onSelect"> {
  items?: Reactive<UIArcMenuEntry[]>;
  onSelect?: (value: string, item: UIArcMenuEntry) => void;
}
export interface UIArcContextMenuProps extends Omit<HeadlessContextMenuProps, "items" | "onSelect"> {
  items?: Reactive<UIArcMenuEntry[]>;
  onSelect?: (value: string, item: UIArcMenuEntry) => void;
}
export type UIArcDrawnContextMenuProps = UIArcContextMenuProps;
export interface UIArcMenubarMenu { id?: string; label: string; items: UIArcMenuEntry[]; }
export interface UIArcMenubarProps extends Omit<HeadlessMenubarProps, "menus" | "onSelect"> {
  menus?: Reactive<UIArcMenubarMenu[]>;
  onSelect?: (menu: UIArcMenubarMenu, value: string, item: UIArcMenuEntry) => void;
}
export type UIArcAvatarSize = "sm" | "md" | "lg" | "xl" | "small" | "medium" | "large";
export interface UIArcAvatarProps extends HeadlessAvatarProps {
  size?: UIArcAvatarSize;
  presence?: Reactive<"online" | "offline" | "none">;
}
export interface UIArcAvatarItem {
  name: string;
  src?: string;
  presence?: "online" | "offline" | "none";
}
export interface UIArcAvatarGroupProps {
  items: Reactive<UIArcAvatarItem[]>;
  size?: UIArcAvatarSize;
  max?: number;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export interface UIArcMeterProps extends HeadlessMeterProps {
  /** Optional unit rendered after the current/max reading (e.g. "GB"). */
  unit?: Reactive<string>;
  /** Overrides the reading text when set. */
  valueLabel?: Reactive<string>;
  /** Threshold display label used by the hover tooltip. */
  nearLimitLabel?: Reactive<string>;
  overLimitLabel?: Reactive<string>;
  /** Fraction thresholds where the meter turns warning/danger (defaults .80/.95). */
  warnAt?: number;
  dangerAt?: number;
}
export interface UIArcProgressProps extends HeadlessProgressProps {
  showValue?: boolean;
}
export interface UIArcProgressWithProps extends HeadlessProgressProps {
  showValue?: boolean;
}
export interface ScrollAreaEdges {
  top: boolean;
  bottom: boolean;
  left: boolean;
  right: boolean;
}
export interface UIArcScrollAreaProps extends HeadlessScrollAreaProps {
  fadeEdges?: boolean;
  fadeSize?: number;
  fadeColor?: string;
  followEnd?: boolean;
  hideScrollbars?: boolean;
  state?: unknown;
  onEdgeChange?: (edges: ScrollAreaEdges) => void;
}
export interface UIArcSeparatorProps extends HeadlessSeparatorProps {}
export interface UIArcSheetProps extends HeadlessBottomSheetProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}
export interface UIArcPopconfirmProps
  extends Omit<HeadlessPopoverProps, "anchor" | "children"> {
  triggerLabel: Reactive<string>;
  title?: Reactive<string>;
  message?: Reactive<string>;
  confirmLabel?: Reactive<string>;
  cancelLabel?: Reactive<string>;
  destructive?: boolean;
  /** Busy state: disables actions and user dismissal while the owner can still close via open. */
  loading?: Reactive<boolean>;
  /** Arbitrary trigger element; defaults to a danger/secondary button. */
  trigger?: unknown;
  onConfirm?: () => void;
  onCancel?: () => void;
  bodyStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  messageStyle?: StyleSpec | (() => StyleSpec);
  actionsStyle?: StyleSpec | (() => StyleSpec);
  cancelStyle?: StyleSpec | (() => StyleSpec);
  confirmStyle?: StyleSpec | (() => StyleSpec);
}
export interface UIArcDropdownMenuProps
  extends Omit<HeadlessContextActionsProps, "targetLabel"> {
  label?: Reactive<string>;
  targetLabel?: Reactive<string>;
}
export interface UIArcSplitButtonProps {
  label?: Reactive<string>;
  primaryLabel?: Reactive<string>;
  items: Reactive<ContextActionItem[]>;
  variant?: ButtonVariant;
  size?: LooseSize;
  menuLabel?: Reactive<string>;
  onClick?: (event: EventPayload) => void;
  onPrimary?: () => void;
  onSelect?: (value: string, item: ContextActionItem) => void;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: Reactive<boolean>;
  style?: StyleSpec | (() => StyleSpec);
  primaryStyle?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  menuStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: CommandItemStyle;
  itemLabelStyle?: StyleSpec | (() => StyleSpec);
  separatorStyle?: StyleSpec | (() => StyleSpec);
  shortcutStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export interface UIArcCommandPaletteProps
  extends Omit<HeadlessCommandPaletteProps, "triggerStyle"> {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}
export interface UIArcFlyoutProps
  extends Omit<HeadlessPopoverProps, "children"> {
  triggerLabel?: Reactive<string>;
  title?: Reactive<string>;
  description?: Reactive<string>;
  showClose?: boolean;
  closeLabel?: Reactive<string>;
  bodyStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  footer?: unknown;
  trigger?: unknown;
  children?: unknown;
}

export interface UIArcFlyoutSurfaceProps {
  title?: Reactive<string>;
  label?: Reactive<string>;
  description?: Reactive<string>;
  showClose?: boolean;
  closeLabel?: Reactive<string>;
  onClose?: () => void;
  bodyStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  footer?: unknown;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcFlyoutSurface(props?: UIArcFlyoutSurfaceProps): unknown;

export function UIArcInput(props: UIArcInputProps): unknown;
export function UIArcField(props?: UIArcFieldProps): unknown;
export function UIArcFieldset(props: UIArcFieldsetProps): unknown;
export function UIArcForm(props: UIArcFormProps): unknown;
export function UIArcNumberField(props?: UIArcNumberFieldProps): unknown;
export const UIArcNumberInput: typeof UIArcNumberField;
export type UIArcNumberInputProps = UIArcNumberFieldProps;
export function UIArcStepper(props?: UIArcStepperProps): unknown;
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
export const UIArcHoverCard: typeof UIArcPreviewCard;
export function UIArcTooltip(props: UIArcTooltipProps): unknown;
export function UIArcToast(props?: UIArcToastProps): unknown;
export function UIArcMenu(props: UIArcMenuProps): unknown;
export function UIArcContextMenu(props: UIArcContextMenuProps): unknown;
export const UIArcDrawnContextMenu: typeof UIArcContextMenu;
export function UIArcMenubar(props: UIArcMenubarProps): unknown;
export function UIArcAvatar(props: UIArcAvatarProps): unknown;
export function UIArcAvatarGroup(props: UIArcAvatarGroupProps): unknown;
export function UIArcMeter(props: UIArcMeterProps): unknown;
export function UIArcProgress(props: UIArcProgressProps): unknown;
export function UIArcProgressWith(props: UIArcProgressWithProps): unknown;
export function UIArcScrollArea(props?: UIArcScrollAreaProps): unknown;
export function UIArcSeparator(props?: UIArcSeparatorProps): unknown;
export function UIArcSheet(props?: UIArcSheetProps): unknown;
export function UIArcPopconfirm(props: UIArcPopconfirmProps): unknown;
export function UIArcDropdownMenu(props: UIArcDropdownMenuProps): unknown;
export function UIArcSplitButton(props: UIArcSplitButtonProps): unknown;
export function UIArcCommandPalette(props?: UIArcCommandPaletteProps): unknown;
export function UIArcFlyout(props: UIArcFlyoutProps): unknown;
export function uiarcInputFace(t: Tokens, reduceMotion?: boolean): StyleSpec;
export function uiarcPanelFace(t: Tokens, reduceMotion?: boolean): StyleSpec;
export function uiarcRowFace(t: Tokens, reduceMotion?: boolean): StyleSpec;
export function uiarcIconButton(t: Tokens, reduceMotion?: boolean): StyleSpec;

// ---------------------------------------------------------------------------
// Forms & inputs wave 1 (Headless + UIArc)

export interface HeadlessInputGroupProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  addonStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  value?: Reactive<string>;
  defaultValue?: string;
  disabled?: Reactive<boolean>;
  readOnly?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  search?: Reactive<boolean>;
  clearable?: boolean;
  clearLabel?: Reactive<string>;
  clearContent?: unknown;
  prefix?: unknown;
  suffix?: unknown;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  onClear?: () => void;
  onKeyDown?: (event: EventPayload) => void;
  onFocusChange?: (event: EventPayload) => void;
}

export interface HeadlessScrubInputProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  gripStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  unitStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  gripLabel?: Reactive<string>;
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
  handle?: unknown;
  unit?: string;
  overlay?: unknown;
  onScrubbingChange?: (scrubbing: boolean) => void;
  onChange?: (value: number) => void;
}

export interface HeadlessInlineEditProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  displayStyle?: StyleSpec | (() => StyleSpec);
  displayButtonStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  value?: Reactive<string>;
  defaultValue?: string;
  editing?: Reactive<boolean>;
  defaultEditing?: boolean;
  editLabel?: Reactive<string>;
  saveLabel?: Reactive<string>;
  cancelLabel?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  blurAction?: "commit" | "cancel";
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  onEditingChange?: (editing: boolean) => void;
}

export interface HeadlessShortcutRecorderProps {
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  placeholderStyle?: StyleSpec | (() => StyleSpec);
  promptStyle?: StyleSpec | (() => StyleSpec);
  promptRefusedStyle?: StyleSpec | (() => StyleSpec);
  dotStyle?: StyleSpec | (() => StyleSpec);
  dotRefusedStyle?: StyleSpec | (() => StyleSpec);
  renderValue?: (read: () => string) => unknown;
  clearContent?: unknown;
  label?: Reactive<string>;
  value?: Reactive<string>;
  defaultValue?: string;
  placeholder?: Reactive<string>;
  recordLabel?: Reactive<string>;
  recordingLabel?: Reactive<string>;
  clearable?: boolean;
  clearLabel?: Reactive<string>;
  recording?: Reactive<boolean>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  validate?: (shortcut: string) => string | void;
  onChange?: (shortcut: string) => void;
  onRecordingChange?: (recording: boolean) => void;
}
export function formatShortcutEvent(event: EventPayload): string;

export interface HeadlessSearchTokensProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  tokensStyle?: StyleSpec | (() => StyleSpec);
  tokenStyle?: StyleSpec | (() => StyleSpec);
  tokenTextStyle?: StyleSpec | (() => StyleSpec);
  removeStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  query?: Reactive<string>;
  defaultQuery?: string;
  tokens?: Reactive<string[]>;
  defaultTokens?: string[];
  allowDuplicates?: boolean;
  maxTokens?: number;
  clearLabel?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (tokens: string[]) => void;
  onQueryChange?: (query: string) => void;
  onSubmit?: (token: string) => void;
}

export interface HeadlessTagInputProps {
  style?: StyleSpec | (() => StyleSpec);
  fieldStyle?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  tagsStyle?: StyleSpec | (() => StyleSpec);
  tagStyle?: StyleSpec | (() => StyleSpec);
  tagTextStyle?: StyleSpec | (() => StyleSpec);
  removeStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  optionStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  value?: Reactive<string[]>;
  defaultValue?: string[];
  inputValue?: Reactive<string>;
  defaultInputValue?: string;
  suggestions?: Reactive<string[]>;
  query?: Reactive<string>;
  defaultQuery?: string;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onQueryChange?: (query: string) => void;
  maxTags?: number;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (tags: string[]) => void;
  onInputChange?: (text: string) => void;
  renderTag?: (tag: string, remove: () => void) => unknown;
}

export interface HeadlessRatingInfo {
  value: number;
  hover: number;
}

export interface HeadlessRatingProps {
  style?: StyleSpec | (() => StyleSpec);
  starStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  value?: Reactive<number>;
  defaultValue?: number;
  max?: Reactive<number>;
  allowClear?: boolean;
  readOnly?: boolean;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: number) => void;
  renderStar?: (index: number, active: () => boolean, info?: () => HeadlessRatingInfo) => unknown;
}

export interface HeadlessFileDropzoneProps {
  style?: StyleSpec | (() => StyleSpec);
  zoneStyle?: StyleSpec | (() => StyleSpec);
  hintStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  fileStyle?: StyleSpec | (() => StyleSpec);
  fileTextStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  description?: Reactive<string>;
  browseLabel?: Reactive<string>;
  emptyLabel?: Reactive<string>;
  clearLabel?: Reactive<string>;
  files?: Reactive<string[]>;
  defaultFiles?: string[];
  accept?: Reactive<string>;
  multiple?: boolean;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (files: string[]) => void;
  onBrowse?: () => void;
  onRemove?: (file: string) => void;
  onClear?: () => void;
  renderFile?: (file: string, remove: () => void) => unknown;
}

export type FileUploadStatus = "uploading" | "done" | "error";
export interface FileUploadItem {
  name: string;
  progress: number;
  status?: FileUploadStatus;
  size?: string;
  error?: string;
}
export interface FileUploadActions {
  remove: () => void;
  retry: () => void;
}
export interface HeadlessFileUploadProps {
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  rowStyle?: StyleSpec | (() => StyleSpec);
  nameStyle?: StyleSpec | (() => StyleSpec);
  statusStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  browseStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  files?: Reactive<FileUploadItem[]>;
  defaultValue?: FileUploadItem[];
  browseLabel?: Reactive<string>;
  emptyLabel?: Reactive<string>;
  clearLabel?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (items: FileUploadItem[]) => void;
  onBrowse?: () => void;
  onRemove?: (name: string) => void;
  onRetry?: (name: string) => void;
  renderFile?: (item: FileUploadItem, actions: FileUploadActions) => unknown;
}

export interface MultiSelectTriggerState {
  values: () => string[];
  summary: () => string;
  open: () => boolean;
  placeholder: () => string;
}
export interface MultiSelectOptionRenderState {
  selected: () => boolean;
}
export interface HeadlessMultiSelectProps {
  options: Reactive<string[]>;
  value?: Reactive<string[]>;
  defaultValue?: string[];
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  placeholder?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  optionStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  invalid?: Reactive<boolean>;
  error?: Reactive<string>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (values: string[]) => void;
  onOpenChange?: (open: boolean) => void;
  renderTrigger?: (state: MultiSelectTriggerState) => unknown;
  renderOption?: (option: string, state: MultiSelectOptionRenderState) => unknown;
}

export interface HeadlessCopyButtonState {
  copied: () => boolean;
  text: () => string;
  label: () => string;
  copy: () => void;
}
export interface HeadlessCopyButtonProps {
  text: Reactive<string>;
  label?: Reactive<string>;
  copiedLabel?: Reactive<string>;
  copied?: Reactive<boolean>;
  defaultCopied?: boolean;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  style?: StyleSpec | (() => StyleSpec);
  onCopy?: (text: string) => void;
  onCopiedChange?: (copied: boolean) => void;
  render?: (state: HeadlessCopyButtonState) => unknown;
}

export interface HeadlessConfirmMorphState {
  armed: () => boolean;
  label: () => string;
  confirmLabel: () => string;
  cancelLabel: () => string;
  arm: () => void;
  cancel: () => void;
  confirm: () => void;
}
export interface HeadlessConfirmMorphProps {
  label?: Reactive<string>;
  confirmLabel?: Reactive<string>;
  cancelLabel?: Reactive<string>;
  armed?: Reactive<boolean>;
  defaultArmed?: boolean;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  style?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  onArm?: () => void;
  onCancel?: () => void;
  onConfirm?: () => void;
  onArmedChange?: (armed: boolean) => void;
  render?: (state: HeadlessConfirmMorphState) => unknown;
}

export type SwipeActionTone = "neutral" | "accent" | "danger";
export interface SwipeActionDef {
  id: string;
  label: string;
  tone?: SwipeActionTone;
}
export interface SwipeActionItem {
  id: string;
  label: string;
  description?: string;
  actions?: SwipeActionDef[];
}
export interface HeadlessSwipeActionsProps {
  items: Reactive<SwipeActionItem[]>;
  actions?: Reactive<SwipeActionDef[]>;
  openId?: Reactive<string | null>;
  defaultOpenId?: string | null;
  threshold?: number;
  actionWidth?: number;
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (id: string | null) => void;
  onAction?: (actionId: string, itemId: string, action: SwipeActionDef) => void;
  style?: StyleSpec | (() => StyleSpec);
  rowStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  actionsStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  actionStyleFor?: (action: SwipeActionDef, item: SwipeActionItem) => StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  toggleStyle?: StyleSpec | (() => StyleSpec);
  renderToggle?: (item: SwipeActionItem, open: () => boolean) => unknown;
}
export interface HeadlessLongPressProps {
  label?: Reactive<string>;
  description?: Reactive<string>;
  pressingLabel?: Reactive<string>;
  longPressMs?: number;
  moveTolerance?: number;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onPressStart?: () => void;
  onPressCancel?: () => void;
  onLongPress?: () => void;
  style?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  hintStyle?: StyleSpec | (() => StyleSpec);
  children?: unknown;
}
export interface HeadlessPullToRefreshProps {
  label?: Reactive<string>;
  pullLabel?: Reactive<string>;
  readyLabel?: Reactive<string>;
  refreshingLabel?: Reactive<string>;
  refreshLabel?: Reactive<string>;
  refreshing?: Reactive<boolean>;
  defaultRefreshing?: boolean;
  threshold?: number;
  maxPull?: number;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onRefresh?: () => void;
  onRefreshingChange?: (refreshing: boolean) => void;
  style?: StyleSpec | (() => StyleSpec);
  indicatorStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  children?: unknown;
}
export interface PanZoomView {
  zoom: number;
  x: number;
  y: number;
}
export interface HeadlessPanZoomProps {
  label?: Reactive<string>;
  viewportLabel?: Reactive<string>;
  zoomInLabel?: Reactive<string>;
  zoomOutLabel?: Reactive<string>;
  resetLabel?: Reactive<string>;
  viewportWidth?: number;
  viewportHeight?: number;
  contentWidth?: number;
  contentHeight?: number;
  minZoom?: number;
  maxZoom?: number;
  zoomStep?: number;
  panStep?: number;
  zoom?: Reactive<number>;
  defaultZoom?: number;
  panX?: Reactive<number>;
  defaultPanX?: number;
  panY?: Reactive<number>;
  defaultPanY?: number;
  showControls?: boolean;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onViewChange?: (view: PanZoomView) => void;
  style?: StyleSpec | (() => StyleSpec);
  viewportStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  controlsStyle?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  stateStyle?: StyleSpec | (() => StyleSpec);
  children?: unknown;
}
export type DropZoneStatus = "idle" | "accepted" | "rejected";
export interface HeadlessDropZoneState {
  dragOver: () => boolean;
  hovered: () => boolean;
  files: () => string[];
  rejected: () => string[];
  status: () => DropZoneStatus;
  drop: (names: string[]) => void;
  browse: () => void;
  clear: () => void;
}
export interface HeadlessDropZoneProps {
  label?: Reactive<string>;
  description?: Reactive<string>;
  activeLabel?: Reactive<string>;
  browseLabel?: Reactive<string>;
  emptyLabel?: Reactive<string>;
  clearLabel?: Reactive<string>;
  acceptedLabel?: Reactive<string>;
  rejectedLabel?: Reactive<string>;
  accept?: Reactive<string>;
  files?: Reactive<string[]>;
  defaultFiles?: string[];
  dragOver?: Reactive<boolean>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (files: string[]) => void;
  onBrowse?: () => void;
  onDrop?: (accepted: string[]) => void;
  onReject?: (rejected: string[]) => void;
  onRemove?: (file: string) => void;
  onClear?: () => void;
  style?: StyleSpec | (() => StyleSpec);
  zoneStyle?: StyleSpec | (() => StyleSpec);
  activeStyle?: StyleSpec | (() => StyleSpec);
  hintStyle?: StyleSpec | (() => StyleSpec);
  statusStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  fileStyle?: StyleSpec | (() => StyleSpec);
  fileTextStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  renderFile?: (file: string, remove: () => void) => unknown;
  renderFooter?: (state: HeadlessDropZoneState) => unknown;
}
export interface MotionGroupItem {
  id?: string | number;
  key?: string | number;
  label?: string;
  text?: string;
  content?: unknown;
}
export interface HeadlessMotionGroupProps {
  items: Reactive<Array<MotionGroupItem | string | number>>;
  label?: Reactive<string>;
  stagger?: number;
  duration?: number;
  delay?: number;
  enterFrom?: "up" | "down" | "fade" | "scale";
  replay?: Reactive<number>;
  reducedMotion?: Reactive<boolean>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  textStyle?: StyleSpec | (() => StyleSpec);
  renderItem?: (
    item: MotionGroupItem,
    index: number,
    state: { reduce: () => boolean; replay: () => number }
  ) => unknown;
}
export type TextMorphMode = "tokens" | "crossfade";
export interface HeadlessTextMorphProps {
  value?: Reactive<string>;
  text?: Reactive<string>;
  mode?: TextMorphMode;
  size?: number;
  weight?: number;
  stagger?: number;
  duration?: number;
  reducedMotion?: Reactive<boolean>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  tokenStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export interface UIArcTextMorphProps
  extends Omit<HeadlessTextMorphProps, "style" | "tokenStyle" | "reducedMotion"> {
  reducedMotion?: boolean | (() => boolean);
  style?: StyleSpec | (() => StyleSpec);
  tokenStyle?: StyleSpec | (() => StyleSpec);
}

export function HeadlessSwipeActions(props: HeadlessSwipeActionsProps): unknown;
export function HeadlessLongPress(props?: HeadlessLongPressProps): unknown;
export function HeadlessPullToRefresh(props?: HeadlessPullToRefreshProps): unknown;
export function HeadlessPanZoom(props?: HeadlessPanZoomProps): unknown;
export function HeadlessDropZone(props?: HeadlessDropZoneProps): unknown;
export function HeadlessMotionGroup(props: HeadlessMotionGroupProps): unknown;
export function HeadlessTextMorph(props?: HeadlessTextMorphProps): unknown;
export function UIArcTextMorph(props?: UIArcTextMorphProps): unknown;

export function HeadlessInputGroup(props?: HeadlessInputGroupProps): unknown;
export function HeadlessScrubInput(props?: HeadlessScrubInputProps): unknown;
export function HeadlessInlineEdit(props?: HeadlessInlineEditProps): unknown;
export function HeadlessShortcutRecorder(props?: HeadlessShortcutRecorderProps): unknown;
export function HeadlessSearchTokens(props?: HeadlessSearchTokensProps): unknown;
export function HeadlessTagInput(props?: HeadlessTagInputProps): unknown;
export function HeadlessRating(props?: HeadlessRatingProps): unknown;
export function HeadlessFileDropzone(props?: HeadlessFileDropzoneProps): unknown;
export function HeadlessFileUpload(props?: HeadlessFileUploadProps): unknown;
export function HeadlessMultiSelect(props: HeadlessMultiSelectProps): unknown;
export function HeadlessCopyButton(props: HeadlessCopyButtonProps): unknown;
export function HeadlessConfirmMorph(props?: HeadlessConfirmMorphProps): unknown;

export interface UIArcSearchInputProps extends HeadlessInputGroupProps {}
export interface UIArcTextAreaProps extends HeadlessInputProps {}
export interface UIArcDecimalInputProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  prefixStyle?: StyleSpec | (() => StyleSpec);
  suffixStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  value?: Reactive<any>;
  defaultValue?: number | string;
  min?: Reactive<number | string>;
  max?: Reactive<number | string>;
  step?: Reactive<number | string>;
  precision?: number;
  decimals?: number;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  format?: (value: number) => string;
  prefix?: Reactive<string> | string;
  suffix?: Reactive<string> | string;
  error?: Reactive<string>;
  invalid?: Reactive<boolean>;
  onChange?: (value: any) => void;
}
export interface UIArcScrubInputProps extends HeadlessScrubInputProps {
  unit?: string;
}
export interface UIArcRatingProps extends HeadlessRatingProps {}
export interface UIArcFileDropzoneProps extends HeadlessFileDropzoneProps {
  multiple?: boolean;
  pickOptions?: Record<string, unknown>;
  hint?: Reactive<string>;
  onAdd?: (paths: string[]) => void;
  showList?: boolean;
}
export interface UIArcFileUploadProps extends HeadlessFileUploadProps {
  hint?: Reactive<string>;
  onAdd?: (paths: string[]) => void;
}
export interface UIArcInlineEditProps extends HeadlessInlineEditProps {
  variant?: "body" | "title";
  validate?: (value: string) => string;
  error?: Reactive<string>;
  showActions?: boolean;
}
export interface UIArcShortcutRecorderProps extends HeadlessShortcutRecorderProps {}
export interface UIArcMultiSelectProps extends HeadlessMultiSelectProps {
  placement?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  name?: (value: string) => string;
}
export interface UIArcTagInputProps extends HeadlessTagInputProps {}
export interface UIArcCopyButtonProps {
  text: Reactive<string>;
  label?: Reactive<string>;
  copiedLabel?: Reactive<string>;
  copied?: Reactive<boolean>;
  defaultCopied?: boolean;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  style?: StyleSpec | (() => StyleSpec);
  onCopy?: (text: string) => void;
  onCopiedChange?: (copied: boolean) => void;
  render?: (state: any) => unknown;
  success?: Reactive<string>;
  failure?: Reactive<string>;
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
  notifyToast?: boolean;
  resetAfter?: number;
}
export interface UIArcLinkProps extends ComponentBaseProps {
  text?: string | number | (() => string | number);
  children?: unknown;
  href?: string;
  external?: boolean;
  tone?: BadgeTone;
  onClick?: (event: EventPayload) => void;
  onActivate?: (href: string) => void;
}
export type ButtonGroupOrientation = "horizontal" | "vertical";
export type ButtonGroupVariant = "outline" | "solid";
export interface UIArcButtonGroupItem {
  id?: string;
  label?: string;
  text?: string;
  icon?: UIArcIconName | unknown;
  iconOnly?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  leading?: unknown;
  trailing?: unknown;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
}
export interface UIArcButtonGroupProps extends ComponentBaseProps {
  orientation?: ButtonGroupOrientation;
  variant?: ButtonGroupVariant;
  size?: LooseSize;
  items?: UIArcButtonGroupItem[];
  wrap?: boolean;
  gap?: number;
  children?: unknown;
}
export type ActionPhase = "idle" | "loading" | "success" | "error";
export interface UIArcActionButtonProps extends UIArcButtonProps {
  icon?: UIArcIconName;
  iconOnly?: boolean;
  action?: () => Promise<void> | void;
  loadingLabel?: Reactive<string>;
  successLabel?: Reactive<string>;
  errorLabel?: Reactive<string>;
  resetAfter?: number;
  minWidth?: number;
  phase?: Reactive<ActionPhase>;
  onError?: (error: unknown) => void;
}
export interface UIArcSegmentedRenderState extends HeadlessRadioRenderState {
  checked: () => boolean;
}
export interface UIArcSegmentedControlProps
  extends Omit<HeadlessRadioGroupProps, "orientation" | "renderItem"> {
  defaultModeValue?: string;
  renderItem?: (item: HeadlessRadioOption, state: UIArcSegmentedRenderState) => unknown;
}
export interface UIArcChipGroupProps extends HeadlessToggleGroupProps {}
export interface UIArcRadioCardOption extends HeadlessRadioOption {
  description?: string;
  meta?: string;
}
export interface UIArcRadioCardsProps
  extends Omit<HeadlessRadioGroupProps, "items" | "renderItem"> {
  items?: UIArcRadioCardOption[];
  renderItem?: HeadlessRadioGroupProps["renderItem"];
}
export type UIArcConfirmPhase = "idle" | "confirming" | "pending" | "done" | "error";
export interface UIArcConfirmMorphProps extends HeadlessConfirmMorphProps {
  prompt?: Reactive<string>;
  icon?: UIArcIconName;
  destructive?: boolean;
  size?: LooseSize;
  pendingLabel?: Reactive<string>;
  doneLabel?: Reactive<string>;
  errorLabel?: Reactive<string>;
  confirmTimeout?: number;
  resultTimeout?: number;
  onError?: (error: Error) => void;
}

export function UIArcSearchInput(props?: UIArcSearchInputProps): unknown;
export function UIArcTextArea(props?: UIArcTextAreaProps): unknown;
export function UIArcDecimalInput(props?: UIArcDecimalInputProps): unknown;
export function UIArcScrubInput(props?: UIArcScrubInputProps): unknown;
export function UIArcRating(props?: UIArcRatingProps): unknown;
export function UIArcFileDropzone(props?: UIArcFileDropzoneProps): unknown;
export function UIArcFileUpload(props?: UIArcFileUploadProps): unknown;
export function UIArcInlineEdit(props?: UIArcInlineEditProps): unknown;
export function UIArcShortcutRecorder(props?: UIArcShortcutRecorderProps): unknown;
export function UIArcMultiSelect(props: UIArcMultiSelectProps): unknown;
export function UIArcTagInput(props?: UIArcTagInputProps): unknown;
export function UIArcCopyButton(props: UIArcCopyButtonProps): unknown;
export function UIArcLink(props?: UIArcLinkProps): unknown;
export function UIArcButtonGroup(props?: UIArcButtonGroupProps): unknown;
export function UIArcActionButton(props?: UIArcActionButtonProps): unknown;
export function UIArcSegmentedControl(props?: UIArcSegmentedControlProps): unknown;
export function UIArcChipGroup(props?: UIArcChipGroupProps): unknown;
export function UIArcRadioCards(props?: UIArcRadioCardsProps): unknown;
export function UIArcConfirmMorph(props?: UIArcConfirmMorphProps): unknown;
// Wave 1 feedback/display/content components

export interface ToastStackItem {
  id: string;
  title?: string;
  description?: string;
  tone?: "info" | "success" | "warning" | "danger" | "neutral" | string;
}
export interface HeadlessToastStackProps {
  items?: Reactive<ToastStackItem[]>;
  defaultItems?: ToastStackItem[];
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  dismissStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (items: ToastStackItem[]) => void;
  onDismiss?: (id: string) => void;
  renderItem?: (item: ToastStackItem, dismiss: () => void) => unknown;
}
export function HeadlessToastStack(props?: HeadlessToastStackProps): unknown;

export interface HeadlessCarouselState {
  index: () => number;
  count: () => number;
  next: () => void;
  prev: () => void;
  goTo: (index: number) => void;
  atStart: () => boolean;
  atEnd: () => boolean;
}
export interface HeadlessCarouselProps {
  count: Reactive<number>;
  index?: Reactive<number>;
  defaultIndex?: number;
  loop?: boolean;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onIndexChange?: (index: number) => void;
  /** Make the carousel region focusable for arrow/Home/End navigation. */
  focusable?: boolean;
  /** Handle Left/Right/Home/End keys on the focused region. */
  keyboard?: boolean;
  /** Called after the active index changes via navigation. */
  onNavigate?: (index: number) => void;
  render?: (state: HeadlessCarouselState) => unknown;
}
export function HeadlessCarousel(props: HeadlessCarouselProps): unknown;

type FeedbackTone = "neutral" | "info" | "success" | "warning" | "danger" | "accent";

export interface UIArcBadgeProps extends BadgeProps {
  leading?: unknown;
  trailing?: unknown;
  content?: unknown;
}
export function UIArcBadge(props?: UIArcBadgeProps): unknown;

export interface UIArcKbdProps extends KbdProps {}
export function UIArcKbd(props?: UIArcKbdProps): unknown;

export interface UIArcStatusDotProps {
  tone?: BadgeTone;
  size?: number | "small" | "medium" | "large";
  pulse?: boolean;
  breathe?: boolean;
  halo?: boolean;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  dotStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcStatusDot(props?: UIArcStatusDotProps): unknown;

export type UIArcBadgePlacement = "top-right" | "top-left" | "bottom-right" | "bottom-left";
export interface UIArcBadgeAnchorProps {
  children?: unknown;
  count?: Reactive<string | number>;
  label?: Reactive<string>;
  dot?: boolean;
  tone?: BadgeTone;
  placement?: UIArcBadgePlacement;
  max?: number;
  hideZero?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  badgeStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcBadgeAnchor(props?: UIArcBadgeAnchorProps): unknown;

export interface UIArcTagProps {
  text?: string | number | (() => string | number);
  children?: unknown;
  tone?: BadgeTone;
  pill?: boolean;
  removable?: boolean;
  removeLabel?: Reactive<string>;
  onClick?: () => void;
  onRemove?: () => void;
  onClose?: () => void;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcTag(props?: UIArcTagProps): unknown;

export interface UIArcAlertProps {
  tone?: FeedbackTone;
  title?: Reactive<string>;
  description?: Reactive<string>;
  children?: unknown;
  action?: unknown;
  dismissible?: boolean;
  dismissLabel?: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onDismiss?: () => void;
  style?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcAlert(props?: UIArcAlertProps): unknown;

export interface UIArcCalloutProps {
  tone?: FeedbackTone;
  title?: Reactive<string>;
  description?: Reactive<string>;
  icon?: UIArcIconName;
  action?: unknown;
  children?: unknown;
  onDismiss?: () => void;
  dismissLabel?: Reactive<string>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcCallout(props?: UIArcCalloutProps): unknown;

export interface UIArcBannerProps {
  tone?: FeedbackTone;
  title?: Reactive<string>;
  description?: Reactive<string>;
  action?: unknown;
  inverted?: boolean;
  dismissible?: boolean;
  dismissLabel?: Reactive<string>;
  onDismiss?: () => void;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcBanner(props?: UIArcBannerProps): unknown;

export interface UIArcToastItem extends ToastStackItem {
  action?: string;
  type?: string;
  onAction?: () => void;
}
export type UIArcToastPosition = "bottom-right" | "bottom-left" | "bottom-center" | "top-right" | "top-center" | "top-left";
export interface UIArcToastStackProps extends Omit<HeadlessToastStackProps, "items" | "renderItem"> {
  items?: Reactive<UIArcToastItem[]>;
  maxWidth?: number;
  actionLabel?: Reactive<string>;
  closeLabel?: Reactive<string>;
  position?: UIArcToastPosition;
  visibleCount?: number;
}
export function UIArcToastStack(props?: UIArcToastStackProps): unknown;

export interface UIArcProgressCircleProps {
  value: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  size?: number;
  stroke?: number;
  label?: Reactive<string>;
  format?: (value: number, ratio: number) => string;
  showValue?: boolean;
  tone?: BadgeTone;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcProgressCircle(props: UIArcProgressCircleProps): unknown;

export interface UIArcSpinnerProps extends SpinnerProps {
  tone?: FeedbackTone;
}
export function UIArcSpinner(props?: UIArcSpinnerProps): unknown;

export interface UIArcSkeletonProps {
  width?: number | "fill" | "fit";
  height?: number;
  radius?: number;
  lines?: number;
  circle?: boolean;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcSkeleton(props?: UIArcSkeletonProps): unknown;

export interface UIArcLoadingOverlayProps {
  loading?: Reactive<boolean>;
  visible?: Reactive<boolean>;
  label?: Reactive<string>;
  showLabel?: boolean;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  overlayStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcLoadingOverlay(props?: UIArcLoadingOverlayProps): unknown;

export interface UIArcEmptyStateProps {
  icon?: UIArcIconName;
  title?: Reactive<string>;
  description?: Reactive<string>;
  action?: unknown;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcEmptyState(props?: UIArcEmptyStateProps): unknown;

export type UIArcResultStatus = "success" | "info" | "warning" | "error";
export interface UIArcResultProps {
  status?: UIArcResultStatus;
  tone?: FeedbackTone;
  title?: Reactive<string>;
  description?: Reactive<string>;
  extra?: unknown;
  actions?: unknown;
  content?: unknown;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcResult(props?: UIArcResultProps): unknown;

export interface UIArcCardProps {
  title?: Reactive<string>;
  description?: Reactive<string>;
  header?: unknown;
  footer?: unknown;
  children?: unknown;
  variant?: "surface" | "raised" | "outline" | "muted";
  interactive?: boolean;
  onClick?: () => void;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  bodyStyle?: StyleSpec | (() => StyleSpec);
  footerStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcCard(props?: UIArcCardProps): unknown;

export interface UIArcSurfaceProps {
  variant?: "surface" | "raised" | "outline" | "muted" | "inset";
  padding?: number;
  radius?: number;
  label?: Reactive<string>;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcSurface(props?: UIArcSurfaceProps): unknown;

export interface UIArcExpandableCardProps {
  title: Reactive<string>;
  description?: Reactive<string>;
  leading?: unknown;
  footer?: unknown;
  children?: unknown;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  bodyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcExpandableCard(props: UIArcExpandableCardProps): unknown;

export interface UIArcCodeBlockProps {
  code?: Reactive<string>;
  language?: Reactive<string>;
  filename?: Reactive<string>;
  label?: Reactive<string>;
  hideHeader?: boolean;
  lineNumbers?: boolean;
  /** Legacy alias for `lineNumbers`. */
  showLineNumbers?: boolean;
  lineNumbersToggle?: boolean;
  highlightLines?: number[];
  wrap?: boolean;
  maxLines?: number;
  matchQuery?: Reactive<string>;
  noCopy?: boolean;
  notifyToast?: boolean;
  onCopy?: (text: string) => void;
  caption?: Reactive<string>;
  maxHeight?: number;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcCodeBlock(props?: UIArcCodeBlockProps): unknown;

export interface UIArcSnippetProps {
  command?: Reactive<string>;
  text?: string | number | (() => string | number);
  children?: unknown;
  prefix?: Reactive<string>;
  noCopy?: boolean;
  notifyToast?: boolean;
  onCopy?: (text: string) => void;
  tone?: "neutral" | "accent";
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcSnippet(props?: UIArcSnippetProps): unknown;

export interface TimelineEntry {
  id?: string;
  actor?: string;
  title: string;
  description?: string;
  time?: string;
  tone?: "neutral" | "info" | "success" | "warning" | "danger" | "accent";
  icon?: UIArcIconName;
  content?: unknown;
  expandable?: boolean;
  defaultExpanded?: boolean;
  onClick?: () => void;
}
export interface UIArcTimelineProps {
  items: Reactive<TimelineEntry[]>;
  label?: Reactive<string>;
  pending?: Reactive<boolean>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcTimeline(props: UIArcTimelineProps): unknown;

export interface UIArcAnimatedCounterProps {
  value: Reactive<number>;
  min?: number;
  max?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  noComma?: boolean;
  label?: Reactive<string>;
  caption?: Reactive<string>;
  trend?: "up" | "down" | "flat";
  tone?: FeedbackTone;
  duration?: number;
  style?: StyleSpec | (() => StyleSpec);
  textStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcAnimatedCounter(props: UIArcAnimatedCounterProps): unknown;

export interface UIArcTextShimmerProps {
  text?: string | number | (() => string | number);
  children?: unknown;
  size?: number;
  weight?: number;
  active?: Reactive<boolean>;
  duration?: number;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcTextShimmer(props?: UIArcTextShimmerProps): unknown;

export interface UIArcTextRevealProps {
  text?: string | number | (() => string | number);
  children?: unknown;
  mode?: "word" | "line";
  replay?: Reactive<number>;
  size?: number;
  weight?: number;
  stagger?: number;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  textStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcTextReveal(props?: UIArcTextRevealProps): unknown;

export interface UIArcSlotTextProps {
  before?: unknown;
  after?: unknown;
  text?: string | number | (() => string | number);
  children?: unknown;
  hint?: Reactive<string>;
  direction?: "up" | "down";
  offsetY?: number;
  size?: "small" | "medium" | "large";
  tone?: "primary" | "secondary" | "muted";
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  textStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcSlotText(props?: UIArcSlotTextProps): unknown;

export interface UIArcJsonViewerProps {
  data?: Reactive<unknown>;
  json?: Reactive<string>;
  label?: Reactive<string>;
  rootName?: Reactive<string>;
  defaultExpandDepth?: number;
  collapsed?: boolean;
  hideToolbar?: boolean;
  hideSearch?: boolean;
  hidePathBar?: boolean;
  maxHeight?: number;
  query?: Reactive<string>;
  onCopy?: (kind: string, path: string, text: string) => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcJsonViewer(props?: UIArcJsonViewerProps): unknown;

export interface MarkdownHeadingTheme {
  size: number;
  weight: number;
  color: string;
  top: number;
  bottom: number;
  rule: boolean;
}

export interface MarkdownThemeTokens {
  fontSize: number;
  codeFont: string;
  lineHeight: number;
  codeLineHeight: number;
  text: string;
  muted: string;
  link: string;
  strong: string;
  strongWeight: number;
  code: string;
  codeBackground: string;
  codeSize: number;
  inlineCodeSize: number;
  inlineCodeMargin: number;
  blockSpacing: number;
  itemSpacing: number;
  listIndent: number;
  quoteBar: string;
  quoteText: string;
  quoteBarWidth: number;
  rule: string;
  codeBlockBackground: string;
  codeBlockBorder: string;
  codeBlockRadius: number;
  codeBlockPadding: number;
  tableBorder: string;
  tableHeader: string;
  tableStripe: string;
  tableCellPadding: [number, number];
  mark: string;
  checkbox: string;
  alerts: [string, string, string, string, string];
  headings: MarkdownHeadingTheme[];
}

export function MarkdownTheme(tokens?: any): MarkdownThemeTokens;

export interface UIArcMarkdownViewProps {
  source?: Reactive<string>;
  children?: string | (() => string);
  wrapCode?: boolean;
  preserveLineBreaks?: boolean;
  onLink?: (url: string) => void;
  onTask?: (line: number, checked: boolean) => void;
  theme?: MarkdownThemeTokens | (() => MarkdownThemeTokens);
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcMarkdownView(props?: UIArcMarkdownViewProps): unknown;

export interface UIArcMarkdownStreamProps extends UIArcMarkdownViewProps {
  done?: Reactive<boolean>;
}
export function UIArcMarkdownStream(props?: UIArcMarkdownStreamProps): unknown;

export interface UIArcDiffViewerProps {
  oldText?: Reactive<string>;
  newText?: Reactive<string>;
  diff?: Reactive<string>;
  filename?: Reactive<string>;
  language?: Reactive<string>;
  layout?: "split" | "unified";
  layoutSignal?: Reactive<"split" | "unified">;
  hideHeader?: boolean;
  hideLayoutToggle?: boolean;
  wrap?: boolean;
  expandUnchanged?: boolean;
  contextLines?: number;
  maxHeight?: number;
  label?: Reactive<string>;
  onCopy?: (text: string) => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcDiffViewer(props?: UIArcDiffViewerProps): unknown;

export interface UIArcLogEntry {
  id?: string;
  timestamp?: string;
  time?: string;
  level?: number | string;
  message: string;
}

export interface UIArcLogViewerProps {
  entries?: Reactive<UIArcLogEntry[]>;
  lines?: Reactive<UIArcLogEntry[]>;
  label?: Reactive<string>;
  title?: Reactive<string>;
  maxHeight?: number;
  follow?: Reactive<boolean>;
  levelFilter?: Reactive<number>;
  query?: Reactive<string>;
  hideToolbar?: boolean;
  onClear?: () => void;
  onCopy?: (text: string) => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcLogViewer(props: UIArcLogViewerProps): unknown;

export interface UIArcChatThreadProps {
  messages: Reactive<Array<{
    id?: string;
    author: string;
    text: string;
    time?: string;
    own?: boolean;
    avatarSrc?: string;
    system?: boolean;
    day?: string;
  }>>;
  label?: Reactive<string>;
  height?: number;
  typing?: Reactive<boolean>;
  typingLabel?: Reactive<string>;
  onSend?: (text: string) => void;
  hideComposer?: Reactive<boolean>;
  hideCopy?: Reactive<boolean>;
  placeholder?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcChatThread(props: UIArcChatThreadProps): unknown;

export interface CommentReaction {
  emoji: string;
  count: number;
  mine?: boolean;
}
export interface CommentReply {
  id?: string;
  author: string;
  text: string;
  time?: string;
  avatarSrc?: string;
  role?: string;
  reactions?: CommentReaction[];
  collapsed?: boolean;
  replies?: CommentReply[];
}
export interface CommentItem {
  id?: string;
  author: string;
  text: string;
  time?: string;
  avatarSrc?: string;
  role?: string;
  reactions?: CommentReaction[];
  replies?: CommentReply[];
  collapsed?: boolean;
}
export interface UIArcCommentThreadProps {
  comments: Reactive<CommentItem[]>;
  label?: Reactive<string>;
  title?: Reactive<string>;
  placeholder?: Reactive<string>;
  onReply?: (parentID: string, text: string) => void;
  onReact?: (commentID: string, emoji: string) => void;
  hideComposer?: Reactive<boolean>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcCommentThread(props: UIArcCommentThreadProps): unknown;

export interface NotificationActor {
  name: string;
  src?: string;
  presence?: "online" | "offline" | "none";
}
export interface NotificationItem {
  id: string;
  title: string;
  description?: string;
  time?: string;
  tone?: FeedbackTone;
  read?: boolean;
  actor?: NotificationActor;
}
export interface UIArcNotificationCenterProps {
  notifications?: Reactive<NotificationItem[]>;
  defaultNotifications?: NotificationItem[];
  title?: Reactive<string>;
  label?: Reactive<string>;
  maxWidth?: number;
  onChange?: (items: NotificationItem[]) => void;
  onMarkRead?: (id: string) => void;
  onDismiss?: (id: string) => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcNotificationCenter(props?: UIArcNotificationCenterProps): unknown;

export interface UIArcCarouselProps {
  slides: Reactive<Array<{
    id?: string;
    title?: string;
    description?: string;
    tag?: string;
    tone?: BadgeTone;
    note?: string;
    content?: unknown;
  }>>;
  index?: Reactive<number>;
  defaultIndex?: number;
  loop?: boolean;
  showDots?: boolean;
  showArrows?: boolean;
  label?: Reactive<string>;
  height?: number;
  slideWidth?: number;
  gap?: number;
  onIndexChange?: (index: number) => void;
  style?: StyleSpec | (() => StyleSpec);
  slideStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcCarousel(props: UIArcCarouselProps): unknown;

export interface UIArcImageCompareProps {
  before?: Reactive<string>;
  after?: Reactive<string>;
  beforeContent?: unknown;
  afterContent?: unknown;
  beforeLabel?: Reactive<string>;
  afterLabel?: Reactive<string>;
  value?: Reactive<number>;
  defaultValue?: number;
  height?: number;
  label?: Reactive<string>;
  onChange?: (value: number) => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcImageCompare(props: UIArcImageCompareProps): unknown;

export interface UIArcLinePoint {
  label: string;
  axisLabel?: string;
  values: Record<string, number>;
}

export interface UIArcLineChartSeries {
  key?: string;
  id?: string;
  name?: string;
  label?: string;
  values?: number[];
  color?: string;
  dashed?: boolean;
  area?: boolean;
}

export interface UIArcLineChartProps {
  data?: Reactive<UIArcLinePoint[]>;
  series?: Reactive<UIArcLineChartSeries[]>;
  labels?: Reactive<string[]>;
  width?: Reactive<number>;
  height?: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  colors?: Reactive<string[]>;
  unit?: string;
  curve?: "monotone" | "linear";
  hideLegend?: boolean;
  showLegend?: boolean;
  showGrid?: boolean;
  formatValue?: (value: number) => string;
  onHover?: (index: number) => void;
  onSelect?: (index: number) => void;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  emptyText?: Reactive<string>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcLineChart(props?: UIArcLineChartProps): unknown;

export interface UIArcBarDatum {
  label: string;
  value?: number;
  values?: Record<string, number>;
}

export interface UIArcBarChartSeries {
  key?: string;
  id?: string;
  name?: string;
  label?: string;
  color?: string;
  values?: number[];
}

export interface UIArcBarChartProps {
  data?: Reactive<UIArcBarDatum[]>;
  series?: Reactive<UIArcBarChartSeries[]>;
  labels?: Reactive<string[]>;
  stacked?: Reactive<boolean>;
  showAverage?: boolean;
  unit?: string;
  width?: Reactive<number>;
  height?: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  colors?: Reactive<string[]>;
  hideLegend?: boolean;
  showLegend?: boolean;
  showGrid?: boolean;
  formatValue?: (value: number) => string;
  onHover?: (index: number) => void;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  emptyText?: Reactive<string>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcBarChart(props?: UIArcBarChartProps): unknown;

export interface UIArcDonutSegment {
  key?: string;
  id?: string;
  label: string;
  value: number;
  color?: string;
}

export interface UIArcDonutChartProps {
  data?: Reactive<UIArcDonutSegment[]>;
  size?: Reactive<number>;
  thickness?: Reactive<number>;
  gap?: number;
  colors?: Reactive<string[]>;
  totalLabel?: Reactive<string>;
  centerLabel?: Reactive<string>;
  centerValue?: Reactive<string>;
  unit?: string;
  hideLegend?: boolean;
  showLegend?: boolean;
  showValues?: boolean;
  showCenter?: boolean;
  formatValue?: (value: number) => string;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  emptyText?: Reactive<string>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcDonutChart(props?: UIArcDonutChartProps): unknown;

export interface UIArcSparklineProps {
  values?: Reactive<number[]>;
  width?: Reactive<number>;
  height?: Reactive<number>;
  tone?: "accent" | "success" | "warning" | "danger" | "info" | "neutral" | "teal" | "sky" | "orchid" | "violet" | "rose" | "amber" | "green";
  color?: Reactive<string>;
  area?: Reactive<boolean>;
  interactive?: boolean;
  labels?: string[];
  formatValue?: (value: number) => string;
  showDot?: Reactive<boolean>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcSparkline(props?: UIArcSparklineProps): unknown;

export interface UIArcGaugeThreshold {
  from: number;
  tone?: string;
  label?: string;
}

export interface UIArcGaugeProps {
  value: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  size?: Reactive<number>;
  stroke?: Reactive<number>;
  semicircle?: boolean;
  tone?: string;
  thresholds?: UIArcGaugeThreshold[];
  label?: Reactive<string>;
  detail?: Reactive<string>;
  unit?: string;
  format?: (value: number, ratio: number) => string;
  color?: Reactive<string>;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcGauge(props: UIArcGaugeProps): unknown;

export interface UIArcHeatmapDay {
  date: string;
  value?: number;
  count?: number;
  label?: string;
}

export interface UIArcActivityHeatmapProps {
  data?: Reactive<UIArcHeatmapDay[]>;
  cellSize?: number;
  gap?: number;
  colors?: Reactive<string[]>;
  tone?: "accent" | "success" | "warning" | "danger" | "info" | "neutral" | "teal" | "sky" | "orchid" | "violet" | "rose" | "amber" | "green";
  max?: Reactive<number>;
  color?: string;
  weekStartsOn?: "sunday" | "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday";
  period?: string;
  unit?: string;
  selected?: Signal<string> | string;
  onSelect?: (date: string, count: number) => void;
  showLegend?: boolean;
  showWeekdayLabels?: boolean;
  showTooltip?: boolean;
  formatValue?: (value: number) => string;
  formatDay?: (day: UIArcHeatmapDay) => string;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  emptyText?: Reactive<string>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcActivityHeatmap(props?: UIArcActivityHeatmapProps): unknown;

// ---------------------------------------------------------------------------
// Composed Blocks (templates) and Screens (full-app compositions)

interface CompositionStyleProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  key?: string | number;
}

export interface KpiDrilldownBlockProps extends CompositionStyleProps {}
export interface UptimeStatusBlockProps extends CompositionStyleProps {}
export interface MetricExplorerBlockProps extends CompositionStyleProps {}
export interface AccountHealthBlockProps extends CompositionStyleProps {}
export interface CohortRetentionBlockProps extends CompositionStyleProps {}
export interface UsageForecastBlockProps extends CompositionStyleProps {}
export interface PlanBillingBlockProps extends CompositionStyleProps {}
export interface RevenueWaterfallBlockProps extends CompositionStyleProps {}
export interface PricingCalculatorBlockProps extends CompositionStyleProps {}
export interface TeamAccessBlockProps extends CompositionStyleProps {}
export interface WorkspaceSettingsBlockProps extends CompositionStyleProps {}
export interface AuthOnboardingBlockProps extends CompositionStyleProps {}
export interface NotificationMatrixBlockProps extends CompositionStyleProps {}
export interface ReleaseReadinessBlockProps extends CompositionStyleProps {}
export interface AiCopilotPanelBlockProps extends CompositionStyleProps {}
export interface DeploymentsLogsBlockProps extends CompositionStyleProps {}
export interface ApiKeysWebhooksBlockProps extends CompositionStyleProps {}
export interface PromptStudioBlockProps extends CompositionStyleProps {}
export interface EnvSecretsManagerBlockProps extends CompositionStyleProps {}
export interface CodeReviewPanelBlockProps extends CompositionStyleProps {}
export interface DesktopShellInspectorBlockProps extends CompositionStyleProps {}
export interface CommandNotificationsBlockProps extends CompositionStyleProps {}

export function KpiDrilldownBlock(props?: KpiDrilldownBlockProps): unknown;
export function UptimeStatusBlock(props?: UptimeStatusBlockProps): unknown;
export function MetricExplorerBlock(props?: MetricExplorerBlockProps): unknown;
export function AccountHealthBlock(props?: AccountHealthBlockProps): unknown;
export function CohortRetentionBlock(props?: CohortRetentionBlockProps): unknown;
export function UsageForecastBlock(props?: UsageForecastBlockProps): unknown;
export function PlanBillingBlock(props?: PlanBillingBlockProps): unknown;
export function RevenueWaterfallBlock(props?: RevenueWaterfallBlockProps): unknown;
export function PricingCalculatorBlock(props?: PricingCalculatorBlockProps): unknown;
export function TeamAccessBlock(props?: TeamAccessBlockProps): unknown;
export function WorkspaceSettingsBlock(props?: WorkspaceSettingsBlockProps): unknown;
export function AuthOnboardingBlock(props?: AuthOnboardingBlockProps): unknown;
export function NotificationMatrixBlock(props?: NotificationMatrixBlockProps): unknown;
export function ReleaseReadinessBlock(props?: ReleaseReadinessBlockProps): unknown;
export function AiCopilotPanelBlock(props?: AiCopilotPanelBlockProps): unknown;
export function DeploymentsLogsBlock(props?: DeploymentsLogsBlockProps): unknown;
export function ApiKeysWebhooksBlock(props?: ApiKeysWebhooksBlockProps): unknown;
export function PromptStudioBlock(props?: PromptStudioBlockProps): unknown;
export function EnvSecretsManagerBlock(props?: EnvSecretsManagerBlockProps): unknown;
export function CodeReviewPanelBlock(props?: CodeReviewPanelBlockProps): unknown;
export function DesktopShellInspectorBlock(props?: DesktopShellInspectorBlockProps): unknown;
export function CommandNotificationsBlock(props?: CommandNotificationsBlockProps): unknown;

export interface MetricsDashboardScreenProps extends CompositionStyleProps {}
export interface MarketTerminalScreenProps extends CompositionStyleProps {}
export interface KanbanBoardScreenProps extends CompositionStyleProps {}
export interface ProjectOverviewScreenProps extends CompositionStyleProps {}
export interface GanttTimelineScreenProps extends CompositionStyleProps {}
export interface WeekCalendarScreenProps extends CompositionStyleProps {}
export interface InboxTriageScreenProps extends CompositionStyleProps {}
export interface HelpCenterScreenProps extends CompositionStyleProps {}
export interface TeamDirectoryScreenProps extends CompositionStyleProps {}
export interface AiWorkbenchScreenProps extends CompositionStyleProps {}
export interface DesktopSettingsScreenProps extends CompositionStyleProps {}
export interface InvoiceStudioScreenProps extends CompositionStyleProps {}

export function MetricsDashboardScreen(props?: MetricsDashboardScreenProps): unknown;
export function MarketTerminalScreen(props?: MarketTerminalScreenProps): unknown;
export function KanbanBoardScreen(props?: KanbanBoardScreenProps): unknown;
export function ProjectOverviewScreen(props?: ProjectOverviewScreenProps): unknown;
export function GanttTimelineScreen(props?: GanttTimelineScreenProps): unknown;
export function WeekCalendarScreen(props?: WeekCalendarScreenProps): unknown;
export function InboxTriageScreen(props?: InboxTriageScreenProps): unknown;
export function HelpCenterScreen(props?: HelpCenterScreenProps): unknown;
export function TeamDirectoryScreen(props?: TeamDirectoryScreenProps): unknown;
export function AiWorkbenchScreen(props?: AiWorkbenchScreenProps): unknown;
export function DesktopSettingsScreen(props?: DesktopSettingsScreenProps): unknown;
export function InvoiceStudioScreen(props?: InvoiceStudioScreenProps): unknown;
// Data & Collections (virtualization, trees, grids, reorder, filtering)

export interface VirtualListProps {
  items: Reactive<any[]>;
  itemHeight?: number | ((item: any, index: number) => number);
  viewportHeight?: number;
  overscan?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  followEnd?: Reactive<boolean>;
  fadeEdges?: Reactive<ScrollFadeSpec>;
  label?: Reactive<string>;
  emptyLabel?: Reactive<string>;
  getKey?: (item: any, index: number) => string | number;
  renderItem?: (
    item: any,
    index: number,
    state: { offset: () => number; totalHeight: () => number; selected?: () => boolean }
  ) => unknown;
  style?: StyleSpec | (() => StyleSpec);
  viewportStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  rowStyle?: (
    item: any,
    index: number,
    state?: { selected: () => boolean }
  ) => StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  keepScrollbars?: Reactive<boolean>;
  scrollbar?: ScrollbarStyleSpec | (() => ScrollbarStyleSpec);
  rowRole?: "listitem" | "option";
  rowLabel?: (item: any, index: number) => string;
  onRowClick?: (item: any, index: number) => void;
  selected?: Reactive<any>;
  defaultSelected?: any;
  onSelectionChange?: (item: any, index: number) => void;
  showDividers?: boolean;
  dividerColor?: string;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface VirtualGridProps {
  items: Reactive<any[]>;
  columns?: number;
  rowHeight?: number;
  viewportHeight?: number;
  viewportWidth?: number;
  overscan?: number;
  gap?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  followEnd?: Reactive<boolean>;
  fadeEdges?: Reactive<ScrollFadeSpec>;
  selected?: Reactive<string[]>;
  defaultSelected?: string[];
  onSelectionChange?: (keys: string[]) => void;
  boxSelect?: boolean;
  label?: Reactive<string>;
  emptyLabel?: Reactive<string>;
  getKey?: (item: any, index: number) => string | number;
  renderItem?: (
    item: any,
    index: number,
    state: { offset: () => number; totalHeight: () => number }
  ) => unknown;
  style?: StyleSpec | (() => StyleSpec);
  viewportStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  rowStyle?: (rowIndex: number) => StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  keepScrollbars?: Reactive<boolean>;
  scrollbar?: ScrollbarStyleSpec | (() => ScrollbarStyleSpec);
  onKeyDown?: (event: any) => boolean | void;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface TreeNode {
  id: string;
  label: string;
  children?: TreeNode[];
  disabled?: boolean;
  [key: string]: unknown;
}

export interface TreeViewState {
  depth: () => number;
  expanded: () => boolean;
  selected: () => boolean;
  toggle: () => void;
  select: () => void;
}

export interface HeadlessTreeViewProps {
  items: Reactive<TreeNode[]>;
  expanded?: Reactive<string[]>;
  defaultExpanded?: string[];
  onExpandedChange?: (ids: string[]) => void;
  selected?: Reactive<string>;
  defaultSelected?: string;
  onSelectionChange?: (id: string) => void;
  label?: Reactive<string>;
  renderNode?: (node: TreeNode, state: TreeViewState) => unknown;
  renderIndicator?: (state: TreeViewState, hasChildren: () => boolean) => unknown;
  style?: StyleSpec | (() => StyleSpec);
  viewportStyle?: StyleSpec | (() => StyleSpec);
  rowStyle?: (node: TreeNode, state: TreeViewState) => StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  indicatorStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  indentSize?: number;
  basePadding?: number;
  rowGap?: number;
  showGuides?: boolean;
  guideOffset?: number;
  guideHeight?: number | string;
  guideStyle?: StyleSpec | (() => StyleSpec);
  rowHeight?: number;
  viewportHeight?: number;
  overscan?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  followEnd?: Reactive<boolean>;
  fadeEdges?: Reactive<ScrollFadeSpec>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface BoxSelectItem {
  id: string;
  label?: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
}

export interface BoxSelectProps {
  items: Reactive<BoxSelectItem[]>;
  selected?: Reactive<string[]>;
  defaultSelected?: string[];
  onSelectionChange?: (ids: string[]) => void;
  label?: Reactive<string>;
  width?: number;
  height?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  followEnd?: Reactive<boolean>;
  fadeEdges?: Reactive<ScrollFadeSpec>;
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: (
    item: BoxSelectItem,
    state: { selected: () => boolean }
  ) => StyleSpec | (() => StyleSpec);
  marqueeStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface ReorderableItem {
  id: string;
  label: string;
  description?: string;
  [key: string]: unknown;
}

export interface ReorderableListProps {
  items: Reactive<ReorderableItem[]>;
  order?: Reactive<string[]>;
  defaultOrder?: string[];
  onReorder?: (ids: string[], items: ReorderableItem[]) => void;
  onReorderRows?: (rows: number[], to: number) => void;
  selected?: Reactive<string>;
  defaultSelected?: string;
  onSelectedChange?: (id: string) => void;
  showMoveButtons?: boolean;
  showPosition?: boolean;
  positionStyle?: StyleSpec | (() => StyleSpec);
  showDividers?: boolean;
  dividerColor?: string;
  label?: Reactive<string>;
  rowHeight?: number;
  viewportHeight?: number;
  overscan?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  followEnd?: Reactive<boolean>;
  fadeEdges?: Reactive<ScrollFadeSpec>;
  style?: StyleSpec | (() => StyleSpec);
  rowStyle?: (
    item: ReorderableItem,
    index: number,
    state: { dragging: () => boolean; dropTarget: () => boolean; selected: () => boolean; ghost?: () => boolean }
  ) => StyleSpec | (() => StyleSpec);
  handleStyle?:
    | StyleSpec
    | (() => StyleSpec)
    | ((
        item: ReorderableItem,
        state: { dragging: () => boolean; dropTarget: () => boolean; selected: () => boolean; ghost?: () => boolean }
      ) => StyleSpec | (() => StyleSpec));
  buttonStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  renderHandle?: (item: ReorderableItem, state: { dragging: () => boolean }) => unknown;
  renderMoveUp?: (item: ReorderableItem, disabled: () => boolean) => unknown;
  renderMoveDown?: (item: ReorderableItem, disabled: () => boolean) => unknown;
  /** Position glide transition for rows that move after a reorder. */
  moveAnimation?: StyleSpec["animate"];
  /** Drop line/dot accent color. */
  dropIndicatorColor?: string;
  /** List focus ring overlay style (border color/radius around the list). */
  focusRingStyle?: StyleSpec | (() => StyleSpec);
}

export interface DataGridSort {
  column: string;
  direction: "asc" | "desc";
}

export interface DataGridColumn {
  id: string;
  header: string;
  key?: string;
  accessor?: (row: any) => unknown;
  render?: (value: unknown, row: any, rowIndex: number) => unknown;
  width?: number;
  align?: "start" | "center" | "end";
  sortable?: boolean;
}

export interface DataGridProps {
  columns: Reactive<DataGridColumn[]>;
  rows: Reactive<any[]>;
  rowKey?: (row: any, index: number) => string | number;
  label?: Reactive<string>;
  selectionMode?: "none" | "single" | "multi" | "checkbox";
  selected?: Reactive<string[]>;
  defaultSelected?: string[];
  onSelectionChange?: (keys: string[]) => void;
  sort?: Reactive<DataGridSort | null>;
  defaultSort?: DataGridSort | null;
  onSortChange?: (sort: DataGridSort | null) => void;
  loading?: Reactive<boolean>;
  loadingLabel?: Reactive<string>;
  emptyLabel?: Reactive<string>;
  rowHeight?: number;
  headerHeight?: number;
  viewportHeight?: number;
  overscan?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  followEnd?: Reactive<boolean>;
  fadeEdges?: Reactive<ScrollFadeSpec>;
  showDividers?: boolean;
  dividerColor?: string;
  renderCell?: (column: DataGridColumn, row: any, rowIndex: number) => unknown;
  renderCheckbox?: (state: {
    checked: () => boolean;
    mixed: () => boolean;
    label: string;
  }) => unknown;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  headerCellStyle?: (column: DataGridColumn) => StyleSpec | (() => StyleSpec);
  rowStyle?: (
    row: any,
    index: number,
    state: { selected: () => boolean }
  ) => StyleSpec | (() => StyleSpec);
  cellStyle?: (
    column: DataGridColumn,
    row: any,
    index: number,
    state: { selected: () => boolean; active: () => boolean }
  ) => StyleSpec | (() => StyleSpec);
  checkboxStyle?: StyleSpec | (() => StyleSpec);
  stateStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export function HeadlessVirtualList(props: VirtualListProps): unknown;
export function HeadlessVirtualGrid(props: VirtualGridProps): unknown;
export function HeadlessTreeView(props: HeadlessTreeViewProps): unknown;
export function HeadlessBoxSelect(props: BoxSelectProps): unknown;
export function HeadlessReorderableList(props: ReorderableListProps): unknown;
export function HeadlessDataGrid(props: DataGridProps): unknown;

export interface UIArcVirtualListProps extends VirtualListProps {}
export interface UIArcTreeViewProps extends HeadlessTreeViewProps {}
export interface UIArcDataTableProps extends DataGridProps {
  borderless?: boolean;
}
export interface UIArcReorderableListProps extends ReorderableListProps {}

export interface TreeTableColumn {
  id?: string;
  header?: string;
  title?: string;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  fixed?: boolean;
  align?: "start" | "center" | "end";
  sortable?: boolean;
  compare?: (a: any, b: any) => number;
  accessor?: (node: TreeNode) => string | number | null | undefined;
  render?: (node: TreeNode, depth: number, state?: TreeTableCellState) => unknown;
}

export interface TreeTableSort {
  column?: string;
  descending?: boolean;
}

export interface TreeTableCellState {
  depth: number;
  expanded: () => boolean;
  hasChildren: () => boolean;
  loading: () => boolean;
  loadError: () => boolean;
}

export interface UIArcTreeTableProps {
  items: Reactive<TreeNode[]>;
  columns: Reactive<TreeTableColumn[]>;
  label?: Reactive<string>;
  rowHeight?: number;
  headerHeight?: number;
  viewportHeight?: number;
  overscan?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  followEnd?: Reactive<boolean>;
  fadeEdges?: Reactive<ScrollFadeSpec>;
  selectable?: boolean;
  selected?: Reactive<string[]> | Reactive<string>;
  defaultSelected?: string[];
  onSelectionChange?: (keys: string[]) => void;
  expanded?: Reactive<string[]>;
  defaultExpanded?: string[];
  onExpandedChange?: (keys: string[]) => void;
  sort?: Reactive<TreeTableSort>;
  defaultSort?: TreeTableSort;
  onSortChange?: (sort: TreeTableSort) => void;
  hasChildren?: (node: TreeNode) => boolean;
  loadChildren?: (node: TreeNode) => Promise<TreeNode[]> | TreeNode[];
  rowLabel?: (node: TreeNode) => string;
  onActivate?: (node: TreeNode) => void;
  showFooter?: boolean;
  summary?: (selectedKeys: string[]) => string;
  footer?: unknown;
  onReset?: () => void;
  emptyLabel?: Reactive<string>;
  borderless?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface FilterOption {
  value: string;
  label?: string;
  hint?: string;
  icon?: string;
}

export interface FilterField {
  id: string;
  label: string;
  icon?: string;
  options: FilterOption[];
}

export interface FilterChip {
  id: string;
  label: string;
  value: string;
}

export interface FilterSearchOptions {
  label?: string;
  placeholder?: string;
  style?: StyleSpec | (() => StyleSpec);
}

export interface UIArcFilterToolbarProps {
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  query?: Reactive<string>;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  search?: FilterSearchOptions;
  searchLabel?: Reactive<string>;
  placeholder?: Reactive<string>;
  searchStyle?: StyleSpec | (() => StyleSpec);
  fields?: Reactive<FilterField[]>;
  filters?: Reactive<FilterChip[]>;
  defaultFilters?: FilterChip[];
  onAdd?: (chip: FilterChip) => void;
  onRemove?: (id: string) => void;
  onClear?: () => void;
  addLabel?: Reactive<string>;
  emptyText?: Reactive<string>;
  resultCount?: Reactive<string> | (() => string);
  trailing?: unknown;
  borderless?: boolean;
  clearLabel?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export type FilterCollectionItem =
  | string
  | {
      id: string;
      label: string;
      description?: string;
      [key: string]: unknown;
    };

export interface FilterCollectionSearch {
  label?: string;
  placeholder?: string;
}

export interface UIArcFilterableCollectionProps {
  items: Reactive<FilterCollectionItem[]>;
  selected?: Reactive<string>;
  defaultSelected?: string;
  onSelectionChange?: (key: string) => void;
  query?: Reactive<string>;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  search?: FilterCollectionSearch;
  searchLabel?: Reactive<string>;
  placeholder?: Reactive<string>;
  listLabel?: Reactive<string>;
  listHeight?: number;
  overscan?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  followEnd?: Reactive<boolean>;
  fadeEdges?: Reactive<ScrollFadeSpec>;
  emptyLabel?: Reactive<string>;
  renderItem?: (item: FilterCollectionItem, key: string, index: number) => unknown;
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: (item: FilterCollectionItem, index: number) => StyleSpec | (() => StyleSpec);
  searchStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export function UIArcVirtualList(props: UIArcVirtualListProps): unknown;
export function UIArcTreeView(props: UIArcTreeViewProps): unknown;
export function UIArcDataTable(props: UIArcDataTableProps): unknown;
export function UIArcReorderableList(props: UIArcReorderableListProps): unknown;
export function UIArcTreeTable(props: UIArcTreeTableProps): unknown;
export function UIArcFilterToolbar(props: UIArcFilterToolbarProps): unknown;
export function UIArcFilterableCollection(props: UIArcFilterableCollectionProps): unknown;

// ---------------------------------------------------------------------------
// Wave 3 Navigation / Workspace / Desktop Chrome (Headless + UIArc)

export interface SidebarNavItem {
  id: string;
  label: string;
  icon?: string;
  badge?: string;
  disabled?: boolean;
  content?: string;
}

export interface SidebarNavGroup {
  id: string;
  label: string;
  items: SidebarNavItem[];
  disabled?: boolean;
  open?: boolean;
  count?: string;
}

export interface HeadlessSidebarProps {
  label?: Reactive<string>;
  title?: Reactive<string>;
  groups?: Reactive<SidebarNavGroup[]>;
  items?: Reactive<SidebarNavItem[]>;
  selected?: Reactive<string>;
  defaultSelected?: string;
  onSelect?: (id: string, item: SidebarNavItem) => void;
  collapsed?: Reactive<boolean>;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  collapsible?: boolean;
  collapseLabel?: Reactive<string>;
  expandLabel?: Reactive<string>;
  header?: unknown;
  footer?: unknown;
  renderIcon?: (item: SidebarNavItem) => unknown;
  renderBadge?: (badge: string) => unknown;
  renderGroupChevron?: (open: boolean) => unknown;
  renderCollapseIcon?: (collapsed: boolean) => unknown;
  borderless?: boolean;
  fadeEdges?: boolean;
  scrollbar?: ScrollbarStyleSpec | (() => ScrollbarStyleSpec);
  style?: StyleSpec | (() => StyleSpec);
  bodyStyle?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  collapseButtonStyle?: StyleSpec | (() => StyleSpec);
  groupStyle?: StyleSpec | (() => StyleSpec);
  groupHeaderStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  groupLabelStyle?: StyleSpec | (() => StyleSpec);
  groupCountStyle?: StyleSpec | (() => StyleSpec);
  itemsStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  activeItemStyle?: StyleSpec | (() => StyleSpec);
  itemLabelStyle?: StyleSpec | (() => StyleSpec);
  iconStyle?: StyleSpec | (() => StyleSpec);
  badgeStyle?: StyleSpec | (() => StyleSpec);
  footerStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface HeadlessSplitPaneProps {
  orientation?: "horizontal" | "vertical";
  percent?: boolean;
  size?: Reactive<number>;
  defaultSize?: number;
  minSize?: number;
  maxSize?: number;
  secondMin?: number;
  secondMax?: number;
  limits?: SplitLimitsSpec;
  collapsed?: Reactive<boolean>;
  gap?: number;
  reset?: number;
  /** Size the trailing pane instead of the leading one. */
  secondSized?: boolean;
  step?: number;
  first?: unknown;
  second?: unknown;
  label?: Reactive<string>;
  separatorLabel?: Reactive<string>;
  dividerLabel?: Reactive<string>;
  grip?: Reactive<SplitGripSpec>;
  onSizeChange?: (size: number) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  style?: StyleSpec | (() => StyleSpec);
  firstStyle?: StyleSpec | (() => StyleSpec);
  secondStyle?: StyleSpec | (() => StyleSpec);
  handleStyle?: StyleSpec | (() => StyleSpec);
  renderDivider?: (state: { hovered: () => boolean; dragging: () => boolean }) => unknown;
  renderGrip?: (state: { hovered: () => boolean; dragging: () => boolean }) => unknown;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface ResizableGroupItem {
  id: string;
  label?: string;
  content?: string;
  render?: () => unknown;
  minSize?: number;
}

export interface HeadlessResizableGroupProps {
  items: Reactive<ResizableGroupItem[]>;
  sizes?: Reactive<number[]>;
  defaultSizes?: number[];
  minSize?: number;
  step?: number;
  orientation?: "horizontal" | "vertical";
  onSizesChange?: (sizes: number[]) => void;
  separatorLabel?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  paneStyle?: StyleSpec | (() => StyleSpec);
  handleStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface HeadlessWorkspaceProps {
  label?: Reactive<string>;
  sidebar?: unknown;
  sidebarWidth?: number;
  sidebarOpen?: Reactive<boolean>;
  defaultSidebarOpen?: boolean;
  onSidebarOpenChange?: (open: boolean) => void;
  inspector?: unknown;
  inspectorWidth?: number;
  inspectorOpen?: Reactive<boolean>;
  defaultInspectorOpen?: boolean;
  onInspectorOpenChange?: (open: boolean) => void;
  compactBelow?: number;
  style?: StyleSpec | (() => StyleSpec);
  sidebarStyle?: StyleSpec | (() => StyleSpec);
  mainStyle?: StyleSpec | (() => StyleSpec);
  inspectorStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}

export interface InspectorAction {
  id: string;
  label: string;
  disabled?: boolean;
}

export interface InspectorRow {
  id: string;
  label: string;
  value?: string;
  actions?: InspectorAction[];
}

export interface InspectorSection {
  id: string;
  title: string;
  rows: InspectorRow[];
  open?: boolean;
}

export interface SplitLimits {
  firstMin?: number;
  firstMax?: number;
  secondMin?: number;
  secondMax?: number;
}
export interface HeadlessPaneOptions {
  width?: Reactive<number>;
  collapsed?: Reactive<boolean>;
  limits?: SplitLimits;
  reset?: number;
  label?: string;
}
export interface HeadlessInspectorProps {
  pane?: HeadlessPaneOptions;
  content?: unknown;
  inspector?: unknown;
  dividerStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  title?: Reactive<string>;
  sections?: Reactive<InspectorSection[]>;
  emptyLabel?: Reactive<string>;
  collapsible?: boolean;
  onAction?: (action: InspectorAction, row: InspectorRow, section: InspectorSection) => void;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  sectionStyle?: StyleSpec | (() => StyleSpec);
  sectionHeaderStyle?: StyleSpec | (() => StyleSpec);
  sectionTitleStyle?: StyleSpec | (() => StyleSpec);
  rowStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface HeadlessNavigationSplitViewProps {
  label?: Reactive<string>;
  pane?: HeadlessPaneOptions;
  compactWidth?: number;
  compactDrawer?: Reactive<boolean>;
  availableWidth?: () => number;
  fullWidthTitleBar?: boolean;
  titleBar?: (leadingInset: () => number) => unknown;
  sidebar?: unknown | (() => unknown);
  detail?: unknown | (() => unknown);
  drawerLabel?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface HeadlessTitleBarProps {
  label?: Reactive<string>;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  leading?: unknown;
  trailing?: unknown;
  showWindowControls?: boolean;
  controlsPosition?: "left" | "right";
  minimizeLabel?: Reactive<string>;
  maximizeLabel?: Reactive<string>;
  closeLabel?: Reactive<string>;
  onMinimize?: () => void;
  onMaximize?: () => void;
  onClose?: () => void;
  style?: StyleSpec | (() => StyleSpec);
  leadingStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  subtitleStyle?: StyleSpec | (() => StyleSpec);
  trailingStyle?: StyleSpec | (() => StyleSpec);
  controlsStyle?: StyleSpec | (() => StyleSpec);
  controlStyle?: StyleSpec | (() => StyleSpec);
  closeControlStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface NavigationStackLink {
  id: string;
  label: string;
}

export interface NavigationStackPage {
  id: string;
  title?: string;
  content?: string;
  links?: NavigationStackLink[];
  render?: () => unknown;
}

export interface HeadlessNavigationStackProps {
  label?: Reactive<string>;
  pages: Reactive<NavigationStackPage[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (id: string) => void;
  onNavigate?: (id: string, page: NavigationStackPage) => void;
  onBack?: (id: string) => void;
  backLabel?: Reactive<string>;
  linksLabel?: Reactive<string>;
  emptyLabel?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  backButtonStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  bodyStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  linksStyle?: StyleSpec | (() => StyleSpec);
  linkStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface DocumentTab {
  id: string;
  title: string;
  dirty?: boolean;
  closable?: boolean;
  icon?: string;
  pinned?: boolean;
  disabled?: boolean;
}

export interface DocumentTabsPromptState {
  open: () => boolean;
  setOpen: (open: boolean) => void;
  title: () => string;
  message: () => string;
  confirm: () => void;
  cancel: () => void;
}

export interface HeadlessDocumentTabsProps {
  label?: Reactive<string>;
  tabs?: Reactive<DocumentTab[]>;
  defaultTabs?: DocumentTab[];
  onTabsChange?: (tabs: DocumentTab[]) => void;
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (id: string) => void;
  onClose?: (id: string) => void;
  onAdd?: () => void;
  closable?: boolean;
  addable?: boolean;
  addLabel?: Reactive<string>;
  closeLabel?: Reactive<string>;
  overflowLabel?: Reactive<string>;
  maxVisible?: number;
  layout?: "column" | "bar";
  hideScrollbars?: boolean;
  fadeEdges?: Reactive<ScrollFadeSpec>;
  scrollStyle?: StyleSpec | (() => StyleSpec);
  reopenLabel?: Reactive<string>;
  reopenStyle?: StyleSpec | (() => StyleSpec);
  renderReopenIcon?: () => unknown;
  renderPrompt?: (state: DocumentTabsPromptState) => unknown;
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  cellStyle?: StyleSpec | (() => StyleSpec);
  tabStyle?: StyleSpec | (() => StyleSpec);
  activeTabStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  dirtyStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  addStyle?: StyleSpec | (() => StyleSpec);
  overflowStyle?: StyleSpec | (() => StyleSpec);
  menuStyle?: StyleSpec | (() => StyleSpec);
  menuItemStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  renderIcon?: (tab: DocumentTab) => unknown;
  renderCloseIcon?: () => unknown;
  renderAddIcon?: () => unknown;
  renderOverflowIcon?: () => unknown;
  iconStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface BreadcrumbItem {
  id?: string;
  label: string;
  href?: string;
  disabled?: boolean;
  current?: boolean;
}

export interface HeadlessBreadcrumbProps {
  items: Reactive<BreadcrumbItem[]>;
  onNavigate?: (item: BreadcrumbItem, index: number) => void;
  label?: Reactive<string>;
  separator?: Reactive<string>;
  renderSeparator?: () => unknown;
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  currentStyle?: StyleSpec | (() => StyleSpec);
  separatorStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface KeyboardHintItem {
  id?: string;
  keys: string | string[];
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface HeadlessKeyboardHintProps {
  hints: Reactive<KeyboardHintItem[]>;
  label?: Reactive<string>;
  orientation?: "horizontal" | "vertical";
  onHintClick?: (hint: KeyboardHintItem, index: number) => void;
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  keysStyle?: StyleSpec | (() => StyleSpec);
  keyStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface HeadlessFindBarProps {
  label?: Reactive<string>;
  query?: Reactive<string>;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  text?: Reactive<string>;
  matchCount?: Reactive<number>;
  placeholder?: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onNext?: (query: string, active: number, total: number) => void;
  onPrevious?: (query: string, active: number, total: number) => void;
  onClose?: () => void;
  previousLabel?: Reactive<string>;
  nextLabel?: Reactive<string>;
  closeLabel?: Reactive<string>;
  showClose?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  counterStyle?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export function HeadlessSidebar(props?: HeadlessSidebarProps): unknown;
export function HeadlessSplitPane(props?: HeadlessSplitPaneProps): unknown;
export function HeadlessResizableGroup(props?: HeadlessResizableGroupProps): unknown;
export function HeadlessWorkspace(props?: HeadlessWorkspaceProps): unknown;
export function HeadlessInspector(props?: HeadlessInspectorProps): unknown;
export function HeadlessNavigationSplitView(props?: HeadlessNavigationSplitViewProps): unknown;
export function HeadlessTitleBar(props?: HeadlessTitleBarProps): unknown;
export function HeadlessNavigationStack(props?: HeadlessNavigationStackProps): unknown;
export function HeadlessDocumentTabs(props?: HeadlessDocumentTabsProps): unknown;
export function HeadlessBreadcrumb(props?: HeadlessBreadcrumbProps): unknown;
export interface HeadlessUndoRedoState {
  value: () => string;
  canUndo: () => boolean;
  canRedo: () => boolean;
  length: () => number;
  index: () => number;
  undo: () => void;
  redo: () => void;
  push: (value: string) => void;
  reset: (value?: string) => void;
}
export interface HeadlessUndoRedoProps {
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
  limit?: number;
  label?: Reactive<string>;
  undoLabel?: Reactive<string>;
  redoLabel?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  render?: (state: HeadlessUndoRedoState) => unknown;
}
export function HeadlessKeyboardHint(props?: HeadlessKeyboardHintProps): unknown;
export function HeadlessFindBar(props?: HeadlessFindBarProps): unknown;
export function HeadlessUndoRedo(props?: HeadlessUndoRedoProps): unknown;

export interface UIArcBreadcrumbProps extends HeadlessBreadcrumbProps {}
export function UIArcBreadcrumb(props: UIArcBreadcrumbProps): unknown;

export interface UIArcPaginationProps {
  label?: Reactive<string>;
  totalPages: Reactive<number>;
  page?: Reactive<number>;
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  siblingCount?: number;
  compact?: boolean;
  showPrevNext?: boolean;
  previousLabel?: Reactive<string>;
  nextLabel?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  pageStyle?: StyleSpec | (() => StyleSpec);
  activePageStyle?: StyleSpec | (() => StyleSpec);
  navButtonStyle?: StyleSpec | (() => StyleSpec);
  ellipsisStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcPagination(props: UIArcPaginationProps): unknown;

export interface StepItem {
  id?: string;
  label?: string;
  title?: string;
  description?: string;
  error?: string;
  status?: "auto" | "completed" | "current" | "upcoming" | "error";
  disabled?: boolean;
}

export interface UIArcStepsProps {
  steps: Reactive<StepItem[]>;
  current?: Reactive<number>;
  defaultCurrent?: number;
  onChange?: (index: number) => void;
  onSelect?: (index: number) => void;
  clickable?: boolean;
  allowUpcomingSelect?: boolean;
  orientation?: "horizontal" | "vertical";
  showNumbers?: boolean;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  stepStyle?: StyleSpec | (() => StyleSpec);
  activeStepStyle?: StyleSpec | (() => StyleSpec);
  doneStepStyle?: StyleSpec | (() => StyleSpec);
  markerStyle?: StyleSpec | (() => StyleSpec);
  activeMarkerStyle?: StyleSpec | (() => StyleSpec);
  doneMarkerStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  connectorStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcSteps(props: UIArcStepsProps): unknown;

export interface UIArcDocumentTabsProps extends HeadlessDocumentTabsProps {}
export function UIArcDocumentTabs(props?: UIArcDocumentTabsProps): unknown;

export interface UIArcTitleBarProps extends HeadlessTitleBarProps {
  center?: unknown;
  minHeight?: number;
  borderless?: boolean;
  embedded?: boolean;
  leadingInset?: number | (() => number);
}
export function UIArcTitleBar(props?: UIArcTitleBarProps): unknown;

export interface UIArcSidebarToggleProps {
  collapsed: Reactive<boolean>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
}
export function UIArcSidebarToggle(props: UIArcSidebarToggleProps): unknown;

export interface UIArcScaffoldProps {
  label?: Reactive<string>;
  titleBar?: unknown;
  toolbar?: unknown;
  sidebar?: unknown;
  inspector?: unknown;
  statusBar?: unknown;
  fullWidthTitleBar?: boolean;
  embedded?: boolean;
  sidebarWidth?: number;
  inspectorWidth?: number;
  sidebarOpen?: Reactive<boolean>;
  defaultSidebarOpen?: boolean;
  onSidebarOpenChange?: (open: boolean) => void;
  inspectorOpen?: Reactive<boolean>;
  defaultInspectorOpen?: boolean;
  onInspectorOpenChange?: (open: boolean) => void;
  compactBelow?: number;
  style?: StyleSpec | (() => StyleSpec);
  titleBarStyle?: StyleSpec | (() => StyleSpec);
  toolbarStyle?: StyleSpec | (() => StyleSpec);
  bodyStyle?: StyleSpec | (() => StyleSpec);
  workspaceStyle?: StyleSpec | (() => StyleSpec);
  sidebarStyle?: StyleSpec | (() => StyleSpec);
  mainStyle?: StyleSpec | (() => StyleSpec);
  inspectorStyle?: StyleSpec | (() => StyleSpec);
  statusBarStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}
export function UIArcScaffold(props?: UIArcScaffoldProps): unknown;

export interface UIArcSidebarProps extends HeadlessSidebarProps {
  width?: number;
  collapsedWidth?: number;
}
export function UIArcSidebar(props?: UIArcSidebarProps): unknown;

export interface UIArcSplitPaneProps extends HeadlessSplitPaneProps {
  gripAlways?: boolean;
}
export function UIArcSplitPane(props?: UIArcSplitPaneProps): unknown;

export interface UIArcToolbarBarProps {
  label?: Reactive<string>;
  leading?: unknown;
  trailing?: unknown;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  leadingStyle?: StyleSpec | (() => StyleSpec);
  trailingStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcToolbarBar(props?: UIArcToolbarBarProps): unknown;

export type StatusBarTone = "neutral" | "accent" | "success" | "warning" | "danger";

export interface StatusBarItem {
  id: string;
  label: string;
  tone?: StatusBarTone;
}

export interface UIArcStatusBarProps {
  label?: Reactive<string>;
  items?: Reactive<StatusBarItem[]>;
  leading?: unknown;
  trailing?: unknown;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcStatusBar(props?: UIArcStatusBarProps): unknown;

export interface UIArcThemeUtilitiesProps {
  label?: Reactive<string>;
  appearance?: Appearance;
  showTheme?: boolean;
  showAccent?: boolean;
  showMotion?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcThemeUtilities(props?: UIArcThemeUtilitiesProps): unknown;

export interface UIArcThemeSwitchProps {
  appearance?: Appearance;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  key?: string | number;
}
export function UIArcThemeSwitch(props?: UIArcThemeSwitchProps): unknown;

export interface UIArcAccentSwatchesProps {
  appearance?: Appearance;
  label?: Reactive<string>;
  interactive?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  key?: string | number;
}
export function UIArcAccentSwatches(props?: UIArcAccentSwatchesProps): unknown;

export interface UIArcStatCardProps {
  title?: Reactive<string>;
  value?: Reactive<string | number>;
  delta?: string;
  trend?: "neutral" | "success" | "danger";
  caption?: string;
  footer?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcStatCard(props?: UIArcStatCardProps): unknown;

export interface UIArcPropertyListProps {
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcPropertyList(props?: UIArcPropertyListProps): unknown;

export interface UIArcKeyValueProps {
  label: Reactive<string>;
  value: Reactive<string | number>;
  style?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  key?: string | number;
}
export function UIArcKeyValue(props: UIArcKeyValueProps): unknown;

export interface UIArcBlocksChromeProps {
  label?: Reactive<string>;
  onWindowAction?: (action: "minimize" | "maximize" | "close") => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}
export function UIArcBlocksChrome(props?: UIArcBlocksChromeProps): unknown;
