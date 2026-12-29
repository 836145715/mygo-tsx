import { Box, ButtonBase, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Signal, StyleSpec } from "@mygo-tsx/core";
import { UIArcIcon, mixOklab, themedTokens, type Appearance } from "mygoui-tsx";
import { CodeBlock } from "./CodeBlock";
import { pageLayout, useViewport } from "../responsive";

export interface PreviewTabsProps {
  code: () => string;
  activeTab: Signal<string>;
  app: Appearance;
  previewKey: () => string;
  renderPreview: (moduleId: string) => unknown;
  filename?: () => string;
}

export function PreviewTabs(props: PreviewTabsProps) {
  const { app, activeTab, previewKey, renderPreview, filename } = props;
  const t = () => themedTokens(app);
  const vp = useViewport();
  const layout = () => pageLayout(vp.width());

  const tabStyle = (active: () => boolean) => (): StyleSpec => {
    const tk = t();
    return {
      direction: "vertical",
      align: "center",
      justify: "spaceBetween",
      h: 38,
      minH: 38,
      px: 4,
      py: 0,
      w: "fit",
      shrink: 0,
      borderWidth: 0,
      bg: "#00000000",
      cursor: "pointer",
      fg: active() ? tk.foreground : tk.textSecondary,
      hover: { fg: tk.foreground },
      animate: { colors: true },
    };
  };

  const tabContent = (
    active: () => boolean,
    label: string,
    icon: "Eye" | "Code"
  ) => (
    <>
      <Row style={() => ({ direction: "horizontal", align: "center", gap: 6 })}>
        <UIArcIcon
          name={icon}
          size={14}
          style={() => ({
            fg: active() ? t().foreground : t().textSecondary,
          })}
        />
        <Text
          style={() => ({
            fg: active() ? t().foreground : t().textSecondary,
            fontSize: 14,
            fontWeight: 500,
            noWrap: true,
          })}
        >
          {label}
        </Text>
      </Row>
      <Box
        style={() => ({
          w: "fill",
          h: 2,
          radius: 1,
          shrink: 0,
          bg: active() ? t().foreground : "#00000000",
          animate: { colors: true },
        })}
      />
    </>
  );

  return (
    <Column style={{ w: "fill", gap: 14 }}>
      <Row
        role="tablist"
        label="Preview tabs"
        style={() => ({
          w: "fill",
          minW: 0,
          direction: "horizontal",
          align: "center",
          gap: vp.isPhone() ? 10 : 18,
          shrink: 0,
        })}
      >
        <ButtonBase
          label="Preview"
          role="tab"
          accessSelected={() => activeTab.get() === "preview"}
          onClick={() => activeTab.set("preview")}
          style={tabStyle(() => activeTab.get() === "preview")}
        >
          {tabContent(() => activeTab.get() === "preview", "Preview", "Eye")}
        </ButtonBase>
        <ButtonBase
          label="Code"
          role="tab"
          accessSelected={() => activeTab.get() === "code"}
          onClick={() => activeTab.set("code")}
          style={tabStyle(() => activeTab.get() === "code")}
        >
          {tabContent(() => activeTab.get() === "code", "Code", "Code")}
        </ButtonBase>
      </Row>

      <Show when={() => activeTab.get() === "preview"}>
        <Column
          label="preview-card"
          style={() => {
            const tk = t();
            const l = layout();
            return {
              w: "fill",
              minW: 0,
              minH: l.cardMinHeight,
              radius: l.cardRadius,
              borderWidth: 1,
              borderColor: tk.border,
              p: l.cardPadding,
              align: "center",
              justify: "center",
              overflow: "clip",
              bg: tk.dark ? mixOklab(tk.background, tk.surface, 0.65) : tk.surfaceMuted,
              animate: { colors: true },
            };
          }}
        >
          <Column style={{ w: "fill", minW: 0, gap: 14 }}>
            <For each={() => [previewKey()]} key={(id: string) => id}>
              {(id: string) => renderPreview(id)}
            </For>
          </Column>
        </Column>
      </Show>

      <Show when={() => activeTab.get() === "code"}>
        <For each={() => [props.code()]} key={(code: string) => code}>
          {(code: string) => (
            <CodeBlock
              app={app}
              code={code}
              filename={filename ? filename() : "example.tsx"}
              language="tsx"
              caption="Equivalent TSX (mygoui-tsx UIArc)"
            />
          )}
        </For>
      </Show>
    </Column>
  );
}
