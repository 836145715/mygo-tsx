import { Box, ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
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
  section?: () => string;
}

export function PreviewTabs(props: PreviewTabsProps) {
  const { app, activeTab, previewKey, renderPreview, filename, section } = props;
  const t = () => themedTokens(app);
  const vp = useViewport();
  const layout = () => pageLayout(vp.width(), section ? section() : undefined);
  const resetNonce = signal(0);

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
  ) => {
    const fg = () => (active() ? t().foreground : t().textSecondary);
    return (
      <>
        <Row style={() => ({ direction: "horizontal", align: "center", gap: 6 })}>
          <UIArcIcon name={icon} size={15} style={() => ({ fg: fg() })} />
          <Text
            style={() => ({
              fg: fg(),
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
  };

  const renderTab = (id: string, label: string, icon: "Eye" | "Code") => {
    const active = () => activeTab.get() === id;
    return (
      <ButtonBase
        key={id}
        label={label}
        role="tab"
        accessSelected={active}
        onClick={() => activeTab.set(id)}
        style={tabStyle(active)}
      >
        {tabContent(active, label, icon)}
      </ButtonBase>
    );
  };

  const liveLabel = () => {
    const sec = section ? section() : "headless";
    if (sec === "blocks") return "Live block · sample data";
    if (sec === "screens") return "Live screen · desktop size";
    if (sec === "headless") return "";
    return "Live · keyboard ready";
  };

  const viewportIcon = (name: "Scan" | "Smartphone", active: boolean) => (
    <Row
      label={name === "Scan" ? "Desktop viewport" : "Phone viewport"}
      style={() => ({
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: 28,
        h: 28,
        minW: 28,
        minH: 28,
        shrink: 0,
        radius: 8,
        borderWidth: active ? 1 : 0,
        borderColor: t().border,
        bg: active ? t().surface : "#00000000",
        shadow: active ? t().shadows.resting : undefined,
      })}
    >
      <UIArcIcon name={name} size={14} tone={active ? "foreground" : "muted"} />
    </Row>
  );

  const isCardStage = () => {
    const sec = section ? section() : "headless";
    return sec === "headless" || sec === "uiarc" || sec === "";
  };

  return (
    <Column style={{ w: "fill", gap: 14 }}>
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          direction: "horizontal",
          align: "center",
          gap: vp.isPhone() ? 2 : 12,
          wrap: true,
          shrink: 0,
        })}
      >
        <Row
          role="tablist"
          label="Preview tabs"
          style={() => ({
            direction: "horizontal",
            align: "center",
            gap: vp.isPhone() ? 10 : 18,
            shrink: 0,
            borderWidth: 0,
            borderColor: t().borderSubtle,
          })}
        >
          {renderTab("preview", "Preview", "Eye")}
          {renderTab("code", "Code", "Code")}
        </Row>
        <Row style={{ grow: 1, minW: 0 }} />
        <Row
          style={() => ({
            direction: "horizontal",
            align: "center",
            gap: 8,
            wrap: true,
            pb: 4,
            shrink: 0,
          })}
        >
          <Show when={() => !vp.isPhone() && liveLabel() !== ""}>
            <Text
              style={() => ({
                fg: t().textMuted,
                fontSize: 12,
                fontWeight: 400,
                noWrap: true,
              })}
            >
              {() => liveLabel()}
            </Text>
          </Show>
          <Show when={() => !vp.isPhone() && activeTab.get() === "preview"}>
            <Row
              label="Preview viewport"
              style={() => ({
                direction: "horizontal",
                align: "center",
                gap: 2,
                p: 2,
                radius: 10,
                borderWidth: 1,
                borderColor: t().border,
                bg: t().surfaceMuted,
                shrink: 0,
              })}
            >
              {viewportIcon("Scan", true)}
              {viewportIcon("Smartphone", false)}
            </Row>
          </Show>
          <Show when={() => !vp.isPhone() && activeTab.get() === "preview"}>
            <ButtonBase
              label="Fullscreen preview"
              style={() => ({
                direction: "horizontal",
                align: "center",
                justify: "center",
                w: 30,
                h: 30,
                minW: 30,
                minH: 30,
                px: 0,
                py: 0,
                radius: 8,
                borderWidth: 0,
                shrink: 0,
                bg: "#00000000",
                cursor: "pointer",
                hover: { bg: t().surfaceMuted },
              })}
            >
              <UIArcIcon name="Maximize2" size={14} tone="secondary" />
            </ButtonBase>
          </Show>
          <ButtonBase
            label="Reset"
            style={() => ({
              direction: "horizontal",
              align: "center",
              justify: "center",
              gap: 6,
              h: 30,
              minH: 30,
              px: 10,
              py: 0,
              radius: 10,
              borderWidth: 0,
              shrink: 0,
              bg: "#00000000",
              cursor: "pointer",
              fg: t().textSecondary,
              hover: { bg: t().surfaceMuted, fg: t().foreground },
              animate: { colors: true },
            })}
            onClick={() => resetNonce.set(resetNonce.get() + 1)}
          >
            <UIArcIcon name="RotateCcw" size={13} tone="secondary" />
            <Text style={{ fontSize: 13, fontWeight: 500, noWrap: true }}>Reset</Text>
          </ButtonBase>
        </Row>
      </Row>

      <Show when={() => activeTab.get() === "preview"}>
        <Column
          label="preview-card"
          style={() => {
            const tk = t();
            const l = layout();
            if (!isCardStage()) {
              return {
                w: "fill",
                minW: 0,
                gap: 14,
              };
            }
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
          <Column style={{ w: "fill", minW: 0, gap: 14, align: "stretch" }}>
            <For
              each={() => [previewKey() + "|" + resetNonce.get()]}
              key={(raw: string) => raw}
            >
              {(raw: string) => renderPreview(raw.split("|")[0])}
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
