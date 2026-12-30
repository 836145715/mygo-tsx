import type { ControlPageModule } from "./types";
import accordion from "./accordion";
import alert from "./alert";
import alertDialog from "./alert-dialog";
import animatedCounter from "./animated-counter";
import autocomplete from "./autocomplete";
import avatar from "./avatar";
import badge from "./badge";
import badgeAnchor from "./badge-anchor";
import banner from "./banner";
import button from "./button";
import callout from "./callout";
import cardAndSurface from "./card-and-surface";
import carousel from "./carousel";
import chatThread from "./chat-thread";
import checkbox from "./checkbox";
import checkboxGroup from "./checkbox-group";
import codeBlockAndSnippet from "./code-block-and-snippet";
import collapsible from "./collapsible";
import combobox from "./combobox";
import commentThread from "./comment-thread";
import contextMenu from "./context-menu";
import dialog from "./dialog";
import diffViewer from "./diff-viewer";
import drawer from "./drawer";
import emptyStateAndResult from "./empty-state-and-result";
import expandableCard from "./expandable-card";
import field from "./field";
import fieldset from "./fieldset";
import form from "./form";
import imageCompare from "./image-compare";
import input from "./input";
import jsonViewer from "./json-viewer";
import kbd from "./kbd";
import listbox from "./listbox";
import logViewer from "./log-viewer";
import markdownView from "./markdown-view";
import menu from "./menu";
import menubar from "./menubar";
import meter from "./meter";
import navigationMenu from "./navigation-menu";
import notificationCenter from "./notification-center";
import numberField from "./number-field";
import otpField from "./otp-field";
import passwordField from "./password-field";
import popover from "./popover";
import previewCard from "./preview-card";
import progress from "./progress";
import progressCircleAndSpinner from "./progress-circle-and-spinner";
import radioGroup from "./radio-group";
import scrollArea from "./scroll-area";
import select from "./select";
import separator from "./separator";
import skeletonAndLoading from "./skeleton-and-loading";
import slider from "./slider";
import slotText from "./slot-text";
import statusDot from "./status-dot";
import switchPage from "./switch";
import tabs from "./tabs";
import tag from "./tag";
import textReveal from "./text-reveal";
import textShimmer from "./text-shimmer";
import timeline from "./timeline";
import toast from "./toast";
import toastStack from "./toast-stack";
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
