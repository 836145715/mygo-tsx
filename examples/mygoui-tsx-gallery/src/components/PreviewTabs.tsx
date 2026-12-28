import { ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Signal, StyleSpec } from "@mygo-tsx/core";
import { Palette, type Appearance } from "mygoui-tsx";

export interface PreviewTabsProps {
  code: string;
  activeTab: Signal<string>;
  app: Appearance;
  preview: unknown;
}

export function PreviewTabs(props: PreviewTabsProps) {
  const { app, activeTab, code, preview } = props;
  const t = () => Palette(app.dark.get(), app.accent.get());
  const tabStyle = (active: () => boolean) => (): StyleSpec => ({
    h: 28,
    px: 12,
    radius: 7,
    borderWidth: 0,
    w: "fit",
    shrink: 0,
    fontWeight: 500,
    fontSize: 13,
    bg: active() ? t().accentSubtle : t().surfaceMuted,
    fg: active() ? t().accent : t().textSecondary,
    hover: { bg: active() ? t().accentSubtle : t().surfaceHover },
    animate: { colors: true },
  });
  return (
    <>
      <Row style={() => ({ gap: 8, align: "center" })}>
        <ButtonBase
          onClick={() => activeTab.set("preview")}
          style={tabStyle(() => activeTab.get() === "preview")}
        >
          <Text style={{ noWrap: true }}>Preview</Text>
        </ButtonBase>
        <ButtonBase
          onClick={() => activeTab.set("code")}
          style={tabStyle(() => activeTab.get() === "code")}
        >
          <Text style={{ noWrap: true }}>Code</Text>
        </ButtonBase>
      </Row>

      <Column
        style={() => ({
          w: "fill",
          minH: 190,
          borderWidth: 1,
          borderColor: t().border,
          radius: 14,
          bg: t().surface,
          overflow: "clip",
        })}
      >
        <Show
          when={() => activeTab.get() === "preview"}
          fallback={
            <Column style={() => ({ w: "fill", p: 14, gap: 8, bg: t().surfaceMuted })}>
              <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
                Equivalent TSX (mygoui-tsx Headless)
              </Text>
              <Text
                style={() => ({
                  fg: t().textSecondary,
                  fontSize: 12,
                  noWrap: false,
                })}
              >
                {code}
              </Text>
            </Column>
          }
        >
          {preview}
        </Show>
      </Column>
    </>
  );
}
