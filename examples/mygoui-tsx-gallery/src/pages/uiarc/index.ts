import type { ControlPageModule } from "../controls/types";
import calendar from "./uiarc-calendar";
import rangeCalendar from "./uiarc-range-calendar";
import datePicker from "./uiarc-date-picker";
import dateRangePicker from "./uiarc-date-range-picker";
import timePicker from "./uiarc-time-picker";
import colorPicker from "./uiarc-color-picker";
import colorWell from "./uiarc-color-well";

export const UIARC_PAGES: Record<string, ControlPageModule> = {
  "uiarc-calendar": calendar,
  "uiarc-range-calendar": rangeCalendar,
  "uiarc-date-picker": datePicker,
  "uiarc-date-range-picker": dateRangePicker,
  "uiarc-time-picker": timePicker,
  "uiarc-color-picker": colorPicker,
  "uiarc-color-well": colorWell,
};
