import {
  HeadlessRangeCalendar,
  type HeadlessRangeCalendarProps,
} from "../headless/pickers/index";
import { mergeStyle } from "../shared/style";
import { uiarcCalendarSkin, uiarcMergeDayStyle } from "./picker-styles";
import { uiarcTheme } from "./styles";

export interface UIArcRangeCalendarProps extends HeadlessRangeCalendarProps {}

/** UIArc range calendar: multi-month card with circular endpoints, pill range bands and hover preview. */
export function UIArcRangeCalendar(props: UIArcRangeCalendarProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const skin = uiarcCalendarSkin(t, reduce);
  return (
    <HeadlessRangeCalendar
      {...props}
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
