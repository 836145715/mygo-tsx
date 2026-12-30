import {
  HeadlessRangeCalendar,
  type HeadlessRangeCalendarProps,
} from "../headless/pickers/index";
import { mergeStyle } from "../shared/style";
import { uiarcCalendarSkin, uiarcMergeDayStyle } from "./picker-styles";
import { uiarcTheme } from "./styles";

export interface UIArcRangeCalendarProps extends HeadlessRangeCalendarProps {}

/** UIArc range calendar: token panel with endpoint and in-range day states. */
export function UIArcRangeCalendar(props: UIArcRangeCalendarProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const skin = uiarcCalendarSkin(t, reduce);
  return (
    <HeadlessRangeCalendar
      {...props}
      style={mergeStyle(skin.style, props.style)}
      titleStyle={mergeStyle(skin.titleStyle, props.titleStyle)}
      navButtonStyle={mergeStyle(skin.navButtonStyle, props.navButtonStyle)}
      weekdayStyle={mergeStyle(skin.weekdayStyle, props.weekdayStyle)}
      dayStyle={uiarcMergeDayStyle(skin.dayStyle, props.dayStyle)}
    />
  );
}
