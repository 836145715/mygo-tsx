import { DesktopSettingsScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Native desktop preferences app with searchable categories, ShortcutRecorder bindings, TagInput, and Save bar.",
    keywords: "desktop settings preferences scaffold shortcutrecorder switch select taginput save reset",
    whenToUse: [
      "Organize rich desktop application preferences across categories with live shortcut capture and explicit dirty-state persistence.",
    ],
    code: `kit.Scaffold(kit.ScaffoldOptions{
\tEmbedded:          true,
\tFullWidthTitleBar: true,
\tSidebarWidth:      ui.NewSignal[float32](184),
\tSidebar:           func() { kit.SidebarWith(category, "Preferences categories", kit.SidebarOptions{Borderless: true}, catsFn) },
\tTitleBar:          kit.TitleBarOptions{Embedded: true, Title: "Preferences", Trailing: searchInputFn},
\tContent:           func() { kit.SettingsSection("Shortcuts", kit.CardOptions{}, shortcutsFn); kit.ShortcutRecorder(cmdKey, kit.ShortcutRecorderOptions{}) },
})`,
    api: [],
    keyboard: [],
    accessibility: "Preferences app with searchable category sidebar, General/Appearance/Shortcuts/Notifications/Privacy SettingsSection cards, shortcut recorders, tag input, domain tags and dirty save bar.",
    related: ["Workspace settings", "Desktop shell & inspector", "UIArc ShortcutRecorder"],
  },
  () => <DesktopSettingsScreen />
);
