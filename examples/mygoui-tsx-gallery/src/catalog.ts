// Catalog of mygoui v0.6.0 Gallery navigation datasets, mirrored from
// internal/gallery/{headless.go,registry.go,blocks.go,screens.go}:
//   Headless   -> 13 groups / 86 examples
//   UIArc      -> Components section, 12 groups / 121 components
//   Blocks     -> 5 groups / 22 blocks
//   Screens    -> 7 groups / 12 screens
//   Icons      -> dynamic icon browser (placeholder group in this slice)
// Controls (Headless 9), Inputs & Forms/Pickers/Disclosure/Overlays/Display
// (30 new pairs) and the mapped UIArc pages are implemented; the remaining
// entries are placeholders for later slices while keeping navigation complete.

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
    p("input", "Input", true),
    p("field", "Field", true),
    p("fieldset", "Fieldset", true),
    p("form", "Form", true),
    p("number-field", "Number Field", true),
    p("otp-field", "OTP Field", true),
    p("password-field", "Password Field", true),
  ]),
  g("pickers", "Pickers", true, [
    p("select", "Select", true),
    p("listbox", "Listbox", true),
    p("combobox", "Combobox", true),
    p("autocomplete", "Autocomplete", true),
  ]),
  g("disclosure", "Disclosure & Navigation", true, [
    p("accordion", "Accordion", true),
    p("collapsible", "Collapsible", true),
    p("tabs", "Tabs", true),
    p("navigation-menu", "Navigation Menu", true),
  ]),
  g("overlays", "Overlays & Menus", true, [
    p("dialog", "Dialog", true),
    p("alert-dialog", "Alert Dialog", true),
    p("drawer", "Drawer", true),
    p("popover", "Popover", true),
    p("preview-card", "Preview Card", true),
    p("tooltip", "Tooltip", true),
    p("toast", "Toast", true),
    p("menu", "Menu", true),
    p("context-menu", "Context Menu", true),
    p("menubar", "Menubar", true),
  ]),
  g("display", "Display", true, [
    p("avatar", "Avatar", true),
    p("meter", "Meter", true),
    p("progress", "Progress", true),
    p("scroll-area", "Scroll Area", true),
    p("separator", "Separator", true),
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
    p("calendar", "Calendar", true),
    p("range-calendar", "Range calendar", true),
    p("date-picker", "Date picker", true),
    p("date-range-picker", "Date range picker", true),
    p("time-picker", "Time picker", true),
    p("color-picker", "Color picker", true),
    p("color-well", "Color well", true),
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
    p("tabs", "Tabs", true),
    p("link", "Link", false),
    p("button-group", "Button group", false),
    p("action-button", "Action button", false),
    p("confirm-morph", "Confirm morph", false),
  ]),
  g("inputs", "Inputs & Form", true, [
    p("text-input", "Text input", true),
    p("search-input", "Search input", false),
    p("password-input", "Password input", true),
    p("text-area", "Text area", false),
    p("number-input", "Number input", true),
    p("decimal-input", "Decimal input", false),
    p("scrub-input", "Scrub input", false),
    p("slider", "Slider & Range", true),
    p("rating", "Rating", false),
    p("form-and-field", "Form & Field", true),
    p("bound-form", "Bound form", true),
    p("file-dropzone", "File dropzone", false),
    p("inline-edit", "Inline edit", false),
    p("otp-input", "OTP input", true),
    p("shortcut-recorder", "Shortcut recorder", false),
    p("file-upload", "File upload", false),
  ]),
  g("pickers", "Pickers", true, [
    p("select", "Select", true),
    p("multi-select", "Multi-select", false),
    p("listbox", "Listbox", true),
    p("combobox", "Combobox", true),
    p("autocomplete", "Autocomplete", true),
    p("tag-input", "Tag input", false),
  ]),
  g("dates-color", "Dates & Color", false, [
    p("calendar", "Calendar", true),
    p("range-calendar", "Range calendar", true),
    p("date-picker", "Date picker", true),
    p("date-range-picker", "Date range picker", true),
    p("time-picker", "Time picker", true),
    p("color-picker", "Color picker", true),
    p("color-well", "Color well", true),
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
    p("dialog", "Dialog", true),
    p("alert-dialog", "Alert dialog", true),
    p("sheet", "Sheet", false),
    p("drawer", "Drawer", true),
    p("popover", "Popover", true),
    p("popconfirm", "Popconfirm", false),
    p("hover-card", "Hover card", true),
    p("tooltip", "Tooltip", true),
    p("menu", "Menu", true),
    p("menubar", "Menubar", true),
    p("dropdown-menu", "Dropdown menu", false),
    p("context-menu", "Context menu", true),
    p("split-button", "Split button", false),
    p("command-palette", "Command palette", false),
  ]),
  g("display-feedback", "Display & Feedback", false, [
    p("card-and-surface", "Card & Surface", false),
    p("badge", "Badge", false),
    p("badge-anchor", "Badge anchor", false),
    p("tag", "Tag", false),
    p("avatar", "Avatar & Group", true),
    p("kbd", "Kbd", false),
    p("status-dot", "Status dot", false),
    p("alert", "Alert", false),
    p("callout", "Callout", false),
    p("banner", "Banner", false),
    p("toast-stack", "Toast stack", false),
    p("separator", "Separator", true),
    p("progress-and-meter", "Progress & Meter", true),
    p("progress-circle-and-spinner", "Progress circle & Spinner", false),
    p("skeleton-and-loading", "Skeleton & LoadingOverlay", false),
    p("empty-state-and-result", "Empty state & Result", false),
    p("code-block-and-snippet", "Code block & Snippet", false),
    p("timeline", "Timeline", false),
  ]),
  g("navigation", "Navigation", false, [
    p("breadcrumb", "Breadcrumb", false),
    p("pagination", "Pagination", false),
    p("navigation-menu", "Navigation menu", true),
    p("accordion", "Accordion", true),
    p("collapsible", "Collapsible", true),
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
    p("scroll-area", "Scroll area", true),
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

// UIArc tab page ids mapped to their shared Headless/UIArc gallery page module.
export const UIARC_MODULE_MAP: Record<string, string> = {
  "tabs": "tabs",
  "text-input": "input",
  "password-input": "password-field",
  "number-input": "number-field",
  "otp-input": "otp-field",
  "form-and-field": "field",
  "bound-form": "form",
  "select": "select",
  "listbox": "listbox",
  "combobox": "combobox",
  "autocomplete": "autocomplete",
  "calendar": "uiarc-calendar",
  "range-calendar": "uiarc-range-calendar",
  "date-picker": "uiarc-date-picker",
  "date-range-picker": "uiarc-date-range-picker",
  "time-picker": "uiarc-time-picker",
  "color-picker": "uiarc-color-picker",
  "color-well": "uiarc-color-well",
  "accordion": "accordion",
  "collapsible": "collapsible",
  "navigation-menu": "navigation-menu",
  "dialog": "dialog",
  "alert-dialog": "alert-dialog",
  "drawer": "drawer",
  "popover": "popover",
  "hover-card": "preview-card",
  "tooltip": "tooltip",
  "menu": "menu",
  "menubar": "menubar",
  "context-menu": "context-menu",
  "avatar": "avatar",
  "progress-and-meter": "meter",
  "separator": "separator",
  "scroll-area": "scroll-area",
};
export function uiarcModuleId(pageId: string): string { return UIARC_MODULE_MAP[pageId] || pageId; }
