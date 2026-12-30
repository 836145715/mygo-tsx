import {
  HeadlessDateRangePicker,
  type HeadlessDateRangePickerProps,
} from "../headless/pickers/index";
import { mergeStyle } from "../shared/style";
import {
  uiarcCalendarInPopupStyle,
  uiarcCalendarSkin,
  uiarcDateTriggerStyle,
  uiarcMergeDayStyle,
  uiarcPickerPopupStyle,
} from "./picker-styles";
import { uiarcTheme } from "./styles";

export interface UIArcDateRangePickerProps extends HeadlessDateRangePickerProps {}

/** UIArc date range picker: input-like trigger and token range calendar popup. */
export function UIArcDateRangePicker(props: UIArcDateRangePickerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const skin = uiarcCalendarSkin(t, reduce);
  return (
    <HeadlessDateRangePicker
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
