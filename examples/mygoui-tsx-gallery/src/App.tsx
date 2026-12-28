import { Box, ButtonBase, Column, Row, ScrollView, Show, effect, signal } from "@mygo-tsx/core";
import {
  Palette,
  ThemeProvider,
  UIArcIcon,
  createAppearance,
} from "mygoui-tsx";
import {
  FOUNDATIONS_PAGE,
  SECTIONS,
  findPage,
  findSection,
  firstPage,
  type SectionDef,
  type SectionId,
} from "./catalog";
import { TopBar } from "./components/TopBar";
import { Sidebar } from "./components/Sidebar";
import { ControlsPage } from "./components/ControlsPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { FoundationsPage } from "./pages/FoundationsPage";
import { createGallerySignals } from "./signals";
import { drawerWidthFor, useViewport } from "./responsive";

const IMPLEMENTED = [
  { section: "headless", group: "controls", page: "button" },
  { section: "headless", group: "controls", page: "checkbox" },
  { section: "headless", group: "controls", page: "checkbox-group" },
  { section: "headless", group: "controls", page: "switch" },
  { section: "headless", group: "controls", page: "toggle" },
  { section: "headless", group: "controls", page: "toggle-group" },
  { section: "headless", group: "controls", page: "radio-group" },
  { section: "headless", group: "controls", page: "slider" },
  { section: "headless", group: "controls", page: "toolbar" },
  { section: "uiarc", group: "controls", page: "button" },
  { section: "uiarc", group: "controls", page: "checkbox" },
  { section: "uiarc", group: "controls", page: "checkbox-group" },
  { section: "uiarc", group: "controls", page: "switch" },
  { section: "uiarc", group: "controls", page: "toggle" },
  { section: "uiarc", group: "controls", page: "toggle-group" },
  { section: "uiarc", group: "controls", page: "radio-group" },
  { section: "uiarc", group: "inputs", page: "slider" },
] as const;

export default function App() {
  const app = createAppearance({ dark: false, accent: "Violet" });
  const vp = useViewport();
  const activeSection = signal<SectionId>("headless");
  const activeGroup = signal("controls");
  const activePage = signal("button");
  const activeTab = signal("preview");
  const sidebarCollapsed = signal(false);
  const drawerOpen = signal(false);
  const signals = createGallerySignals();
  const count = signal(0);
  const loading = signal(false);
  const t = () => Palette(app.dark.get(), app.accent.get());

  const saved: Record<SectionId, { group: string; page: string }> = {
    headless: firstPage("headless"),
    uiarc: firstPage("uiarc"),
    blocks: firstPage("blocks"),
    screens: firstPage("screens"),
    icons: firstPage("icons"),
  };

  const navigate = (sectionId: SectionId, groupId: string, pageId: string) => {
    activeSection.set(sectionId);
    activeGroup.set(groupId);
    activePage.set(pageId);
    activeTab.set("preview");
    saved[sectionId] = { group: groupId, page: pageId };
    drawerOpen.set(false);
  };

  const selectSection = (sectionId: SectionId) => {
    const current = activeSection.get();
    saved[current] = { group: activeGroup.get(), page: activePage.get() };
    const next = saved[sectionId] || firstPage(sectionId);
    navigate(sectionId, next.group, next.page);
  };

  const go = (sectionId: SectionId, groupId: string, pageId: string) => {
    navigate(sectionId, groupId, pageId);
  };

  const sidebarShown = () => !vp.isCompact() && !sidebarCollapsed.get();
  const sidebarOpen = () => (vp.isCompact() ? drawerOpen.get() : !sidebarCollapsed.get());
  const toggleSidebar = () => {
    if (vp.isCompact()) {
      drawerOpen.set(!drawerOpen.get());
    } else {
      sidebarCollapsed.set(!sidebarCollapsed.get());
    }
  };

  // Leaving the compact breakpoint closes the transient drawer.
  effect(() => {
    if (!vp.isCompact() && drawerOpen.get()) drawerOpen.set(false);
  });

  const isFoundations = () =>
    activeSection.get() === "uiarc" &&
    activeGroup.get() === "foundations" &&
    activePage.get() === FOUNDATIONS_PAGE;

  const isImplementedCurrent = () => {
    const found = findPage(activeSection.get(), activeGroup.get(), activePage.get());
    return Boolean(found && found.page.implemented);
  };

  const controlsPage = (sectionId: string, pageId: string) => {
    const found = findPage(sectionId, "controls", pageId) ||
      findPage(sectionId, "inputs", pageId);
    if (!found) return null;
    return (
      <ControlsPage
        key={sectionId + ":" + pageId}
        pageId={pageId}
        sectionLabel={found.section.label}
        groupTitle={found.group.title}
        pageTitle={found.page.title}
        app={app}
        signals={signals}
        activeTab={activeTab}
      />
    );
  };

  const sidebarBranches = (drawer: boolean) => (
    <>
      {SECTIONS.map((section: SectionDef) => (
        <Show when={() => activeSection.get() === section.id && (drawer || sidebarShown())}>
          <Sidebar
            app={app}
            section={section}
            activeGroup={activeGroup}
            activePage={activePage}
            drawer={drawer}
            onNavigate={go}
          />
          {drawer ? null : (
            <Box
              label="sidebar-divider"
              style={() => ({ w: 1, h: "fill", minH: 0, shrink: 0, bg: t().border })}
            />
          )}
        </Show>
      ))}
    </>
  );

  const drawerBranches = () => (
    <>
      {SECTIONS.map((section: SectionDef) => (
        <Show when={() => activeSection.get() === section.id}>
          <Sidebar
            app={app}
            section={section}
            activeGroup={activeGroup}
            activePage={activePage}
            drawer
            onNavigate={go}
          />
        </Show>
      ))}
    </>
  );

  return (
    <ThemeProvider appearance={app}>
      <Column style={() => ({ w: "fill", h: "fill", minW: 0, minH: 0, bg: t().background })}>
        <TopBar
          app={app}
          activeSection={activeSection}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={toggleSidebar}
          onSelectSection={selectSection}
          onHome={() => navigate("headless", "controls", "button")}
        />
        <Box style={() => ({ w: "fill", h: 1, shrink: 0, bg: t().border })} />
        <Row
          style={() => ({
            w: "fill",
            grow: 1,
            minW: 0,
            minH: 0,
            direction: "horizontal",
            align: "start",
            gap: 0,
            position: "relative",
          })}
        >
          {sidebarBranches(false)}

          <ScrollView
            label="gallery-main"
            style={() => ({
              w: "fill",
              h: "fill",
              minW: 0,
              minH: 0,
              grow: 1,
              bg: t().background,
              gap: 0,
            })}
          >
            <Column style={{ w: "fill", minW: 0, gap: 0 }}>
              <Show when={isFoundations}>
                <FoundationsPage app={app} count={count} loading={loading} />
              </Show>
              {IMPLEMENTED.map((item) => (
                <Show
                  when={() =>
                    activeSection.get() === item.section &&
                    activeGroup.get() === item.group &&
                    activePage.get() === item.page
                  }
                >
                  {controlsPage(item.section, item.page)}
                </Show>
              ))}
              <Show when={() => !isFoundations() && !isImplementedCurrent()}>
                <PlaceholderPage
                  activeGroup={activeGroup}
                  activePage={activePage}
                  sectionId={activeSection}
                  app={app}
                />
              </Show>
            </Column>
          </ScrollView>

          <Show when={() => vp.isCompact() && drawerOpen.get()}>
            <ButtonBase
              label="sidebar-backdrop"
              accessHidden
              onClick={() => drawerOpen.set(false)}
              style={() => ({
                position: "absolute",
                top: 0,
                left: 0,
                w: "fill",
                h: "fill",
                minW: 0,
                minH: 0,
                px: 0,
                py: 0,
                borderWidth: 0,
                radius: 0,
                zIndex: 10,
                bg: "#00000040",
              })}
            />
            <Box
              label="sidebar-drawer"
              style={() => ({
                position: "absolute",
                top: 0,
                left: 0,
                w: drawerWidthFor(vp.width()),
                h: "fill",
                zIndex: 11,
                bg: t().background,
                borderWidth: 1,
                borderColor: t().border,
                overflow: "clip",
              })}
            >
              {drawerBranches()}
            </Box>
          </Show>
        </Row>
      </Column>
    </ThemeProvider>
  );
}
