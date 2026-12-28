import { Box, Column, Row, ScrollView, Show, signal } from "@mygo-tsx/core";
import {
  Palette,
  ThemeProvider,
  UIArcIcon,
  createAppearance,
} from "mygoui-tsx";
import { findPage } from "./catalog";
import { TopBar } from "./components/TopBar";
import { Sidebar } from "./components/Sidebar";
import { ControlsPage } from "./components/ControlsPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { FoundationsPage } from "./pages/FoundationsPage";
import { createGallerySignals } from "./signals";

export default function App() {
  const app = createAppearance({ dark: false, accent: "Violet" });
  const activeGroup = signal("controls");
  const activePage = signal("button");
  const activeTab = signal("preview");
  const sidebarVisible = signal(true);
  const signals = createGallerySignals();
  const count = signal(0);
  const loading = signal(false);
  const t = () => Palette(app.dark.get(), app.accent.get());

  const go = (groupId: string, pageId: string) => {
    activeGroup.set(groupId);
    activePage.set(pageId);
    activeTab.set("preview");
  };

  const controlsPage = (pageId: string) => {
    const found = findPage("controls", pageId);
    if (!found) return null;
    return (
      <ControlsPage
        key={pageId}
        pageId={pageId}
        groupTitle={found.group.title}
        pageTitle={found.page.title}
        app={app}
        signals={signals}
        activeTab={activeTab}
      />
    );
  };

  const controlsSwitch = (
    <>
      <Show when={() => activePage.get() === "button"}>{controlsPage("button")}</Show>
      <Show when={() => activePage.get() === "checkbox"}>{controlsPage("checkbox")}</Show>
      <Show when={() => activePage.get() === "checkbox-group"}>{controlsPage("checkbox-group")}</Show>
      <Show when={() => activePage.get() === "switch"}>{controlsPage("switch")}</Show>
      <Show when={() => activePage.get() === "toggle"}>{controlsPage("toggle")}</Show>
      <Show when={() => activePage.get() === "toggle-group"}>{controlsPage("toggle-group")}</Show>
      <Show when={() => activePage.get() === "radio-group"}>{controlsPage("radio-group")}</Show>
      <Show when={() => activePage.get() === "slider"}>{controlsPage("slider")}</Show>
      <Show when={() => activePage.get() === "toolbar"}>{controlsPage("toolbar")}</Show>
    </>
  );

  return (
    <ThemeProvider appearance={app}>
      <Column style={() => ({ w: 920, h: 700, bg: t().background })}>
        <TopBar
          app={app}
          activeGroup={activeGroup}
          sidebarVisible={sidebarVisible}
          onGo={go}
        />
        <Box style={() => ({ w: "fill", h: 1, shrink: 0, bg: t().border })} />
        <Row
          style={() => ({
            w: "fill",
            grow: 1,
            direction: "horizontal",
            align: "start",
            gap: 0,
          })}
        >
          <Show when={() => sidebarVisible.get()}>
            <Sidebar
              app={app}
              activeGroup={activeGroup}
              activePage={activePage}
              onNavigate={go}
            />
            <Box
              label="sidebar-divider"
              style={() => ({ w: 1, h: "fill", shrink: 0, bg: t().border })}
            />
          </Show>

          <ScrollView
            label="gallery-main"
            style={() => ({
              w: "fill",
              h: "fill",
              grow: 1,
              bg: t().background,
              gap: 0,
            })}
          >
            <Column style={{ w: "fill", gap: 0 }}>
              <Show when={() => activeGroup.get() === "uiarc"}>
                <FoundationsPage app={app} count={count} loading={loading} />
              </Show>
              <Show when={() => activeGroup.get() === "controls"}>{controlsSwitch}</Show>
              <Show when={() => activeGroup.get() !== "uiarc" && activeGroup.get() !== "controls"}>
                <PlaceholderPage activeGroup={activeGroup} activePage={activePage} app={app} />
              </Show>
            </Column>
          </ScrollView>
        </Row>
      </Column>
    </ThemeProvider>
  );
}
