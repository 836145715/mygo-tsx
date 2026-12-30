import { HeadlessColorWell, type HeadlessColorWellProps } from "../headless/pickers/index";
import { mergeStyle } from "../shared/style";
import {
  uiarcColorPickerSkin,
  uiarcColorWellAnchorStyle,
  uiarcColorWellPanelStyle,
} from "./picker-styles";
import { uiarcTheme } from "./styles";

export interface UIArcColorWellProps extends HeadlessColorWellProps {}

/** UIArc color well: token-bordered swatch trigger with color picker popup. */
export function UIArcColorWell(props: UIArcColorWellProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const skin = uiarcColorPickerSkin(t, reduce, true);
  return (
    <HeadlessColorWell
      {...props}
      style={mergeStyle(() => uiarcColorWellPanelStyle(t(), reduce()), props.style)}
      anchorStyle={mergeStyle(() => uiarcColorWellAnchorStyle(t(), reduce()), props.anchorStyle)}
      pickerStyle={mergeStyle(skin.style, props.pickerStyle)}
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
