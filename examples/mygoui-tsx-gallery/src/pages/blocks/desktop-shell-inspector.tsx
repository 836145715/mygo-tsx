import { DesktopShellInspectorBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Embedded Scaffold + TitleBar shell with Sidebar, SplitPane DataTable, live-linked PropertyList inspector, and StatusBar.",
    keywords: "desktop shell scaffold titlebar embedded splitpane inspector statusbar",
    whenToUse: [
      "Compose full desktop master-inspector workspaces with embedded TitleBar chrome that ignores outer host traffic lights.",
    ],
    code: `kit.Scaffold(kit.ScaffoldOptions{
	Embedded: true,
	TitleBar: kit.TitleBarOptions{Embedded: true, Title: "Cluster Studio"},
	Sidebar:  sidebarFn,
	Content:  func() { kit.SplitPane(w, opts, tableFn, inspectorFn) },
})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer shell style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer shell accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across sidebar items, node table, split handle and inspector actions." },
      { keys: "Arrow keys", description: "Navigate node table cells; adjust the SplitPane divider with arrow keys." },
      { keys: "Enter / Space", description: "Switch sidebar section, select a node, or drain/uncordon the selected node." },
    ],
    accessibility: "The shell is an application region with a named title bar, navigation sidebar, node grid, split pane separator, inspector scroll area and status bar.",
    related: ["Command & notifications", "Workspace settings", "Scaffold"],
  },
  () => <DesktopShellInspectorBlock />
);
