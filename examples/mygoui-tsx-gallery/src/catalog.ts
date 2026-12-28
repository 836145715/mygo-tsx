// Catalog of mygoui v0.6.0 Gallery navigation datasets, mirrored from
// internal/gallery/{headless.go,registry.go,blocks.go,screens.go}:
//   Headless   -> 13 groups / 86 examples
//   UIArc      -> Components section, 12 groups / 121 components
//   Blocks     -> 5 groups / 22 blocks
//   Screens    -> 7 groups / 12 screens
//   Icons      -> dynamic icon browser (placeholder group in this slice)
// Controls (Headless) and 8 easy UIArc component pages are implemented; the
// rest are placeholders for later slices while keeping navigation complete.

export type SectionId = "headless" | "uiarc" | "blocks" | "screens" | "icons";

export interface PageEntry {
  id: string;
  title: string;
  implemented: boolean;
}

export interface GroupEntry {
  id: string;
  title: string;
  open: boolean;
  implemented: boolean;
  pages: PageEntry[];
}

export interface SectionDef {
  id: SectionId;
  label: string;
  directoryLabel: string;
  filterPlaceholder: string;
  groups: GroupEntry[];
}

function p(id: string, title: string, implemented = false): PageEntry {
  return { id, title, implemented };
}

function g(id: string, title: string, open: boolean, pages: PageEntry[]): GroupEntry {
  return { id, title, open, implemented: pages.length > 0 && pages.every((page) => page.implemented), pages };
}

const HEADLESS_GROUPS: GroupEntry[] = [
  g("controls", "Controls", true, [
    p("button", "Button", true),
    p("checkbox", "Checkbox", true),
    p("checkbox-group", "Checkbox Group", true),
    p("switch", "Switch", true),
    p("toggle", "Toggle", true),
    p("toggle-group", "Toggle Group", true),
    p("radio-group", "Radio Group", true),
    p("slider", "Slider", true),
    p("toolbar", "Toolbar", true),
  ]),
  g("inputs", "Inputs & Forms", true, [
    p("input", "Input", false),
    p("field", "Field", false),
    p("fieldset", "Fieldset", false),
    p("form", "Form", false),
    p("number-field", "Number Field", false),
    p("otp-field", "OTP Field", false),
    p("password-field", "Password Field", false),
  ]),
  g("pickers", "Pickers", true, [
    p("select", "Select", false),
    p("listbox", "Listbox", false),
    p("combobox", "Combobox", false),
    p("autocomplete", "Autocomplete", false),
  ]),
  g("disclosure", "Disclosure & Navigation", true, [
    p("accordion", "Accordion", false),
    p("collapsible", "Collapsible", false),
    p("tabs", "Tabs", false),
    p("navigation-menu", "Navigation Menu", false),
  ]),
  g("overlays", "Overlays & Menus", true, [
    p("dialog", "Dialog", false),
    p("alert-dialog", "Alert Dialog", false),
    p("drawer", "Drawer", false),
    p("popover", "Popover", false),
    p("preview-card", "Preview Card", false),
    p("tooltip", "Tooltip", false),
    p("toast", "Toast", false),
    p("menu", "Menu", false),
    p("context-menu", "Context Menu", false),
    p("menubar", "Menubar", false),
  ]),
  g("display", "Display", true, [
    p("avatar", "Avatar", false),
    p("meter", "Meter", false),
    p("progress", "Progress", false),
    p("scroll-area", "Scroll Area", false),
    p("separator", "Separator", false),
  ]),
  g("workspace", "Workspace", false, [
    p("workspace", "Workspace", false),
    p("split-pane", "Split Pane", false),
    p("resizable-group", "Resizable Group", false),
    p("sidebar", "Sidebar", false),
    p("inspector", "Inspector", false),
    p("navigation-split-view", "Navigation Split View", false),
    p("title-bar", "Title Bar", false),
    p("navigation-stack", "Navigation Stack", false),
    p("document-tabs", "Document Tabs", false),
    p("breadcrumb", "Breadcrumb", false),
  ]),
  g("collections", "Collections", false, [
    p("virtual-list", "Virtual List", false),
    p("virtual-grid", "Virtual Grid", false),
    p("tree-view", "Tree View", false),
    p("box-select", "Box Select", false),
    p("reorderable-list", "Reorderable List", false),
    p("data-grid", "Data Grid", false),
  ]),
  g("commands", "Commands & Search", false, [
    p("command-palette", "Command Palette", false),
    p("command-menu", "Command Menu", false),
    p("command-scope", "Command Scope", false),
    p("keyboard-hint", "Keyboard Hint", false),
    p("shortcut-recorder", "Shortcut Recorder", false),
    p("context-actions", "Context Actions", false),
    p("undo-redo", "Undo and Redo", false),
    p("search-tokens", "Search Tokens", false),
    p("find-bar", "Find Bar", false),
  ]),
  g("gestures", "Gestures & Drop", false, [
    p("swipe-actions", "Swipe Actions", false),
    p("long-press", "Long Press", false),
    p("pull-to-refresh", "Pull to Refresh", false),
    p("pan-zoom", "Pan and Zoom", false),
    p("drop-zone", "Drop Zone", false),
  ]),
  g("editing", "Editing & Pickers", false, [
    p("calendar", "Calendar", false),
    p("range-calendar", "Range calendar", false),
    p("date-picker", "Date picker", false),
    p("date-range-picker", "Date range picker", false),
    p("time-picker", "Time picker", false),
    p("color-picker", "Color picker", false),
    p("color-well", "Color well", false),
    p("scrub-input", "Scrub input", false),
    p("input-group", "Input group", false),
    p("inline-edit", "Inline edit", false),
  ]),
  g("panels", "Panels & Activity", false, [
    p("bottom-sheet", "Bottom Sheet", false),
    p("action-sheet", "Action Sheet", false),
    p("floating-panel", "Floating Panel", false),
    p("quick-preview", "Quick Preview", false),
    p("task-center", "Task Center", false),
  ]),
  g("motion", "Motion", false, [
    p("motion-group", "Motion Group", false),
    p("text-morph", "Text Morph", false),
  ]),
];

const UIARC_GROUPS: GroupEntry[] = [
  g("controls", "Controls", true, [
    p("button", "Button", true),
    p("copy-button", "Copy button", false),
    p("checkbox", "Checkbox", true),
    p("checkbox-group", "Checkbox group", true),
    p("switch", "Switch", true),
    p("radio-group", "Radio group", true),
    p("radio-cards", "Radio cards", false),
    p("segmented-control", "Segmented control", false),
    p("toggle", "Toggle", true),
    p("toggle-group", "Toggle group", true),
    p("chip-group", "Chip group", false),
    p("tabs", "Tabs", false),
    p("link", "Link", false),
    p("button-group", "Button group", false),
    p("action-button", "Action button", false),
    p("confirm-morph", "Confirm morph", false),
  ]),
  g("inputs", "Inputs & Form", true, [
    p("text-input", "Text input", false),
    p("search-input", "Search input", false),
    p("password-input", "Password input", false),
    p("text-area", "Text area", false),
    p("number-input", "Number input", false),
    p("decimal-input", "Decimal input", false),
    p("scrub-input", "Scrub input", false),
    p("slider", "Slider & Range", true),
    p("rating", "Rating", false),
    p("form-and-field", "Form & Field", false),
    p("bound-form", "Bound form", false),
    p("file-dropzone", "File dropzone", false),
    p("inline-edit", "Inline edit", false),
    p("otp-input", "OTP input", false),
    p("shortcut-recorder", "Shortcut recorder", false),
    p("file-upload", "File upload", false),
  ]),
  g("pickers", "Pickers", true, [
    p("select", "Select", false),
    p("multi-select", "Multi-select", false),
    p("listbox", "Listbox", false),
    p("combobox", "Combobox", false),
    p("autocomplete", "Autocomplete", false),
    p("tag-input", "Tag input", false),
  ]),
  g("dates-color", "Dates & Color", false, [
    p("calendar", "Calendar", false),
    p("range-calendar", "Range calendar", false),
    p("date-picker", "Date picker", false),
    p("date-range-picker", "Date range picker", false),
    p("time-picker", "Time picker", false),
    p("color-picker", "Color picker", false),
    p("color-well", "Color well", false),
  ]),
  g("tables-lists", "Tables & Lists", true, [
    p("tree-table", "Tree table", false),
    p("data-table", "Data table", false),
    p("virtual-list", "Virtual list", false),
    p("tree-view", "Tree view", false),
    p("reorderable-list", "Reorderable list", false),
    p("filter-toolbar", "Filter toolbar", false),
    p("filterable-collection", "Filterable collection", false),
  ]),
  g("overlays-menus", "Overlays & Menus", false, [
    p("dialog", "Dialog", false),
    p("alert-dialog", "Alert dialog", false),
    p("sheet", "Sheet", false),
    p("drawer", "Drawer", false),
    p("popover", "Popover", false),
    p("popconfirm", "Popconfirm", false),
    p("hover-card", "Hover card", false),
    p("tooltip", "Tooltip", false),
    p("menu", "Menu", false),
    p("menubar", "Menubar", false),
    p("dropdown-menu", "Dropdown menu", false),
    p("context-menu", "Context menu", false),
    p("split-button", "Split button", false),
    p("command-palette", "Command palette", false),
  ]),
  g("display-feedback", "Display & Feedback", false, [
    p("card-and-surface", "Card & Surface", false),
    p("badge", "Badge", false),
    p("badge-anchor", "Badge anchor", false),
    p("tag", "Tag", false),
    p("avatar", "Avatar & Group", false),
    p("kbd", "Kbd", false),
    p("status-dot", "Status dot", false),
    p("alert", "Alert", false),
    p("callout", "Callout", false),
    p("banner", "Banner", false),
    p("toast-stack", "Toast stack", false),
    p("separator", "Separator", false),
    p("progress-and-meter", "Progress & Meter", false),
    p("progress-circle-and-spinner", "Progress circle & Spinner", false),
    p("skeleton-and-loading", "Skeleton & LoadingOverlay", false),
    p("empty-state-and-result", "Empty state & Result", false),
    p("code-block-and-snippet", "Code block & Snippet", false),
    p("timeline", "Timeline", false),
  ]),
  g("navigation", "Navigation", false, [
    p("breadcrumb", "Breadcrumb", false),
    p("pagination", "Pagination", false),
    p("navigation-menu", "Navigation menu", false),
    p("accordion", "Accordion", false),
    p("collapsible", "Collapsible", false),
    p("steps", "Steps", false),
    p("document-tabs", "Document tabs", false),
  ]),
  g("developer", "Developer", true, [
    p("json-viewer", "JSON viewer", false),
    p("markdown-view", "Markdown view", false),
    p("diff-viewer", "Diff viewer", false),
    p("log-viewer", "Log viewer", false),
  ]),
  g("social-media", "Motion & Media", true, [
    p("chat-thread", "Chat thread", false),
    p("comment-thread", "Comment thread", false),
    p("notification-center", "Notification center", false),
    p("carousel", "Carousel", false),
    p("image-compare", "Image compare", false),
    p("expandable-card", "Expandable card", false),
    p("animated-counter", "Animated counter", false),
    p("text-shimmer", "Text shimmer", false),
    p("text-reveal", "Text reveal", false),
    p("text-morph", "Text morph", false),
    p("slot-text", "Slot text", false),
  ]),
  g("charts", "Charts", true, [
    p("line-chart", "Line chart", false),
    p("bar-chart", "Bar chart", false),
    p("donut-chart", "Donut chart", false),
    p("sparkline", "Sparkline", false),
    p("gauge", "Gauge", false),
    p("activity-heatmap", "Activity heatmap", false),
  ]),
  g("desktop-shell", "Desktop & Shell", false, [
    p("title-bar", "Title bar & Window", false),
    p("scaffold", "Scaffold", false),
    p("sidebar", "Sidebar", false),
    p("split-pane", "Split pane", false),
    p("scroll-area", "Scroll area", false),
    p("toolbar-and-status-bar", "Toolbar & Status bar", false),
    p("flyout", "Flyout", false),
    p("theme-and-utilities", "Theme & Utilities", false),
    p("blocks-and-chrome", "Blocks & Chrome", false),
  ]),
];

const BLOCK_GROUPS: GroupEntry[] = [
  g("block-analytics", "Analytics", true, [
    p("kpi-drilldown", "KPI drilldown", false),
    p("uptime-status", "Uptime status", false),
    p("metric-explorer", "Metric explorer", false),
    p("account-health", "Account health", false),
    p("cohort-retention", "Cohort retention", false),
    p("usage-forecast", "Usage forecast", false),
  ]),
  g("block-commerce", "Commerce & Finance", true, [
    p("plan-billing", "Plan & billing", false),
    p("revenue-waterfall", "Revenue waterfall", false),
    p("pricing-calculator", "Pricing calculator", false),
  ]),
  g("block-workspace", "Workspace & Team", false, [
    p("team-access", "Team & access", false),
    p("workspace-settings", "Workspace settings", false),
    p("auth-onboarding", "Auth & onboarding", false),
    p("notification-matrix", "Notification matrix", false),
    p("release-readiness", "Release readiness", false),
  ]),
  g("block-ai-dev", "AI & Developer", false, [
    p("ai-copilot-panel", "AI Copilot panel", false),
    p("deployments-logs", "Deployments & logs", false),
    p("api-keys-webhooks", "API keys & webhooks", false),
    p("prompt-studio", "Prompt studio", false),
    p("env-secrets-manager", "Environment variables", false),
    p("code-review-panel", "Code review", false),
  ]),
  g("block-desktop", "Desktop Chrome", false, [
    p("desktop-shell-inspector", "Desktop shell & inspector", false),
    p("command-notifications", "Command & notifications", false),
  ]),
];

const SCREEN_GROUPS: GroupEntry[] = [
  g("screen-dashboards", "Dashboards", true, [
    p("metrics-dashboard", "Metrics dashboard", false),
    p("market-terminal", "Market terminal", false),
  ]),
  g("screen-projects", "Projects", true, [
    p("kanban-board", "Kanban board", false),
    p("project-overview", "Project overview", false),
    p("gantt-timeline", "Gantt timeline", false),
  ]),
  g("screen-calendars", "Calendars", true, [
    p("week-calendar", "Week calendar", false),
  ]),
  g("screen-inbox-support", "Inbox & Support", true, [
    p("inbox-triage", "Inbox triage", false),
    p("help-center", "Help center", false),
  ]),
  g("screen-people", "People & Operations", true, [
    p("team-directory", "Team directory", false),
  ]),
  g("screen-workspace", "Workspace & AI", true, [
    p("ai-workbench", "AI Workbench", false),
    p("desktop-settings", "Desktop Settings App", false),
  ]),
  g("screen-commerce", "Commerce", true, [
    p("invoice-studio", "Invoice studio", false),
  ]),
];

const ICON_GROUPS: GroupEntry[] = [
  g("icons", "Icons", true, [
    p("browse-icons", "Browse Icons", false),
  ]),
];

export const GROUPS = HEADLESS_GROUPS;
export const TOTAL_HEADLESS = HEADLESS_GROUPS.reduce((n, grp) => n + grp.pages.length, 0);
export const TOTAL_UIARC = UIARC_GROUPS.reduce((n, grp) => n + grp.pages.length, 0);
export const TOTAL_BLOCKS = BLOCK_GROUPS.reduce((n, grp) => n + grp.pages.length, 0);
export const TOTAL_SCREENS = SCREEN_GROUPS.reduce((n, grp) => n + grp.pages.length, 0);

export const SECTIONS: SectionDef[] = [
  {
    id: "headless",
    label: "Headless",
    directoryLabel: "Headless directory",
    filterPlaceholder: "Filter Headless",
    groups: HEADLESS_GROUPS,
  },
  {
    id: "uiarc",
    label: "UIArc",
    directoryLabel: "UIArc directory",
    filterPlaceholder: "Filter components",
    groups: UIARC_GROUPS,
  },
  {
    id: "blocks",
    label: "Blocks",
    directoryLabel: "Blocks directory",
    filterPlaceholder: "Filter blocks",
    groups: BLOCK_GROUPS,
  },
  {
    id: "screens",
    label: "Screens",
    directoryLabel: "Screens directory",
    filterPlaceholder: "Filter screens",
    groups: SCREEN_GROUPS,
  },
  {
    id: "icons",
    label: "Icons",
    directoryLabel: "Icons browser",
    filterPlaceholder: "Filter icons",
    groups: ICON_GROUPS,
  },
];

export function findSection(id: string): SectionDef | undefined {
  return SECTIONS.find((section) => section.id === id);
}

export function firstPage(sectionId: SectionId): { group: string; page: string } {
  const section = findSection(sectionId) || SECTIONS[0];
  const group = section.groups.find((entry) => entry.pages.length > 0);
  if (!group) return { group: "controls", page: "button" };
  return { group: group.id, page: group.pages[0].id };
}

export function findPage(
  sectionId: string,
  groupId: string,
  pageId: string
): { section: SectionDef; group: GroupEntry; page: PageEntry } | null {
  const section = findSection(sectionId);
  if (!section) return null;
  const group = section.groups.find((grp) => grp.id === groupId);
  if (!group) return null;
  const page = group.pages.find((pg) => pg.id === pageId);
  if (!page) return null;
  return { section, group, page };
}

export const FOUNDATIONS_PAGE = "foundations";
// UIArc component page ids that reuse an implemented interactive Controls preview.
export const UIARC_IMPLEMENTED_PAGES = [
  "button",
  "checkbox",
  "checkbox-group",
  "switch",
  "toggle",
  "toggle-group",
  "radio-group",
  "slider",
];
