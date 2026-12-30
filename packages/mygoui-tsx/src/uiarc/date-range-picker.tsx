import { ButtonBase, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessDateRangePicker,
  type HeadlessDateRangePickerProps,
} from "../headless/pickers/index";
import { mergeStyle } from "../shared/style";
import {
  uiarcCalendarSkin,
  uiarcDateTriggerStyle,
  uiarcFooterDaysStyle,
  uiarcMergeDayStyle,
  uiarcPickerFooterButtonStyle,
  uiarcPickerFooterStyle,
  uiarcPickerPopupStyle,
  uiarcPresetButtonStyle,
  uiarcPresetRailStyle,
} from "./picker-styles";
import { UIArcIcon } from "./icons";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcDateRangePickerProps extends HeadlessDateRangePickerProps {}

/** UIArc date range picker: trigger + two-month bare range calendar, quick presets rail, day-count footer and Clear action. */
export function UIArcDateRangePicker(props: UIArcDateRangePickerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const skin = uiarcCalendarSkin(t, reduce);
  const triggerStyle = mergeStyle(
    () => uiarcDateTriggerStyle(t(), reduce()),
    props.anchorStyle
  );
  return (
    <HeadlessDateRangePicker
      {...props}
      framed={false}
      style={mergeStyle(() => uiarcPickerPopupStyle(t(), reduce(), 16, 10), props.style)}
      anchorStyle={triggerStyle}
      calendarStyle={mergeStyle(skin.bareStyle, props.calendarStyle)}
      footerStyle={mergeStyle(() => uiarcPickerFooterStyle(t()), props.footerStyle)}
      footerButtonStyle={mergeStyle(() => uiarcPickerFooterButtonStyle(t(), reduce()), props.footerButtonStyle)}
      footerDaysStyle={mergeStyle(() => uiarcFooterDaysStyle(t()), props.footerDaysStyle)}
      presetRailStyle={mergeStyle(() => uiarcPresetRailStyle(t()), props.presetRailStyle)}
      presetStyle={mergeStyle(() => uiarcPresetButtonStyle(t(), reduce()), props.presetStyle)}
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
