import { ButtonBase, Column, Text, signal } from "@mygo-tsx/core";
import {
  HeadlessNavigationSplitView,
  UIArcCheckbox,
  UIArcInput,
  UIArcShortcutRecorder,
  type NavigationSplitItem,
} from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const ITEMS: NavigationSplitItem[] = [
  { id: "General", label: "General" },
  { id: "Keyboard", label: "Keyboard" },
];

export default defineControlPage({
  summary: "Edit a workspace name, switch appearance and record a shortcut. Settings sections move into a drawer on narrow screens.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessNavigationSplitView } from "mygoui-tsx";',
    "",
    'const page = signal("General");',
    "",
    "<HeadlessNavigationSplitView",
    '  label="Settings" sidebarLabel="Settings sections"',
    '  items={[{ id: "General", label: "General" }, { id: "Keyboard", label: "Keyboard" }]}',
    "  value={page} sidebarWidth={144}",
    "  renderDetail={(item) => (item.id === \"General\" ? <GeneralSettings /> : <KeyboardSettings />)}",
    "/>",
  ].join("\n"),
  api: [
    { name: "options.Pane", type: "PaneOptions", defaultValue: "{}", description: "Control sidebar sizing, collapse and divider appearance." },
    { name: "options.CompactWidth", type: "float32", defaultValue: "760", description: "Switch to a drawer below this width. Negative keeps the split." },
    { name: "options.CompactDrawer", type: "*ui.Signal[bool]", defaultValue: "nil", description: "Control the compact drawer directly." },
    { name: "options.TitleBar", type: "func(func() float32)", defaultValue: "nil", description: "Receive the visible leading width for title bar clearance." },
    { name: "sidebar, detail", type: "func()", defaultValue: "—", description: "Build navigation and retained detail content." },
  ],
  keyboard: [
    { keys: "Left or Right", description: "Move the focused divider by 10 DIPs." },
    { keys: "Enter or Space", description: "Activate the focused button or checkbox." },
    { keys: "Escape", description: "Dismiss the compact navigation drawer." },
  ],
  accessibility: "The compact drawer uses modal focus handling.",
  related: ["Scaffold (UIArc)", "Split pane (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const value = signal("General");
  const name = signal("Studio");
  const dark = signal(false);
  return (
    <Column style={{ w: "fill", gap: 0, align: "stretch" }}>
      <HeadlessNavigationSplitView
        label="Settings"
        sidebarLabel="Settings sections"
        items={ITEMS}
        value={value}
        sidebarWidth={144}
        hideSidebarHeader
        style={() => ({
          w: "fill",
          h: 226,
          minH: 226,
          radius: 12,
          overflow: "clip",
          bg: t().surface,
          gap: 0,
        })}
        sidebarStyle={() => ({ w: 144, shrink: 0, p: 8, gap: 4, align: "start" })}
        sidebarHeaderStyle={() => ({ h: 0, minH: 0, gap: 0, overflow: "clip" })}
        itemStyle={() => ({
          direction: "horizontal",
          align: "center",
          w: "fill",
          px: 8,
          py: 9,
          radius: 7,
          bg: "#00000000",
          fg: t().textSecondary,
          fontSize: 13,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        activeItemStyle={() => ({ bg: t().accentSubtle, fg: t().foreground })}
        itemLabelStyle={() => ({ fg: t().foreground, fontSize: 13, noWrap: true })}
        detailStyle={() => ({ grow: 1, w: "fill", minW: 0, p: 14, gap: 10, align: "start" })}
        detailHeaderStyle={() => ({ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 })}
        detailTitleStyle={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}
        detailBodyStyle={() => ({ w: "fill", minW: 0, gap: 8 })}
        renderDetail={(item) => {
          if (!item) return null;
          if (item.id === "Keyboard") {
            return (
              <Column style={{ w: "fill", minW: 0, gap: 8, align: "start" }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 13, noWrap: true })}>
                  Toggle appearance
                </Text>
                <UIArcShortcutRecorder label="Appearance shortcut" value="Ctrl+Shift+D" />
                <ButtonBase
                  label="Reset shortcut"
                  style={() => ({
                    direction: "horizontal",
                    align: "center",
                    alignSelf: "start",
                    px: 12,
                    py: 7,
                    radius: 7,
                    bg: "#00000000",
                    fg: t().foreground,
                    fontSize: 13,
                    cursor: "pointer",
                    hover: { bg: t().surfaceHover },
                  })}
                >
                  <Text style={{ noWrap: true, fontSize: 13 }}>Reset shortcut</Text>
                </ButtonBase>
              </Column>
            );
          }
          return (
            <Column
              role="form"
              label="Workspace settings"
              style={{ w: "fill", minW: 0, gap: 8, align: "start" }}
            >
              <Column style={{ w: "fill", minW: 0, gap: 5 }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                  Workspace name
                </Text>
                <UIArcInput
                  label="Workspace name"
                  value={name}
                  style={() => ({
                    w: "fill",
                    h: 32,
                    minH: 32,
                    px: 8,
                    radius: 7,
                    bg: t().surfaceHover,
                    borderWidth: 0,
                    fg: t().foreground,
                    fontSize: 13,
                  })}
                />
              </Column>
              <UIArcCheckbox label="Dark appearance" checked={dark} />
              <ButtonBase
                label="Apply"
                style={() => ({
                  direction: "horizontal",
                  align: "center",
                  alignSelf: "start",
                  px: 12,
                  py: 7,
                  radius: 7,
                  bg: t().surfacePressed,
                  fg: t().foreground,
                  fontSize: 13,
                  cursor: "pointer",
                  hover: { bg: t().surfaceHover },
                })}
              >
                <Text style={{ noWrap: true, fontSize: 13 }}>Apply</Text>
              </ButtonBase>
            </Column>
          );
        }}
      />
    </Column>
  );
});
