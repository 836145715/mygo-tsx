// mygoui-tsx headless controls: unstyled, app-composed equivalents of
// mygoui/headless controls built on mygo-tsx and MyGo 1.0 base widgets.
//
// MIT License. Inspired by Cyenoch/mygoui (https://github.com/Cyenoch/mygoui,
// MIT). This is an unofficial TSX reimplementation; see ../README.md and
// ../NOTICE.md.

import {
  Box,
  ButtonBase,
  CheckboxBase,
  Column,
  RadioBase,
  RadioGroup as CoreRadioGroup,
  Row,
  Show,
  Slider as CoreSlider,
  SwitchBase,
  Text,
  ToggleBase,
  signal,
} from "@mygo-tsx/core";
import type { EventPayload, Reactive, Signal, StyleSpec } from "@mygo-tsx/core";
import { MotionTokens, Palette, Radii, type Tokens } from "./theme";
import { currentAppearance } from "./index";

// ---------------------------------------------------------------------------
// Shared helpers

export type HeadlessCheckState = "off" | "on" | "mixed";

export interface HeadlessControlState {
  checked: () => boolean;
  mixed: () => boolean;
  disabled: () => boolean;
}

export interface HeadlessTriStateControlState extends HeadlessControlState {
  state: () => HeadlessCheckState;
}

function isSignalLike<T>(v: unknown): v is Signal<T> {
  return (
    !!v &&
    typeof v === "object" &&
    typeof (v as any).get === "function" &&
    typeof (v as any).set === "function"
  );
}

function readReactive<T>(v: Reactive<T> | undefined, fallback?: T): T {
  if (typeof v === "function") return (v as () => T)();
  if (isSignalLike<T>(v)) return v.get();
  return v === undefined ? (fallback as T) : (v as T);
}

function boolOf(v: Reactive<boolean> | undefined): boolean {
  return Boolean(readReactive(v, false));
}

function strOf(v: Reactive<string> | undefined): string {
  const x = readReactive(v, "");
  return x === undefined || x === null ? "" : String(x);
}

function isDisabled(props: { disabled?: Reactive<boolean> }): boolean {
  return boolOf(props.disabled);
}

function mergeStyle(
  base: () => StyleSpec,
  override?: StyleSpec | (() => StyleSpec)
): () => StyleSpec {
  return () => {
    const b = base();
    const o = typeof override === "function" ? override() : override;
    return o ? { ...b, ...o } : b;
  };
}

function renderChildren(
  children: unknown,
  state: HeadlessControlState
): unknown {
  if (typeof children === "function") {
    try {
      return (children as (s: HeadlessControlState) => unknown)(state);
    } catch (_) {
      return children;
    }
  }
  return children;
}

function renderTriStateChildren(
  children: unknown,
  state: HeadlessTriStateControlState
): unknown {
  if (typeof children === "function") {
    try {
      return (children as (s: HeadlessTriStateControlState) => unknown)(state);
    } catch (_) {
      return children;
    }
  }
  return children;
}

function tokensOf(): { app: ReturnType<typeof currentAppearance>; t: () => Tokens } {
  const app = currentAppearance();
  return {
    app,
    t: () => Palette(app.dark.get(), app.accent.get()),
  };
}

const controlMotion = (): StyleSpec["animate"] => ({
  spring: "snappy",
  colors: true,
  pose: true,
  opacity: true,
});

// ---------------------------------------------------------------------------
// Button

export interface HeadlessButtonProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
  onClick?: (event: EventPayload) => void;
}

/** Unstyled activation target with a persistent label and Enter/Space/click support. */
export function HeadlessButton(props: HeadlessButtonProps = {}): unknown {
  const style = mergeStyle(
    () => ({
      w: "fit",
      h: "fit",
      shrink: 0,
      animate: controlMotion(),
    }),
    props.style
  );
  return (
    <ButtonBase
      style={style}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      onClick={props.onClick}
      key={props.key}
    >
      {props.children}
    </ButtonBase>
  );
}

// ---------------------------------------------------------------------------
// Checkbox

export interface HeadlessCheckboxProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  checked?: Reactive<boolean>;
  /** Alias for checked (mygoui headless uses checked; core accepts value). */
  value?: Reactive<boolean>;
  defaultChecked?: boolean;
  mixed?: Reactive<boolean>;
  onChange?: (checked: boolean) => void;
  children?: unknown;
}

/** Checkbox base: RoleCheckBox, Space/Enter/click toggling, checked style state. */
export function HeadlessCheckbox(props: HeadlessCheckboxProps = {}): unknown {
  const internal = signal(Boolean(props.defaultChecked));
  const controlled = props.checked !== undefined || props.value !== undefined;
  const source = props.checked !== undefined ? props.checked : props.value;
  const tick = signal(0);
  const read = (): boolean => {
    tick.get();
    return controlled ? boolOf(source) : internal.get();
  };
  const write = (next: boolean): void => {
    if (props.onChange) {
      props.onChange(next);
      return;
    }
    if (controlled) {
      if (isSignalLike<boolean>(source)) source.set(next);
    } else {
      internal.set(next);
    }
  };
  const sync = (next: boolean): void => {
    write(next);
    tick.update((n) => n + 1);
  };
  const state: HeadlessControlState = {
    checked: read,
    mixed: () => boolOf(props.mixed),
    disabled: () => isDisabled(props),
  };
  return (
    <CheckboxBase
      style={props.style}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      checked={read}
      mixed={props.mixed}
      onChange={(e: EventPayload<boolean>) => sync(Boolean(e.value))}
      key={props.key}
    >
      {renderChildren(props.children, state)}
    </CheckboxBase>
  );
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

/** Tri-state checkbox: off -> on -> off and mixed -> on, RoleCheckBox with aria-checked=mixed. */
export function HeadlessTriStateCheckbox(
  props: HeadlessTriStateCheckboxProps = {}
): unknown {
  const internal = signal<HeadlessCheckState>(props.defaultValue || "off");
  const controlled = props.state !== undefined;
  const source = props.state;
  const tick = signal(0);
  const readState = (): HeadlessCheckState => {
    tick.get();
    if (controlled) {
      const v = readReactive<HeadlessCheckState>(source as any, "off");
      return v === "on" || v === "mixed" ? v : "off";
    }
    return internal.get();
  };
  const read = (): boolean => readState() === "on";
  const mixed = (): boolean => readState() === "mixed";
  const write = (next: HeadlessCheckState): void => {
    if (props.onChange) {
      props.onChange(next);
      return;
    }
    if (controlled) {
      if (isSignalLike<HeadlessCheckState>(source)) source.set(next);
    } else {
      internal.set(next);
    }
  };
  const state: HeadlessTriStateControlState = {
    checked: read,
    mixed,
    disabled: () => isDisabled(props),
    state: readState,
  };
  return (
    <CheckboxBase
      style={props.style}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      checked={read}
      mixed={mixed}
      onChange={(e: EventPayload<boolean>) => {
        // MyGo CheckboxStateBase activates mixed -> on and on -> off; the
        // boolean checked binding mirrors that cycle.
        write(Boolean(e.value) ? "on" : "off");
        tick.update((n) => n + 1);
      }}
      key={props.key}
    >
      {renderTriStateChildren(props.children, state)}
    </CheckboxBase>
  );
}

// ---------------------------------------------------------------------------
// Switch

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

/** Switch base: RoleSwitch, checked style state, Space/Enter/click toggling. */
export function HeadlessSwitch(props: HeadlessSwitchProps = {}): unknown {
  const internal = signal(Boolean(props.defaultChecked));
  const controlled = props.checked !== undefined || props.value !== undefined;
  const source = props.checked !== undefined ? props.checked : props.value;
  const tick = signal(0);
  const read = (): boolean => {
    tick.get();
    return controlled ? boolOf(source) : internal.get();
  };
  const write = (next: boolean): void => {
    if (props.onChange) {
      props.onChange(next);
      return;
    }
    if (controlled) {
      if (isSignalLike<boolean>(source)) source.set(next);
    } else {
      internal.set(next);
    }
  };
  const state: HeadlessControlState = {
    checked: read,
    mixed: () => false,
    disabled: () => isDisabled(props),
  };
  return (
    <SwitchBase
      style={props.style}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      checked={read}
      onChange={(e: EventPayload<boolean>) => {
        write(Boolean(e.value));
        tick.update((n) => n + 1);
      }}
      key={props.key}
    >
      {renderChildren(props.children, state)}
    </SwitchBase>
  );
}

// ---------------------------------------------------------------------------
// Toggle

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

/** Toggle base: RoleToggleButton, persistent checked state, checked style. */
export function HeadlessToggle(props: HeadlessToggleProps = {}): unknown {
  const internal = signal(Boolean(props.defaultChecked));
  const controlled = props.checked !== undefined || props.value !== undefined;
  const source = props.checked !== undefined ? props.checked : props.value;
  const tick = signal(0);
  const read = (): boolean => {
    tick.get();
    return controlled ? boolOf(source) : internal.get();
  };
  const write = (next: boolean): void => {
    if (props.onChange) {
      props.onChange(next);
      return;
    }
    if (controlled) {
      if (isSignalLike<boolean>(source)) source.set(next);
    } else {
      internal.set(next);
    }
  };
  const state: HeadlessControlState = {
    checked: read,
    mixed: () => false,
    disabled: () => isDisabled(props),
  };
  return (
    <ToggleBase
      style={props.style}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      checked={read}
      onChange={(e: EventPayload<boolean>) => {
        write(Boolean(e.value));
        tick.update((n) => n + 1);
      }}
      key={props.key}
    >
      {renderChildren(props.children, state)}
    </ToggleBase>
  );
}

// ---------------------------------------------------------------------------
// Radio group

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

/**
 * Radio group with one Tab stop and arrow-key selection (MyGo RadioBase /
 * RadioGroup). Controlled value, uncontrolled defaultValue or a writable
 * Signal all work; disabled items are skipped by navigation.
 */
export function HeadlessRadioGroup(props: HeadlessRadioGroupProps = {}): unknown {
  const { t } = tokensOf();
  const internal = signal(props.defaultValue !== undefined ? props.defaultValue : "");
  const controlled = props.value !== undefined;
  const source = props.value;
  const tick = signal(0);
  const read = (): string => {
    tick.get();
    const v = controlled ? readReactive<string>(source as any, "") : internal.get();
    return v === undefined || v === null ? "" : String(v);
  };
  const write = (next: string): void => {
    if (props.onChange) {
      props.onChange(next);
      return;
    }
    if (controlled) {
      if (isSignalLike<string>(source)) source.set(next);
    } else {
      internal.set(next);
    }
  };
  const items = props.items || [];
  const orientation = props.orientation || "vertical";
  const nodes = items.map((item) => {
    const selected = () => read() === item.value;
    const state: HeadlessRadioRenderState = {
      selected,
      value: read,
      select: () => {
        write(item.value);
        tick.update((n) => n + 1);
      },
    };
    const content = props.renderItem
      ? props.renderItem(item, state)
      : <Text style={{ noWrap: true }}>{item.label}</Text>;
    return (
      <RadioBase
        key={item.value}
        value={item.value}
        label={item.label}
        disabled={item.disabled || undefined}
        style={props.itemStyle}
      >
        {content}
      </RadioBase>
    );
  });
  const baseStyle = (): StyleSpec => ({
    direction: orientation === "horizontal" ? "horizontal" : "vertical",
    align: orientation === "horizontal" ? "center" : "start",
    gap: 4,
    animate: { colors: true },
  });
  return (
    <CoreRadioGroup
      style={mergeStyle(baseStyle, props.style)}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      orientation={orientation}
      focusGroup={orientation}
      value={read}
      onChange={(e: EventPayload<string>) => {
        write(e.value === undefined ? "" : String(e.value));
        tick.update((n) => n + 1);
      }}
      key={props.key}
    >
      {nodes}
    </CoreRadioGroup>
  );
}

// ---------------------------------------------------------------------------
// Toggle group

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
  /** Single mode: string value; multiple mode: string[] value. */
  value?: Reactive<string | string[]>;
  defaultModeValue?: string | string[];
  defaultValue?: string | string[];
  allowEmpty?: boolean;
  onChange?: (value: string | string[]) => void;
  items?: HeadlessToggleOption[];
  renderItem?: (item: HeadlessToggleOption, state: HeadlessToggleRenderState) => unknown;
  children?: unknown;
}

/**
 * Toggle group with roving focus: Tab enters once, arrows/Home/End move
 * focus without changing selection; Space/Enter or click toggles. Supports
 * single (optionally allowEmpty) and multiple selection.
 */
export function HeadlessToggleGroup(props: HeadlessToggleGroupProps = {}): unknown {
  const { t } = tokensOf();
  const mode = props.mode || "single";
  const initial =
    props.defaultValue !== undefined
      ? props.defaultValue
      : props.defaultModeValue !== undefined
      ? props.defaultModeValue
      : mode === "multiple"
      ? []
      : "";
  const internal = signal<any>(initial);
  const controlled = props.value !== undefined;
  const source = props.value;
  const tick = signal(0);
  const read = (): string | string[] => {
    tick.get();
    const v = controlled ? readReactive<any>(source as any, initial) : internal.get();
    if (mode === "multiple") {
      return Array.isArray(v) ? v.map(String) : [];
    }
    return v === undefined || v === null || Array.isArray(v) ? "" : String(v);
  };
  const write = (next: string | string[]): void => {
    if (props.onChange) {
      props.onChange(next);
      return;
    }
    if (controlled) {
      if (isSignalLike<string | string[]>(source)) source.set(next);
    } else {
      internal.set(next);
    }
  };
  const selected = (key: string): boolean => {
    const v = read();
    return Array.isArray(v) ? v.includes(key) : v === key;
  };
  const select = (key: string): void => {
    let changed = false;
    let next: string | string[] = "";
    if (mode === "multiple") {
      const cur = read() as string[];
      if (cur.includes(key)) {
        next = cur.filter((k) => k !== key);
      } else {
        next = cur.concat([key]);
      }
      changed = true;
    } else {
      const cur = read() as string;
      if (cur === key) {
        if (props.allowEmpty) {
          next = "";
          changed = true;
        }
      } else {
        next = key;
        changed = true;
      }
    }
    if (changed) write(next);
    tick.update((n) => n + 1);
  };
  const items = props.items || [];
  const orientation = props.orientation || "horizontal";
  const itemNodes = items.map((item) => {
    const checked = () => selected(item.value);
    const state: HeadlessToggleRenderState = {
      checked,
      select: () => select(item.value),
    };
    const content = props.renderItem
      ? props.renderItem(item, state)
      : <Text style={{ noWrap: true }}>{item.label}</Text>;
    return (
      <ToggleBase
        key={item.value}
        label={item.label}
        disabled={item.disabled || undefined}
        style={props.itemStyle}
        checked={checked}
        onChange={() => select(item.value)}
      >
        {content}
      </ToggleBase>
    );
  });
  const baseStyle = (): StyleSpec => ({
    direction: orientation === "horizontal" ? "horizontal" : "vertical",
    align: orientation === "horizontal" ? "center" : "start",
    gap: 4,
    animate: { colors: true },
  });
  const rootProps = {
    role: "group",
    orientation,
    focusGroup: orientation,
    label: props.label,
    disabled: props.disabled,
    hidden: props.hidden,
    style: mergeStyle(baseStyle, props.style),
    key: props.key,
  };
  if (orientation === "vertical") {
    return <Column {...rootProps}>{itemNodes}</Column>;
  }
  return <Row {...rootProps}>{itemNodes}</Row>;
}

// ---------------------------------------------------------------------------
// Checkbox group (mixed parent + independent child checkboxes)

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

function defaultCheckMark(checked: () => boolean, mixed: () => boolean, t: () => Tokens) {
  return (
    <Box
      style={() => ({
        w: 18,
        h: 18,
        radius: Radii.checkbox,
        borderWidth: 1,
        borderColor: checked() || mixed() ? t().accent : t().textMuted,
        bg: checked() || mixed() ? t().accent : "#00000000",
        align: "center",
        justify: "center",
        shrink: 0,
        animate: { colors: true },
      })}
    >
      <Show when={() => checked()}>
        <Text
          style={() => ({
            fg: t().accentForeground,
            fontSize: 12,
            fontWeight: 700,
            noWrap: true,
            enter: { scale: 0.6, opacity: 0 },
            animate: { duration: MotionTokens.duration.fast, easing: "easeOut", opacity: true, pose: true },
          })}
          accessHidden
        >
          ✓
        </Text>
      </Show>
      <Show when={() => mixed()}>
        <Text
          style={() => ({
            fg: t().accentForeground,
            fontSize: 12,
            fontWeight: 700,
            noWrap: true,
            enter: { scale: 0.6, opacity: 0 },
            animate: { duration: MotionTokens.duration.fast, easing: "easeOut", opacity: true, pose: true },
          })}
          accessHidden
        >
          −
        </Text>
      </Show>
    </Box>
  );
}

/**
 * Checkbox group with a mixed-capable parent checkbox: parent toggles all
 * visible enabled items and reports checked/mixed/unchecked; items remain
 * individually focusable checkboxes.
 */
export function HeadlessCheckboxGroup(
  props: HeadlessCheckboxGroupProps
): unknown {
  const { t } = tokensOf();
  const items = props.items || [];
  const enabledItems = items.filter((it) => !it.disabled);
  const internal = signal<string[]>(
    props.defaultValue !== undefined ? props.defaultValue.slice() : []
  );
  const controlled = props.value !== undefined;
  const source = props.value;
  const tick = signal(0);
  const read = (): string[] => {
    tick.get();
    const v = controlled ? readReactive<string[]>(source as any, []) : internal.get();
    return Array.isArray(v) ? v.map(String) : [];
  };
  const write = (next: string[]): void => {
    if (props.onChange) {
      props.onChange(next);
      return;
    }
    if (controlled) {
      if (isSignalLike<string[]>(source)) source.set(next);
    } else {
      internal.set(next);
    }
  };
  const selectedEnabled = (): string[] => {
    const sel = read();
    return enabledItems.filter((it) => sel.includes(it.value)).map((it) => it.value);
  };
  const all = (): boolean =>
    enabledItems.length > 0 && selectedEnabled().length === enabledItems.length;
  const some = (): boolean => selectedEnabled().length > 0;
  const mixed = (): boolean => some() && !all();
  const isChecked = (key: string): boolean => read().includes(key);
  const toggle = (key: string): void => {
    const item = items.find((it) => it.value === key);
    if (item && item.disabled) return;
    const cur = read();
    const next = cur.includes(key)
      ? cur.filter((k) => k !== key)
      : cur.concat([key]);
    write(next);
    tick.update((n) => n + 1);
  };
  const toggleAll = (): void => {
    const cur = read();
    const allOn = all();
    let next: string[];
    if (allOn) {
      next = cur.filter((k) => !enabledItems.some((it) => it.value === k));
    } else {
      const kept = cur.filter((k) =>
        items.some((it) => it.value === k && it.disabled)
      );
      const allKeys = enabledItems.map((it) => it.value);
      next = cur.concat(allKeys.filter((k) => !cur.includes(k)));
      for (const k of kept) {
        if (!next.includes(k)) next.push(k);
      }
    }
    write(next);
    tick.update((n) => n + 1);
  };
  const groupState: HeadlessCheckboxGroupState = {
    all,
    some,
    mixed,
    selected: read,
    toggleAll,
    toggle,
  };
  const rowStyle = (override?: StyleSpec | (() => StyleSpec)) =>
    mergeStyle(
      () => ({
        direction: "horizontal",
        align: "center",
        gap: 9,
        p: 7,
        px: 9,
        radius: 8,
        w: "fit",
        shrink: 0,
        hover: { bg: t().surfaceHover },
        animate: { colors: true, pose: true },
      }),
      override
    );

  const parentChildren = props.renderParent
    ? props.renderParent(groupState)
    : [
        defaultCheckMark(all, mixed, t),
        <Text style={{ noWrap: true }}>{props.parentLabel || "All"}</Text>,
      ];

  const itemNodes = items.map((item) => {
    const checked = () => isChecked(item.value);
    const state = {
      ...groupState,
      checked,
    };
    const content = props.renderItem
      ? props.renderItem(item, state)
      : [
          defaultCheckMark(checked, () => false, t),
          <Text style={{ noWrap: true }}>{item.label}</Text>,
        ];
    return (
      <CheckboxBase
        key={item.value}
        label={item.label}
        disabled={item.disabled || undefined}
        style={rowStyle(props.itemStyle)}
        checked={checked}
        onChange={() => toggle(item.value)}
      >
        {content}
      </CheckboxBase>
    );
  });

  const rootStyle = mergeStyle(
    () => ({
      direction: "vertical",
      align: "start",
      alignSelf: "start",
      gap: 0,
      animate: { colors: true },
    }),
    props.style
  );
  return (
    <Column
      role="group"
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      style={rootStyle}
      key={props.key}
    >
      <CheckboxBase
        label={props.parentLabel || "All"}
        style={rowStyle(props.parentStyle)}
        checked={all}
        mixed={mixed}
        onChange={() => toggleAll()}
      >
        {parentChildren}
      </CheckboxBase>
      <Column style={{ pl: props.indent === undefined ? 18 : props.indent, gap: 0 }}>
        {itemNodes}
      </Column>
    </Column>
  );
}

// ---------------------------------------------------------------------------
// Slider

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

/** Single-thumb headless slider: arrow/Home/End keys, pointer drag, role=slider. */
export function HeadlessSlider(props: HeadlessSliderProps = {}): unknown {
  const { app, t } = tokensOf();
  const min = props.min === undefined ? 0 : Number(props.min);
  const max = props.max === undefined ? 100 : Number(props.max);
  const step = props.step === undefined ? 0 : Math.max(0, Number(props.step));
  const orientation = props.orientation || "horizontal";
  const initial = props.defaultValue !== undefined ? Number(props.defaultValue) : min;
  const internal = signal(initial);
  const controlled = props.value !== undefined;
  const source = props.value;
  const tick = signal(0);
  const read = (): number => {
    tick.get();
    const v = controlled ? readReactive<number>(source as any, initial) : internal.get();
    const n = Number(v);
    return Number.isFinite(n) ? n : min;
  };
  const write = (next: number): void => {
    if (props.onChange) {
      props.onChange(next);
      return;
    }
    if (controlled) {
      if (isSignalLike<number>(source)) source.set(next);
    } else {
      internal.set(next);
    }
  };
  const format = props.format || ((v: number) => String(Math.round(v * 100) / 100));
  const labelText = () => strOf(props.label);
  const showLabel = props.showLabel !== false;
  const showValue = props.showValue !== false;
  const rootStyle = mergeStyle(
    () => ({
      w: "fill",
      maxW: 360,
      gap: 8,
      px: 10,
      direction: orientation === "vertical" ? "horizontal" : "vertical",
      animate: { colors: true },
    }),
    props.style
  );
  const controlStyle = mergeStyle(
    () => {
      const tk = t();
      const reduce = app.reduceMotion.get();
      return {
        w: "fill",
        h: orientation === "vertical" ? 180 : 36,
        radius: 8,
        direction: "horizontal",
        align: "center",
        justify: "center",
        px: 0,
        py: 0,
        focused: { bg: tk.surfaceHover },
        animate: {
          duration: MotionTokens.duration.fast,
          easing: MotionTokens.ease.standard,
          colors: true,
          nonMotion: reduce,
        },
      };
    },
    props.controlStyle
  );
  const labelRowStyle: StyleSpec = {
    direction: "horizontal",
    justify: "spaceBetween",
    align: "center",
    gap: 8,
    w: "fill",
  };
  const labelNode = showLabel ? (
    <Text style={mergeStyle(() => ({ fontWeight: 600, noWrap: true }), props.labelStyle)}>
      {labelText}
    </Text>
  ) : null;
  const valueNode = showValue ? (
    <Text style={mergeStyle(() => ({ fg: t().textMuted, noWrap: true }), props.valueStyle)}
    >
      {() => {
        const v = read();
        try {
          return format(v);
        } catch (_) {
          return String(v);
        }
      }}
    </Text>
  ) : null;
  return (
    <Column style={rootStyle} disabled={props.disabled} hidden={props.hidden} key={props.key}>
      <CoreSlider
        style={controlStyle}
        label={props.label}
        disabled={props.disabled}
        value={read}
        min={min}
        max={max}
        step={step}
        orientation={orientation}
        onChange={(e: EventPayload<number>) => {
          const next = Number(e.value);
          write(Number.isFinite(next) ? next : read());
          tick.update((n) => n + 1);
        }}
      />
      <Row style={labelRowStyle}>
        {labelNode}
        {valueNode}
      </Row>
    </Column>
  );
}

// ---------------------------------------------------------------------------
// Toolbar

export interface HeadlessToolbarProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  orientation?: "horizontal" | "vertical";
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  /** Accepted for API parity; MyGo FocusGroup currently wraps by default. */
  noLoop?: boolean;
  children?: unknown;
}

/** Toolbar container: RoleToolbar, one Tab stop, arrow/Home/End roving focus. */
export function HeadlessToolbar(props: HeadlessToolbarProps = {}): unknown {
  const orientation = props.orientation || "horizontal";
  const baseStyle = (): StyleSpec => ({
    direction: orientation === "vertical" ? "vertical" : "horizontal",
    align: "center",
    gap: 4,
    animate: { colors: true },
  });
  const common = {
    role: "toolbar",
    orientation,
    focusGroup: orientation,
    label: props.label,
    disabled: props.disabled,
    hidden: props.hidden,
    style: mergeStyle(baseStyle, props.style),
    key: props.key,
  };
  if (orientation === "vertical") {
    return <Column {...common}>{props.children}</Column>;
  }
  return <Row {...common}>{props.children}</Row>;
}

// Export a convenience namespace object for <Headless.Button> style use in
// plain TSX if desired (JSX member expressions call the functions directly).
export const Headless = {
  Button: HeadlessButton,
  Checkbox: HeadlessCheckbox,
  TriStateCheckbox: HeadlessTriStateCheckbox,
  CheckboxGroup: HeadlessCheckboxGroup,
  Switch: HeadlessSwitch,
  Toggle: HeadlessToggle,
  ToggleGroup: HeadlessToggleGroup,
  RadioGroup: HeadlessRadioGroup,
  Slider: HeadlessSlider,
  Toolbar: HeadlessToolbar,
};
