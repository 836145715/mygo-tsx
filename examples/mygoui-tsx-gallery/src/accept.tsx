import { Box, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { ActionPhase } from "mygoui-tsx";
import {
  ThemeScope,
  UIArcActionButton,
  UIArcAlert,
  UIArcAlertDialog,
  UIArcAutocomplete,
  UIArcAvatar,
  UIArcAvatarGroup,
  UIArcBadge,
  UIArcBadgeAnchor,
  UIArcBanner,
  UIArcButton,
  UIArcCallout,
  UIArcCard,
  UIArcCodeBlock,
  UIArcEmptyState,
  UIArcKbd,
  UIArcLoadingOverlay,
  UIArcMeter,
  UIArcProgressCircle,
  UIArcProgressWith,
  UIArcResult,
  UIArcSeparator,
  UIArcSkeleton,
  UIArcSnippet,
  UIArcSpinner,
  UIArcStatusDot,
  UIArcSurface,
  UIArcTag,
  UIArcTimeline,
  UIArcToastStack,
  UIArcButtonGroup,
  UIArcCalendar,
  UIArcCheckbox,
  UIArcColorPicker,
  UIArcColorWell,
  UIArcCombobox,
  UIArcDatePicker,
  UIArcDateRangePicker,
  UIArcDataTable,
  UIArcFilterToolbar,
  UIArcFilterableCollection,
  UIArcListbox,
  UIArcMultiSelect,
  UIArcRangeCalendar,
  UIArcReorderableList,
  UIArcSelect,
  UIArcTagInput,
  UIArcTimePicker,
  UIArcTreeTable,
  UIArcTreeView,
  UIArcVirtualList,
  UIArcCheckboxGroup,
  UIArcChipGroup,
  UIArcCommandPalette,
  UIArcConfirmMorph,
  UIArcContextMenu,
  UIArcCopyButton,
  NewField,
  NewForm,
  UIArcDecimalInput,
  UIArcDialog,
  UIArcDrawer,
  UIArcDropdownMenu,
  UIArcField,
  UIArcFieldset,
  UIArcFileDropzone,
  UIArcFileUpload,
  UIArcForm,
  UIArcIcon,
  UIArcInlineEdit,
  UIArcInput,
  UIArcLink,
  UIArcMenu,
  UIArcMenubar,
  UIArcNumberInput,
  UIArcOTPField,
  UIArcPasswordField,
  UIArcPopconfirm,
  UIArcPopover,
  UIArcPreviewCard,
  UIArcRadioCards,
  UIArcRadioGroup,
  UIArcRating,
  UIArcScrubInput,
  UIArcSearchInput,
  UIArcSegmentedControl,
  UIArcSheet,
  UIArcShortcutRecorder,
  UIArcSlider,
  UIArcSplitButton,
  UIArcSwitch,
  UIArcTabs,
  UIArcTextArea,
  UIArcToggle,
  UIArcToggleGroup,
  UIArcTooltip,
  createAppearance,
  themedTokens,
} from "mygoui-tsx";

// Deterministic acceptance stage used by the headless state+motion harness
// (internal/visualaccept). Mirrors the mygoui v0.6.0 reference stage geometry:
// 420x160 root for compact controls, taller roots for stacked families,
// padding 24, gap 12, start aligned, Neutral accent.
const HEIGHTS: Record<string, number> = {
  "text-input": 200,
  "search-input": 200,
  "password-input": 200,
  "text-area": 200,
  "number-input": 200,
  "decimal-input": 200,
  "checkbox-group": 240,
  "radio-cards": 300,
  tabs: 200,
  "form-and-field": 240,
  "bound-form": 240,
  "file-dropzone": 220,
  "file-upload": 460,
  "inline-edit": 200,
  "otp-input": 200,
  select: 320,
  "multi-select": 360,
  listbox: 260,
  combobox: 340,
  autocomplete: 340,
  "tag-input": 360,
  calendar: 440,
  "range-calendar": 440,
  "date-picker": 520,
  "date-range-picker": 840,
  "time-picker": 180,
  "color-picker": 500,
  "color-well": 520,
  "tree-table": 480,
  "data-table": 340,
  "virtual-list": 340,
  "tree-view": 280,
  "reorderable-list": 360,
  "filter-toolbar": 320,
  "filterable-collection": 320,
  dialog: 420,
  "alert-dialog": 360,
  sheet: 420,
  drawer: 420,
  popover: 360,
  popconfirm: 320,
  "hover-card": 300,
  tooltip: 220,
  menu: 300,
  menubar: 360,
  "dropdown-menu": 380,
  "context-menu": 320,
  "split-button": 340,
  "command-palette": 480,
  "card-and-surface": 320,
  badge: 200,
  "badge-anchor": 160,
  tag: 200,
  avatar: 200,
  kbd: 140,
  "status-dot": 180,
  alert: 260,
  callout: 260,
  banner: 240,
  "toast-stack": 400,
  separator: 180,
  "progress-and-meter": 260,
  "progress-circle-and-spinner": 180,
  "skeleton-and-loading": 260,
  "empty-state-and-result": 560,
  "code-block-and-snippet": 620,
  timeline: 360,
};

const FORMAT_ORDER = ["Bold", "Italic", "Underline", "Code"];
const REGIONS = [
  "us-east-1 (N. Virginia)",
  "us-west-2 (Oregon)",
  "eu-west-1 (Ireland)",
  "ap-northeast-1 (Tokyo)",
  "ap-southeast-1 (Singapore)",
];
const PEOPLE = ["Nathan", "Daniel", "Olivia", "Marcus", "Chloe", "Ava"];
const EXPORT_FORMATS = ["PNG", "JPEG", "WebP", "SVG"];
const ACTION_SUGGESTIONS = [
  "deploy-prod",
  "deploy-staging",
  "rollback-release",
  "scale-workers",
  "tail-logs",
];
const TAG_SUGGESTIONS = ["Design", "Platform", "Security", "Performance", "Mobile", "Web"];
const CAL_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const CAL_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatAcceptDay(value: string): string {
  const date = new Date(value + "T00:00:00Z");
  return CAL_MONTHS[date.getUTCMonth()] + " " + date.getUTCDate();
}

function formatAcceptSelected(value: string): string {
  if (!value) return "Selected: none";
  const date = new Date(value + "T00:00:00Z");
  return (
    "Selected: " +
    CAL_WEEKDAYS[date.getUTCDay()] +
    ", " +
    CAL_MONTHS[date.getUTCMonth()] +
    " " +
    date.getUTCDate() +
    ", " +
    date.getUTCFullYear()
  );
}

function formatAcceptRange(start: string, end: string): string {
  if (!start) return "Range: none";
  if (!end) return "Range: " + formatAcceptDay(start) + " \u2013 \u2026";
  const endDate = new Date(end + "T00:00:00Z");
  return "Range: " + formatAcceptDay(start) + " \u2013 " + formatAcceptDay(end) + ", " + endDate.getUTCFullYear();
}
const CHIP_ORDER = ["Keyboard nav", "Virtual scroll", "Oklab tokens", "Native flyout"];
const UPLOAD_ITEMS = [
  { name: "design-tokens.json", size: "24 KB", status: "done", progress: 100 },
  { name: "bundle-darwin-arm64.tar.gz", size: "8.0 MB", status: "uploading", progress: 62 },
  { name: "oversized-video.mov", size: "90 MB", status: "error", error: "Exceeds 50 MB limit.", progress: 0 },
];

const SPEND_TREE: any[] = [
  {
    id: "platform",
    name: "Platform",
    owner: "Nathan",
    resources: 48,
    monthly: 4450,
    children: [
      {
        id: "api-gateway",
        name: "API gateway",
        owner: "Daniel",
        resources: 16,
        monthly: 2150,
        children: [
          { id: "api-prod", name: "api-prod", owner: "Daniel", resources: 12, monthly: 1840 },
          { id: "api-staging", name: "api-staging", owner: "Daniel", resources: 4, monthly: 310 },
        ],
      },
      { id: "auth", name: "Auth service", owner: "Olivia", resources: 8, monthly: 1180 },
      { id: "runners", name: "Build runners", owner: "Marcus", resources: 24, monthly: 1120 },
    ],
  },
  {
    id: "data",
    name: "Data",
    owner: "Chloe",
    resources: 21,
    monthly: 4150,
    children: [
      { id: "warehouse", name: "warehouse-pg", owner: "Chloe", resources: 21, monthly: 4150 },
    ],
  },
];

const DATA_TABLE_ROWS = [
  { id: 1, name: "Zoe", team: "Design" },
  { id: 2, name: "Ann", team: "Platform" },
  { id: 3, name: "Amy", team: "Security" },
  { id: 4, name: "Mia", team: "Design" },
  { id: 5, name: "Leo", team: "Platform" },
  { id: 6, name: "Ivy", team: "Security" },
];

const DATA_TABLE_COLUMNS: any[] = [
  {
    id: "Name",
    header: "Name",
    key: "name",
    sortable: true,
    minWidth: 120,
    render: (value: unknown) => <Text style={{ noWrap: true, fontSize: 14 }}>{String(value ?? "")}</Text>,
  },
  {
    id: "Team",
    header: "Team",
    key: "team",
    width: 90,
    sortable: false,
    render: (value: unknown) => <Text style={{ noWrap: true, fontSize: 14 }}>{String(value ?? "")}</Text>,
  },
  {
    id: "ID",
    header: "ID",
    key: "id",
    width: 70,
    align: "end",
    sortable: true,
    render: (value: unknown) => (
      <Text style={{ noWrap: true, fontSize: 14, fontFeatures: "tnum" }}>{String(value ?? "")}</Text>
    ),
  },
];

const VIRTUAL_LIST_ITEMS = [1, 2, 3, 4, 5, 6, 7, 8];

const TREE_VIEW_ITEMS: any[] = [
  {
    id: "src",
    label: "src",
    children: [
      {
        id: "components",
        label: "components",
        children: [{ id: "table.go", label: "table.go" }],
      },
      { id: "main.go", label: "main.go" },
    ],
  },
];

const REORDERABLE_ITEMS: any[] = [
  { id: "Draft specification", label: "Draft specification" },
  { id: "Review tokens", label: "Review tokens" },
  { id: "Ship release", label: "Ship release" },
];

const FILTER_TOOLBAR_FIELDS = [
  {
    id: "status",
    label: "Status",
    options: [
      { value: "Active", hint: "8" },
      { value: "Paused", hint: "4" },
      { value: "Archived" },
    ],
  },
  {
    id: "region",
    label: "Region",
    options: [{ value: "us-east-1" }, { value: "eu-west-1" }],
  },
];

const FILTERABLE_ITEMS = [
  "TreeTable",
  "DataTable",
  "FilterToolbar",
  "CommandPalette",
  "ToastStack",
  "ScrollArea",
  "TitleBar",
];

const MAIN_GO = `package main

import (
	kit "github.com/Cyenoch/mygoui/uiarc"
	"github.com/egoist/mygo"
	"github.com/egoist/mygo/ui"
)

func main() {
	mygo.App.WhenReady(func() {
		mygo.NewWindow(kit.WindowOptions(kit.WindowChrome{
			Title:   "Hello mygoui",
			Content: ui.View(func() { kit.Button("Click me", kit.ButtonOptions{}) }),
		}))
	})
	_ = mygo.App.Run()
}`;

const ACCEPT_TOASTS = [
  { id: "changes-saved", title: "Changes saved", type: "success" },
  { id: "sync-paused", title: "Sync paused", description: "Waiting for a connection.", type: "warning" },
  { id: "link-copied", title: "Link copied", type: "info" },
];

const ACCEPT_AVATAR_GROUP = [
  { name: "Nathan" },
  { name: "Daniel" },
  { name: "Olivia" },
  { name: "Marcus" },
  { name: "Chloe" },
];

const ACCEPT_TIMELINE_ITEMS: any[] = [
  {
    id: "1",
    actor: "Production",
    title: "rollout reached 100% of edge regions",
    description: "Zero 5xx regressions detected across 120k requests.",
    time: "14:30",
    tone: "success",
    icon: "Check",
    content: (
      <UIArcBadge text="v0.5.0-rc2" tone="success" pill />
    ),
  },
  {
    id: "2",
    actor: "Elena",
    title: "promoted canary build #419",
    description: "Verified Oklab contrast and ReduceMotion transitions.",
    time: "14:18",
    tone: "info",
    icon: "Rocket",
  },
  {
    id: "3",
    actor: "Security scan",
    title: "flagged outdated transitive checksum",
    time: "13:52",
    tone: "warning",
  },
  {
    id: "4",
    actor: "Build agent",
    title: "signing macOS universal binary...",
    time: "Now",
    tone: "neutral",
  },
];

const ACCEPT_EXPANDABLE_ITEM: any[] = [
  {
    id: "exp",
    actor: "Release",
    title: "expand rollout details",
    description: "Verified by release gate.",
    time: "14:30",
    tone: "info",
    expandable: true,
    defaultExpanded: false,
    content: <Text>Canary metrics: 0 errors.</Text>,
  },
];

export default function AcceptStage(props: any = {}) {
  const component = String(props.component || "switch");
  const dark = Boolean(props.dark);
  const disabled = Boolean(props.disabled);
  const invalid = Boolean(props.invalid);
  const initialOff = props.initial === "off";
  const height = HEIGHTS[component] || 160;
  const pick = props.selected === undefined ? "" : String(props.selected);
  const initialValue =
    props.value === undefined
      ? component === "number-input"
        ? 20
        : component === "rating"
        ? pick === "selected-2"
          ? 2
          : 4
        : component === "scrub-input"
        ? 75
        : 50
      : Number(props.value);
  const initialText =
    props.text !== undefined
      ? String(props.text)
      : component === "decimal-input"
      ? "49.50"
      : component === "otp-input"
      ? pick === "empty"
        ? ""
        : pick === "invalid"
        ? "12"
        : pick === "filled" || pick === "disabled"
        ? "482910"
        : "482"
      : component === "inline-edit"
      ? pick === "error" || pick === "empty"
        ? ""
        : "Edge Gateway v2"
      : component === "form-and-field"
      ? pick === "invalid"
        ? "ab"
        : pick === "error"
        ? "demo"
        : pick === "filled"
        ? "acme-studio"
        : ""
      : component === "bound-form"
      ? pick === "invalid"
        ? "bad"
        : pick === "success-submit" || pick === "filled"
        ? "alex@example.com"
        : ""
      : "";
  const initialSelected = props.selected === "beta" ? "beta" : "alpha";

  const choiceDefault =
    component === "radio-cards"
      ? "performance"
      : component === "segmented-control"
      ? "metrics"
      : component === "tabs"
      ? "general"
      : "";
  const choice = signal(pick || choiceDefault);

  const keysDefault =
    component === "checkbox-group"
      ? ["photos"]
      : component === "toggle-group"
      ? ["Bold", "Italic"]
      : component === "chip-group"
      ? ["Keyboard nav", "Oklab tokens"]
      : [];
  let keysInit = keysDefault;
  if (component === "checkbox-group") {
    if (pick === "all") keysInit = ["photos", "videos", "documents"];
    else if (pick === "none") keysInit = [];
    else if (pick === "videos") keysInit = ["videos"];
  } else if (component === "toggle-group") {
    if (pick === "all") keysInit = ["Bold", "Italic", "Underline"];
    else if (pick === "none") keysInit = [];
    else if (pick === "bold") keysInit = ["Bold"];
  } else if (component === "chip-group") {
    if (pick === "all") keysInit = CHIP_ORDER.slice();
    else if (pick === "none") keysInit = [];
  }
  const keys = signal<string[]>(keysInit);
  const actionPhase = signal<ActionPhase>(String(props.phase || "idle") as ActionPhase);
  const copyStatus = signal<string>("idle");
  const range = signal<string>("none");
  const picked = signal<string>("No files selected yet");
  const shortcut = signal<string>(pick === "empty" ? "" : "Ctrl+Shift+P");
  const shortcutNote = signal<string>("");
  const formStatus = signal<string>("");
  const otpErrorProp: any =
    pick === "invalid" ? { error: "Verification code expired." } : {};

  let uploadInit: any[] =
    pick === "empty"
      ? []
      : pick === "uploading"
      ? [UPLOAD_ITEMS[1]]
      : pick === "success"
      ? [UPLOAD_ITEMS[0]]
      : pick === "error"
      ? [UPLOAD_ITEMS[2]]
      : UPLOAD_ITEMS.map((item) => ({ ...item }));
  const uploadFiles = signal<any[]>(uploadInit);

  const app = createAppearance({ dark, accent: "Neutral" });
  const t = () => themedTokens(app);
  const on = signal(!initialOff);
  const value = signal(initialValue);
  const text = signal(initialText);
  const selected = signal(initialSelected);
  const region = signal(
    pick === "empty" || pick === "error"
      ? ""
      : pick === "selected"
      ? REGIONS[1]
      : REGIONS[0]
  );
  const reviewers = signal<string[]>(
    pick === "empty" || pick === "error"
      ? []
      : pick === "many"
      ? [PEOPLE[0], PEOPLE[1], PEOPLE[2]]
      : [PEOPLE[0], PEOPLE[2]]
  );
  const exportFormat = signal(pick === "selected" ? "WebP" : "PNG");
  const ownerName =
    pick === "empty" || pick === "error" ? "" : pick === "selected" ? PEOPLE[2] : PEOPLE[1];
  const owner = signal(ownerName);
  const ownerQuery = signal(ownerName);
  const actionValue = signal(
    pick === "empty" || pick === "error"
      ? ""
      : pick === "selected"
      ? "rollback-release"
      : "deploy"
  );
  const labels = signal<string[]>(
    pick === "empty" || pick === "error"
      ? []
      : pick === "many"
      ? ["Design", "Platform", "Security", "Performance"]
      : ["Design", "Platform"]
  );
  const calendarDate = signal(pick === "selected" ? "2026-05-20" : "2026-05-14");
  const calendarRange = signal(
    pick === "selected"
      ? { start: "2026-05-10", end: "2026-05-16" }
      : { start: "2026-05-14", end: "2026-05-20" }
  );
  const datePickerValue = signal(
    pick === "empty" || pick === "error"
      ? ""
      : pick === "selected"
      ? "2026-05-20"
      : "2026-05-14"
  );
  const dateRangePickerValue = signal(
    pick === "empty" || pick === "error"
      ? { start: "", end: "" }
      : pick === "selected"
      ? { start: "2026-05-10", end: "2026-05-16" }
      : { start: "2026-05-14", end: "2026-05-28" }
  );
  const timePickerValue = signal(pick === "selected" ? "11:45" : "10:30");
  const brandColor = signal(pick === "selected" ? "#7747ff" : "#3b82f6");
  const statusColor = signal(pick === "selected" ? "#7747ff" : "#10b981");
  const highlightColor = signal("#7747ff");
  const treeExpanded = signal<string[]>(["platform", "api-gateway"]);
  const treeSelected = signal<string[]>(pick === "selected" ? ["api-prod"] : []);
  const treeSort = signal<any>({ column: "", descending: false });
  const dataSort = signal<any>(null);
  const dataSelected = signal<string[]>(pick === "selected" ? ["1"] : []);
  const dataRows = () =>
    pick === "empty"
      ? []
      : pick === "filtered"
      ? DATA_TABLE_ROWS.filter((row) => row.name.startsWith("A"))
      : DATA_TABLE_ROWS;
  const virtualSelected = signal<number>(pick === "selected" ? 3 : 1);
  const virtualOffset = signal<number>(0);
  const virtualRowLabel = (idx: number) => "Deployment #" + String(idx).padStart(5, "0");
  const treeViewExpanded = signal<string[]>(pick === "collapsed" ? ["src"] : ["src", "components"]);
  const treeViewSelected = signal<string>(pick === "selected" ? "components" : "src");
  const reorderOrder = signal<string[]>(REORDERABLE_ITEMS.map((item) => String(item.id)));
  const reorderSelected = signal<string>(pick === "selected" ? "Ship release" : "Review tokens");
  const filterQuery = signal<string>("");
  const filterChips = signal<any[]>(
    pick === "empty" ? [] : [{ id: "status", label: "Status", value: "Active" }]
  );
  const filterableQuery = signal<string>(
    pick === "empty" ? "zzz" : pick === "filtered" ? "Table" : ""
  );
  const filterableSelected = signal<string>(pick === "selected" ? "DataTable" : "TreeTable");
  const dialogOpen = signal(false);
  const dialogEmail = signal("olivia@uiarc.dev");
  const alertOpen = signal(false);
  const sheetOpen = signal(false);
  const sheetMac = signal(true);
  const sheetWasm = signal(true);
  const drawerRightOpen = signal(false);
  const drawerLeftOpen = signal(false);
  const popoverOpen = signal(false);
  const popoverRate = signal(true);
  const popconfirmOpen = signal(pick === "loading");
  const popconfirmLoading = signal(pick === "loading");
  const hoverOpen = signal(pick === "open");
  const menuStatus = signal("Draft");
  const menubarTitle = signal("Field notes");
  const dropdownShowHidden = signal(true);
  const dropdownDensity = signal("Regular");
  const contextName = signal("Brief.pdf");
  const commandOpen = signal(false);
  const alertWarnOpen = signal(true);
  const calloutOpen = signal(true);
  const bannerOpen = signal(true);
  const badgeAnchorCount = signal(
    pick === "count-max" ? 105 : pick === "count-zero-hidden" ? 0 : 7
  );
  const tagItems = signal<string[]>(["Production", "Zero-trust", "us-east-1"]);
  let toastInit: any[] = ACCEPT_TOASTS.map((item) => ({ ...item }));
  if (pick === "empty") toastInit = [];
  else if (pick === "single") toastInit = [{ ...ACCEPT_TOASTS[0] }];
  else if (pick === "action" || pick === "action-hover" || pick === "action-pressed") {
    toastInit = [
      { id: "archived-branches", title: "Archived 3 branches", action: "Undo" },
    ];
  } else if (pick === "success") {
    toastInit = [{ id: "deployment-success-1", title: "Deployment #1 succeeded", type: "success" }];
  } else if (pick === "error") {
    toastInit = [{ id: "connection-timeout", title: "Connection timed out", type: "error" }];
  } else if (pick === "many") {
    toastInit = ACCEPT_TOASTS.map((item) => ({ ...item })).concat([
      { id: "deployment-success-1", title: "Deployment #1 succeeded", type: "success" },
    ]);
  }
  const toastItems = signal<any[]>(toastInit);
  const toastSuccess = signal(0);
  const progressValue = signal(
    pick === "progress-zero"
      ? 0
      : pick === "progress-half"
      ? 0.5
      : pick === "progress-complete"
      ? 1
      : pick === "indeterminate"
      ? -1
      : 0.65
  );
  const meterValue = signal(
    pick === "meter-zero"
      ? 0
      : pick === "meter-normal"
      ? 40
      : pick === "meter-danger"
      ? 92
      : pick === "meter-over"
      ? 105
      : pick === "meter-motion"
      ? 40
      : 82
  );
  const buildPct = signal(
    pick === "circle-zero"
      ? 0
      : pick === "circle-half"
      ? 0.5
      : pick === "circle-complete"
      ? 1
      : pick === "circle-motion"
      ? 0.2
      : 0.72
  );
  const memPct = signal(0.4);
  const loadingBusy = signal(
    pick === "loading" || pick === "loading-no-label" || pick === "loading-exit"
  );
  const treeTableColumns: any[] = [
    {
      id: "name",
      title: "Name",
      minWidth: 140,
      sortable: true,
      compare: (a: any, b: any) => a.name.localeCompare(b.name),
      render: (node: any, _depth: number) => (
        <Text
          style={(): any => ({
            fg: t().foreground,
            fontSize: 14,
            noWrap: true,
          })}
        >
          {node.name}
        </Text>
      ),
    },
    {
      id: "owner",
      title: "Owner",
      width: 90,
      render: (node: any) => (
        <Text style={(): any => ({ fg: t().textSecondary, fontSize: 14, noWrap: true })}>
          {node.owner}
        </Text>
      ),
    },
    {
      id: "monthly",
      title: "Monthly",
      width: 90,
      align: "end",
      sortable: true,
      compare: (a: any, b: any) => a.monthly - b.monthly,
      render: (node: any) => (
        <Text
          style={(): any => ({
            fg: t().textSecondary,
            fontSize: 14,
            fontFeatures: "tnum",
            noWrap: true,
          })}
        >
          {"$" + node.monthly}
        </Text>
      ),
    },
  ];
  const regionField = NewField(region, (v: string) =>
    v.trim() === "" ? "Select a region." : ""
  );
  const reviewersField = NewField(reviewers, (v: string[]) =>
    v.length === 0 ? "Choose at least one reviewer." : ""
  );
  const ownerField = NewField(owner, (v: string) => (v.trim() === "" ? "Owner is required." : ""));
  const actionField = NewField(actionValue, (v: string) =>
    v.trim() === "" ? "Enter an action." : ""
  );
  const labelsField = NewField(labels, (v: string[]) =>
    v.length === 0 ? "Add at least one label." : ""
  );
  const pickerErrorCheck = signal("");
  const calendarDateField = NewField(pickerErrorCheck, () =>
    datePickerValue.get() === "" ? "Choose a date." : ""
  );
  const dateRangeField = NewField(pickerErrorCheck, () => {
    const r = dateRangePickerValue.get();
    return !r.start && !r.end ? "Choose a date range." : "";
  });
  const timeField = NewField(pickerErrorCheck, () => "Time is unavailable.");
  if (pick === "error") {
    regionField.touch();
    reviewersField.touch();
    ownerField.touch();
    actionField.touch();
    labelsField.touch();
    calendarDateField.touch();
    dateRangeField.touch();
    timeField.touch();
  }

  const validateSlug = (v: string): string => {
    const s = v.trim();
    if (s === "") return "";
    if (s.length < 3) return "Enter at least 3 characters";
    if (s === "demo") return "demo is already taken";
    return "";
  };
  const validateEmail = (v: string): string => {
    const s = v.trim();
    if (s === "") return "Enter an email address.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)) return "Check the email format.";
    return "";
  };
  const slugField: any =
    component === "form-and-field" ? NewField(text, validateSlug) : null;
  if (slugField && (pick === "invalid" || pick === "error")) slugField.touch();
  const emailField: any =
    component === "bound-form" ? NewField(text, validateEmail) : null;
  if (emailField && pick === "invalid") emailField.touch();
  const emailForm: any = emailField ? NewForm(emailField) : null;
  const submitEmail = () => {
    if (!emailForm) return;
    formStatus.set(
      emailForm.validate() ? "valid email format" : "enter a valid email address"
    );
  };
  // Some UIArc input props omit `invalid` from their declared props type even
  // though the headless wrappers forward generic ARIA props at runtime.
  const invalidProp: any = invalid ? { invalid: true } : {};
  const radioItems = [
    { value: "alpha", label: "Alpha" },
    { value: "beta", label: "Beta" },
  ];
  const disabledItem = (base: any) => ({ ...base, disabled });

  const orderValues = (list: string[], order: string[]): string =>
    order.filter((v) => list.includes(v)).join(",");

  return (
    <ThemeScope dark={dark} accent="Neutral">
      <Column
        label="accept-root"
        style={() => ({
          w: 420,
          h: height,
          minW: 0,
          minH: 0,
          p: 24,
          gap: 12,
          align: "start",
          bg: t().background,
        })}
      >
        {component === "switch" ? (
          <>
            <UIArcSwitch label="Accept switch" checked={on} disabled={disabled} />
            <Text>{() => "switch: " + (on.get() ? "on" : "off")}</Text>
          </>
        ) : component === "slider" ? (
          <>
            <UIArcSlider
              label="Accept slider"
              value={value}
              min={0}
              max={100}
              step={1}
              disabled={disabled}
              style={{ w: 260, h: 28 }}
            />
            <Text>{() => "value: " + Math.round(value.get())}</Text>
          </>
        ) : component === "button" ? (
          <UIArcButton
            label="Accept button"
            text="Accept button"
            variant="primary"
            disabled={disabled}
          />
        ) : component === "checkbox" ? (
          <>
            <UIArcCheckbox label="Accept checkbox" checked={on} disabled={disabled} />
            <Text>{() => "checkbox: " + (on.get() ? "on" : "off")}</Text>
          </>
        ) : component === "toggle" ? (
          <>
            <UIArcToggle label="Accept toggle" checked={on} disabled={disabled} />
            <Text>{() => "toggle: " + (on.get() ? "on" : "off")}</Text>
          </>
        ) : component === "radiogroup" ? (
          <>
            <UIArcRadioGroup
              label="Accept radio group"
              items={radioItems}
              value={selected}
              disabled={disabled}
            />
            <Text>{() => "radio: " + selected.get()}</Text>
          </>
        ) : component === "copy-button" ? (
          <>
            <UIArcCopyButton
              label="Copy install command"
              text="go get github.com/Cyenoch/mygoui"
              disabled={disabled}
              onSuccess={() => copyStatus.set("copied")}
              onError={() => copyStatus.set("failed")}
            />
            <Text>{() => "copy: " + copyStatus.get()}</Text>
          </>
        ) : component === "checkbox-group" ? (
          <>
            <UIArcCheckboxGroup
              label="Offline access"
              parentLabel="All folders"
              items={[
                disabledItem({ value: "photos", label: "Photos" }),
                disabledItem({ value: "videos", label: "Videos" }),
                disabledItem({ value: "documents", label: "Documents" }),
              ]}
              value={keys}
            />
            <Text>{() => "selected: " + keys.get().length}</Text>
          </>
        ) : component === "radio-cards" ? (
          <>
            <UIArcRadioCards
              label="Compute tier"
              value={choice}
              items={[
                disabledItem({
                  value: "standard",
                  label: "Standard",
                  description: "2 vCPU, 4 GB memory, shared burst",
                  meta: "$18/mo",
                }),
                disabledItem({
                  value: "performance",
                  label: "Performance",
                  description: "4 vCPU, 16 GB memory, dedicated NVMe",
                  meta: "$64/mo",
                }),
                disabledItem({
                  value: "cluster",
                  label: "Cluster",
                  description: "16 vCPU, 64 GB memory, multi-AZ HA",
                  meta: "$220/mo",
                }),
              ]}
            />
            <Text>{() => "plan: " + choice.get()}</Text>
          </>
        ) : component === "segmented-control" ? (
          <>
            <UIArcSegmentedControl
              label="View mode"
              value={choice}
              items={[
                disabledItem({ value: "overview", label: "Overview" }),
                disabledItem({ value: "metrics", label: "Metrics" }),
                disabledItem({ value: "logs", label: "Logs" }),
              ]}
            />
            <Text>{() => "mode: " + choice.get()}</Text>
          </>
        ) : component === "toggle-group" ? (
          <>
            <UIArcToggleGroup
              label="Text formatting"
              mode="multiple"
              value={keys}
              items={FORMAT_ORDER.slice(0, 3).map((v) => disabledItem({ value: v, label: v }))}
            />
            <Text>{() => "format: " + orderValues(keys.get(), FORMAT_ORDER)}</Text>
          </>
        ) : component === "chip-group" ? (
          <>
            <UIArcChipGroup
              label="Capabilities"
              mode="multiple"
              value={keys}
              items={CHIP_ORDER.map((v) => disabledItem({ value: v, label: v }))}
            />
            <Text>{() => "selected: " + keys.get().length}</Text>
          </>
        ) : component === "tabs" ? (
          <>
            <UIArcTabs
              label="Settings tabs"
              value={choice}
              disabled={disabled}
              style={{ gap: 0 }}
              tabs={[
                { value: "general", label: "General", content: "" },
                { value: "security", label: "Security", content: "" },
                { value: "billing", label: "Billing", content: "" },
              ]}
            />
            <Text>{() => "tab: " + choice.get()}</Text>
          </>
        ) : component === "link" ? (
          <UIArcLink
            text="Read architecture guide"
            href="https://github.com/Cyenoch/mygoui"
            external
            tone={pick === "sky" ? "sky" : "neutral"}
          />
        ) : component === "button-group" ? (
          <>
            <UIArcButtonGroup
              label="Range selector"
              variant={pick === "solid" ? "solid" : "outline"}
              disabled={disabled}
              items={[
                { label: "Day", onClick: () => range.set("day") },
                { label: "Week", onClick: () => range.set("week") },
                { label: "Month", onClick: () => range.set("month") },
              ]}
            />
            <Text>{() => "range: " + range.get()}</Text>
          </>
        ) : component === "action-button" ? (
          <>
            <UIArcActionButton
              label="Publish release"
              text="Publish release"
              variant="primary"
              disabled={disabled}
              loadingLabel="Publishing..."
              successLabel="Published"
              errorLabel="Retry failed"
              phase={actionPhase}
            />
            <Text>{() => "phase: " + actionPhase.get()}</Text>
          </>
        ) : component === "confirm-morph" ? (
          <UIArcConfirmMorph
            label="Delete workspace"
            icon="Trash2"
            prompt="Delete?"
            confirmLabel="Delete"
            doneLabel="Deleted"
            destructive
            disabled={disabled}
            defaultArmed={pick === "confirming"}
            onConfirm={
              props.failConfirm
                ? () => Promise.reject(new Error("boom"))
                : undefined
            }
          />
        ) : component === "scrub-input" ? (
          <>
            <UIArcScrubInput
              label="Opacity"
              gripLabel="Adjust Opacity"
              value={value}
              min={0}
              max={100}
              step={1}
              unit="%"
              disabled={disabled}
            />
            <Text>{() => "value: " + Math.round(value.get())}</Text>
          </>
        ) : component === "rating" ? (
          <>
            <UIArcRating
              label="Product rating"
              value={value}
              max={5}
              allowClear
              disabled={disabled}
            />
            <Text>{() => "rating: " + value.get() + " / 5"}</Text>
          </>
        ) : component === "form-and-field" ? (
          <UIArcFieldset legend="Workspace identity" style={{ w: "fill" }}>
            <UIArcField
              label="Slug"
              placeholder="acme-studio"
              description="Choose a short workspace slug."
              value={text}
              state={slugField}
              disabled={disabled}
            />
          </UIArcFieldset>
        ) : component === "bound-form" ? (
          <>
            <UIArcForm
              label="Email check"
              submitLabel="Check email"
              disabled={disabled}
              onSubmit={submitEmail}
            >
              <UIArcField
                label="Email"
                placeholder="alex@example.com"
                value={text}
                state={emailField}
                disabled={disabled}
              />
            </UIArcForm>
            <Text>
              {() => "form: " + text.get() + " / " + (formStatus.get() || "idle")}
            </Text>
          </>
        ) : component === "file-dropzone" ? (
          <>
            <UIArcFileDropzone
              label="Drop files or click to browse"
              hint="Supports PNG, SVG, Go, and JSON files"
              showList={false}
              disabled={disabled}
              onAdd={(paths: string[]) =>
                picked.set(paths.length + " file(s): " + paths.join(", "))
              }
            />
            <Text>{() => picked.get()}</Text>
          </>
        ) : component === "file-upload" ? (
          <UIArcFileUpload
            label="Release assets"
            hint="Drop archives, manifests, or screenshots"
            files={uploadFiles}
            disabled={disabled}
          />
        ) : component === "inline-edit" ? (
          <>
            <UIArcInlineEdit
              label="Service title"
              value={text}
              placeholder="Untitled service"
              variant="title"
              showActions
              defaultEditing={pick === "editing" || pick === "error"}
              validate={(v: string) =>
                v.trim() === "" ? "Service title cannot be empty." : ""
              }
              disabled={disabled}
            />
            <Text>{() => "value: " + (text.get() || "(empty)")}</Text>
          </>
        ) : component === "otp-input" ? (
          <>
            <UIArcOTPField
              label="Two-factor code"
              length={6}
              value={text}
              disabled={disabled}
              {...otpErrorProp}
            />
            <Text>{() => "code: " + (text.get() || "(empty)")}</Text>
          </>
        ) : component === "shortcut-recorder" ? (
          <>
            <UIArcShortcutRecorder
              label="Quick action shortcut"
              value={shortcut}
              style={{ w: "fill" }}
              disabled={disabled}
              onRecordingChange={(on: boolean) =>
                shortcutNote.set(
                  on ? "Listening for shortcut (Esc to cancel)..." : ""
                )
              }
            />
            <Text>
              {() => {
                const note = shortcutNote.get();
                if (note !== "") return note;
                const k = shortcut.get();
                if (k !== "") return "Accelerator: " + k;
                return "No shortcut bound";
              }}
            </Text>
          </>
        ) : component === "text-input" ? (
          <>
            <UIArcInput
              label="Accept text input"
              placeholder="Type here"
              value={text}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "value: " + text.get()}</Text>
          </>
        ) : component === "search-input" ? (
          <>
            <UIArcSearchInput
              label="Accept search input"
              placeholder="Search..."
              clearLabel="Clear"
              value={text}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "search: " + text.get()}</Text>
          </>
        ) : component === "password-input" ? (
          <>
            <UIArcPasswordField
              label="Accept password input"
              placeholder="Password"
              toggleLabel="Show password"
              value={text}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "password: " + text.get().length}</Text>
          </>
        ) : component === "text-area" ? (
          <>
            <UIArcTextArea
              label="Accept text area"
              placeholder="Write here..."
              value={text}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "text: " + text.get()}</Text>
          </>
        ) : component === "number-input" ? (
          <>
            <UIArcNumberInput
              label="Accept number input"
              value={value}
              min={0}
              max={100}
              step={5}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "number: " + Math.round(value.get())}</Text>
          </>
        ) : component === "select" ? (
          <>
            {pick === "error" ? (
              <UIArcField label="Region" state={regionField}>
                <UIArcSelect
                  label="Region"
                  placeholder="Select region"
                  options={REGIONS}
                  value={region}
                  disabled={disabled}
                  triggerStyle={{ w: 240 }}
                />
              </UIArcField>
            ) : (
              <UIArcSelect
                label="Region"
                placeholder="Select region"
                options={REGIONS}
                value={region}
                disabled={disabled}
                triggerStyle={{ w: 240 }}
              />
            )}
            <Text>{() => "Active: " + region.get()}</Text>
          </>
        ) : component === "multi-select" ? (
          <>
            {pick === "error" ? (
              <UIArcField label="Reviewers" state={reviewersField}>
                <UIArcMultiSelect
                  label="Reviewers"
                  placeholder="Choose reviewers..."
                  options={PEOPLE}
                  value={reviewers}
                  disabled={disabled}
                  triggerStyle={{ w: 320 }}
                />
              </UIArcField>
            ) : (
              <UIArcMultiSelect
                label="Reviewers"
                placeholder="Choose reviewers..."
                options={PEOPLE}
                value={reviewers}
                disabled={disabled}
                triggerStyle={{ w: 320 }}
              />
            )}
            <Text>
              {() =>
                reviewers.get().length === 0
                  ? "No reviewers assigned"
                  : "Assigned: " + reviewers.get().join(", ")
              }
            </Text>
          </>
        ) : component === "listbox" ? (
          <UIArcListbox
            label="Export format"
            options={pick === "empty" ? [] : EXPORT_FORMATS}
            value={exportFormat}
            disabled={disabled}
            style={{ w: "fill", maxW: 300 }}
          />
        ) : component === "combobox" ? (
          <>
            {pick === "error" ? (
              <UIArcField label="Owner" state={ownerField}>
                <UIArcCombobox
                  label="Owner"
                  placeholder="Filter team member..."
                  options={PEOPLE}
                  value={owner}
                  query={ownerQuery}
                  disabled={disabled}
                  style={{ w: 260 }}
                />
              </UIArcField>
            ) : (
              <UIArcCombobox
                label="Owner"
                placeholder="Filter team member..."
                options={PEOPLE}
                value={owner}
                query={ownerQuery}
                disabled={disabled}
                style={{ w: 260 }}
              />
            )}
            <Text>{() => "owner: " + owner.get()}</Text>
          </>
        ) : component === "autocomplete" ? (
          <>
            {pick === "error" ? (
              <UIArcField label="Action" state={actionField}>
                <UIArcAutocomplete
                  label="Action"
                  placeholder="Type or pick an action..."
                  suggestions={ACTION_SUGGESTIONS}
                  value={actionValue}
                  disabled={disabled}
                  style={{ w: 280 }}
                />
              </UIArcField>
            ) : (
              <UIArcAutocomplete
                label="Action"
                placeholder="Type or pick an action..."
                suggestions={ACTION_SUGGESTIONS}
                value={actionValue}
                disabled={disabled}
                style={{ w: 280 }}
              />
            )}
            <Text>{() => "action: " + actionValue.get()}</Text>
          </>
        ) : component === "tag-input" ? (
          <>
            {pick === "error" ? (
              <UIArcField label="Labels" state={labelsField}>
                <UIArcTagInput
                  label="Labels"
                  placeholder="Add tag and press Enter"
                  value={labels}
                  suggestions={TAG_SUGGESTIONS}
                  disabled={disabled}
                  style={{ w: 320 }}
                />
              </UIArcField>
            ) : (
              <UIArcTagInput
                label="Labels"
                placeholder="Add tag and press Enter"
                value={labels}
                suggestions={TAG_SUGGESTIONS}
                disabled={disabled}
                style={{ w: 320 }}
              />
            )}
            <Text>{() => "tags: " + labels.get().join(", ")}</Text>
          </>
        ) : component === "calendar" ? (
          <>
            <UIArcCalendar
              value={calendarDate}
              defaultMonth="2026-05"
              label="Release calendar"
              disabled={disabled}
            />
            <Text>{() => formatAcceptSelected(calendarDate.get())}</Text>
          </>
        ) : component === "range-calendar" ? (
          <>
            <UIArcRangeCalendar
              value={calendarRange}
              defaultMonth="2026-05"
              label="Sprint window"
              disabled={disabled}
            />
            <Text>
              {() => formatAcceptRange(calendarRange.get().start, calendarRange.get().end)}
            </Text>
          </>
        ) : component === "date-picker" ? (
          <>
            {pick === "error" ? (
              <UIArcField label="Target date" state={calendarDateField}>
                <UIArcDatePicker
                  value={datePickerValue}
                  defaultMonth="2026-05"
                  label="Target date"
                  disabled={disabled}
                />
              </UIArcField>
            ) : (
              <UIArcDatePicker
                value={datePickerValue}
                defaultMonth="2026-05"
                label="Target date"
                disabled={disabled}
              />
            )}
            <Text>{() => "Committed: " + (datePickerValue.get() || "(none)")}</Text>
          </>
        ) : component === "date-range-picker" ? (
          <>
            {pick === "error" ? (
              <UIArcField label="Reporting window" state={dateRangeField}>
                <UIArcDateRangePicker
                  value={dateRangePickerValue}
                  defaultMonth="2026-05"
                  label="Reporting window"
                  disabled={disabled}
                />
              </UIArcField>
            ) : (
              <UIArcDateRangePicker
                value={dateRangePickerValue}
                defaultMonth="2026-05"
                label="Reporting window"
                disabled={disabled}
              />
            )}
            <Text>
              {() => {
                const r = dateRangePickerValue.get();
                return "range: " + (r.start || "(none)") + ".." + (r.end || "(none)");
              }}
            </Text>
          </>
        ) : component === "time-picker" ? (
          <>
            {pick === "error" ? (
              <UIArcField label="Publish time" state={timeField}>
                <UIArcTimePicker
                  value={timePickerValue}
                  format="12h"
                  showSeconds={false}
                  label="Publish time"
                  disabled={disabled}
                />
              </UIArcField>
            ) : (
              <UIArcTimePicker
                value={timePickerValue}
                format="12h"
                showSeconds={false}
                label="Publish time"
                disabled={disabled}
              />
            )}
            <Text>{() => "clock: " + timePickerValue.get()}</Text>
          </>
        ) : component === "color-picker" ? (
          <>
            <UIArcColorPicker value={brandColor} label="Brand accent" disabled={disabled} />
            <Text>{() => "color-picker: " + brandColor.get()}</Text>
          </>
        ) : component === "color-well" ? (
          <>
            <Row style={{ direction: "horizontal", gap: 12, align: "center", wrap: true }}>
              <UIArcColorWell value={statusColor} label="Status tint" disabled={disabled} />
              <UIArcColorWell value={highlightColor} label="Highlight" />
            </Row>
            <Text>
              {() => "color-well: " + statusColor.get() + " / " + highlightColor.get()}
            </Text>
          </>
        ) : component === "tree-table" ? (
          <UIArcTreeTable
            label="Service spend"
            items={() => (pick === "empty" ? [] : SPEND_TREE)}
            columns={treeTableColumns}
            selectable
            expanded={treeExpanded}
            selected={treeSelected}
            sort={treeSort}
            showFooter
            rowLabel={(node: any) => node.name}
            summary={(keys: string[]) =>
              keys.length === 0
                ? "Select rows to total their spend"
                : keys.length + " selected"
            }
            emptyLabel="No services"
            style={{ h: 360 }}
            disabled={disabled}
          />
        ) : component === "data-table" ? (
          <UIArcDataTable
            label="Records"
            columns={DATA_TABLE_COLUMNS}
            rows={dataRows}
            rowKey={(row: any) => row.id}
            selectionMode="single"
            selected={dataSelected}
            onSelectionChange={(keys: string[]) => dataSelected.set(keys)}
            sort={dataSort}
            onSortChange={(next: any) => dataSort.set(next)}
            // Reference uiarc.DataTable keeps the native 32px header and lets
            // the body fill the remaining height of its 240px panel; match the
            // reference harness options instead of overriding geometry.
            rowHeight={48}
            showDividers
            emptyLabel="No matching records"
            style={{ h: 240 }}
            disabled={disabled}
          />
        ) : component === "virtual-list" ? (
          <>
            <UIArcVirtualList
              label="Virtual rows"
              items={VIRTUAL_LIST_ITEMS}
              itemHeight={40}
              viewportHeight={240}
              overscan={2}
              scrollOffset={virtualOffset}
              onScrollOffsetChange={(v: number) => virtualOffset.set(v)}
              rowLabel={(idx: number) => virtualRowLabel(idx)}
              selected={virtualSelected}
              onSelectionChange={(idx: number) => virtualSelected.set(idx)}
              onRowClick={(idx: number) => virtualSelected.set(idx)}
              rowStyle={(idx: number) => (): any => ({
                bg: virtualSelected.get() === idx ? t().surfaceMuted : "#00000000",
                hover: { bg: t().surfaceMuted },
              })}
              renderItem={(idx: number) => (
                <Text
                  style={(): any => ({
                    fg: t().foreground,
                    fontSize: 14,
                    fontFeatures: "tnum",
                    noWrap: true,
                  })}
                >
                  {virtualRowLabel(idx)}
                </Text>
              )}
              showDividers
              style={{ w: "fill" }}
              disabled={disabled}
            />
            <Text>{() => "selected: " + virtualRowLabel(virtualSelected.get())}</Text>
          </>
        ) : component === "tree-view" ? (
          <UIArcTreeView
            label="Repository tree"
            items={TREE_VIEW_ITEMS}
            expanded={treeViewExpanded}
            selected={treeViewSelected}
            onSelectionChange={(id: string) => treeViewSelected.set(id)}
            style={{ w: "fill", h: 180 }}
            disabled={disabled}
          />
        ) : component === "reorderable-list" ? (
          <>
            <UIArcReorderableList
              label="Priority queue"
              items={REORDERABLE_ITEMS}
              order={reorderOrder}
              selected={reorderSelected}
              onSelectedChange={(id: string) => reorderSelected.set(id)}
              showPosition
              style={{ w: "fill", h: 248 }}
              disabled={disabled}
            />
            <Text>
              {() =>
                "order: " +
                reorderOrder.get().join(" > ") +
                "; selected: " +
                reorderSelected.get()
              }
            </Text>
          </>
        ) : component === "filter-toolbar" ? (
          <>
            <UIArcFilterToolbar
              label="Service filters"
              query={filterQuery}
              filters={filterChips}
              fields={FILTER_TOOLBAR_FIELDS}
              search={{ label: "Filter services", placeholder: "Filter services" }}
              resultCount={() => filterChips.get().length + " filter(s) active"}
              emptyText="No filters applied"
              style={{ w: "fill" }}
              disabled={disabled}
            />
            <Text>
              {() =>
                "filter-toolbar: q=" +
                (filterQuery.get() || "-") +
                " filters=" +
                (filterChips.get().length
                  ? filterChips
                      .get()
                      .map((f: any) => f.id)
                      .join(",")
                  : "none")
              }
            </Text>
          </>
        ) : component === "filterable-collection" ? (
          <>
            <UIArcFilterableCollection
              items={FILTERABLE_ITEMS}
              selected={filterableSelected}
              onSelectionChange={(key: string) => filterableSelected.set(key)}
              query={filterableQuery}
              search={{ label: "Search components", placeholder: "Filter list..." }}
              listLabel="Components"
              listHeight={160}
              emptyLabel="No matching component"
              style={{ w: "fill" }}
              disabled={disabled}
            />
            <Text>
              {() =>
                "filterable: q=" +
                (filterableQuery.get() || "-") +
                " selected=" +
                (filterableSelected.get() || "none")
              }
            </Text>
          </>
        ) : component === "dialog" ? (
          <>
            <UIArcButton
              label="Open Dialog"
              text="Open Dialog"
              variant="primary"
              onClick={() => dialogOpen.set(true)}
            />
            <UIArcDialog
              title="Invite collaborator"
              description="Collaborators receive read/write access to this project."
              open={dialogOpen}
              onOpenChange={(next: boolean) => dialogOpen.set(next)}
              actions={
                <>
                  <UIArcButton
                    label="Cancel"
                    text="Cancel"
                    variant="secondary"
                    onClick={() => dialogOpen.set(false)}
                  />
                  <UIArcButton
                    label="Send invite"
                    text="Send invite"
                    variant="primary"
                    onClick={() => dialogOpen.set(false)}
                  />
                </>
              }
            >
              <UIArcInput
                label="Email address"
                placeholder="name@company.com"
                value={dialogEmail}
              />
            </UIArcDialog>
          </>
        ) : component === "alert-dialog" ? (
          <>
            <UIArcButton
              label="Trigger AlertDialog"
              text="Trigger AlertDialog"
              variant="danger"
              onClick={() => alertOpen.set(true)}
            />
            <UIArcAlertDialog
              title="Archive workspace?"
              message="Archived workspaces become read-only for all members."
              cancelLabel="Cancel"
              confirmLabel="Archive"
              destructive
              open={alertOpen}
              onOpenChange={(next: boolean) => alertOpen.set(next)}
              onConfirm={() => alertOpen.set(false)}
              onCancel={() => alertOpen.set(false)}
            />
          </>
        ) : component === "sheet" ? (
          <>
            <UIArcButton
              label="Open Sheet"
              text="Open Sheet"
              variant="secondary"
              onClick={() => sheetOpen.set(true)}
            />
            <UIArcSheet
              title="Export release bundle"
              description="Select artifacts to bundle for distribution."
              side="bottom"
              open={sheetOpen}
              onOpenChange={(next: boolean) => sheetOpen.set(next)}
              actions={
                <>
                  <UIArcButton
                    label="Close"
                    text="Close"
                    variant="secondary"
                    onClick={() => sheetOpen.set(false)}
                  />
                  <UIArcButton
                    label="Export"
                    text="Export"
                    variant="primary"
                    onClick={() => sheetOpen.set(false)}
                  />
                </>
              }
            >
              <UIArcCheckbox label="Include macOS universal binary" checked={sheetMac} />
              <UIArcCheckbox label="Include WebAssembly build" checked={sheetWasm} />
            </UIArcSheet>
          </>
        ) : component === "drawer" ? (
          <>
            <Row style={{ direction: "horizontal", gap: 10, align: "center", wrap: true }}>
              <UIArcButton
                label="Right drawer"
                text="Right drawer"
                variant="secondary"
                onClick={() => drawerRightOpen.set(true)}
              />
              <UIArcButton
                label="Left drawer"
                text="Left drawer"
                variant="secondary"
                onClick={() => drawerLeftOpen.set(true)}
              />
            </Row>
            <UIArcDrawer
              side="right"
              title="Right drawer"
              description="Slide-over panel with SurfaceRaised contrast."
              open={drawerRightOpen}
              onOpenChange={(next: boolean) => drawerRightOpen.set(next)}
              actions={
                <UIArcButton
                  label="Done"
                  text="Done"
                  variant="primary"
                  onClick={() => drawerRightOpen.set(false)}
                />
              }
            >
              <Text
                style={() => ({
                  fg: t().textMuted,
                  fontSize: 12,
                  lineHeight: 1.45,
                  noWrap: false,
                })}
              >
                Press Escape or click Done to close.
              </Text>
            </UIArcDrawer>
            <UIArcDrawer
              side="left"
              title="Left drawer"
              description="Slide-over panel with SurfaceRaised contrast."
              open={drawerLeftOpen}
              onOpenChange={(next: boolean) => drawerLeftOpen.set(next)}
              actions={
                <UIArcButton
                  label="Done"
                  text="Done"
                  variant="primary"
                  onClick={() => drawerLeftOpen.set(false)}
                />
              }
            >
              <Text
                style={() => ({
                  fg: t().textMuted,
                  fontSize: 12,
                  lineHeight: 1.45,
                  noWrap: false,
                })}
              >
                Press Escape or click Done to close.
              </Text>
            </UIArcDrawer>
          </>
        ) : component === "popover" ? (
          <UIArcPopover
            trigger={
              <UIArcButton
                label="Open Popover"
                text="Open Popover"
                variant="secondary"
                onClick={() => popoverOpen.set(!popoverOpen.get())}
              />
            }
            open={popoverOpen}
            onOpenChange={(next: boolean) => popoverOpen.set(next)}
            placement="bottom"
            align="start"
            offset={6}
            style={{ w: 260, gap: 10 }}
          >
            <Text style={{ fontSize: 14, fontWeight: 500, noWrap: true }}>Quick limits</Text>
            <UIArcSwitch label="Rate limiting" checked={popoverRate} />
            <UIArcButton
              label="Apply"
              text="Apply"
              size="small"
              onClick={() => popoverOpen.set(false)}
            />
          </UIArcPopover>
        ) : component === "popconfirm" ? (
          <UIArcPopconfirm
            trigger={
              <UIArcButton
                label="Revoke token"
                text="Revoke token"
                variant="danger"
                onClick={() => popconfirmOpen.set(!popconfirmOpen.get())}
              />
            }
            loading={popconfirmLoading}
            triggerLabel="Revoke token"
            open={popconfirmOpen}
            onOpenChange={(next: boolean) => popconfirmOpen.set(next)}
            title="Revoke token?"
            message="Active clients using this token will immediately lose access."
            confirmLabel="Revoke"
            destructive
            onConfirm={() => popconfirmOpen.set(false)}
            onCancel={() => popconfirmOpen.set(false)}
          />
        ) : component === "hover-card" ? (
          <UIArcPreviewCard
            triggerLabel="Hover for profile card"
            trigger={
              <UIArcButton
                label="Hover for profile card"
                text="Hover for profile card"
                variant="secondary"
                onClick={() => hoverOpen.set(!hoverOpen.get())}
              />
            }
            open={hoverOpen}
            onOpenChange={(next: boolean) => hoverOpen.set(next)}
          >
            <Column style={{ w: "fill", gap: 12, minW: 0 }}>
              <Row style={{ direction: "horizontal", gap: 10, align: "center", wrap: true, minW: 0 }}>
                <UIArcAvatar name="Nathaniel Cole" presence="online" size="md" />
                <Column style={{ gap: 2, minW: 0 }}>
                  <Text style={{ fontSize: 14, fontWeight: 500, noWrap: true }}>
                    Nathaniel Cole
                  </Text>
                  <Text
                    style={() => ({
                      fg: t().textMuted,
                      fontSize: 12,
                      lineHeight: 1.45,
                      noWrap: true,
                    })}
                  >
                    Staff UI Engineer · Platform
                  </Text>
                </Column>
              </Row>
              <Text
                style={() => ({
                  fg: t().textMuted,
                  fontSize: 12,
                  lineHeight: 1.45,
                  noWrap: false,
                })}
              >
                Maintains TreeTable, TitleBar, and Oklab design tokens.
              </Text>
            </Column>
          </UIArcPreviewCard>
        ) : component === "tooltip" ? (
          pick === "follow" ? (
            <UIArcTooltip
              trigger={
                <UIArcButton label="Follow pointer" text="Follow pointer" variant="ghost" />
              }
              text="Tracks cursor position"
              followsPointer
            />
          ) : (
            <UIArcTooltip
              trigger={
                <UIArcButton label="Hover me" text="Hover me" variant="secondary" />
              }
              text="Instant keyboard & pointer tooltip"
            />
          )
        ) : component === "menu" ? (
          <Row style={{ direction: "horizontal", gap: 12, align: "center", wrap: true, minW: 0 }}>
            <UIArcMenu
              label="Set status"
              items={[
                { label: "Draft", value: "Draft" },
                { label: "In review", value: "In review" },
                { label: "Published", value: "Published" },
              ]}
              onSelect={(value: string) => menuStatus.set(value)}
            />
            <Text role="status">{() => menuStatus.get()}</Text>
          </Row>
        ) : component === "menubar" ? (
          // Match the reference menubar fixture: the column shrinks to the
          // menubar row width (maxW 300) so the document title field takes
          // that same stretched width instead of filling the whole stage.
          <Column style={{ maxW: 300, gap: 12 }}>
            <UIArcMenubar
              label="Document"
              menus={() => [
                {
                  id: "edit",
                  label: "Edit",
                  items: [
                    { label: "Clear", value: "Clear" },
                    { label: "Restore title", value: "Restore title" },
                  ],
                },
                {
                  id: "format",
                  label: "Format",
                  items: [
                    { label: "Uppercase", value: "Uppercase" },
                    { label: "Lowercase", value: "Lowercase" },
                  ],
                },
              ]}
              onSelect={(_menu: any, value: string) => {
                if (value === "Clear") menubarTitle.set("");
                else if (value === "Restore title") menubarTitle.set("Field notes");
                else if (value === "Uppercase") menubarTitle.update((s: string) => s.toUpperCase());
                else if (value === "Lowercase") menubarTitle.update((s: string) => s.toLowerCase());
              }}
            />
            <UIArcInput label="Document title" placeholder="Untitled" value={menubarTitle} />
          </Column>
        ) : component === "dropdown-menu" ? (
          <UIArcDropdownMenu
            label="View options"
            items={() => [
              {
                label: "Show line numbers",
                value: "show-lines",
                checked: dropdownShowHidden.get(),
              },
              { label: "", value: "", separator: true },
              {
                label: "Compact",
                value: "Compact",
                radio: true,
                checked: dropdownDensity.get() === "Compact",
              },
              {
                label: "Regular",
                value: "Regular",
                radio: true,
                checked: dropdownDensity.get() === "Regular",
              },
              {
                label: "Relaxed",
                value: "Relaxed",
                radio: true,
                checked: dropdownDensity.get() === "Relaxed",
              },
              { label: "", value: "", separator: true },
              {
                label: "Export as",
                value: "export-as",
                submenu: [
                  { label: "PNG (2x Retina)", value: "png" },
                  { label: "SVG vector", value: "svg" },
                ],
              },
            ]}
            onSelect={(value: string) => {
              if (value === "show-lines") dropdownShowHidden.set(!dropdownShowHidden.get());
              else if (value === "Compact" || value === "Regular" || value === "Relaxed") {
                dropdownDensity.set(value);
              }
            }}
          />
        ) : component === "context-menu" ? (
          <UIArcContextMenu
            targetLabel={contextName}
            items={[
              { label: "Duplicate", value: "Duplicate" },
              { label: "Restore original", value: "Restore original" },
            ]}
            onSelect={(value: string) =>
              contextName.set(value === "Duplicate" ? "Brief copy.pdf" : "Brief.pdf")
            }
          />
        ) : component === "split-button" ? (
          <Row style={{ direction: "horizontal", gap: 10, align: "center", wrap: true, minW: 0 }}>
            <UIArcSplitButton
              primaryLabel="Deploy"
              menuLabel="More options"
              variant="primary"
              items={[
                { label: "Deploy to Staging", value: "Deploy to Staging" },
                { label: "Dry run", value: "Dry run" },
              ]}
              onPrimary={() => {}}
            />
            <UIArcSplitButton
              primaryLabel="Export"
              menuLabel="More options"
              variant="secondary"
              items={[
                { label: "Export JSON", value: "Export JSON" },
                { label: "Export Parquet", value: "Export Parquet" },
              ]}
              onPrimary={() => {}}
            />
          </Row>
        ) : component === "command-palette" ? (
          <>
            <Row style={{ direction: "horizontal", gap: 10, align: "center", wrap: true, minW: 0 }}>
              <UIArcButton
                label="Open local CommandPalette"
                text="Open local CommandPalette"
                variant="primary"
                leading={<UIArcIcon name="Terminal" size={15} />}
                onClick={() => commandOpen.set(true)}
              />
              <Text
                style={() => ({
                  fg: t().textMuted,
                  fontSize: 12,
                  lineHeight: 1.45,
                  noWrap: false,
                })}
              >
                Or press Cmd+K anywhere for Gallery's global palette.
              </Text>
            </Row>
            <UIArcCommandPalette
              label="Command palette"
              title="Command palette"
              inputLabel="Command palette"
              placeholder="Search workspace actions..."
              emptyText="No results"
              open={commandOpen}
              onOpenChange={(next: boolean) => commandOpen.set(next)}
              commands={[
                {
                  id: "deploy",
                  label: "Deploy release",
                  group: "Workspace",
                  keywords: ["ship", "publish"],
                },
                {
                  id: "invite",
                  label: "Invite teammate",
                  group: "Workspace",
                  keywords: ["member", "share"],
                },
                {
                  id: "theme",
                  label: "Toggle theme",
                  group: "Appearance",
                  keywords: ["dark", "light"],
                },
              ]}
              onSelect={() => {}}
            />
          </>
        ) : component === "card-and-surface" ? (
          <>
            <Show
              when={
                (pick === "" || pick === "default") ||
                pick === "card-only" ||
                pick === "no-description" ||
                pick === "no-footer" ||
                pick === "no-header" ||
                pick === "content-only" ||
                pick === "hover" ||
                pick === "pressed" ||
                pick === "focus-visible"
              }
            >
              <UIArcCard
                title={pick === "content-only" ? "" : "API credentials"}
                description={
                  pick === "content-only" || pick === "no-description"
                    ? ""
                    : "Rotate keys regularly and scope permissions per environment."
                }
                header={
                  pick === "content-only" || pick === "no-header"
                    ? undefined
                    : (
                      <>
                        {/* Mirror reference CardOptions.Heading.Trailing { ui.Spacer(); Badge() }. */}
                        <Box style={{ grow: 1 }} />
                        <UIArcBadge tone="success" dot>Active</UIArcBadge>
                      </>
                    )
                }
                footer={
                  pick === "content-only" || pick === "no-footer"
                    ? undefined
                    : (
                      <>
                        {/* Mirror reference CardOptions.Footer { ui.Spacer(); Button() }. */}
                        <Box style={{ grow: 1 }} />
                        <UIArcButton label="Rotate key" text="Rotate key" variant="secondary" size="small" />
                      </>
                    )
                }
              >
                {pick === "content-only" ? (
                  <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                    arc_live_98a7
                  </Text>
                ) : (
                  <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween", gap: 12 }}>
                    <Text style={() => ({ fg: t().textMuted, fontSize: 14 })}>Key prefix</Text>
                    <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                      arc_live_98a7
                    </Text>
                  </Row>
                )}
              </UIArcCard>
            </Show>
            <Show when={(pick === "" || pick === "default") || pick === "surfaces-only"}>
              <Row style={{ direction: "horizontal", gap: 10, align: "center", wrap: true }}>
                <UIArcSurface style={{ px: 18, py: 14, radius: 14 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 14 })}>Surface</Text>
                </UIArcSurface>
                <UIArcSurface variant="muted" style={{ px: 18, py: 14, radius: 14 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 14 })}>SurfaceMuted</Text>
                </UIArcSurface>
                <UIArcSurface variant="raised" style={{ px: 18, py: 14, radius: 14 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 14 })}>SurfaceRaised</Text>
                </UIArcSurface>
              </Row>
            </Show>
            <Show when={pick === "surface" || pick === "surface-muted" || pick === "surface-raised"}>
              <UIArcSurface variant={pick === "surface-muted" ? "muted" : pick === "surface-raised" ? "raised" : "surface"} style={{ px: 18, py: 14, radius: 14 }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 14 })}>
                  {pick === "surface-muted" ? "SurfaceMuted" : pick === "surface-raised" ? "SurfaceRaised" : "Surface"}
                </Text>
              </UIArcSurface>
            </Show>
          </>
        ) : component === "badge" ? (
          <>
            <Show when={(pick === "" || pick === "default") || pick === "preview-row" || pick === "small" || pick === "large"}>
              <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
                <UIArcBadge size={pick === "small" ? "small" : pick === "large" ? "large" : undefined} tone="neutral">Neutral</UIArcBadge>
                <UIArcBadge size={pick === "small" ? "small" : pick === "large" ? "large" : undefined} tone="info" pill>Info</UIArcBadge>
                <UIArcBadge size={pick === "small" ? "small" : pick === "large" ? "large" : undefined} tone="success" dot pill>Healthy</UIArcBadge>
                <UIArcBadge size={pick === "small" ? "small" : pick === "large" ? "large" : undefined} tone="warning" dot>Degraded</UIArcBadge>
                <UIArcBadge size={pick === "small" ? "small" : pick === "large" ? "large" : undefined} tone="danger" outline>Failed</UIArcBadge>
              </Row>
            </Show>
            <Show when={(pick === "" || pick === "default") || pick === "categorical"}>
              <Text style={() => ({ fg: t().textSecondary, fontSize: 14, lineHeight: 1.5, noWrap: false })}>
                Categorical Oklab tones
              </Text>
              <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
                {[
                  ["Teal", "teal"],
                  ["Sky", "sky"],
                  ["Orchid", "orchid"],
                  ["Violet", "violet"],
                  ["Rose", "rose"],
                  ["Amber", "amber"],
                  ["Green", "green"],
                ].map(([label, tone]) => (
                  <UIArcBadge key={label} tone={tone as any} pill>{label}</UIArcBadge>
                ))}
              </Row>
            </Show>
            <Show when={pick === "neutral"}><UIArcBadge tone="neutral">Neutral</UIArcBadge></Show>
            <Show when={pick === "info-pill"}><UIArcBadge tone="info" pill>Info</UIArcBadge></Show>
            <Show when={pick === "success-dot-pill"}><UIArcBadge tone="success" dot pill>Healthy</UIArcBadge></Show>
            <Show when={pick === "warning-dot"}><UIArcBadge tone="warning" dot>Degraded</UIArcBadge></Show>
            <Show when={pick === "danger-outline"}><UIArcBadge tone="danger" outline>Failed</UIArcBadge></Show>
          </>
        ) : component === "badge-anchor" ? (
          <Row style={{ direction: "horizontal", gap: 16, align: "center", wrap: true }}>
            <Show when={pick === "dot"}>
              <UIArcBadgeAnchor dot tone="success">
                <UIArcAvatar name="Olivia Chen" />
              </UIArcBadgeAnchor>
            </Show>
            <Show when={pick !== "dot"}>
              <UIArcBadgeAnchor
                count={pick === "label-custom" ? undefined : badgeAnchorCount}
                label={pick === "label-custom" ? "NEW" : undefined}
                tone={pick === "label-custom" ? "neutral" : "danger"}
                max={99}
                hideZero={pick === "count-zero-hidden"}
                placement={pick === "placement-top-left" ? "top-left" : pick === "placement-bottom-right" ? "bottom-right" : pick === "placement-bottom-left" ? "bottom-left" : "top-right"}
              >
                <UIArcButton
                  label="Inbox"
                  text="Inbox"
                  variant="secondary"
                  onClick={() => badgeAnchorCount.update((n: number) => n + 1)}
                />
              </UIArcBadgeAnchor>
            </Show>
            <Show when={pick !== "dot" && !pick.startsWith("placement") && pick !== "count-max" && pick !== "count-zero-hidden" && pick !== "label-custom"}>
              <UIArcBadgeAnchor dot tone="success">
                <UIArcAvatar name="Olivia Chen" />
              </UIArcBadgeAnchor>
            </Show>
          </Row>
        ) : component === "tag" ? (
          <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
            {pick === "static" ? (
              <UIArcTag>Static tag</UIArcTag>
            ) : pick === "violet-pill" ? (
              <UIArcTag tone="violet" pill>Beta</UIArcTag>
            ) : pick === "removable" ? (
              <UIArcTag pill onClose={() => tagItems.set(tagItems.get().filter((v) => v !== "Production"))}>Production</UIArcTag>
            ) : (
              <>
                <UIArcTag>Static tag</UIArcTag>
                <UIArcTag tone="violet" pill>Beta</UIArcTag>
                <For each={tagItems} key={(v: string) => v}>
                  {(label: string) => (
                    <UIArcTag pill onClose={() => tagItems.set(tagItems.get().filter((v) => v !== label))}>
                      {label}
                    </UIArcTag>
                  )}
                </For>
              </>
            )}
          </Row>
        ) : component === "avatar" ? (
          <Row style={{ direction: "horizontal", gap: 12, align: "center", wrap: true }}>
            {pick === "sm" ? (
              <UIArcAvatar name="Nathan" size="sm" />
            ) : pick === "md-online" ? (
              <UIArcAvatar name="Olivia Chen" size="md" presence="online" />
            ) : pick === "lg-offline" ? (
              <UIArcAvatar name="Marcus" size="lg" presence="offline" />
            ) : pick === "xl" ? (
              <UIArcAvatar name="Chloe Park" size="xl" />
            ) : pick === "group-default" || pick === "group-sm" || pick === "group-lg" || pick === "group-max2" || pick === "group-no-label" ? (
              <UIArcAvatarGroup
                items={ACCEPT_AVATAR_GROUP}
                size={pick === "group-sm" ? "sm" : pick === "group-lg" ? "lg" : "md"}
                max={pick === "group-max2" ? 2 : 3}
                label={pick === "group-no-label" ? undefined : "Maintainers"}
              />
            ) : pick === "sizes" ? (
              <>
                <UIArcAvatar name="Nathan" size="sm" />
                <UIArcAvatar name="Olivia Chen" size="md" presence="online" />
                <UIArcAvatar name="Marcus" size="lg" presence="offline" />
                <UIArcAvatar name="Chloe Park" size="xl" />
              </>
            ) : (
              <>
                <UIArcAvatar name="Nathan" size="sm" />
                <UIArcAvatar name="Olivia Chen" size="md" presence="online" />
                <UIArcAvatar name="Marcus" size="lg" presence="offline" />
                <UIArcAvatarGroup items={ACCEPT_AVATAR_GROUP} max={3} label="Maintainers" />
              </>
            )}
          </Row>
        ) : component === "kbd" ? (
          <Row style={{ direction: "horizontal", gap: 6, align: "center", wrap: true }}>
            {pick === "cmd-k" ? (
              <UIArcKbd>Ctrl+K</UIArcKbd>
            ) : pick === "cmd-shift-p" ? (
              <UIArcKbd>Ctrl+Shift+P</UIArcKbd>
            ) : pick === "esc" ? (
              <UIArcKbd>ESC</UIArcKbd>
            ) : pick === "subtle" ? (
              <UIArcKbd subtle>Ctrl+K</UIArcKbd>
            ) : pick === "long-text" ? (
              <UIArcKbd>Ctrl+Alt+Delete</UIArcKbd>
            ) : pick === "single-key" ? (
              <UIArcKbd>K</UIArcKbd>
            ) : pick === "subtle-esc" ? (
              <UIArcKbd subtle>ESC</UIArcKbd>
            ) : (
              <>
                <UIArcKbd>Ctrl+K</UIArcKbd>
                <UIArcKbd>Ctrl+Shift+P</UIArcKbd>
                <UIArcKbd>ESC</UIArcKbd>
                <UIArcKbd subtle>Ctrl+K</UIArcKbd>
              </>
            )}
          </Row>
        ) : component === "status-dot" ? (
          <Column style={{ w: "fill", gap: 10, align: "start" }}>
            {pick === "unlabeled" ? (
              <UIArcStatusDot tone="neutral" />
            ) : pick === "live-pulse" ? (
              <UIArcStatusDot tone="success" pulse label="Live" />
            ) : pick === "syncing-breathe" ? (
              <UIArcStatusDot tone="warning" breathe label="Syncing" />
            ) : pick === "offline" ? (
              <UIArcStatusDot tone="danger" label="Offline" />
            ) : pick === "info" ? (
              <UIArcStatusDot tone="info" label="Info" />
            ) : pick === "success" ? (
              <UIArcStatusDot tone="success" label="Success" />
            ) : pick === "warning" ? (
              <UIArcStatusDot tone="warning" label="Warning" />
            ) : pick === "danger" ? (
              <UIArcStatusDot tone="danger" label="Danger" />
            ) : pick === "large" ? (
              <UIArcStatusDot tone="success" pulse size={12} label="Live" />
            ) : pick === "small" ? (
              <UIArcStatusDot tone="warning" size={6} label="Syncing" />
            ) : (
              <>
                <UIArcStatusDot tone="success" pulse label="Live" />
                <UIArcStatusDot tone="warning" breathe label="Syncing" />
                <UIArcStatusDot tone="danger" label="Offline" />
              </>
            )}
          </Column>
        ) : component === "alert" ? (
          <>
            <Show when={(pick === "" || pick === "default")}>
              <UIArcAlert
                tone="success"
                title="Deployment completed"
                description="Version 0.5.0 is now serving 100% of production traffic."
              />
              <Show when={alertWarnOpen}>
                <UIArcAlert
                  tone="warning"
                  title="Certificate expires in 5 days"
                  description="Renew TLS credentials before Dec 20 to avoid downtime."
                  dismissible
                  onDismiss={() => alertWarnOpen.set(false)}
                />
              </Show>
            </Show>
            <Show when={pick === "info"}>
              <UIArcAlert
                tone="info"
                title="Backup paused"
                description="Waiting for a stable network connection before resuming."
              />
            </Show>
            <Show when={pick === "success"}>
              <UIArcAlert
                tone="success"
                title="Deployment completed"
                description="Version 0.5.0 is now serving 100% of production traffic."
              />
            </Show>
            <Show
              when={
                pick === "warning" ||
                pick === "hover-dismiss" ||
                pick === "pressed-dismiss" ||
                pick === "focus-visible-dismiss" ||
                pick === "dismissed" ||
                pick === "dismiss-motion"
              }
            >
              <Show when={alertWarnOpen}>
                <UIArcAlert
                  tone="warning"
                  title="Certificate expires in 5 days"
                  description="Renew TLS credentials before Dec 20 to avoid downtime."
                  dismissible
                  onDismiss={() => alertWarnOpen.set(false)}
                />
              </Show>
            </Show>
            <Show when={pick === "error"}>
              <UIArcAlert
                tone="danger"
                title="Deployment failed"
                description="No healthy instances responded within the rollout window."
              />
            </Show>
            <Show when={pick === "title-only"}>
              <UIArcAlert tone="warning" title="Backup paused" />
            </Show>
          </>
        ) : component === "callout" ? (
          <>
            <Show when={(pick === "" || pick === "default")}>
              <UIArcCallout
                tone="info"
                title="Neutral by default"
                description="All components honor Neutral tokens unless you pick an accent in Appearance."
              />
              <UIArcCallout
                tone="danger"
                title="Check your Go version"
                description="Requires Go 1.27.3+ and github.com/egoist/mygo@v1.0.0-beta.14."
              />
            </Show>
            <Show when={pick === "info"}>
              <UIArcCallout
                tone="info"
                title="Neutral by default"
                description="All components honor Neutral tokens unless you pick an accent in Appearance."
              />
            </Show>
            <Show when={pick === "success"}>
              <UIArcCallout
                tone="success"
                title="Changes synced"
                description="All devices now reflect the latest workspace state."
              />
            </Show>
            <Show when={pick === "warning"}>
              <UIArcCallout
                tone="warning"
                title="Check your connection"
                description="Changes are saved locally and will sync automatically."
              />
            </Show>
            <Show when={pick === "error"}>
              <UIArcCallout
                tone="danger"
                title="Check your Go version"
                description="Requires Go 1.27.3+ and github.com/egoist/mygo@v1.0.0-beta.14."
              />
            </Show>
            <Show when={pick === "title-only"}>
              <UIArcCallout tone="info" title="Neutral by default" />
            </Show>
            <Show
              when={
                pick === "dismissible" ||
                pick === "hover-dismiss" ||
                pick === "pressed-dismiss" ||
                pick === "focus-visible-dismiss" ||
                pick === "dismissed" ||
                pick === "dismiss-motion"
              }
            >
              <Show when={calloutOpen}>
                <UIArcCallout
                  tone="info"
                  title="Neutral by default"
                  description="All components honor Neutral tokens unless you pick an accent in Appearance."
                  onDismiss={() => calloutOpen.set(false)}
                />
              </Show>
            </Show>
          </>
        ) : component === "banner" ? (
          <>
            <Show when={(pick === "" || pick === "default")}>
              <UIArcBanner
                tone="info"
                inverted
                title="v0.5.0 is available with unified native TitleBar"
                action={<UIArcButton label="Release notes" text="Release notes" variant="secondary" size="small" />}
              />
              <Show when={bannerOpen}>
                <UIArcBanner
                  tone="warning"
                  title="Read-only preview mode"
                  dismissible
                  onDismiss={() => bannerOpen.set(false)}
                />
              </Show>
            </Show>
            <Show when={pick === "inverted" || pick === "action-hover" || pick === "action-pressed"}>
              <UIArcBanner
                tone="info"
                inverted
                title="v0.5.0 is available with unified native TitleBar"
                action={<UIArcButton label="Release notes" text="Release notes" variant="secondary" size="small" />}
              />
            </Show>
            <Show when={pick === "warning" || pick === "dismiss-hover" || pick === "dismiss-pressed" || pick === "dismissed" || pick === "dismiss-motion"}>
              <Show when={bannerOpen}>
                <UIArcBanner
                  tone="warning"
                  title="Read-only preview mode"
                  dismissible
                  onDismiss={() => bannerOpen.set(false)}
                />
              </Show>
            </Show>
            <Show when={pick === "info"}>
              <UIArcBanner tone="info" title="Scheduled maintenance Sunday 02:00 UTC" />
            </Show>
            <Show when={pick === "success"}>
              <UIArcBanner tone="success" title="Release published to production" />
            </Show>
            <Show when={pick === "error"}>
              <UIArcBanner tone="danger" title="Sign-in service unavailable" />
            </Show>
            <Show when={pick === "with-description"}>
              <UIArcBanner
                tone="info"
                inverted
                title="v0.5.0 is available with unified native TitleBar"
                description="Unified native TitleBar and refined feedback surfaces."
                action={<UIArcButton label="Release notes" text="Release notes" variant="secondary" size="small" />}
              />
            </Show>
          </>
        ) : component === "toast-stack" ? (
          <>
            <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
              <UIArcButton
                label="Show stack"
                text="Show stack"
                variant="primary"
                onClick={() => toastItems.set(ACCEPT_TOASTS.map((item) => ({ ...item })))}
              />
              <UIArcButton
                label="Show success toast"
                text="Show success toast"
                variant="secondary"
                onClick={() => {
                  const n = toastSuccess.get() + 1;
                  toastSuccess.set(n);
                  toastItems.set(
                    toastItems.get().concat([
                      { id: "deployment-success-" + n, title: "Deployment #" + n + " succeeded", type: "success" },
                    ])
                  );
                }}
              />
              <UIArcButton
                label="Toast with Undo"
                text="Toast with Undo"
                variant="secondary"
                onClick={() =>
                  toastItems.set(
                    toastItems.get().concat([
                      { id: "archived-branches", title: "Archived 3 branches", action: "Undo" },
                    ])
                  )
                }
              />
              <UIArcButton
                label="Error toast"
                text="Error toast"
                variant="danger"
                onClick={() =>
                  toastItems.set(
                    toastItems.get().concat([
                      { id: "connection-timeout", title: "Connection timed out", type: "error" },
                    ])
                  )
                }
              />
            </Row>
            <UIArcToastStack
              items={toastItems}
              position="bottom-right"
              style={{ position: "absolute", right: 16, bottom: 16, w: 378, maxW: 378 }}
            />
          </>
        ) : component === "separator" ? (
          <>
            <Show when={(pick === "" || pick === "default") || pick === "row-tight" || pick === "row-roomy" || pick === "thick"}>
              <Column style={{ w: "fill", maxW: 300, gap: pick === "row-tight" ? 4 : pick === "row-roomy" ? 20 : 12, align: "start" }}>
                {/* Reference refDispSeparatorStage rows use Justify(SpaceBetween) without Width(Fill), so these rows keep intrinsic width inside the fill/max-300 column. */}
                <Row style={{ direction: "horizontal", align: "center", justify: "spaceBetween" }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 14 })}>Subtotal</Text>
                  <Text style={() => ({ fg: t().foreground, fontSize: 14, fontFeatures: "tnum" })}>$24.00</Text>
                </Row>
                <Row style={{ direction: "horizontal", align: "center", justify: "spaceBetween" }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 14 })}>Delivery</Text>
                  <Text style={() => ({ fg: t().foreground, fontSize: 14, fontFeatures: "tnum" })}>$4.00</Text>
                </Row>
                <UIArcSeparator style={pick === "thick" ? { h: 2 } : undefined} />
                <Row style={{ direction: "horizontal", align: "center", justify: "spaceBetween" }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 14 })}>Total</Text>
                  <Text style={() => ({ fg: t().foreground, fontSize: 14, fontFeatures: "tnum" })}>$28.00</Text>
                </Row>
              </Column>
            </Show>
            <Show when={pick === "single"}>
              <UIArcSeparator />
            </Show>
            <Show when={pick === "short"}>
              <UIArcSeparator style={{ w: 180 }} />
            </Show>
            <Show when={pick === "width-240"}>
              <UIArcSeparator style={{ w: 240 }} />
            </Show>
            <Show when={pick === "vertical"}>
              <Row style={{ direction: "horizontal", align: "center", gap: 12, h: 60 }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 14 })}>Left</Text>
                <UIArcSeparator orientation="vertical" />
                <Text style={() => ({ fg: t().foreground, fontSize: 14 })}>Right</Text>
              </Row>
            </Show>
          </>
        ) : component === "progress-and-meter" ? (
          <>
            <UIArcProgressWith value={progressValue} label="Asset upload" showValue style={{ w: "fill" }} />
            <UIArcSlider label="Adjust progress" value={progressValue} min={0} max={1} step={0.05} style={{ w: 260 }} />
            <UIArcMeter
              label="Disk quota"
              value={meterValue}
              min={0}
              max={100}
              unit="GB"
              warnAt={75}
              dangerAt={90}
              style={{ w: 280 }}
            />
            <Show when={pick === "meter-motion"}>
              <UIArcButton label="Raise quota" text="Raise quota" variant="secondary" size="small" onClick={() => meterValue.set(92)} />
            </Show>
          </>
        ) : component === "progress-circle-and-spinner" ? (
          <Row style={{ direction: "horizontal", gap: 20, align: "center", wrap: true }}>
            {(pick === "" || pick === "default") || pick === "circles-only" ? (
              <>
                <UIArcProgressCircle value={buildPct} label="Build progress" size={56} stroke={5} showValue tone="success" />
                <UIArcProgressCircle value={memPct} label="Memory" size={56} stroke={5} showValue tone="sky" />
              </>
            ) : null}
            {(pick === "" || pick === "default") || pick === "spinners-only" ? (
              <>
                <UIArcSpinner size="small" label="Small spinner" />
                <UIArcSpinner size="medium" label="Medium spinner" />
                <UIArcSpinner size="large" label="Large spinner" />
              </>
            ) : null}
            {pick === "circle-zero" || pick === "circle-half" || pick === "circle-complete" || pick === "circle-tone-neutral" || pick === "circle-tone-sky" || pick === "circle-motion" ? (
              <>
                <UIArcProgressCircle
                  value={buildPct}
                  label="Build progress"
                  size={56}
                  stroke={5}
                  showValue
                  tone={pick === "circle-tone-neutral" ? "neutral" : pick === "circle-tone-sky" ? "sky" : "success"}
                />
                <Show when={pick === "circle-motion"}>
                  <UIArcButton label="Advance build" text="Advance build" variant="secondary" size="small" onClick={() => buildPct.set(0.85)} />
                </Show>
              </>
            ) : null}
            {pick === "circle-default-size" ? (
              <UIArcProgressCircle value={0.75} label="Syncing" showValue />
            ) : null}
            {pick === "spinner-small" ? (
              <UIArcSpinner size="small" label="Small spinner" />
            ) : pick === "spinner-medium" ? (
              <UIArcSpinner size="medium" label="Medium spinner" />
            ) : pick === "spinner-large" ? (
              <UIArcSpinner size="large" label="Large spinner" />
            ) : null}
          </Row>
        ) : component === "skeleton-and-loading" ? (
          <>
            <UIArcSwitch label="Toggle LoadingOverlay" checked={loadingBusy} onChange={(next: boolean) => loadingBusy.set(next)} />
            <UIArcLoadingOverlay
              loading={loadingBusy}
              label="Syncing records"
              showLabel={pick !== "loading-no-label"}
            >
              <UIArcCard title="Profile summary">
                {pick === "skeleton-circle" ? (
                  <UIArcSkeleton width={42} height={42} radius={999} />
                ) : pick === "skeleton-lines" ? (
                  <Column style={{ gap: 8, align: "start" }}>
                    <UIArcSkeleton width={180} height={14} />
                    <UIArcSkeleton width={260} height={12} />
                    <UIArcSkeleton width={220} height={12} />
                  </Column>
                ) : (
                  <Row style={{ direction: "horizontal", gap: 12, align: "center" }}>
                    <UIArcSkeleton width={42} height={42} radius={999} />
                    <Column style={{ grow: 1, gap: 8, align: "start" }}>
                      <UIArcSkeleton width={180} height={14} />
                      <UIArcSkeleton width={260} height={12} />
                    </Column>
                  </Row>
                )}
              </UIArcCard>
            </UIArcLoadingOverlay>
          </>
        ) : component === "empty-state-and-result" ? (
          <>
            <Show when={(pick === "" || pick === "default") || pick === "empty-only" || pick === "empty-no-action" || pick === "hover-clear" || pick === "pressed-clear" || pick === "focus-clear"}>
              <UIArcEmptyState
                title="No matching services"
                description="Clear active filters or create a new deployment target."
                action={
                  pick === "empty-no-action"
                    ? undefined
                    : <UIArcButton label="Clear filters" text="Clear filters" variant="secondary" size="small" />
                }
              />
            </Show>
            <Show
              when={
                (pick === "" || pick === "default") ||
                pick === "result-success" ||
                pick === "result-info" ||
                pick === "result-warning" ||
                pick === "result-error" ||
                pick === "result-no-actions" ||
                pick === "result-no-desc" ||
                pick === "hover-open" ||
                pick === "pressed-open" ||
                pick === "focus-open"
              }
            >
              <UIArcResult
                status={pick === "result-info" ? "info" : pick === "result-warning" ? "warning" : pick === "result-error" ? "error" : "success"}
                title="Workspace ready"
                description={pick === "result-no-desc" ? "" : "All 4 health checks passed and routing is live."}
                actions={
                  pick === "result-no-actions"
                    ? undefined
                    : <UIArcButton label="Open dashboard" text="Open dashboard" size="small" />
                }
              />
            </Show>
          </>
        ) : component === "code-block-and-snippet" ? (
          <>
            <Show when={(pick === "" || pick === "default") || pick === "snippet-only" || pick === "snippet-hover" || pick === "snippet-pressed" || pick === "snippet-focus-visible" || pick === "snippet-copied"}>
              <UIArcSnippet command="go run ./cmd/gallery" prefix="$" notifyToast />
            </Show>
            <Show
              when={
                (pick === "" || pick === "default") ||
                pick === "code-only" ||
                pick === "code-hover" ||
                pick === "code-pressed" ||
                pick === "code-focus" ||
                pick === "code-copied" ||
                pick === "code-lines-off" ||
                pick === "collapsed"
              }
            >
              <UIArcCodeBlock
                code={MAIN_GO}
                filename="main.go"
                language="go"
                lineNumbers
                lineNumbersToggle
                highlightLines={[11]}
                maxLines={pick === "collapsed" ? 8 : undefined}
                notifyToast
              />
            </Show>
          </>
        ) : component === "timeline" ? (
          <UIArcTimeline
            label="Release activity"
            items={
              (pick === "" || pick === "default") || pick === "complete"
                ? ACCEPT_TIMELINE_ITEMS
                : pick === "single"
                ? [{ id: "1", actor: "Production", title: "rollout reached 100% of edge regions", time: "14:30", tone: "success" }]
                : pick === "content"
                ? [ACCEPT_TIMELINE_ITEMS[0]]
                : pick === "tone-danger"
                ? [{ id: "d", actor: "Security scan", title: "blocked unsigned release", time: "13:52", tone: "danger" }]
                : [
                    // Reference harness starts the expandable sample expanded only
                    // for expandable-expanded (the click then collapses it);
                    // keyboard-enter starts collapsed so Enter expands it.
                    {
                      ...ACCEPT_EXPANDABLE_ITEM[0],
                      defaultExpanded: pick === "expandable-expanded",
                    },
                  ]
            }
            {...({
              pending:
                (pick === "" || pick === "default"),
            } as any)}
          />
        ) : component === "decimal-input" ? (
          <>
            <UIArcDecimalInput
              label="Accept decimal input"
              value={text}
              min="0.00"
              max="100.00"
              step="1.00"
              prefix="$"
              disabled={disabled}
              invalid={invalid}
              style={{ w: 260 }}
            />
            <Text>{() => "amount: " + text.get()}</Text>
          </>
        ) : null}
      </Column>
    </ThemeScope>
  );
}
