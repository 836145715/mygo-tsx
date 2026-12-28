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
    <Column style={() => ({ w: "fill", gap: 14, pb: 24 })}>
      <Column style={() => ({ w: "fill", gap: 4 })}>
        <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
          {() => {
            const cur = current();
            return cur ? "Headless / " + cur.group.title + " / " + cur.page.title : "Headless";
          }}
        </Text>
        <Text style={() => ({ fg: t().foreground, fontSize: 26, fontWeight: 600, noWrap: true })}>
          {() => {
            const cur = current();
            return cur ? cur.page.title : "Placeholder";
          }}
        </Text>
        <Text style={() => ({ fg: t().textSecondary, fontSize: 13, noWrap: false })}>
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
          p: 18,
          gap: 10,
          borderWidth: 1,
          borderColor: t().border,
          radius: 14,
          bg: t().surfaceMuted,
        })}
      >
        <Row style={() => ({ gap: 8, align: "center" })}>
          <Badge tone="warning" size="medium">
            TODO
          </Badge>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 13, noWrap: true })}>
            {() => {
              const cur = current();
              return cur ? cur.group.title + " — placeholder" : "Placeholder";
            }}
          </Text>
        </Row>
        <Text style={() => ({ fg: t().textSecondary, fontSize: 13, noWrap: false })}>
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
        <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: false })}>
          Preview, Code, API reference, Keyboard interactions, Accessibility and Related sections
          will be filled when this group is implemented.
        </Text>
      </Column>
    </Column>
  );
}
