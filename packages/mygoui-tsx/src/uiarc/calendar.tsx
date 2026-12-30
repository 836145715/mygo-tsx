import { HeadlessCalendar, type HeadlessCalendarProps } from "../headless/pickers/index";
import { mergeStyle } from "../shared/style";
import { uiarcCalendarSkin, uiarcMergeDayStyle } from "./picker-styles";
import { uiarcTheme } from "./styles";

export interface UIArcCalendarProps extends HeadlessCalendarProps {}

/** UIArc calendar: 300px token card with circular 36px day discs in 38px cells, range bands, today dot and header [< Today >]. */
export function UIArcCalendar(props: UIArcCalendarProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const skin = uiarcCalendarSkin(t, reduce);
  return (
    <HeadlessCalendar
      {...props}
      role="table"
      framed={props.framed === undefined ? true : props.framed}
      style={mergeStyle(skin.style, props.style)}
      titleStyle={mergeStyle(skin.titleStyle, props.titleStyle)}
      navButtonStyle={mergeStyle(skin.navButtonStyle, props.navButtonStyle)}
      todayButtonStyle={mergeStyle(skin.todayButtonStyle, props.todayButtonStyle)}
      weekdayStyle={mergeStyle(skin.weekdayStyle, props.weekdayStyle)}
      dayStyle={uiarcMergeDayStyle(skin.dayStyle, props.dayStyle)}
      dayLayers={skin.dayLayers}
      dayMotion={skin.dayMotion()}
    />
  );
}
