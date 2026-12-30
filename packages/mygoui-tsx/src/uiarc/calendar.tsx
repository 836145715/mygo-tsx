import { HeadlessCalendar, type HeadlessCalendarProps } from "../headless/pickers/index";
import { mergeStyle } from "../shared/style";
import { uiarcCalendarSkin, uiarcMergeDayStyle } from "./picker-styles";
import { uiarcTheme } from "./styles";

export interface UIArcCalendarProps extends HeadlessCalendarProps {}

/** UIArc calendar: token panel with nav buttons, weekday row and day states. */
export function UIArcCalendar(props: UIArcCalendarProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const skin = uiarcCalendarSkin(t, reduce);
  return (
    <HeadlessCalendar
      {...props}
      style={mergeStyle(skin.style, props.style)}
      titleStyle={mergeStyle(skin.titleStyle, props.titleStyle)}
      navButtonStyle={mergeStyle(skin.navButtonStyle, props.navButtonStyle)}
      weekdayStyle={mergeStyle(skin.weekdayStyle, props.weekdayStyle)}
      dayStyle={uiarcMergeDayStyle(skin.dayStyle, props.dayStyle)}
    />
  );
}
