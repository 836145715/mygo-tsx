import { Column, Row, Text } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { Badge, Palette, Separator, type Appearance } from "mygoui-tsx";
import { GROUPS, TOTAL_HEADLESS, findPage } from "../catalog";

export interface PlaceholderProps {
  activeGroup: Signal<string>;
  activePage: Signal<string>;
  app: Appearance;
}

export function PlaceholderPage(props: PlaceholderProps) {
  const { app } = props;
  const t = () => Palette(app.dark.get(), app.accent.get());
  const current = () => findPage(props.activeGroup.get(), props.activePage.get());
  const implementedCount = GROUPS.filter((g) => g.implemented).reduce((n, g) => n + g.pages.length, 0);
  return (
    <Column
      style={() => ({
        w: "fill",
        maxW: 860,
        alignSelf: "center",
        pt: 28,
        pb: 56,
        px: 28,
        gap: 28,
      })}
    >
      <Column style={{ w: "fill", gap: 12 }}>
        <Row
          style={() => ({
            direction: "horizontal",
            align: "center",
            gap: 6,
            w: "fill",
            shrink: 0,
          })}
        >
          <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
            Headless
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
          style={() => ({
            fg: t().foreground,
            fontSize: 32,
            fontWeight: 500,
            letterSpacing: -0.9,
            lineHeight: 1.15,
            noWrap: true,
          })}
        >
          {() => {
            const cur = current();
            return cur ? cur.page.title : "Placeholder";
          }}
        </Text>
        <Text
          style={() => ({
            fg: t().textSecondary,
            fontSize: 15,
            lineHeight: 1.5,
            maxW: 680,
            noWrap: false,
          })}
        >
          {() => {
            const cur = current();
            if (!cur) return "";
            return cur.page.title + " is listed in the mirrored mygoui Headless navigation. This page is a TODO placeholder for a later slice.";
          }}
        </Text>
      </Column>

      <Column
        style={() => ({
          w: "fill",
          p: 20,
          gap: 12,
          borderWidth: 1,
          borderColor: t().border,
          radius: 22,
          bg: t().surfaceMuted,
        })}
      >
        <Row style={() => ({ gap: 8, align: "center" })}>
          <Badge tone="warning" size="medium">
            TODO
          </Badge>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 14, fontWeight: 500, noWrap: true })}>
            {() => {
              const cur = current();
              return cur ? cur.group.title + " · placeholder" : "Placeholder";
            }}
          </Text>
        </Row>
        <Text style={() => ({ fg: t().textSecondary, fontSize: 14, lineHeight: 1.5, noWrap: false })}>
          {() =>
            "Progress: " +
            implementedCount +
            "/" +
            TOTAL_HEADLESS +
            " Headless examples implemented; Controls (9/9) complete, remaining " +
            (GROUPS.length - 1) +
            " groups are navigation placeholders."
          }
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
