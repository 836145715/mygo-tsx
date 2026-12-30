import { CommandNotificationsBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Desktop Toolbar with ButtonGroup, live ShortcutRecorder, NotificationCenter inbox, and semantic ToastStack triggers.",
    keywords: "command toolbar buttongroup shortcutrecorder notificationcenter toast",
    whenToUse: [
      "Wire global desktop actions, customizable keyboard shortcuts, unread notification triage, and toast feedback.",
    ],
    code: `kit.Toolbar("Desktop command toolbar", func() {
	kit.ButtonGroup(items, kit.ButtonGroupOptions{Size: kit.Small})
	kit.ShortcutRecorder(shortcut, kit.ShortcutRecorderOptions{})
	kit.NotificationCenter(notifications, kit.NotificationCenterOptions{})
})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across toolbar buttons, shortcut recorder, notification inbox and toast triggers." },
      { keys: "Enter / Space", description: "Navigate views, start shortcut recording, open the inbox, or push notifications." },
      { keys: "Key capture", description: "While recording a shortcut, the next non-modifier chord is captured; Esc cancels." },
    ],
    accessibility: "The toolbar is a named toolbar, navigation buttons are labelled, the shortcut recorder announces recording state and current shortcut, and the notification inbox lists unread items.",
    related: ["Desktop shell & inspector", "AI Copilot panel", "Toolbar"],
  },
  () => <CommandNotificationsBlock />
);
