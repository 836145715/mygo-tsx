import { HeadlessColorPicker, type HeadlessColorPickerProps } from "../headless/pickers/index";
import { mergeStyle } from "../shared/style";
import { uiarcColorPickerSkin } from "./picker-styles";
import { uiarcTheme } from "./styles";

export interface UIArcColorPickerProps extends HeadlessColorPickerProps {}

/** UIArc color picker: token panel with preview, HSV/RGB/hex/alpha controls. */
export function UIArcColorPicker(props: UIArcColorPickerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const skin = uiarcColorPickerSkin(t, reduce, false);
  return (
    <HeadlessColorPicker
      {...props}
      style={mergeStyle(skin.style, props.style)}
      previewStyle={mergeStyle(skin.previewStyle, props.previewStyle)}
      sliderStyle={mergeStyle(skin.sliderStyle, props.sliderStyle)}
      channelStyle={mergeStyle(skin.channelStyle, props.channelStyle)}
      labelStyle={mergeStyle(skin.labelStyle, props.labelStyle)}
      valueStyle={mergeStyle(skin.valueStyle, props.valueStyle)}
      inputStyle={mergeStyle(skin.inputStyle, props.inputStyle)}
      swatchGridStyle={mergeStyle(skin.swatchGridStyle, props.swatchGridStyle)}
      swatchStyle={props.swatchStyle || skin.swatchStyle}
    />
  );
}
