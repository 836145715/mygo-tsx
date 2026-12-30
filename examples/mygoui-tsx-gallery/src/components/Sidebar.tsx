import { Box, ButtonBase, Column, For, Input, Row, ScrollView, Show, Text, effect, signal } from "@mygo-tsx/core";
import type { Signal, StyleSpec } from "@mygo-tsx/core";
import { themedTokens, UIArcIcon, type Appearance } from "mygoui-tsx";
import {
  FOUNDATIONS_PAGE,
  type GroupEntry,
  type PageEntry,
  type SectionDef,
  type SectionId,
} from "../catalog";
import { sidebarWidthFor, useViewport } from "../responsive";

export interface SidebarProps {
  app: Appearance;
  section: SectionDef;
  activeGroup: Signal<string>;
  activePage: Signal<string>;
  drawer?: boolean;
  onNavigate: (sectionId: SectionId, groupId: string, pageId: string) => void;
}

export function Sidebar(props: SidebarProps) {
  const { app, section, activeGroup, activePage, onNavigate } = props;
  const t = () => themedTokens(app);
  const reduceOrZero = () => (app.reduceMotion.get() ? -1 : 160);
  const vp = useViewport();
  const query = signal("");
  const openState: Record<string, Signal<boolean>> = {};
  for (const group of section.groups) {
    openState[group.id] = signal(group.open);
  }
  // Per-page active flags keep navigation item style effects scoped to the
  // previously/currently active items instead of re-running every sidebar row
  // style getter on each page switch.
  const activeState: Record<string, Signal<boolean>> = {};
  const pageKey = (groupId: string, pageId: string) => groupId + ":" + pageId;
  for (const group of section.groups) {
    for (const page of group.pages) {
      activeState[pageKey(group.id, page.id)] = signal(false);
    }
  }
  const foundationsActive = signal(false);
  effect(() => {
    const groupId = activeGroup.get();
    const pageId = activePage.get();
    foundationsActive.set(groupId === "foundations" && pageId === FOUNDATIONS_PAGE);
    for (const group of section.groups) {
      for (const page of group.pages) {
        const sig = activeState[pageKey(group.id, page.id)];
        const on = groupId === group.id && pageId === page.id;
        if (sig.peek() !== on) sig.set(on);
      }
    }
  });

  const go = (groupId: string, pageId: string) => {
    onNavigate(section.id, groupId, pageId);
    const op = openState[groupId];
    if (op) op.set(true);
  };

  const normalizedQuery = () => query.get().trim().toLowerCase();
  const matches = (group: GroupEntry, page: PageEntry) => {
    const q = normalizedQuery();
    if (!q) return true;
    return (
      page.title.toLowerCase().includes(q) ||
      page.id.toLowerCase().includes(q) ||
      group.title.toLowerCase().includes(q)
    );
  };
  const visiblePages = (group: GroupEntry) =>
    group.pages.filter((page) => matches(group, page));
  const groupVisible = (group: GroupEntry) => visiblePages(group).length > 0;
  const isOpen = (group: GroupEntry) =>
    normalizedQuery() !== "" || openState[group.id].get();
  const totalVisible = () =>
    section.groups.reduce((n, group) => n + visiblePages(group).length, 0);

  const isItemActive = (groupId: string, pageId: string) => {
    const sig = activeState[pageKey(groupId, pageId)];
    return () => (sig ? sig.get() : false);
  };
  const visibleGroups = () => section.groups.filter((group) => groupVisible(group));

  const itemStyle = (active: () => boolean) => (): StyleSpec => {
    const tk = t();
    const on = active();
    return {
      w: "fill",
      h: 30,
      minH: 30,
      px: 10,
      py: 0,
      radius: 8,
      borderWidth: 0,
      direction: "horizontal",
      align: "center",
      justify: "spaceBetween",
      gap: 8,
      shrink: 0,
      cursor: "pointer",
      bg: on ? tk.surfaceMuted : "#00000000",
      fg: on ? tk.foreground : tk.textSecondary,
      fontSize: 14,
      fontWeight: on ? 500 : 400,
      hover: { bg: on ? tk.surfaceMuted : tk.surfaceHover, fg: tk.foreground },
      animate: { colors: true },
    };
  };

  const sectionHeader = () => (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    gap: 6,
    w: "fill",
    h: 28,
    minH: 28,
    px: 8,
    py: 0,
    radius: 8,
    borderWidth: 0,
    shrink: 0,
    bg: "#00000000",
    cursor: "pointer",
    hover: { bg: t().surfaceMuted },
    animate: { colors: true },
  });

  return (
    <Column
      label="gallery-nav"
      style={() => ({
        w: props.drawer ? "fill" : sidebarWidthFor(vp.width()),
        h: "fill",
        minH: 0,
        shrink: 0,
        bg: t().background,
      })}
    >
      <Row
        style={() => ({
          w: "fill",
          pl: 12,
          pr: 12,
          pt: 12,
          pb: 8,
          gap: 8,
          align: "center",
          shrink: 0,
        })}
      >
        <Row
          style={() => {
            const tk = t();
            return {
              direction: "horizontal",
              align: "center",
              gap: 8,
              grow: 1,
              minW: 0,
              h: 34,
              minH: 34,
              pl: 12,
              pr: 6,
              radius: 18,
              borderWidth: 1,
              borderColor: tk.borderStrong,
              bg: tk.surface,
              cursor: "text",
              hover: { borderColor: tk.foreground },
              focusWithin: { borderColor: tk.foreground },
              animate: { duration: reduceOrZero(), colors: true },
            };
          }}
        >
          <UIArcIcon name="Search" size={14} tone="muted" />
          <Input
            label={section.filterPlaceholder}
            placeholder={section.filterPlaceholder}
            value={() => query.get()}
            onChange={(e: any) => query.set(String(e.value || ""))}
            style={() => ({
              w: "fill",
              minW: 0,
              grow: 1,
              h: 32,
              minH: 32,
              px: 0,
              py: 0,
              radius: 0,
              borderWidth: 0,
              bg: "#00000000",
              placeholderColor: t().textMuted,
              fontSize: 14,
              cursor: "text",
            })}
          />
          <Show when={() => query.get() !== ""}>
            <ButtonBase
              label="Clear filter"
              onClick={() => query.set("")}
              style={() => ({
                direction: "horizontal",
                align: "center",
                justify: "center",
                w: 24,
                minW: 24,
                h: 24,
                minH: 24,
                px: 0,
                py: 0,
                radius: 999,
                borderWidth: 0,
                shrink: 0,
                bg: "#00000000",
                cursor: "pointer",
                hover: { bg: t().surfaceMuted },
                animate: { colors: true },
              })}
            >
              <UIArcIcon name="X" size={14} tone="muted" />
            </ButtonBase>
          </Show>
        </Row>
        <Text
          label="nav-filter-count"
          style={() => ({
            fg: t().textMuted,
            fontSize: 11,
            fontWeight: 400,
            fontFeatures: "tnum",
            noWrap: true,
            shrink: 0,
          })}
        >
          {() => String(totalVisible())}
        </Text>
      </Row>

      <ScrollView
        label="gallery-nav-scroll"
        scrollbar={() => ({ thumbWidth: 6, trackWidth: 10, minLength: 28 })}
        style={() => ({
          w: "fill",
          h: "fill",
          minH: 0,
          grow: 1,
          px: 10,
          py: 2,
          gap: 2,
        })}
      >
        <Column style={{ w: "fill", gap: 2 }}>
          {section.id === "uiarc" ? (
            <Column style={{ w: "fill", gap: 2, pb: 4 }}>
              <Text
                style={() => ({
                  fg: t().textMuted,
                  fontSize: 12,
                  fontWeight: 500,
                  px: 8,
                  pt: 4,
                  pb: 2,
                  noWrap: true,
                })}
              >
                UIArc
              </Text>
              <ButtonBase
                label="nav-foundations"
                onClick={() => go("foundations", FOUNDATIONS_PAGE)}
                style={itemStyle(() => foundationsActive.get())}
              >
                <Row style={{ gap: 8, align: "center", minW: 0 }}>
                  <UIArcIcon name="Eye" size={14} tone="inherit" />
                  <Text style={{ fontSize: 14, noWrap: true }}>Foundations</Text>
                </Row>
              </ButtonBase>
            </Column>
          ) : null}

          <For each={visibleGroups} key={(group: GroupEntry) => group.id}>
            {(group: GroupEntry) => (
              <Column style={{ w: "fill", gap: 2, pt: 2 }}>
                <ButtonBase
                  label={"nav-group-" + group.title}
                  onClick={() => openState[group.id].set(!openState[group.id].get())}
                  style={sectionHeader()}
                >
                  <UIArcIcon
                    name="ChevronRight"
                    size={13}
                    tone="muted"
                    style={() => ({
                      rotate: isOpen(group) ? 90 : 0,
                      animate: { spring: "snappy", pose: true },
                    })}
                  />
                  <Text
                    style={() => ({
                      fg: t().textMuted,
                      fontSize: 12,
                      fontWeight: 500,
                      grow: 1,
                      minW: 0,
                      noWrap: true,
                    })}
                  >
                    {group.title}
                  </Text>
                  <Text
                    label={"nav-count-" + group.id}
                    style={() => ({
                      alignSelf: "center",
                      shrink: 0,
                      fg: t().textMuted,
                      fontSize: 12,
                      fontWeight: 400,
                      fontFeatures: "tnum",
                      noWrap: true,
                    })}
                  >
                    {() => String(visiblePages(group).length)}
                  </Text>
                </ButtonBase>
                <Show when={() => isOpen(group)}>
                  <Column style={{ w: "fill", gap: 1, pl: 10 }}>
                    <For each={() => visiblePages(group)} key={(page: PageEntry) => page.id}>
                      {(page: PageEntry) => (
                        <ButtonBase
                          label={"nav-" + page.id}
                          onClick={() => go(group.id, page.id)}
                          style={itemStyle(isItemActive(group.id, page.id))}
                        >
                          <Text style={{ fontSize: 14, noWrap: true, grow: 1, minW: 0 }}>
                            {page.title}
                          </Text>
                          {page.implemented ? null : (
                            <Text
                              style={() => ({
                                fg: t().textMuted,
                                fontSize: 10,
                                fontWeight: 500,
                                noWrap: true,
                                shrink: 0,
                              })}
                            >
                              TODO
                            </Text>
                          )}
                        </ButtonBase>
                      )}
                    </For>
                  </Column>
                </Show>
              </Column>
            )}
          </For>
        </Column>
      </ScrollView>

      <Column style={() => ({ w: "fill", shrink: 0, gap: 0 })}>
        <Box style={() => ({ w: "fill", h: 1, bg: t().borderSubtle })} />
        <Column
          style={() => ({
            w: "fill",
            px: 10,
            py: 8,
            gap: 2,
          })}
        >
          <Text
            style={() => ({
              fg: t().textMuted,
              fontSize: 11,
              fontWeight: 400,
              noWrap: true,
            })}
          >
            v0.6 dev · MyGo beta.17
          </Text>
          <Text
            style={() => ({
              fg: t().textSecondary,
              fontSize: 10,
              fontWeight: 400,
              noWrap: true,
            })}
          >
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
      </Column>
    </Column>
  );
}
