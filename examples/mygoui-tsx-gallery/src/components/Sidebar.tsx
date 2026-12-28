import { Box, ButtonBase, Column, Input, Row, ScrollView, Show, Text, signal } from "@mygo-tsx/core";
import type { Signal, StyleSpec } from "@mygo-tsx/core";
import { Palette, UIArcIcon, type Appearance } from "mygoui-tsx";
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
  const t = () => Palette(app.dark.get(), app.accent.get());
  const vp = useViewport();
  const query = signal("");
  const openState: Record<string, Signal<boolean>> = {};
  for (const group of section.groups) {
    openState[group.id] = signal(group.open);
  }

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

  const isActive = (groupId: string, pageId: string) => () =>
    activeGroup.get() === groupId && activePage.get() === pageId;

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
          px: 12,
          pt: 12,
          pb: 8,
          gap: 8,
          align: "center",
          shrink: 0,
        })}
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
            h: 34,
            minH: 34,
            radius: 10,
            borderWidth: 1,
            borderColor: t().border,
            bg: t().dark ? t().surfaceMuted : t().surface,
            placeholderColor: t().textMuted,
            fontSize: 12,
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
              w: 22,
              minW: 22,
              h: 22,
              minH: 22,
              px: 0,
              py: 0,
              radius: 6,
              borderWidth: 0,
              shrink: 0,
              bg: "#00000000",
              cursor: "pointer",
              hover: { bg: t().surfaceHover },
              animate: { colors: true },
            })}
          >
            <UIArcIcon name="X" size={12} tone="muted" />
          </ButtonBase>
        </Show>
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
        keepScrollbars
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
                style={itemStyle(
                  () => activeGroup.get() === "foundations" && activePage.get() === FOUNDATIONS_PAGE
                )}
              >
                <Row style={{ gap: 8, align: "center", minW: 0 }}>
                  <UIArcIcon name="Eye" size={14} tone="inherit" />
                  <Text style={{ fontSize: 14, noWrap: true }}>Foundations</Text>
                </Row>
              </ButtonBase>
            </Column>
          ) : null}

          {section.groups.map((group: GroupEntry) => (
            <Show when={() => groupVisible(group)}>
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
                  <Box
                    label={"nav-count-" + group.id}
                    style={() => ({ shrink: 0, direction: "horizontal", align: "center" })}
                  >
                    <Text
                      style={() => ({
                        fg: t().textMuted,
                        fontSize: 12,
                        fontWeight: 400,
                        fontFeatures: "tnum",
                        noWrap: true,
                      })}
                    >
                      {() => String(visiblePages(group).length)}
                    </Text>
                  </Box>
                </ButtonBase>
                <Show when={() => isOpen(group)}>
                  <Column style={{ w: "fill", gap: 1, pl: 10 }}>
                    {group.pages.map((page) => (
                      <Show when={() => matches(group, page)}>
                        <ButtonBase
                          label={"nav-" + page.id}
                          onClick={() => go(group.id, page.id)}
                          style={itemStyle(isActive(group.id, page.id))}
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
                      </Show>
                    ))}
                  </Column>
                </Show>
              </Column>
            </Show>
          ))}
        </Column>
      </ScrollView>

      <Column style={() => ({ w: "fill", shrink: 0, gap: 0 })}>
        <Box style={() => ({ w: "fill", h: 1, bg: t().borderSubtle })} />
        <Column
          style={() => ({
            w: "fill",
            px: 14,
            py: 10,
            gap: 3,
          })}
        >
          <Text
            style={() => ({
              fg: t().textSecondary,
              fontSize: 11,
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
          <Text
            style={() => ({
              fg: t().textMuted,
              fontSize: 11,
              fontWeight: 400,
              noWrap: true,
            })}
          >
            v0.3.0 · MyGo beta.17 · UIArc layer
          </Text>
        </Column>
      </Column>
    </Column>
  );
}
