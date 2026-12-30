import type { ControlPageModule } from "./types";
import accordion from "./accordion";
import alertDialog from "./alert-dialog";
import autocomplete from "./autocomplete";
import avatar from "./avatar";
import button from "./button";
import checkbox from "./checkbox";
import boxSelect from "./box-select";
import checkboxGroup from "./checkbox-group";
import collapsible from "./collapsible";
import dataGrid from "./data-grid";
import combobox from "./combobox";
import contextMenu from "./context-menu";
import dialog from "./dialog";
import drawer from "./drawer";
import field from "./field";
import fieldset from "./fieldset";
import form from "./form";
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
import reorderableList from "./reorderable-list";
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
import treeView from "./tree-view";
import virtualGrid from "./virtual-grid";
import virtualList from "./virtual-list";

export * from "./types";

export const CONTROL_PAGES: Record<string, ControlPageModule> = {
  accordion,
  "alert-dialog": alertDialog,
  autocomplete,
  avatar,
  "box-select": boxSelect,
  button,
  checkbox,
  "checkbox-group": checkboxGroup,
  collapsible,
  combobox,
  "context-menu": contextMenu,
  "data-grid": dataGrid,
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
  "reorderable-list": reorderableList,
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
  "tree-view": treeView,
  "virtual-grid": virtualGrid,
  "virtual-list": virtualList,
};
