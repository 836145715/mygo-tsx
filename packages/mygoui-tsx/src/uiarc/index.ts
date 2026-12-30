// UIArc styled controls layer. Each component consumes a Headless control for
// behavior/state/keyboard/accessibility and applies UIArc tokens and visuals.

export * from "./icons";
export * from "./styles";
export * from "./field-state";
export * from "./button";
export * from "./checkbox";
export * from "./tri-state-checkbox";
export * from "./checkbox-group";
export * from "./switch";
export * from "./toggle";
export * from "./toggle-group";
export * from "./radio-group";
export * from "./slider";
export * from "./toolbar";
export * from "./input";
export * from "./field";
export * from "./fieldset";
export * from "./form";
export * from "./number-field";
export * from "./otp-field";
export * from "./password-field";
export * from "./select";
export * from "./listbox";
export * from "./combobox";
export * from "./autocomplete";
export * from "./calendar";
export * from "./range-calendar";
export * from "./date-picker";
export * from "./date-range-picker";
export * from "./time-picker";
export * from "./color-picker";
export * from "./color-well";
export * from "./accordion";
export * from "./collapsible";
export * from "./tabs";
export * from "./navigation-menu";
export * from "./dialog";
export * from "./alert-dialog";
export * from "./drawer";
export * from "./popover";
export * from "./preview-card";
export * from "./tooltip";
export * from "./toast";
export * from "./toast-stack";
export * from "./menu";
export * from "./context-menu";
export * from "./menubar";
export * from "./avatar";
export * from "./meter";
export * from "./progress";
export * from "./progress-circle";
export * from "./spinner";
export * from "./scroll-area";
export * from "./separator";
export * from "./search-input";
export * from "./text-area";
export * from "./decimal-input";
export * from "./scrub-input";
export * from "./rating";
export * from "./file-dropzone";
export * from "./file-upload";
export * from "./inline-edit";
export * from "./shortcut-recorder";
export * from "./multi-select";
export * from "./tag-input";
export * from "./copy-button";
export * from "./link";
export * from "./button-group";
export * from "./action-button";
export * from "./segmented-control";
export * from "./chip-group";
export * from "./radio-cards";
export * from "./confirm-morph";
export * from "./badge";
export * from "./badge-anchor";
export * from "./kbd";
export * from "./tag";
export * from "./status-dot";
export * from "./alert";
export * from "./callout";
export * from "./banner";
export * from "./skeleton";
export * from "./loading-overlay";
export * from "./empty-state";
export * from "./result";
export * from "./card";
export * from "./surface";
export * from "./expandable-card";
export * from "./code-block";
export * from "./snippet";
export * from "./timeline";
export * from "./animated-counter";
export * from "./text-shimmer";
export * from "./text-reveal";
export * from "./text-morph";
export * from "./slot-text";
export * from "./json-viewer";
export * from "./markdown-view";
export * from "./diff-viewer";
export * from "./log-viewer";
export * from "./chat-thread";
export * from "./comment-thread";
export * from "./notification-center";
export * from "./carousel";
export * from "./image-compare";
export * from "./sheet";
export * from "./popconfirm";
export * from "./dropdown-menu";
export * from "./split-button";
export * from "./command-palette";
export * from "./flyout";
export * from "./virtual-list";
export * from "./tree-view";
export * from "./data-table";
export * from "./reorderable-list";
export * from "./tree-table";
export * from "./filter-toolbar";
export * from "./filterable-collection";
export * from "./breadcrumb";
export * from "./pagination";
export * from "./steps";
export * from "./document-tabs";
export * from "./title-bar";
export * from "./scaffold";
export * from "./sidebar";
export * from "./split-pane";
export * from "./toolbar-status-bar";
export * from "./theme-utilities";
export * from "./blocks-chrome";
export * from "./line-chart";
export * from "./bar-chart";
export * from "./donut-chart";
export * from "./sparkline";
export * from "./gauge";
export * from "./activity-heatmap";

import { UIArcIcon } from "./icons";
import { UIArcButton } from "./button";
import { UIArcCheckbox } from "./checkbox";
import { UIArcTriStateCheckbox, UIArcCheckboxState } from "./tri-state-checkbox";
import { UIArcCheckboxGroup } from "./checkbox-group";
import { UIArcSwitch } from "./switch";
import { UIArcToggle } from "./toggle";
import { UIArcToggleGroup } from "./toggle-group";
import { UIArcRadioGroup } from "./radio-group";
import { UIArcSlider } from "./slider";
import { UIArcToolbar } from "./toolbar";
import { UIArcInput } from "./input";
import { UIArcField } from "./field";
import { UIArcFieldset } from "./fieldset";
import { UIArcForm } from "./form";
import { UIArcNumberField, UIArcNumberInput } from "./number-field";
import { UIArcOTPField } from "./otp-field";
import { UIArcPasswordField } from "./password-field";
import { UIArcSelect } from "./select";
import { UIArcListbox } from "./listbox";
import { UIArcCombobox } from "./combobox";
import { UIArcAutocomplete } from "./autocomplete";
import { UIArcCalendar } from "./calendar";
import { UIArcRangeCalendar } from "./range-calendar";
import { UIArcDatePicker } from "./date-picker";
import { UIArcDateRangePicker } from "./date-range-picker";
import { UIArcTimePicker } from "./time-picker";
import { UIArcColorPicker } from "./color-picker";
import { UIArcColorWell } from "./color-well";
import { UIArcAccordion } from "./accordion";
import { UIArcCollapsible } from "./collapsible";
import { UIArcTabs, UIArcTabsUnderline } from "./tabs";
import { UIArcNavigationMenu } from "./navigation-menu";
import { UIArcDialog } from "./dialog";
import { UIArcAlertDialog } from "./alert-dialog";
import { UIArcDrawer } from "./drawer";
import { UIArcPopover } from "./popover";
import { UIArcPreviewCard, UIArcHoverCard } from "./preview-card";
import { UIArcTooltip } from "./tooltip";
import { UIArcToast } from "./toast";
import { UIArcToastStack } from "./toast-stack";
import { UIArcMenu } from "./menu";
import { UIArcContextMenu, UIArcDrawnContextMenu } from "./context-menu";
import { UIArcMenubar } from "./menubar";
import { UIArcAvatar, UIArcAvatarGroup } from "./avatar";
import { UIArcMeter } from "./meter";
import { UIArcProgress, UIArcProgressWith } from "./progress";
import { UIArcProgressCircle } from "./progress-circle";
import { UIArcSpinner } from "./spinner";
import { UIArcScrollArea } from "./scroll-area";
import { UIArcSeparator } from "./separator";
import { UIArcSearchInput } from "./search-input";
import { UIArcTextArea } from "./text-area";
import { UIArcDecimalInput } from "./decimal-input";
import { UIArcScrubInput } from "./scrub-input";
import { UIArcRating } from "./rating";
import { UIArcFileDropzone } from "./file-dropzone";
import { UIArcFileUpload } from "./file-upload";
import { UIArcInlineEdit } from "./inline-edit";
import { UIArcShortcutRecorder } from "./shortcut-recorder";
import { UIArcMultiSelect } from "./multi-select";
import { UIArcTagInput } from "./tag-input";
import { UIArcCopyButton } from "./copy-button";
import { UIArcLink } from "./link";
import { UIArcButtonGroup } from "./button-group";
import { UIArcActionButton } from "./action-button";
import { UIArcSegmentedControl } from "./segmented-control";
import { UIArcChipGroup } from "./chip-group";
import { UIArcRadioCards } from "./radio-cards";
import { UIArcConfirmMorph } from "./confirm-morph";
import { UIArcBadge } from "./badge";
import { UIArcBadgeAnchor } from "./badge-anchor";
import { UIArcKbd } from "./kbd";
import { UIArcTag } from "./tag";
import { UIArcStatusDot } from "./status-dot";
import { UIArcAlert } from "./alert";
import { UIArcCallout } from "./callout";
import { UIArcBanner } from "./banner";
import { UIArcSkeleton } from "./skeleton";
import { UIArcLoadingOverlay } from "./loading-overlay";
import { UIArcEmptyState } from "./empty-state";
import { UIArcResult } from "./result";
import { UIArcCard } from "./card";
import { UIArcSurface } from "./surface";
import { UIArcExpandableCard } from "./expandable-card";
import { UIArcCodeBlock } from "./code-block";
import { UIArcSnippet } from "./snippet";
import { UIArcTimeline } from "./timeline";
import { UIArcAnimatedCounter } from "./animated-counter";
import { UIArcTextShimmer } from "./text-shimmer";
import { UIArcTextReveal } from "./text-reveal";
import { UIArcTextMorph } from "./text-morph";
import { UIArcSlotText } from "./slot-text";
import { UIArcJsonViewer } from "./json-viewer";
import { UIArcMarkdownView, UIArcMarkdownStream } from "./markdown-view";
import { UIArcDiffViewer } from "./diff-viewer";
import { UIArcLogViewer } from "./log-viewer";
import { UIArcChatThread } from "./chat-thread";
import { UIArcCommentThread } from "./comment-thread";
import { UIArcNotificationCenter } from "./notification-center";
import { UIArcCarousel } from "./carousel";
import { UIArcImageCompare } from "./image-compare";
import { UIArcSheet } from "./sheet";
import { UIArcPopconfirm } from "./popconfirm";
import { UIArcDropdownMenu } from "./dropdown-menu";
import { UIArcSplitButton } from "./split-button";
import { UIArcCommandPalette } from "./command-palette";
import { UIArcFlyout } from "./flyout";
import { UIArcVirtualList } from "./virtual-list";
import { UIArcTreeView } from "./tree-view";
import { UIArcDataTable } from "./data-table";
import { UIArcReorderableList } from "./reorderable-list";
import { UIArcTreeTable } from "./tree-table";
import { UIArcFilterToolbar } from "./filter-toolbar";
import { UIArcFilterableCollection } from "./filterable-collection";
import { UIArcBreadcrumb } from "./breadcrumb";
import { UIArcPagination } from "./pagination";
import { UIArcSteps } from "./steps";
import { UIArcDocumentTabs } from "./document-tabs";
import { UIArcTitleBar } from "./title-bar";
import { UIArcScaffold } from "./scaffold";
import { UIArcSidebar } from "./sidebar";
import { UIArcSplitPane } from "./split-pane";
import { UIArcToolbarBar, UIArcStatusBar } from "./toolbar-status-bar";
import { UIArcThemeUtilities } from "./theme-utilities";
import { UIArcBlocksChrome } from "./blocks-chrome";
import { UIArcLineChart } from "./line-chart";
import { UIArcBarChart } from "./bar-chart";
import { UIArcDonutChart } from "./donut-chart";
import { UIArcSparkline } from "./sparkline";
import { UIArcGauge } from "./gauge";
import { UIArcActivityHeatmap } from "./activity-heatmap";

export const UIArc = {
  Button: UIArcButton,
  Checkbox: UIArcCheckbox,
  TriStateCheckbox: UIArcTriStateCheckbox,
  CheckboxState: UIArcCheckboxState,
  CheckboxGroup: UIArcCheckboxGroup,
  Switch: UIArcSwitch,
  Toggle: UIArcToggle,
  ToggleGroup: UIArcToggleGroup,
  RadioGroup: UIArcRadioGroup,
  Slider: UIArcSlider,
  Toolbar: UIArcToolbar,
  Icon: UIArcIcon,
  Input: UIArcInput,
  Field: UIArcField,
  Fieldset: UIArcFieldset,
  Form: UIArcForm,
  NumberField: UIArcNumberField,
  NumberInput: UIArcNumberInput,
  OTPField: UIArcOTPField,
  PasswordField: UIArcPasswordField,
  Select: UIArcSelect,
  Listbox: UIArcListbox,
  Combobox: UIArcCombobox,
  Autocomplete: UIArcAutocomplete,
  Calendar: UIArcCalendar,
  RangeCalendar: UIArcRangeCalendar,
  DatePicker: UIArcDatePicker,
  DateRangePicker: UIArcDateRangePicker,
  TimePicker: UIArcTimePicker,
  ColorPicker: UIArcColorPicker,
  ColorWell: UIArcColorWell,
  Accordion: UIArcAccordion,
  Collapsible: UIArcCollapsible,
  Tabs: UIArcTabs,
  TabsUnderline: UIArcTabsUnderline,
  NavigationMenu: UIArcNavigationMenu,
  Dialog: UIArcDialog,
  AlertDialog: UIArcAlertDialog,
  Drawer: UIArcDrawer,
  Popover: UIArcPopover,
  PreviewCard: UIArcPreviewCard,
  HoverCard: UIArcHoverCard,
  Tooltip: UIArcTooltip,
  Toast: UIArcToast,
  ToastStack: UIArcToastStack,
  Menu: UIArcMenu,
  ContextMenu: UIArcContextMenu,
  DrawnContextMenu: UIArcDrawnContextMenu,
  Menubar: UIArcMenubar,
  Avatar: UIArcAvatar,
  AvatarGroup: UIArcAvatarGroup,
  Meter: UIArcMeter,
  Progress: UIArcProgress,
  ProgressWith: UIArcProgressWith,
  ProgressCircle: UIArcProgressCircle,
  Spinner: UIArcSpinner,
  ScrollArea: UIArcScrollArea,
  Separator: UIArcSeparator,
  SearchInput: UIArcSearchInput,
  TextArea: UIArcTextArea,
  DecimalInput: UIArcDecimalInput,
  ScrubInput: UIArcScrubInput,
  Rating: UIArcRating,
  FileDropzone: UIArcFileDropzone,
  FileUpload: UIArcFileUpload,
  InlineEdit: UIArcInlineEdit,
  ShortcutRecorder: UIArcShortcutRecorder,
  MultiSelect: UIArcMultiSelect,
  TagInput: UIArcTagInput,
  CopyButton: UIArcCopyButton,
  Link: UIArcLink,
  ButtonGroup: UIArcButtonGroup,
  ActionButton: UIArcActionButton,
  SegmentedControl: UIArcSegmentedControl,
  ChipGroup: UIArcChipGroup,
  RadioCards: UIArcRadioCards,
  ConfirmMorph: UIArcConfirmMorph,
  Badge: UIArcBadge,
  BadgeAnchor: UIArcBadgeAnchor,
  Kbd: UIArcKbd,
  Tag: UIArcTag,
  StatusDot: UIArcStatusDot,
  Alert: UIArcAlert,
  Callout: UIArcCallout,
  Banner: UIArcBanner,
  Skeleton: UIArcSkeleton,
  LoadingOverlay: UIArcLoadingOverlay,
  EmptyState: UIArcEmptyState,
  Result: UIArcResult,
  Card: UIArcCard,
  Surface: UIArcSurface,
  ExpandableCard: UIArcExpandableCard,
  CodeBlock: UIArcCodeBlock,
  Snippet: UIArcSnippet,
  Timeline: UIArcTimeline,
  AnimatedCounter: UIArcAnimatedCounter,
  TextShimmer: UIArcTextShimmer,
  TextReveal: UIArcTextReveal,
  TextMorph: UIArcTextMorph,
  SlotText: UIArcSlotText,
  JsonViewer: UIArcJsonViewer,
  MarkdownView: UIArcMarkdownView,
  MarkdownStream: UIArcMarkdownStream,
  DiffViewer: UIArcDiffViewer,
  LogViewer: UIArcLogViewer,
  ChatThread: UIArcChatThread,
  CommentThread: UIArcCommentThread,
  NotificationCenter: UIArcNotificationCenter,
  Carousel: UIArcCarousel,
  ImageCompare: UIArcImageCompare,
  Sheet: UIArcSheet,
  Popconfirm: UIArcPopconfirm,
  DropdownMenu: UIArcDropdownMenu,
  SplitButton: UIArcSplitButton,
  CommandPalette: UIArcCommandPalette,
  Flyout: UIArcFlyout,
  VirtualList: UIArcVirtualList,
  TreeView: UIArcTreeView,
  DataTable: UIArcDataTable,
  ReorderableList: UIArcReorderableList,
  TreeTable: UIArcTreeTable,
  FilterToolbar: UIArcFilterToolbar,
  FilterableCollection: UIArcFilterableCollection,
  Breadcrumb: UIArcBreadcrumb,
  Pagination: UIArcPagination,
  Steps: UIArcSteps,
  DocumentTabs: UIArcDocumentTabs,
  TitleBar: UIArcTitleBar,
  Scaffold: UIArcScaffold,
  Sidebar: UIArcSidebar,
  SplitPane: UIArcSplitPane,
  ToolbarBar: UIArcToolbarBar,
  StatusBar: UIArcStatusBar,
  ThemeUtilities: UIArcThemeUtilities,
  BlocksChrome: UIArcBlocksChrome,
  LineChart: UIArcLineChart,
  BarChart: UIArcBarChart,
  DonutChart: UIArcDonutChart,
  Sparkline: UIArcSparkline,
  Gauge: UIArcGauge,
  ActivityHeatmap: UIArcActivityHeatmap,
};
