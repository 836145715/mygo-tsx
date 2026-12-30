import type { ControlPageModule } from "./types";
import accordion from "./accordion";
import alert from "../uiarc/alert";
import actionSheet from "./action-sheet";
import alertDialog from "./alert-dialog";
import animatedCounter from "../uiarc/animated-counter";
import autocomplete from "./autocomplete";
import avatar from "./avatar";
import badge from "../uiarc/badge";
import badgeAnchor from "../uiarc/badge-anchor";
import banner from "../uiarc/banner";
import bottomSheet from "./bottom-sheet";
import button from "./button";
import callout from "../uiarc/callout";
import cardAndSurface from "../uiarc/card-and-surface";
import carousel from "../uiarc/carousel";
import chatThread from "../uiarc/chat-thread";
import calendar from "./calendar";
import checkbox from "./checkbox";
import boxSelect from "./box-select";
import checkboxGroup from "./checkbox-group";
import codeBlockAndSnippet from "../uiarc/code-block-and-snippet";
import collapsible from "./collapsible";
import dataGrid from "./data-grid";
import colorPicker from "./color-picker";
import colorWell from "./color-well";
import combobox from "./combobox";
import commentThread from "../uiarc/comment-thread";
import commandMenu from "./command-menu";
import commandPalette from "./command-palette";
import commandScope from "./command-scope";
import contextActions from "./context-actions";
import contextMenu from "./context-menu";
import datePicker from "./date-picker";
import dateRangePicker from "./date-range-picker";
import dialog from "./dialog";
import diffViewer from "../uiarc/diff-viewer";
import drawer from "./drawer";
import emptyStateAndResult from "../uiarc/empty-state-and-result";
import expandableCard from "../uiarc/expandable-card";
import field from "./field";
import fieldset from "./fieldset";
import floatingPanel from "./floating-panel";
import form from "./form";
import imageCompare from "../uiarc/image-compare";
import rangeCalendar from "./range-calendar";
import timePicker from "./time-picker";
import input from "./input";
import inputGroup from "./input-group";
import swipeActions from "./swipe-actions";
import longPress from "./long-press";
import pullToRefresh from "./pull-to-refresh";
import panZoom from "./pan-zoom";
import dropZone from "./drop-zone";
import motionGroup from "./motion-group";
import textMorph from "./text-morph";
import inlineEdit from "./inline-edit";
import jsonViewer from "../uiarc/json-viewer";
import kbd from "../uiarc/kbd";
import listbox from "./listbox";
import logViewer from "../uiarc/log-viewer";
import markdownView from "../uiarc/markdown-view";
import menu from "./menu";
import menubar from "./menubar";
import meter from "./meter";
import navigationMenu from "./navigation-menu";
import notificationCenter from "../uiarc/notification-center";
import numberField from "./number-field";
import otpField from "./otp-field";
import passwordField from "./password-field";
import popover from "./popover";
import previewCard from "./preview-card";
import progress from "./progress";
import progressCircleAndSpinner from "../uiarc/progress-circle-and-spinner";
import quickPreview from "./quick-preview";
import radioGroup from "./radio-group";
import scrubInput from "./scrub-input";
import reorderableList from "./reorderable-list";
import scrollArea from "./scroll-area";
import searchTokens from "./search-tokens";
import select from "./select";
import separator from "./separator";
import shortcutRecorder from "./shortcut-recorder";
import skeletonAndLoading from "../uiarc/skeleton-and-loading";
import slider from "./slider";
import slotText from "../uiarc/slot-text";
import statusDot from "../uiarc/status-dot";
import switchPage from "./switch";
import tabs from "./tabs";
import tag from "../uiarc/tag";
import textReveal from "../uiarc/text-reveal";
import textShimmer from "../uiarc/text-shimmer";
import timeline from "../uiarc/timeline";
import taskCenter from "./task-center";
import toast from "./toast";
import toastStack from "../uiarc/toast-stack";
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
import treeView from "./tree-view";
import virtualGrid from "./virtual-grid";
import virtualList from "./virtual-list";
import workspace from "./workspace";
import splitPane from "./split-pane";
import resizableGroup from "./resizable-group";
import sidebar from "./sidebar";
import inspector from "./inspector";
import navigationSplitView from "./navigation-split-view";
import titleBar from "./title-bar";
import navigationStack from "./navigation-stack";
import documentTabs from "./document-tabs";
import breadcrumb from "./breadcrumb";
import keyboardHint from "./keyboard-hint";
import findBar from "./find-bar";
import undoRedo from "./undo-redo";

export * from "./types";

export const CONTROL_PAGES: Record<string, ControlPageModule> = {
  accordion,
  alert,
  "action-sheet": actionSheet,
  "alert-dialog": alertDialog,
  "animated-counter": animatedCounter,
  autocomplete,
  avatar,
  badge,
  "badge-anchor": badgeAnchor,
  banner,
  "bottom-sheet": bottomSheet,
  "box-select": boxSelect,
  button,
  callout,
  "card-and-surface": cardAndSurface,
  carousel,
  "chat-thread": chatThread,
  checkbox,
  "checkbox-group": checkboxGroup,
  "code-block-and-snippet": codeBlockAndSnippet,
  collapsible,
  combobox,
  "comment-thread": commentThread,
  "command-menu": commandMenu,
  "command-palette": commandPalette,
  "command-scope": commandScope,
  "context-actions": contextActions,
  "context-menu": contextMenu,
  "data-grid": dataGrid,
  dialog,
  "diff-viewer": diffViewer,
  drawer,
  "empty-state-and-result": emptyStateAndResult,
  "expandable-card": expandableCard,
  field,
  fieldset,
  "floating-panel": floatingPanel,
  form,
  "image-compare": imageCompare,
  input,
  "input-group": inputGroup,
  "swipe-actions": swipeActions,
  "long-press": longPress,
  "pull-to-refresh": pullToRefresh,
  "pan-zoom": panZoom,
  "drop-zone": dropZone,
  "motion-group": motionGroup,
  "text-morph": textMorph,
  "inline-edit": inlineEdit,
  "json-viewer": jsonViewer,
  kbd,
  listbox,
  "log-viewer": logViewer,
  "markdown-view": markdownView,
  menu,
  menubar,
  meter,
  "navigation-menu": navigationMenu,
  "notification-center": notificationCenter,
  "number-field": numberField,
  "otp-field": otpField,
  "password-field": passwordField,
  popover,
  "preview-card": previewCard,
  progress,
  "progress-circle-and-spinner": progressCircleAndSpinner,
  "quick-preview": quickPreview,
  "radio-group": radioGroup,
  "scrub-input": scrubInput,
  "reorderable-list": reorderableList,
  "scroll-area": scrollArea,
  "search-tokens": searchTokens,
  select,
  separator,
  "shortcut-recorder": shortcutRecorder,
  "skeleton-and-loading": skeletonAndLoading,
  slider,
  "slot-text": slotText,
  "status-dot": statusDot,
  switch: switchPage,
  tabs,
  tag,
  "text-reveal": textReveal,
  "text-shimmer": textShimmer,
  timeline,
  "task-center": taskCenter,
  toast,
  "toast-stack": toastStack,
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
  "tree-view": treeView,
  "virtual-grid": virtualGrid,
  "virtual-list": virtualList,
  calendar,
  "range-calendar": rangeCalendar,
  "date-picker": datePicker,
  "date-range-picker": dateRangePicker,
  "time-picker": timePicker,
  "color-picker": colorPicker,
  "color-well": colorWell,
  workspace,
  "split-pane": splitPane,
  "resizable-group": resizableGroup,
  sidebar,
  inspector,
  "navigation-split-view": navigationSplitView,
  "title-bar": titleBar,
  "navigation-stack": navigationStack,
  "document-tabs": documentTabs,
  breadcrumb,
  "keyboard-hint": keyboardHint,
  "find-bar": findBar,
  "undo-redo": undoRedo,
};
