import type { ControlPageModule } from "./types";
import accordion from "./accordion";
import alertDialog from "./alert-dialog";
import autocomplete from "./autocomplete";
import avatar from "./avatar";
import button from "./button";
import checkbox from "./checkbox";
import checkboxGroup from "./checkbox-group";
import collapsible from "./collapsible";
import combobox from "./combobox";
import contextMenu from "./context-menu";
import dialog from "./dialog";
import drawer from "./drawer";
import field from "./field";
import fieldset from "./fieldset";
import form from "./form";
import input from "./input";
import inputGroup from "./input-group";
import inlineEdit from "./inline-edit";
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
import scrubInput from "./scrub-input";
import scrollArea from "./scroll-area";
import searchTokens from "./search-tokens";
import select from "./select";
import separator from "./separator";
import shortcutRecorder from "./shortcut-recorder";
import slider from "./slider";
import switchPage from "./switch";
import tabs from "./tabs";
import toast from "./toast";
import toggle from "./toggle";
import toggleGroup from "./toggle-group";
import toolbar from "./toolbar";
import tooltip from "./tooltip";
import actionButton from "../uiarc/action-button";
import buttonGroup from "../uiarc/button-group";
import chipGroup from "../uiarc/chip-group";
import confirmMorph from "../uiarc/confirm-morph";
import copyButton from "../uiarc/copy-button";
import decimalInput from "../uiarc/decimal-input";
import fileDropzone from "../uiarc/file-dropzone";
import fileUpload from "../uiarc/file-upload";
import link from "../uiarc/link";
import multiSelect from "../uiarc/multi-select";
import radioCards from "../uiarc/radio-cards";
import rating from "../uiarc/rating";
import searchInput from "../uiarc/search-input";
import segmentedControl from "../uiarc/segmented-control";
import tagInput from "../uiarc/tag-input";
import textArea from "../uiarc/text-area";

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
  "input-group": inputGroup,
  "inline-edit": inlineEdit,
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
  "scrub-input": scrubInput,
  "scroll-area": scrollArea,
  "search-tokens": searchTokens,
  select,
  separator,
  "shortcut-recorder": shortcutRecorder,
  slider,
  switch: switchPage,
  tabs,
  toast,
  toggle,
  "toggle-group": toggleGroup,
  toolbar,
  tooltip,
  "action-button": actionButton,
  "button-group": buttonGroup,
  "chip-group": chipGroup,
  "confirm-morph": confirmMorph,
  "copy-button": copyButton,
  "decimal-input": decimalInput,
  "file-dropzone": fileDropzone,
  "file-upload": fileUpload,
  link,
  "multi-select": multiSelect,
  "radio-cards": radioCards,
  rating,
  "search-input": searchInput,
  "segmented-control": segmentedControl,
  "tag-input": tagInput,
  "text-area": textArea,
};
