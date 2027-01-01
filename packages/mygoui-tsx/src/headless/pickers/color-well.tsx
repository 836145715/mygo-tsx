import { ButtonBase, Column, Overlay, Show, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, OverlayMotionSpec, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useValueControl } from "../hooks";
import { boolOf, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import { normalizeColor, readableTextColor, withAlpha } from "../../shared/color-utils";
import { HeadlessColorPicker, type HeadlessColorPickerProps } from "./color-picker";

/** Reference headless Popover PopupMotion enter + picker panel exit. */
const COLOR_WELL_POPUP_MOTION: OverlayMotionSpec = {
  duration: 160,
  easing: "easeOut",
  delay: 16,
  scale: 0.98,
  y: -5,
  opacity: 0,
  exitScale: 0.98,
  exitY: -3,
  exitOpacity: 0,
  exitDuration: 200,
  exitEasing: [0.012, 0.899, 0.023, 0.882],
};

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
 * Color well: an Overlay-hosted swatch trigger showing the current color and
 * opening a full color picker popup. Controlled/uncontrolled color and open
 * state; Escape/outside press dismiss through the overlay layer.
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
  const labelText = (): string => (label !== undefined ? strOf(label) : "Color well");
  const anchorRef = createRef<NodeHandle>();
  const close = () => openCtrl.sync(false);
  const panelStyle = mergeStyle(
    () => ({ p: 10, gap: 8, minW: 280 }),
    style
  );
  const swatchAnchorStyle = (): StyleSpec => {
    const color = display();
    const custom = resolveStyle(anchorStyle);
    return { ...custom, bg: color, fg: readableTextColor(color) };
  };
  const triggerKeyDown = (event: EventPayload): boolean => {
    if (boolOf(disabled)) return false;
    const key = String(event.key || "").toLowerCase();
    if (key === "escape") {
      if (!openCtrl.read()) return false;
      openCtrl.sync(false);
      return true;
    }
    if (key === "down") {
      openCtrl.sync(true);
      return true;
    }
    if (key === "enter" || key === "space") {
      openCtrl.sync(!openCtrl.read());
      return true;
    }
    return false;
  };
  const trigger = (
    <ButtonBase
      label={labelText}
      valueText={display}
      role="colorwell"
      accessExpanded={openCtrl.read}
      disabled={disabled}
      style={swatchAnchorStyle}
      onKeyDown={triggerKeyDown}
      onClick={() => {
        if (boolOf(disabled)) return;
        openCtrl.sync(!openCtrl.read());
      }}
    >
      <Text style={{ noWrap: true }}>{() => display()}</Text>
    </ButtonBase>
  );
  return (
    <Column role="none" ref={anchorRef} style={{ w: "fit", minW: 0, gap: 0, align: "start", shrink: 0 }}>
      {trigger}
      <Overlay
        open={openCtrl.read}
        onChange={(event: EventPayload) => openCtrl.sync(Boolean(event.value))}
        triggerMode="manual"
        anchor={anchorRef}
        placement="bottom"
        align="start"
        offset={6}
        motion={COLOR_WELL_POPUP_MOTION}
        style={panelStyle}
        disabled={disabled}
        hidden={hidden}
        key={key}
      >
        <Show when={openCtrl.read}>
          <HeadlessColorPicker
            {...(pickerRest as any)}
            label={label !== undefined ? strOf(label) : "Color picker"}
            showAlpha={props.showAlpha}
            style={pickerStyle}
            value={colorCtrl.read}
            onChange={(next: string) => colorCtrl.sync(next)}
            onEscape={() => {
              if (onEscape) onEscape();
              close();
            }}
          />
        </Show>
      </Overlay>
    </Column>
  );
}
