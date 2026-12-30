import type { ControlPageModule } from "./types";
import { UIARC_PAGES } from "../uiarc";
import accordion from "./accordion";
import alertDialog from "./alert-dialog";
import autocomplete from "./autocomplete";
import avatar from "./avatar";
import button from "./button";
import calendar from "./calendar";
import checkbox from "./checkbox";
import checkboxGroup from "./checkbox-group";
import collapsible from "./collapsible";
import colorPicker from "./color-picker";
import colorWell from "./color-well";
import combobox from "./combobox";
import contextMenu from "./context-menu";
import datePicker from "./date-picker";
import dateRangePicker from "./date-range-picker";
import dialog from "./dialog";
import drawer from "./drawer";
import field from "./field";
import fieldset from "./fieldset";
import form from "./form";
import rangeCalendar from "./range-calendar";
import timePicker from "./time-picker";
import input from "./input";
import listbox from "./listbox";
import menu from "./menu";
import menubar from "./menubar";
import meter from "./meter";
import navigationMenu from "./navigation-menu";
import numberField from "./number-field";
import otpField from "./otp-field";
import passwordField from "./password-field";
import popover from "./popover";
import previewCard from "./preview-card";
import progress from "./progress";
import radioGroup from "./radio-group";
import scrollArea from "./scroll-area";
import select from "./select";
import separator from "./separator";
import slider from "./slider";
import switchPage from "./switch";
import tabs from "./tabs";
import toast from "./toast";
import toggle from "./toggle";
import toggleGroup from "./toggle-group";
import toolbar from "./toolbar";
import tooltip from "./tooltip";

export * from "./types";

export const CONTROL_PAGES: Record<string, ControlPageModule> = {
  accordion,
  "alert-dialog": alertDialog,
  autocomplete,
  avatar,
  button,
  checkbox,
  "checkbox-group": checkboxGroup,
  collapsible,
  combobox,
  "context-menu": contextMenu,
  dialog,
  drawer,
  field,
  fieldset,
  form,
  input,
  listbox,
  menu,
  menubar,
  meter,
  "navigation-menu": navigationMenu,
  "number-field": numberField,
  "otp-field": otpField,
  "password-field": passwordField,
  popover,
  "preview-card": previewCard,
  progress,
  "radio-group": radioGroup,
  "scroll-area": scrollArea,
  select,
  separator,
  slider,
  switch: switchPage,
  tabs,
  toast,
  toggle,
  "toggle-group": toggleGroup,
  toolbar,
  tooltip,
  calendar,
  "range-calendar": rangeCalendar,
  "date-picker": datePicker,
  "date-range-picker": dateRangePicker,
  "time-picker": timePicker,
  "color-picker": colorPicker,
  "color-well": colorWell,
  ...UIARC_PAGES,
};
