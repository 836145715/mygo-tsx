// Catalog of mygoui v0.6.0 Gallery navigation datasets, mirrored from
// internal/gallery/{headless.go,registry.go,blocks.go,screens.go}:
//   Headless   -> 13 groups / 86 examples
//   UIArc      -> Components section, 12 groups / 121 components
//   Blocks     -> 5 groups / 22 blocks
//   Screens    -> 7 groups / 12 screens
//   Icons      -> dynamic icon browser (placeholder group in this slice)
// Controls (Headless 9), Inputs & Forms/Pickers/Disclosure/Overlays/Display
// (30 new pairs), the mapped UIArc pages, and all 22 Blocks plus 12 Screens
// are implemented; remaining entries are placeholders for later slices while
// keeping navigation complete.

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
    p("workspace", "Workspace", true),
    p("split-pane", "Split Pane", true),
    p("resizable-group", "Resizable Group", true),
    p("sidebar", "Sidebar", true),
    p("inspector", "Inspector", true),
    p("navigation-split-view", "Navigation Split View", true),
    p("title-bar", "Title Bar", true),
    p("navigation-stack", "Navigation Stack", true),
    p("document-tabs", "Document Tabs", true),
    p("breadcrumb", "Breadcrumb", true),
  ]),
  g("collections", "Collections", false, [
    p("virtual-list", "Virtual List", true),
    p("virtual-grid", "Virtual Grid", true),
    p("tree-view", "Tree View", true),
    p("box-select", "Box Select", true),
    p("reorderable-list", "Reorderable List", true),
    p("data-grid", "Data Grid", true),
  ]),
  g("commands", "Commands & Search", false, [
    p("command-palette", "Command Palette", true),
    p("command-menu", "Command Menu", true),
    p("command-scope", "Command Scope", true),
    p("keyboard-hint", "Keyboard Hint", true),
    p("shortcut-recorder", "Shortcut Recorder", true),
    p("context-actions", "Context Actions", true),
    p("undo-redo", "Undo and Redo", false),
    p("search-tokens", "Search Tokens", true),
    p("find-bar", "Find Bar", true),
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
    p("scrub-input", "Scrub input", true),
    p("input-group", "Input group", true),
    p("inline-edit", "Inline edit", true),
  ]),
  g("panels", "Panels & Activity", false, [
    p("bottom-sheet", "Bottom Sheet", true),
    p("action-sheet", "Action Sheet", true),
    p("floating-panel", "Floating Panel", true),
    p("quick-preview", "Quick Preview", true),
    p("task-center", "Task Center", true),
  ]),
  g("motion", "Motion", false, [
    p("motion-group", "Motion Group", false),
    p("text-morph", "Text Morph", false),
  ]),
];

const UIARC_GROUPS: GroupEntry[] = [
  g("controls", "Controls", true, [
    p("button", "Button", true),
    p("copy-button", "Copy button", true),
    p("checkbox", "Checkbox", true),
    p("checkbox-group", "Checkbox group", true),
    p("switch", "Switch", true),
    p("radio-group", "Radio group", true),
    p("radio-cards", "Radio cards", true),
    p("segmented-control", "Segmented control", true),
    p("toggle", "Toggle", true),
    p("toggle-group", "Toggle group", true),
    p("chip-group", "Chip group", true),
    p("tabs", "Tabs", true),
    p("link", "Link", true),
    p("button-group", "Button group", true),
    p("action-button", "Action button", true),
    p("confirm-morph", "Confirm morph", true),
  ]),
  g("inputs", "Inputs & Form", true, [
    p("text-input", "Text input", true),
    p("search-input", "Search input", true),
    p("password-input", "Password input", true),
    p("text-area", "Text area", true),
    p("number-input", "Number input", true),
    p("decimal-input", "Decimal input", true),
    p("scrub-input", "Scrub input", true),
    p("slider", "Slider & Range", true),
    p("rating", "Rating", true),
    p("form-and-field", "Form & Field", true),
    p("bound-form", "Bound form", true),
    p("file-dropzone", "File dropzone", true),
    p("inline-edit", "Inline edit", true),
    p("otp-input", "OTP input", true),
    p("shortcut-recorder", "Shortcut recorder", true),
    p("file-upload", "File upload", true),
  ]),
  g("pickers", "Pickers", true, [
    p("select", "Select", true),
    p("multi-select", "Multi-select", true),
    p("listbox", "Listbox", true),
    p("combobox", "Combobox", true),
    p("autocomplete", "Autocomplete", true),
    p("tag-input", "Tag input", true),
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
    p("tree-table", "Tree table", true),
    p("data-table", "Data table", true),
    p("virtual-list", "Virtual list", true),
    p("tree-view", "Tree view", true),
    p("reorderable-list", "Reorderable list", true),
    p("filter-toolbar", "Filter toolbar", true),
    p("filterable-collection", "Filterable collection", true),
  ]),
  g("overlays-menus", "Overlays & Menus", false, [
    p("dialog", "Dialog", true),
    p("alert-dialog", "Alert dialog", true),
    p("sheet", "Sheet", true),
    p("drawer", "Drawer", true),
    p("popover", "Popover", true),
    p("popconfirm", "Popconfirm", true),
    p("hover-card", "Hover card", true),
    p("tooltip", "Tooltip", true),
    p("menu", "Menu", true),
    p("menubar", "Menubar", true),
    p("dropdown-menu", "Dropdown menu", true),
    p("context-menu", "Context menu", true),
    p("split-button", "Split button", true),
    p("command-palette", "Command palette", true),
  ]),
  g("display-feedback", "Display & Feedback", true, [
    p("card-and-surface", "Card & Surface", true),
    p("badge", "Badge", true),
    p("badge-anchor", "Badge anchor", true),
    p("tag", "Tag", true),
    p("avatar", "Avatar & Group", true),
    p("kbd", "Kbd", true),
    p("status-dot", "Status dot", true),
    p("alert", "Alert", true),
    p("callout", "Callout", true),
    p("banner", "Banner", true),
    p("toast-stack", "Toast stack", true),
    p("separator", "Separator", true),
    p("progress-and-meter", "Progress & Meter", true),
    p("progress-circle-and-spinner", "Progress circle & Spinner", true),
    p("skeleton-and-loading", "Skeleton & LoadingOverlay", true),
    p("empty-state-and-result", "Empty state & Result", true),
    p("code-block-and-snippet", "Code block & Snippet", true),
    p("timeline", "Timeline", true),
  ]),
  g("navigation", "Navigation", false, [
    p("breadcrumb", "Breadcrumb", true),
    p("pagination", "Pagination", true),
    p("navigation-menu", "Navigation menu", true),
    p("accordion", "Accordion", true),
    p("collapsible", "Collapsible", true),
    p("steps", "Steps", true),
    p("document-tabs", "Document tabs", true),
  ]),
  g("developer", "Developer", true, [
    p("json-viewer", "JSON viewer", true),
    p("markdown-view", "Markdown view", true),
    p("diff-viewer", "Diff viewer", true),
    p("log-viewer", "Log viewer", true),
  ]),
  g("social-media", "Motion & Media", true, [
    p("chat-thread", "Chat thread", true),
    p("comment-thread", "Comment thread", true),
    p("notification-center", "Notification center", true),
    p("carousel", "Carousel", true),
    p("image-compare", "Image compare", true),
    p("expandable-card", "Expandable card", true),
    p("animated-counter", "Animated counter", true),
    p("text-shimmer", "Text shimmer", true),
    p("text-reveal", "Text reveal", true),
    p("text-morph", "Text morph", false),
    p("slot-text", "Slot text", true),
  ]),
  g("charts", "Charts", true, [
    p("line-chart", "Line chart", true),
    p("bar-chart", "Bar chart", true),
    p("donut-chart", "Donut chart", true),
    p("sparkline", "Sparkline", true),
    p("gauge", "Gauge", true),
    p("activity-heatmap", "Activity heatmap", true),
  ]),
  g("desktop-shell", "Desktop & Shell", false, [
    p("title-bar", "Title bar & Window", true),
    p("scaffold", "Scaffold", true),
    p("sidebar", "Sidebar", true),
    p("split-pane", "Split pane", true),
    p("scroll-area", "Scroll area", true),
    p("toolbar-and-status-bar", "Toolbar & Status bar", true),
    p("flyout", "Flyout", true),
    p("theme-and-utilities", "Theme & Utilities", true),
    p("blocks-and-chrome", "Blocks & Chrome", true),
  ]),
];

const BLOCK_GROUPS: GroupEntry[] = [
  g("block-analytics", "Analytics", true, [
    p("kpi-drilldown", "KPI drilldown", true),
    p("uptime-status", "Uptime status", true),
    p("metric-explorer", "Metric explorer", true),
    p("account-health", "Account health", true),
    p("cohort-retention", "Cohort retention", true),
    p("usage-forecast", "Usage forecast", true),
  ]),
  g("block-commerce", "Commerce & Finance", true, [
    p("plan-billing", "Plan & billing", true),
    p("revenue-waterfall", "Revenue waterfall", true),
    p("pricing-calculator", "Pricing calculator", true),
  ]),
  g("block-workspace", "Workspace & Team", false, [
    p("team-access", "Team & access", true),
    p("workspace-settings", "Workspace settings", true),
    p("auth-onboarding", "Auth & onboarding", true),
    p("notification-matrix", "Notification matrix", true),
    p("release-readiness", "Release readiness", true),
  ]),
  g("block-ai-dev", "AI & Developer", false, [
    p("ai-copilot-panel", "AI Copilot panel", true),
    p("deployments-logs", "Deployments & logs", true),
    p("api-keys-webhooks", "API keys & webhooks", true),
    p("prompt-studio", "Prompt studio", true),
    p("env-secrets-manager", "Environment variables", true),
    p("code-review-panel", "Code review", true),
  ]),
  g("block-desktop", "Desktop Chrome", false, [
    p("desktop-shell-inspector", "Desktop shell & inspector", true),
    p("command-notifications", "Command & notifications", true),
  ]),
];

const SCREEN_GROUPS: GroupEntry[] = [
  g("screen-dashboards", "Dashboards", true, [
    p("metrics-dashboard", "Metrics dashboard", true),
    p("market-terminal", "Market terminal", true),
  ]),
  g("screen-projects", "Projects", true, [
    p("kanban-board", "Kanban board", true),
    p("project-overview", "Project overview", true),
    p("gantt-timeline", "Gantt timeline", true),
  ]),
  g("screen-calendars", "Calendars", true, [
    p("week-calendar", "Week calendar", true),
  ]),
  g("screen-inbox-support", "Inbox & Support", true, [
    p("inbox-triage", "Inbox triage", true),
    p("help-center", "Help center", true),
  ]),
  g("screen-people", "People & Operations", true, [
    p("team-directory", "Team directory", true),
  ]),
  g("screen-workspace", "Workspace & AI", true, [
    p("ai-workbench", "AI Workbench", true),
    p("desktop-settings", "Desktop Settings App", true),
  ]),
  g("screen-commerce", "Commerce", true, [
    p("invoice-studio", "Invoice studio", true),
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
  "sheet": "sheet",
  "popconfirm": "popconfirm",
  "dropdown-menu": "dropdown-menu",
  "split-button": "split-button",
  "command-palette": "command-palette",
  "flyout": "flyout",
  "avatar": "avatar",
  "progress-and-meter": "meter",
  "separator": "separator",
  "scroll-area": "scroll-area",
  "tree-table": "tree-table",
  "data-table": "data-table",
  "virtual-list": "virtual-list",
  "tree-view": "tree-view",
  "reorderable-list": "reorderable-list",
  "filter-toolbar": "filter-toolbar",
  "filterable-collection": "filterable-collection",
  "breadcrumb": "breadcrumb",
  "pagination": "pagination",
  "steps": "steps",
  "document-tabs": "document-tabs",
  "title-bar": "title-bar",
  "scaffold": "scaffold",
  "sidebar": "sidebar",
  "split-pane": "split-pane",
  "toolbar-and-status-bar": "toolbar-and-status-bar",
  "theme-and-utilities": "theme-and-utilities",
  "blocks-and-chrome": "blocks-and-chrome",
  "line-chart": "line-chart",
  "bar-chart": "bar-chart",
  "donut-chart": "donut-chart",
  "sparkline": "sparkline",
  "gauge": "gauge",
  "activity-heatmap": "activity-heatmap",
};
export function uiarcModuleId(pageId: string): string { return UIARC_MODULE_MAP[pageId] || pageId; }
