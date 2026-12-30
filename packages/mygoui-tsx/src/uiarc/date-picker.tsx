import { HeadlessDatePicker, type HeadlessDatePickerProps } from "../headless/pickers/index";
import { mergeStyle } from "../shared/style";
import {
  uiarcCalendarInPopupStyle,
  uiarcCalendarSkin,
  uiarcDateTriggerStyle,
  uiarcMergeDayStyle,
  uiarcPickerPopupStyle,
} from "./picker-styles";
import { uiarcTheme } from "./styles";

export interface UIArcDatePickerProps extends HeadlessDatePickerProps {}

/** UIArc date picker: input-like trigger and token calendar popup. */
export function UIArcDatePicker(props: UIArcDatePickerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const skin = uiarcCalendarSkin(t, reduce);
  return (
    <HeadlessDatePicker
      {...props}
      style={mergeStyle(() => uiarcPickerPopupStyle(t(), reduce()), props.style)}
      anchorStyle={mergeStyle(() => uiarcDateTriggerStyle(t(), reduce()), props.anchorStyle)}
      calendarStyle={mergeStyle(uiarcCalendarInPopupStyle, props.calendarStyle)}
      titleStyle={mergeStyle(skin.titleStyle, props.titleStyle)}
      navButtonStyle={mergeStyle(skin.navButtonStyle, props.navButtonStyle)}
      weekdayStyle={mergeStyle(skin.weekdayStyle, props.weekdayStyle)}
      dayStyle={uiarcMergeDayStyle(skin.dayStyle, props.dayStyle)}
    />
  );
}
