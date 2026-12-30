import type { ControlPageModule } from "./types";
import accordion from "./accordion";
import alert from "../uiarc/alert";
import alertDialog from "./alert-dialog";
import animatedCounter from "../uiarc/animated-counter";
import autocomplete from "./autocomplete";
import avatar from "./avatar";
import badge from "../uiarc/badge";
import badgeAnchor from "../uiarc/badge-anchor";
import banner from "../uiarc/banner";
import button from "./button";
import callout from "../uiarc/callout";
import cardAndSurface from "../uiarc/card-and-surface";
import carousel from "../uiarc/carousel";
import chatThread from "../uiarc/chat-thread";
import checkbox from "./checkbox";
import checkboxGroup from "./checkbox-group";
import codeBlockAndSnippet from "../uiarc/code-block-and-snippet";
import collapsible from "./collapsible";
import combobox from "./combobox";
import commentThread from "../uiarc/comment-thread";
import contextMenu from "./context-menu";
import dialog from "./dialog";
import diffViewer from "../uiarc/diff-viewer";
import drawer from "./drawer";
import emptyStateAndResult from "../uiarc/empty-state-and-result";
import expandableCard from "../uiarc/expandable-card";
import field from "./field";
import fieldset from "./fieldset";
import form from "./form";
import imageCompare from "../uiarc/image-compare";
import input from "./input";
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
import radioGroup from "./radio-group";
import scrollArea from "./scroll-area";
import select from "./select";
import separator from "./separator";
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
import toast from "./toast";
import toastStack from "../uiarc/toast-stack";
import toggle from "./toggle";
import toggleGroup from "./toggle-group";
import toolbar from "./toolbar";
import tooltip from "./tooltip";

export * from "./types";

export const CONTROL_PAGES: Record<string, ControlPageModule> = {
  accordion,
  alert,
  "alert-dialog": alertDialog,
  "animated-counter": animatedCounter,
  autocomplete,
  avatar,
  badge,
  "badge-anchor": badgeAnchor,
  banner,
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
  "context-menu": contextMenu,
  dialog,
  "diff-viewer": diffViewer,
  drawer,
  "empty-state-and-result": emptyStateAndResult,
  "expandable-card": expandableCard,
  field,
  fieldset,
  form,
  "image-compare": imageCompare,
  input,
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
  "radio-group": radioGroup,
  "scroll-area": scrollArea,
  select,
  separator,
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
  toast,
  "toast-stack": toastStack,
  toggle,
  "toggle-group": toggleGroup,
  toolbar,
  tooltip,
};
