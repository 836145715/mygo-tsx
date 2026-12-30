import { Column, Row, Text } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { Badge, themedTokens, Separator, type Appearance } from "mygoui-tsx";
import {
  TOTAL_BLOCKS,
  TOTAL_HEADLESS,
  TOTAL_SCREENS,
  TOTAL_UIARC,
  findPage,
  findSection,
} from "../catalog";
import { pageLayout, useViewport } from "../responsive";

export interface PlaceholderProps {
  activeGroup: Signal<string>;
  activePage: Signal<string>;
  sectionId: Signal<string>;
  app: Appearance;
}

export function PlaceholderPage(props: PlaceholderProps) {
  const { app } = props;
  const t = () => themedTokens(app);
  const vp = useViewport();
  const layout = () => pageLayout(vp.width());
  const section = () => findSection(props.sectionId.get()) || findSection("headless")!;
  const current = () => findPage(props.sectionId.get(), props.activeGroup.get(), props.activePage.get());

  const progress = () => {
    const id = props.sectionId.get();
    const implementedIn = (sectionId: string) => {
      const sec = findSection(sectionId);
      if (!sec) return 0;
      return sec.groups.reduce(
        (n, grp) => n + grp.pages.filter((pg) => pg.implemented).length,
        0
      );
    };
    switch (id) {
      case "headless":
        return (
          "Progress: " +
          implementedIn("headless") +
          "/" +
          TOTAL_HEADLESS +
          " Headless examples implemented; Controls, Inputs & Forms, Pickers, Disclosure & Navigation, Overlays & Menus, Display, Collections, Commands & Search, Gestures & Drop, Editing & Pickers, Panels & Activity and Motion include real pages, while remaining groups are navigation placeholders."
        );
      case "uiarc":
        return (
          "Progress: " +
          implementedIn("uiarc") +
          "/" +
          TOTAL_UIARC +
          " UIArc components have real previews wired; the remaining component pages are navigation placeholders."
        );
      case "blocks":
        return (
          "Progress: " +
          implementedIn("blocks") +
          "/" +
          TOTAL_BLOCKS +
          " Blocks implemented as composed mygoui-tsx templates."
        );
      case "screens":
        return (
          "Progress: " +
          implementedIn("screens") +
          "/" +
          TOTAL_SCREENS +
          " Screens implemented as composed mygoui-tsx templates."
        );
      default:
        return "Icons tab is a navigation placeholder for the dynamic Lucide icon browser in mygoui.";
    }
  };

  return (
    <Column
      label="page-content"
      style={() => {
        const l = layout();
        return {
          w: "fill",
          minW: 0,
          maxW: 860,
          alignSelf: "center",
          pt: l.pt,
          pb: l.pb,
          px: l.px,
          gap: l.gap,
        };
      }}
    >
      <Column style={{ w: "fill", minW: 0, gap: 12 }}>
        <Row
          style={() => ({
            direction: "horizontal",
            align: "center",
            gap: 6,
            w: "fill",
            minW: 0,
            shrink: 0,
            wrap: true,
          })}
        >
          <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
            {() => section().label}
          </Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>/</Text>
          <Text
            style={() => ({
              fg: t().textMuted,
              fontSize: 12,
              fontWeight: 400,
              noWrap: true,
            })}
          >
            {() => {
              const cur = current();
              return cur ? cur.group.title : "";
            }}
          </Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>/</Text>
          <Text
            style={() => ({
              fg: t().textSecondary,
              fontSize: 12,
              fontWeight: 500,
              noWrap: true,
            })}
          >
            {() => {
              const cur = current();
              return cur ? cur.page.title : "Placeholder";
            }}
          </Text>
        </Row>
        <Text
          label="page-title"
          style={() => {
            const l = layout();
            return {
              fg: t().foreground,
              fontSize: l.titleSize,
              fontWeight: 500,
              letterSpacing: l.titleTracking,
              lineHeight: 1.15,
              noWrap: false,
            };
          }}
        >
          {() => {
            const cur = current();
            return cur ? cur.page.title : "Placeholder";
          }}
        </Text>
        <Text
          style={() => {
            const l = layout();
            return {
              fg: t().textSecondary,
              fontSize: l.summarySize,
              lineHeight: 1.5,
              maxW: 680,
              noWrap: false,
            };
          }}
        >
          {() => {
            const cur = current();
            if (!cur) return "";
            return (
              cur.page.title +
              " is listed in the mirrored mygoui " +
              cur.section.label +
              " navigation. This page is a TODO placeholder for a later slice."
            );
          }}
        </Text>
      </Column>

      <Column
        style={() => {
          const l = layout();
          return {
            w: "fill",
            minW: 0,
            p: l.cardPadding,
            gap: 12,
            borderWidth: 1,
            borderColor: t().border,
            radius: l.cardRadius,
            bg: t().surfaceMuted,
          };
        }}
      >
        <Row style={() => ({ gap: 8, align: "center", w: "fill", wrap: true })}>
          <Badge tone="warning" size="medium">
            TODO
          </Badge>
          <Text
            style={() => ({
              fg: t().textSecondary,
              fontSize: 14,
              fontWeight: 500,
              noWrap: false,
              grow: 1,
            })}
          >
            {() => {
              const cur = current();
              return cur ? cur.group.title + " · placeholder" : "Placeholder";
            }}
          </Text>
        </Row>
        <Text style={() => ({ fg: t().textSecondary, fontSize: 14, lineHeight: 1.5, noWrap: false })}>
          {progress}
        </Text>
        <Separator label="placeholder-sep" />
        <Text style={() => ({ fg: t().textMuted, fontSize: 13, lineHeight: 1.5, noWrap: false })}>
          Preview, Code, API reference, Keyboard interactions, Accessibility and Related sections
          will be filled when this group is implemented.
        </Text>
      </Column>
    </Column>
  );
}
