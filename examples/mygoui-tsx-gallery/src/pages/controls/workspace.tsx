import { Column, Row, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessInspector, HeadlessWorkspace, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Compose a sidebar, main canvas and inspector into a responsive workspace shell.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessWorkspace } from "mygoui-tsx";',
    "",
    "const sidebarOpen = signal(true);",
    "const inspectorOpen = signal(true);",
    "",
    '<HeadlessWorkspace sidebar={sidebar} inspector={inspector}',
    "  sidebarOpen={sidebarOpen} inspectorOpen={inspectorOpen}",
    "  sidebarWidth={180} inspectorWidth={180}>",
    "  <Text>Main canvas</Text>",
    "</HeadlessWorkspace>",
  ].join("\n"),
  api: [
    { name: "sidebar / inspector", type: "unknown", defaultValue: "—", description: "Slots rendered in the side and inspector columns." },
    { name: "sidebarOpen / inspectorOpen", type: "Reactive<boolean>", defaultValue: "true when slot present", description: "Controls pane visibility." },
    { name: "sidebarWidth / inspectorWidth", type: "number", defaultValue: "220 / 260", description: "Pane width in DIPs on desktop layouts." },
    { name: "compactBelow", type: "number", defaultValue: "0", description: "Stack panes vertically below this window width." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus through controls in each pane." },
    { keys: "Shift+Tab", description: "Return to the previous pane or action." },
  ],
  accessibility: "The shell exposes a named region; panes are semantic columns and slots keep their own roles and labels, while windowSize() drives responsive stacking without polling.",
  related: ["Sidebar", "Inspector", "Scaffold (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const sidebarOpen = signal(true);
  const inspectorOpen = signal(true);
  const panelStyle = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    gap: 6,
    p: 10,
    radius: 10,
    borderWidth: 1,
    borderColor: t().border,
    bg: t().surface,
  });
  const mainStyle = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    minH: 0,
    gap: 8,
    p: 12,
    radius: 10,
    borderWidth: 1,
    borderColor: t().borderSubtle,
    bg: t().background,
  });
  return (
    <Column style={{ w: "fill", maxW: 620, gap: 10, align: "start" }}>
      <HeadlessWorkspace
        label="Workspace preview"
        sidebarWidth={150}
        inspectorWidth={160}
        sidebarOpen={sidebarOpen}
        inspectorOpen={inspectorOpen}
        compactBelow={480}
        style={() => ({
          w: "fill",
          h: 240,
          minH: 240,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
          p: 8,
          gap: 8,
        })}
        sidebar={
          <Column style={panelStyle}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
              Sidebar
            </Text>
            <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}>Explorer</Text>
            <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>Search</Text>
          </Column>
        }
        inspector={
          <HeadlessInspector
            title="Inspector"
            sections={[
              {
                id: "frame",
                title: "FRAME",
                rows: [
                  { id: "width", label: "Width", value: "fill" },
                  { id: "height", label: "Height", value: "240" },
                ],
              },
            ]}
            style={panelStyle}
            titleStyle={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}
            sectionTitleStyle={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 600, noWrap: true })}
            labelStyle={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}
            valueStyle={() => ({ fg: t().foreground, fontSize: 11, noWrap: true })}
          />
        }
      >
        <Column style={mainStyle}>
          <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
            Main canvas
          </Text>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: false, lineHeight: 1.4 })}>
            Toggle the side and inspector panes without leaving the workspace.
          </Text>
          <Row style={{ direction: "horizontal", gap: 6, align: "center", wrap: true }}>
            <UIArcButton
              label="Toggle workspace sidebar"
              text={() => (sidebarOpen.get() ? "Hide sidebar" : "Show sidebar")}
              variant="ghost"
              size="small"
              onClick={() => sidebarOpen.set(!sidebarOpen.get())}
            />
            <UIArcButton
              label="Toggle workspace inspector"
              text={() => (inspectorOpen.get() ? "Hide inspector" : "Show inspector")}
              variant="ghost"
              size="small"
              onClick={() => inspectorOpen.set(!inspectorOpen.get())}
            />
          </Row>
        </Column>
      </HeadlessWorkspace>
      <Text style={stateStyle}>
        {() =>
          "workspace: sidebar " +
          (sidebarOpen.get() ? "on" : "off") +
          " / inspector " +
          (inspectorOpen.get() ? "on" : "off")
        }
      </Text>
    </Column>
  );
});
