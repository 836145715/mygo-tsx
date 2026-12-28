// Catalog of mygoui Headless Gallery groups, mirrored 1:1 from
// mygoui v0.6.0 internal/gallery/headless.go (13 groups, 86 examples).
// Controls is implemented; the remaining groups are placeholders for later
// slices while keeping the navigation complete.

export interface PageEntry {
  id: string;
  title: string;
}

export interface GroupEntry {
  id: string;
  title: string;
  implemented: boolean;
  pages: PageEntry[];
}

function p(id: string, title: string): PageEntry {
  return { id, title };
}

function g(id: string, title: string, implemented: boolean, pages: PageEntry[]): GroupEntry {
  return { id, title, implemented, pages };
}

export const GROUPS: GroupEntry[] = [
  g("controls", "Controls", true, [
    p("button", "Button"),
    p("checkbox", "Checkbox"),
    p("checkbox-group", "Checkbox Group"),
    p("switch", "Switch"),
    p("toggle", "Toggle"),
    p("toggle-group", "Toggle Group"),
    p("radio-group", "Radio Group"),
    p("slider", "Slider"),
    p("toolbar", "Toolbar"),
  ]),
  g("inputs", "Inputs & Forms", false, [
    p("input", "Input"),
    p("field", "Field"),
    p("fieldset", "Fieldset"),
    p("form", "Form"),
    p("number-field", "Number Field"),
    p("otp-field", "OTP Field"),
    p("password-field", "Password Field"),
  ]),
  g("pickers", "Pickers", false, [
    p("select", "Select"),
    p("listbox", "Listbox"),
    p("combobox", "Combobox"),
    p("autocomplete", "Autocomplete"),
  ]),
  g("disclosure", "Disclosure & Navigation", false, [
    p("accordion", "Accordion"),
    p("collapsible", "Collapsible"),
    p("tabs", "Tabs"),
    p("navigation-menu", "Navigation Menu"),
  ]),
  g("overlays", "Overlays & Menus", false, [
    p("dialog", "Dialog"),
    p("alert-dialog", "Alert Dialog"),
    p("drawer", "Drawer"),
    p("popover", "Popover"),
    p("preview-card", "Preview Card"),
    p("tooltip", "Tooltip"),
    p("toast", "Toast"),
    p("menu", "Menu"),
    p("context-menu", "Context Menu"),
    p("menubar", "Menubar"),
  ]),
  g("display", "Display", false, [
    p("avatar", "Avatar"),
    p("meter", "Meter"),
    p("progress", "Progress"),
    p("scroll-area", "Scroll Area"),
    p("separator", "Separator"),
  ]),
  g("workspace", "Workspace", false, [
    p("workspace", "Workspace"),
    p("split-pane", "Split Pane"),
    p("resizable-group", "Resizable Group"),
    p("sidebar", "Sidebar"),
    p("inspector", "Inspector"),
    p("navigation-split-view", "Navigation Split View"),
    p("title-bar", "Title Bar"),
    p("navigation-stack", "Navigation Stack"),
    p("document-tabs", "Document Tabs"),
    p("breadcrumb", "Breadcrumb"),
  ]),
  g("collections", "Collections", false, [
    p("virtual-list", "Virtual List"),
    p("virtual-grid", "Virtual Grid"),
    p("tree-view", "Tree View"),
    p("box-select", "Box Select"),
    p("reorderable-list", "Reorderable List"),
    p("data-grid", "Data Grid"),
  ]),
  g("commands", "Commands & Search", false, [
    p("command-palette", "Command Palette"),
    p("command-menu", "Command Menu"),
    p("command-scope", "Command Scope"),
    p("keyboard-hint", "Keyboard Hint"),
    p("shortcut-recorder", "Shortcut Recorder"),
    p("context-actions", "Context Actions"),
    p("undo-redo", "Undo and Redo"),
    p("search-tokens", "Search Tokens"),
    p("find-bar", "Find Bar"),
  ]),
  g("gestures", "Gestures & Drop", false, [
    p("swipe-actions", "Swipe Actions"),
    p("long-press", "Long Press"),
    p("pull-to-refresh", "Pull to Refresh"),
    p("pan-zoom", "Pan and Zoom"),
    p("drop-zone", "Drop Zone"),
  ]),
  g("editing", "Editing & Pickers", false, [
    p("calendar", "Calendar"),
    p("range-calendar", "Range calendar"),
    p("date-picker", "Date picker"),
    p("date-range-picker", "Date range picker"),
    p("time-picker", "Time picker"),
    p("color-picker", "Color picker"),
    p("color-well", "Color well"),
    p("scrub-input", "Scrub input"),
    p("input-group", "Input group"),
    p("inline-edit", "Inline edit"),
  ]),
  g("panels", "Panels & Activity", false, [
    p("bottom-sheet", "Bottom Sheet"),
    p("action-sheet", "Action Sheet"),
    p("floating-panel", "Floating Panel"),
    p("quick-preview", "Quick Preview"),
    p("task-center", "Task Center"),
  ]),
  g("motion", "Motion", false, [
    p("motion-group", "Motion Group"),
    p("text-morph", "Text Morph"),
  ]),
];

export const TOTAL_HEADLESS = GROUPS.reduce((n, grp) => n + grp.pages.length, 0);

export function findPage(groupId: string, pageId: string): { group: GroupEntry; page: PageEntry } | null {
  const group = GROUPS.find((grp) => grp.id === groupId);
  if (!group) return null;
  const page = group.pages.find((pg) => pg.id === pageId);
  if (!page) return null;
  return { group, page };
}

export const FOUNDATIONS_PAGE = "foundations";
