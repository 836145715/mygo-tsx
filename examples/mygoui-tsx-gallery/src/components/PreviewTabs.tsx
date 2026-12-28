import { Box, ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Signal, StyleSpec } from "@mygo-tsx/core";
import { Palette, UIArcIcon, mixOklab, type Appearance } from "mygoui-tsx";
import { CodeBlock } from "./CodeBlock";

export interface PreviewTabsProps {
  code: string;
  activeTab: Signal<string>;
  app: Appearance;
  preview: unknown;
  filename?: string;
}

export function PreviewTabs(props: PreviewTabsProps) {
  const { app, activeTab, code, preview, filename } = props;
  const t = () => Palette(app.dark.get(), app.accent.get());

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
        style={() => ({
          w: "fill",
          direction: "horizontal",
          align: "center",
          gap: 18,
          shrink: 0,
        })}
      >
        <ButtonBase
          label="Preview"
          onClick={() => activeTab.set("preview")}
          style={tabStyle(() => activeTab.get() === "preview")}
        >
          {tabContent(() => activeTab.get() === "preview", "Preview", "Eye")}
        </ButtonBase>
        <ButtonBase
          label="Code"
          onClick={() => activeTab.set("code")}
          style={tabStyle(() => activeTab.get() === "code")}
        >
          {tabContent(() => activeTab.get() === "code", "Code", "Code")}
        </ButtonBase>
      </Row>

      <Show when={() => activeTab.get() === "preview"}>
        <Column
          style={() => {
            const tk = t();
            return {
              w: "fill",
              minH: 240,
              radius: 22,
              borderWidth: 1,
              borderColor: tk.border,
              p: 28,
              align: "center",
              justify: "center",
              overflow: "clip",
              bg: tk.dark ? mixOklab(tk.background, tk.surface, 0.65) : tk.surfaceMuted,
              animate: { colors: true },
            };
          }}
        >
          <Column style={{ w: "fill", gap: 14 }}>{preview}</Column>
        </Column>
      </Show>

      <Show when={() => activeTab.get() === "code"}>
        <CodeBlock
          app={app}
          code={code}
          filename={filename || "example.tsx"}
          language="tsx"
          caption="Equivalent TSX (mygoui-tsx UIArc)"
        />
      </Show>
    </Column>
  );
}
