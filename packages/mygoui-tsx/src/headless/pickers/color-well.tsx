import { PopoverBase } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useValueControl } from "../hooks";
import { boolOf, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import { normalizeColor, readableTextColor, withAlpha } from "../../shared/color-utils";
import { HeadlessColorPicker, type HeadlessColorPickerProps } from "./color-picker";

export interface HeadlessColorWellProps
  extends Omit<
    HeadlessColorPickerProps,
    "value" | "defaultValue" | "onChange" | "style" | "label" | "disabled" | "hidden" | "key" | "onEscape"
  > {
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  /** Popup panel style. */
  style?: StyleSpec | (() => StyleSpec);
  anchorStyle?: StyleSpec | (() => StyleSpec);
  /** Color picker root style inside the popup. */
  pickerStyle?: StyleSpec | (() => StyleSpec);
  onEscape?: () => void;
}

function resolveStyle(value?: StyleSpec | (() => StyleSpec)): StyleSpec {
  return !value ? {} : typeof value === "function" ? (value as () => StyleSpec)() : value;
}

/**
 * Color well: a PopoverBase swatch trigger showing the current color and
 * opening a full color picker popup. Controlled/uncontrolled color and open
 * state; Escape/outside press dismiss through the native popover layer.
 */
export function HeadlessColorWell(props: HeadlessColorWellProps = {}): unknown {
  const showAlpha = (): boolean => (props.showAlpha === undefined ? true : boolOf(props.showAlpha));
  const colorCtrl = useValueControl<string>({
    value: props.value,
    defaultValue: props.defaultValue !== undefined ? props.defaultValue : "#7747ff",
    onChange: props.onChange,
    normalize: (raw) => {
      const hex = normalizeColor(raw, "#7747ff");
      return showAlpha() ? hex : withAlpha(hex, 1);
    },
  });
  const openCtrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const {
    value: _value,
    defaultValue: _defaultValue,
    onChange: _onChange,
    open: _open,
    defaultOpen: _defaultOpen,
    onOpenChange: _onOpenChange,
    label,
    disabled,
    hidden,
    key,
    style,
    anchorStyle,
    pickerStyle,
    showAlpha: _showAlpha,
    onEscape,
    ...pickerRest
  } = props as HeadlessColorWellProps & Record<string, unknown>;
  const display = (): string => (showAlpha() ? colorCtrl.read() : withAlpha(colorCtrl.read(), 1));
  const panelStyle = mergeStyle(() => ({ p: 10, gap: 8, minW: 280 }), style);
  const swatchAnchorStyle = (): StyleSpec => {
    const color = display();
    const custom = resolveStyle(anchorStyle);
    return { ...custom, bg: color, fg: readableTextColor(color) };
  };
  return (
    <PopoverBase
      anchor={display}
      label={label !== undefined ? label : "Color well"}
      open={openCtrl.read}
      placement="bottom"
      align="start"
      style={panelStyle}
      anchorStyle={swatchAnchorStyle}
      disabled={disabled}
      hidden={hidden}
      key={key}
      onChange={(event: EventPayload) => openCtrl.sync(Boolean(event.value))}
    >
      <HeadlessColorPicker
        {...(pickerRest as any)}
        label={label !== undefined ? label : strOf("Color picker")}
        showAlpha={props.showAlpha}
        style={pickerStyle}
        value={colorCtrl.read}
        onChange={(next: string) => colorCtrl.sync(next)}
        onEscape={() => {
          if (onEscape) onEscape();
          openCtrl.sync(false);
        }}
      />
    </PopoverBase>
  );
}
