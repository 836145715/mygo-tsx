import { Column, Row, ScrollView, Show, Text, signal } from "@mygo-tsx/core";
import {
  Accents,
  Button,
  Palette,
  ThemeProvider,
  createAppearance,
  type AccentName,
} from "mygoui-tsx";
import { findPage } from "./catalog";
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
        <Column style={() => ({ w: "fill", px: 16, pt: 12, pb: 8, gap: 6, shrink: 0 })}>
          <Row style={() => ({ justify: "spaceBetween", align: "center", gap: 12, w: "fill" })}>
            <Column style={{ gap: 2 }}>
              <Text style={() => ({ fg: t().foreground, fontSize: 22, fontWeight: 600, noWrap: true })}>
                mygoui-tsx Gallery
              </Text>
              <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
                Headless parity gallery · Controls 9/9 · 12 groups as placeholders
              </Text>
            </Column>
            <Row style={{ gap: 8, align: "center" }}>
              <Button variant="secondary" size="small" onClick={() => app.dark.set(!app.dark.get())}>
                Toggle theme
              </Button>
              <Button
                variant="secondary"
                size="small"
                onClick={() => {
                  const idx = Accents.indexOf(app.accent.get() as AccentName);
                  app.accent.set(Accents[(idx + 1) % Accents.length]);
                }}
              >
                Next accent
              </Button>
              <Button
                variant="ghost"
                size="small"
                onClick={() => app.reduceMotion.set(!app.reduceMotion.get())}
              >
                Toggle motion
              </Button>
            </Row>
          </Row>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}>
            {() =>
              "theme: " +
              (app.dark.get() ? "dark" : "light") +
              " / accent: " +
              app.accent.get() +
              " / reduce-motion: " +
              (app.reduceMotion.get() ? "on" : "off")
            }
          </Text>
        </Column>

        <Row style={() => ({ w: "fill", grow: 1, direction: "horizontal", align: "start", gap: 0 })}>
          <Sidebar app={app} activeGroup={activeGroup} activePage={activePage} onNavigate={go} />

          <ScrollView
            label="gallery-main"
            style={() => ({
              w: "fill",
              h: "fill",
              grow: 1,
              bg: t().background,
              p: 20,
              gap: 14,
            })}
          >
            <Column style={{ w: "fill", gap: 14 }}>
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
