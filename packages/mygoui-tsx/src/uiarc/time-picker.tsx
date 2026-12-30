import { HeadlessTimePicker, type HeadlessTimePickerProps } from "../headless/pickers/index";
import { mergeStyle } from "../shared/style";
import { uiarcTimePickerSkin } from "./picker-styles";
import { uiarcTheme } from "./styles";

export interface UIArcTimePickerProps extends HeadlessTimePickerProps {}

/** UIArc time picker: token surface with segmented spinner-style columns. */
export function UIArcTimePicker(props: UIArcTimePickerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const skin = uiarcTimePickerSkin(t, reduce);
  return (
    <HeadlessTimePicker
      {...props}
      style={mergeStyle(skin.style, props.style)}
      segmentStyle={mergeStyle(skin.segmentStyle, props.segmentStyle)}
      valueStyle={mergeStyle(skin.valueStyle, props.valueStyle)}
      periodStyle={mergeStyle(skin.periodStyle, props.periodStyle)}
      buttonStyle={mergeStyle(skin.buttonStyle, props.buttonStyle)}
      separatorStyle={mergeStyle(skin.separatorStyle, props.separatorStyle)}
      rowStyle={mergeStyle(skin.rowStyle, (props as any).rowStyle)}
      valueTextStyle={mergeStyle(skin.valueTextStyle, (props as any).valueTextStyle)}
    />
  );
}
