import { Column, Row, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  UIArcButton,
  UIArcScaffold,
  UIArcSidebar,
  UIArcStatusBar,
  UIArcTitleBar,
  UIArcToolbarBar,
  type StatusBarItem,
} from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Compose title bar, toolbar, sidebar, main canvas, inspector and status bar into an application frame.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcScaffold, UIArcTitleBar, UIArcSidebar, UIArcToolbarBar, UIArcStatusBar } from "mygoui-tsx";',
    "",
    "const sidebarOpen = signal(true);",
    "",
    '<UIArcScaffold titleBar={<UIArcTitleBar title="Acme Studio" />}',
    "  toolbar={<UIArcToolbarBar>...</UIArcToolbarBar>} sidebar={<UIArcSidebar ... />}",
    "  statusBar={<UIArcStatusBar items={items} />} sidebarOpen={sidebarOpen}>",
    "  <Text>Main canvas</Text>",
    "</UIArcScaffold>",
  ].join("\n"),
  api: [
    { name: "titleBar / toolbar / statusBar", type: "unknown", defaultValue: "—", description: "Optional slots around the workspace body." },
    { name: "sidebar / inspector / children", type: "unknown", defaultValue: "—", description: "Workspace panes and main canvas." },
    { name: "sidebarOpen / inspectorOpen", type: "Reactive<boolean>", defaultValue: "true when slot present", description: "Pane visibility controls." },
    { name: "compactBelow", type: "number", defaultValue: "640", description: "Stack panes vertically below this window width." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus through chrome controls and workspace content." },
    { keys: "Enter / Space", description: "Activate toolbar buttons and sidebar items." },
  ],
  accessibility: "The scaffold is a named region; title bar, toolbar, sidebar navigation, main canvas, inspector and status bar keep their individual roles and labels while windowSize() drives responsive stacking.",
  related: ["Workspace", "Title Bar", "Sidebar", "Blocks & Chrome"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const sidebarOpen = signal(true);
  const inspectorOpen = signal(true);
  const selected = signal("canvas");
  const items = [
    { id: "canvas", label: "Canvas", icon: "C" },
    { id: "layers", label: "Layers", icon: "L" },
    { id: "assets", label: "Assets", icon: "A" },
  ];
  const statusItems = (): StatusBarItem[] => [
    { id: "selection", label: "Selected: " + selected.get(), tone: "accent" },
    { id: "sidebar", label: "Sidebar " + (sidebarOpen.get() ? "on" : "off"), tone: "neutral" },
    { id: "inspector", label: "Inspector " + (inspectorOpen.get() ? "on" : "off"), tone: "success" },
  ];
  const inspectorStyle = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    gap: 6,
    p: 0,
    bg: "#00000000",
  });
  return (
    <Column style={{ w: "fill", maxW: 720, gap: 10, align: "start" }}>
      <UIArcScaffold
        label="Acme Studio scaffold"
        style={() => ({ w: "fill", h: 340, minH: 340, borderWidth: 1, borderColor: t().border })}
        titleBar={
          <UIArcTitleBar
            title="Acme Studio"
            subtitle="scaffold preview"
            showWindowControls={false}
            style={() => ({ borderWidth: 0, radius: 0 })}
          />
        }
        toolbar={
          <UIArcToolbarBar
            label="Scaffold toolbar"
            leading={
              <Row style={{ direction: "horizontal", align: "center", gap: 6, shrink: 0 }}>
                <UIArcButton
                  label="Toggle scaffold sidebar"
                  text={() => (sidebarOpen.get() ? "Hide sidebar" : "Show sidebar")}
                  variant="ghost"
                  size="small"
                  onClick={() => sidebarOpen.set(!sidebarOpen.get())}
                />
                <UIArcButton
                  label="Toggle scaffold inspector"
                  text={() => (inspectorOpen.get() ? "Hide inspector" : "Show inspector")}
                  variant="ghost"
                  size="small"
                  onClick={() => inspectorOpen.set(!inspectorOpen.get())}
                />
              </Row>
            }
          >
            <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
              {() => "Selection: " + selected.get()}
            </Text>
          </UIArcToolbarBar>
        }
        sidebar={
          <UIArcSidebar
            label="Scaffold navigation"
            title="ASSETS"
            items={items}
            selected={selected}
            onSelect={(id: string) => selected.set(id)}
            width={150}
            collapsedWidth={48}
            collapsible={false}
            style={() => ({ p: 4, gap: 4, bg: "#00000000" })}
          />
        }
        inspector={
          <Column style={inspectorStyle}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
              Inspector
            </Text>
            <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
              {() => "Selection: " + selected.get()}
            </Text>
            <Text style={() => ({ fg: t().textSecondary, fontSize: 11, lineHeight: 1.4, noWrap: false })}>
              Inspector content follows the selected sidebar item.
            </Text>
          </Column>
        }
        statusBar={<UIArcStatusBar label="Scaffold status" items={statusItems} />}
        sidebarOpen={sidebarOpen}
        inspectorOpen={inspectorOpen}
        sidebarWidth={150}
        inspectorWidth={170}
        compactBelow={420}
        mainStyle={() => ({ p: 10, gap: 6, bg: t().background })}
      >
        <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, noWrap: true })}>
          Main canvas
        </Text>
        <Text style={() => ({ fg: t().textSecondary, fontSize: 12, lineHeight: 1.5, noWrap: false })}>
          Title bar, toolbar, sidebar, inspector and status bar share one token-driven frame.
        </Text>
        <Text style={stateStyle}>
          {() =>
            "scaffold: " +
            selected.get() +
            " / sidebar " +
            (sidebarOpen.get() ? "open" : "closed") +
            " / inspector " +
            (inspectorOpen.get() ? "open" : "closed")
          }
        </Text>
      </UIArcScaffold>
    </Column>
  );
});
