import type { HeadlessColorPickerProps } from "../headless/pickers/index";
import { UIArcColorPickerPanel } from "./color-picker-panel";

export interface UIArcColorPickerProps extends HeadlessColorPickerProps {}

/** UIArc color picker: framed 284px panel with SV area, hue/opacity sliders, HEX shell and 2x6 swatches. */
export function UIArcColorPicker(props: UIArcColorPickerProps = {}): unknown {
  return UIArcColorPickerPanel({
    value: props.value,
    defaultValue: props.defaultValue,
    onChange: props.onChange,
    showAlpha: props.showAlpha,
    swatches: props.swatches,
    label: props.label,
    disabled: props.disabled,
    hidden: props.hidden,
    key: props.key,
    style: props.style,
    framed: true,
  });
}
