import type { ControlPageModule } from "./types";
import accordion from "./accordion";
import actionSheet from "./action-sheet";
import alertDialog from "./alert-dialog";
import autocomplete from "./autocomplete";
import avatar from "./avatar";
import bottomSheet from "./bottom-sheet";
import button from "./button";
import checkbox from "./checkbox";
import checkboxGroup from "./checkbox-group";
import collapsible from "./collapsible";
import combobox from "./combobox";
import commandMenu from "./command-menu";
import commandPalette from "./command-palette";
import commandScope from "./command-scope";
import contextActions from "./context-actions";
import contextMenu from "./context-menu";
import dialog from "./dialog";
import drawer from "./drawer";
import field from "./field";
import fieldset from "./fieldset";
import floatingPanel from "./floating-panel";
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
import quickPreview from "./quick-preview";
import radioGroup from "./radio-group";
import scrollArea from "./scroll-area";
import select from "./select";
import separator from "./separator";
import slider from "./slider";
import switchPage from "./switch";
import tabs from "./tabs";
import taskCenter from "./task-center";
import toast from "./toast";
import toggle from "./toggle";
import toggleGroup from "./toggle-group";
import toolbar from "./toolbar";
import tooltip from "./tooltip";

export * from "./types";

export const CONTROL_PAGES: Record<string, ControlPageModule> = {
  accordion,
  "action-sheet": actionSheet,
  "alert-dialog": alertDialog,
  autocomplete,
  avatar,
  "bottom-sheet": bottomSheet,
  button,
  checkbox,
  "checkbox-group": checkboxGroup,
  collapsible,
  combobox,
  "command-menu": commandMenu,
  "command-palette": commandPalette,
  "command-scope": commandScope,
  "context-actions": contextActions,
  "context-menu": contextMenu,
  dialog,
  drawer,
  field,
  fieldset,
  "floating-panel": floatingPanel,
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
  "quick-preview": quickPreview,
  "radio-group": radioGroup,
  "scroll-area": scrollArea,
  select,
  separator,
  slider,
  switch: switchPage,
  tabs,
  "task-center": taskCenter,
  toast,
  toggle,
  "toggle-group": toggleGroup,
  toolbar,
  tooltip,
};
