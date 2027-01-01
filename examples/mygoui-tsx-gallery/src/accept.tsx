import { Column, Row, Text, signal } from "@mygo-tsx/core";
import type { ActionPhase } from "mygoui-tsx";
import {
  ThemeProvider,
  UIArcActionButton,
  UIArcAlertDialog,
  UIArcAutocomplete,
  UIArcAvatar,
  UIArcButton,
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
    <ThemeProvider appearance={app}>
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
    </ThemeProvider>
  );
}
