import { ButtonBase, Column, Row, ScrollView, Text } from "@mygo-tsx/core";
import type { Signal, StyleSpec } from "@mygo-tsx/core";
import { Badge, Palette, type Appearance } from "mygoui-tsx";
import { GROUPS, type GroupEntry } from "../catalog";

export interface SidebarProps {
  app: Appearance;
  activeGroup: Signal<string>;
  activePage: Signal<string>;
  onNavigate: (groupId: string, pageId: string) => void;
}

export function Sidebar(props: SidebarProps) {
  const { app, activeGroup, activePage, onNavigate } = props;
  const t = () => Palette(app.dark.get(), app.accent.get());
  const go = (groupId: string, pageId: string) => onNavigate(groupId, pageId);
  const isActive = (groupId: string, pageId: string) => () =>
    activeGroup.get() === groupId && activePage.get() === pageId;
  const navButtonStyle = (active: () => boolean) => (): StyleSpec => ({
    w: "fill",
    h: 26,
    px: 8,
    py: 0,
    radius: 6,
    borderWidth: 0,
    direction: "horizontal",
    align: "center",
    justify: "spaceBetween",
    gap: 6,
    bg: active() ? t().accentSubtle : "#00000000",
    fg: active() ? t().accent : t().textSecondary,
    hover: { bg: t().surfaceHover },
    animate: { colors: true },
  });
  return (
    <ScrollView
      label="gallery-nav"
      style={() => ({ w: 224, h: "fill", bg: t().surfaceMuted, py: 8, px: 8, gap: 4 })}
    >
      <Column style={{ w: "fill", gap: 4 }}>
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 600, noWrap: true })}>
          UIArc
        </Text>
        <ButtonBase
          label="nav-foundations"
          onClick={() => go("uiarc", "foundations")}
          style={navButtonStyle(() => activeGroup.get() === "uiarc")}
        >
          <Text style={{ fontSize: 12, noWrap: true }}>Foundations</Text>
        </ButtonBase>
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 600, noWrap: true })}>
          Headless
        </Text>
        {GROUPS.map((group: GroupEntry) => (
          <Column key={group.id} style={{ w: "fill", gap: 1 }}>
            <Row
              label={"nav-group-" + group.title}
              style={() => ({
                w: "fill",
                px: 4,
                py: 3,
                gap: 6,
                align: "center",
                justify: "spaceBetween",
              })}
            >
              <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontWeight: 600, noWrap: true })}>
                {group.title}
              </Text>
              <Badge
                label={"nav-count-" + group.id}
                tone={group.implemented ? "success" : "neutral"}
                size="small"
              >
                {String(group.pages.length)}
              </Badge>
            </Row>
            {group.pages.map((page) => (
              <ButtonBase
                key={page.id}
                label={"nav-" + page.id}
                onClick={() => go(group.id, page.id)}
                style={navButtonStyle(isActive(group.id, page.id))}
              >
                <Text style={{ fontSize: 12, noWrap: true }}>{page.title}</Text>
                {group.implemented ? null : (
                  <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: true })}>
                    TODO
                  </Text>
                )}
              </ButtonBase>
            ))}
          </Column>
        ))}
      </Column>
    </ScrollView>
  );
}
