import { ButtonBase, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessDatePicker, type HeadlessDatePickerProps } from "../headless/pickers/index";
import { mergeStyle } from "../shared/style";
import {
  uiarcCalendarSkin,
  uiarcDateTriggerStyle,
  uiarcFooterDaysStyle,
  uiarcMergeDayStyle,
  uiarcPickerFooterButtonStyle,
  uiarcPickerFooterStyle,
  uiarcPickerPopupStyle,
} from "./picker-styles";
import { UIArcIcon } from "./icons";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcDatePickerProps extends HeadlessDatePickerProps {}

/** UIArc date picker: 44px trigger with calendar icon + rotating chevron, 20px-radius popup with bare 300px calendar and Clear/Today footer. */
export function UIArcDatePicker(props: UIArcDatePickerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const skin = uiarcCalendarSkin(t, reduce);
  const triggerStyle = mergeStyle(
    () => uiarcDateTriggerStyle(t(), reduce()),
    props.anchorStyle
  );
  return (
    <HeadlessDatePicker
      {...props}
      framed={false}
      style={mergeStyle(() => uiarcPickerPopupStyle(t(), reduce(), 16, 8), props.style)}
      anchorStyle={triggerStyle}
      calendarStyle={mergeStyle(skin.bareStyle, props.calendarStyle)}
      footerStyle={mergeStyle(() => uiarcPickerFooterStyle(t()), props.footerStyle)}
      footerButtonStyle={mergeStyle(() => uiarcPickerFooterButtonStyle(t(), reduce()), props.footerButtonStyle)}
      titleStyle={mergeStyle(skin.titleStyle, props.titleStyle)}
      navButtonStyle={mergeStyle(skin.navButtonStyle, props.navButtonStyle)}
      todayButtonStyle={mergeStyle(skin.todayButtonStyle, props.todayButtonStyle)}
      weekdayStyle={mergeStyle(skin.weekdayStyle, props.weekdayStyle)}
      dayStyle={uiarcMergeDayStyle(skin.dayStyle, props.dayStyle)}
      dayLayers={skin.dayLayers}
      dayMotion={skin.dayMotion()}
      triggerRender={(ctx) => (
        <ButtonBase
          label={ctx.label}
          valueText={ctx.summary}
          role="popupbutton"
          accessExpanded={ctx.open}
          style={triggerStyle}
          onKeyDown={ctx.onKeyDown}
        >
          <UIArcIcon
            name="Calendar"
            size={15}
            style={(): StyleSpec => ({
              fg: ctx.open() ? t().foreground : t().textMuted,
            })}
          />
          <Text
            style={(): StyleSpec => ({
              grow: 1,
              minW: 0,
              noWrap: true,
              singleLine: true,
              fontFeatures: "tnum",
              fg: ctx.empty() ? t().textMuted : t().foreground,
            })}
          >
            {() => ctx.summary()}
          </Text>
          <UIArcIcon
            name="ChevronDown"
            size={15}
            style={(): StyleSpec => ({
              rotate: ctx.open() ? 180 : 0,
              fg: ctx.open() ? t().foreground : t().textMuted,
              animate: reduce()
                ? { duration: -1, pose: true, colors: true }
                : { spring: uiarcSpring("snappy"), pose: true, colors: true },
            })}
          />
        </ButtonBase>
      )}
    />
  );
}

// Keep shared helper imported for tree-shaking parity with range picker.
void uiarcFooterDaysStyle;
