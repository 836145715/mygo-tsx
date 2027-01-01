import { ButtonBase, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessDateRangePicker,
  type DateRangePickerTriggerContext,
  type HeadlessDateRangePickerProps,
} from "../headless/pickers/index";
import { useFieldContext } from "../shared/field-context";
import { mergeStyle } from "../shared/style";
import { UIArcIcon } from "./icons";
import { uiarcSpring, uiarcTheme } from "./styles";
import {
  dateRangeBandStyle,
  dateRangeCalendarBareStyle,
  dateRangeDayStyle,
  dateRangeFooterButtonStyle,
  dateRangeFooterDaysStyle,
  dateRangeFooterStyle,
  dateRangeNavButtonStyle,
  dateRangePanelStyle,
  dateRangePresetButtonStyle,
  dateRangePresetRailStyle,
  dateRangeSubheadingStyle,
  dateRangeTitleStyle,
  dateRangeTodayButtonStyle,
  dateRangeTriggerStyle,
  dateRangeWeekdayStyle,
} from "./date-range-picker-styles";

export interface UIArcDateRangePickerProps extends HeadlessDateRangePickerProps {}

/** UIArc date range picker: trigger + two-month bare range calendar, quick presets rail, day-count footer and Clear action. */
export function UIArcDateRangePicker(props: UIArcDateRangePickerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const field = useFieldContext();
  const invalid = (): boolean => field.invalid();
  const mergedDayStyle = (day: any, state: any): StyleSpec => {
    const base = dateRangeDayStyle(t(), reduce())(day, state);
    const custom = props.dayStyle;
    if (custom === undefined) return base;
    let resolved: any;
    if (typeof custom === "function") {
      resolved = (custom as any).length >= 2 ? (custom as any)(day, state) : (custom as any)();
    } else {
      resolved = custom;
    }
    if (typeof resolved === "function") resolved = resolved();
    return resolved ? { ...base, ...resolved } : base;
  };
  const mergedBandStyle = props.rangeBandStyle
    ? (day: any, state: any) => ({
        ...dateRangeBandStyle(t())(day, state),
        ...props.rangeBandStyle!(day, state),
      })
    : dateRangeBandStyle(t());
  return (
    <HeadlessDateRangePicker
      {...props}
      framed={props.framed === undefined ? false : props.framed}
      style={mergeStyle(() => dateRangePanelStyle(t()), props.style)}
      calendarStyle={mergeStyle(() => dateRangeCalendarBareStyle(), props.calendarStyle)}
      titleStyle={mergeStyle(() => dateRangeTitleStyle(t()), props.titleStyle)}
      navButtonStyle={mergeStyle(() => dateRangeNavButtonStyle(t(), reduce()), props.navButtonStyle)}
      todayButtonStyle={mergeStyle(() => dateRangeTodayButtonStyle(t(), reduce()), props.todayButtonStyle)}
      weekdayStyle={mergeStyle(() => dateRangeWeekdayStyle(t()), props.weekdayStyle)}
      subheadingStyle={mergeStyle(() => dateRangeSubheadingStyle(t()), props.subheadingStyle)}
      rangeBandStyle={mergedBandStyle}
      dayStyle={mergedDayStyle}
      footerStyle={mergeStyle(() => dateRangeFooterStyle(t()), props.footerStyle)}
      footerButtonStyle={mergeStyle(() => dateRangeFooterButtonStyle(t(), reduce()), props.footerButtonStyle)}
      footerDaysStyle={mergeStyle(() => dateRangeFooterDaysStyle(t()), props.footerDaysStyle)}
      presetRailStyle={mergeStyle(() => dateRangePresetRailStyle(t()), props.presetRailStyle)}
      presetStyle={mergeStyle(() => dateRangePresetButtonStyle(t(), reduce()), props.presetStyle)}
      triggerRender={(ctx: DateRangePickerTriggerContext) => (
        <ButtonBase
          ref={ctx.triggerRef}
          label={ctx.label}
          valueText={ctx.summary}
          role="popupbutton"
          accessExpanded={ctx.open}
          disabled={props.disabled}
          style={mergeStyle(
            () => dateRangeTriggerStyle(t(), ctx.open(), invalid(), reduce()),
            props.anchorStyle
          )}
          onKeyDown={ctx.onKeyDown}
          onClick={() => ctx.toggle()}
          description={() => field.description()}
          error={() => field.error()}
          invalid={() => invalid()}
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
              fg: t().textMuted,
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
