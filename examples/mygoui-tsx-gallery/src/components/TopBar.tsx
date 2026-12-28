import { ButtonBase, Row, Svg, Text } from "@mygo-tsx/core";
import type { Signal, StyleSpec } from "@mygo-tsx/core";
import {
  Accents,
  Badge,
  Kbd,
  Palette,
  UIArc,
  UIArcButton,
  UIArcIcon,
  UIARC_ICONS,
  type AccentName,
  type Appearance,
} from "mygoui-tsx";

export interface TopBarProps {
  app: Appearance;
  activeGroup: Signal<string>;
  sidebarVisible: Signal<boolean>;
  onGo: (groupId: string, pageId: string) => void;
}

export function TopBar(props: TopBarProps) {
  const { app, activeGroup, sidebarVisible, onGo } = props;
  const t = () => Palette(app.dark.get(), app.accent.get());

  const tabStyle = (active: () => boolean) => (): StyleSpec => {
    const tk = t();
    return {
      direction: "horizontal",
      align: "center",
      justify: "center",
      h: 34,
      minH: 34,
      px: 10,
      py: 0,
      radius: 9,
      borderWidth: 0,
      w: "fit",
      shrink: 0,
      cursor: "pointer",
      fontSize: 14,
      fontWeight: 500,
      bg: active() ? tk.surfaceMuted : "#00000000",
      fg: active() ? tk.foreground : tk.textSecondary,
      hover: { bg: tk.surfaceMuted, fg: tk.foreground },
      animate: { colors: true },
    };
  };

  const compactButton = () => ({
    h: 34,
    minH: 34,
    px: 10,
    radius: 10,
    fontSize: 13,
    fontWeight: 500,
  });

  const home = () => onGo("controls", "button");

  return (
    <Row
      label="gallery-topbar"
      style={() => ({
        w: "fill",
        h: 52,
        minH: 52,
        px: 12,
        gap: 8,
        align: "center",
        shrink: 0,
        bg: t().background,
      })}
    >
      <UIArcButton
        label="Toggle sidebar"
        variant="ghost"
        size="small"
        leading={
          <UIArcIcon
            svg={() =>
              sidebarVisible.get()
                ? UIARC_ICONS.PanelLeftClose
                : UIARC_ICONS.PanelLeftOpen
            }
            size={16}
            tone="secondary"
          />
        }
        style={() => ({
          w: 34,
          minW: 34,
          h: 34,
          minH: 34,
          px: 0,
          gap: 0,
          radius: 10,
          borderWidth: 0,
        })}
        onClick={() => sidebarVisible.set(!sidebarVisible.get())}
      >
        {null}
      </UIArcButton>

      <ButtonBase
        label="mygoui-tsx Gallery"
        onClick={home}
        style={() => ({
          direction: "horizontal",
          align: "center",
          gap: 7,
          h: 34,
          minH: 34,
          px: 6,
          py: 0,
          radius: 10,
          borderWidth: 0,
          w: "fit",
          shrink: 0,
          cursor: "pointer",
          bg: "#00000000",
          fg: t().foreground,
          hover: { bg: t().surfaceMuted },
          animate: { colors: true },
        })}
      >
        <Svg
          svg={UIARC_ICONS.Brand}
          label="brand-mark"
          style={{ w: 22, h: 19, shrink: 0 }}
        />
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: 15,
            fontWeight: 500,
            letterSpacing: -0.35,
            noWrap: true,
          })}
        >
          mygoui-tsx Gallery
        </Text>
        <Badge label="brand-badge" tone="violet" size="small">
          UIArc
        </Badge>
      </ButtonBase>

      <Row style={{ direction: "horizontal", align: "center", gap: 4, pl: 6 }}>
        <ButtonBase
          label="tab-Headless"
          onClick={() => onGo("controls", "button")}
          style={tabStyle(() => activeGroup.get() !== "uiarc")}
        >
          <Text style={{ fontSize: 14, noWrap: true }}>Headless</Text>
        </ButtonBase>
        <ButtonBase
          label="tab-UIArc"
          onClick={() => onGo("uiarc", "foundations")}
          style={tabStyle(() => activeGroup.get() === "uiarc")}
        >
          <Text style={{ fontSize: 14, noWrap: true }}>UIArc</Text>
        </ButtonBase>
      </Row>

      <Row style={{ grow: 1 }} />

      <Row
        label="Search trigger"
        accessHidden
        style={() => ({
          direction: "horizontal",
          align: "center",
          gap: 8,
          w: 150,
          h: 34,
          minH: 34,
          px: 8,
          py: 0,
          radius: 10,
          borderWidth: 1,
          shrink: 0,
          bg: t().dark ? t().surfaceMuted : t().surface,
          borderColor: t().border,
          cursor: "pointer",
          hover: { borderColor: t().borderStrong, bg: t().surfaceMuted },
          animate: { colors: true },
        })}
      >
        <UIArcIcon name="Search" size={14} tone="muted" />
        <Text
          style={() => ({
            fg: t().textMuted,
            fontSize: 13,
            noWrap: true,
            grow: 1,
          })}
        >
          Search
        </Text>
        <Kbd subtle>Ctrl K</Kbd>
      </Row>

      <UIArcButton
        label="Toggle theme"
        variant="secondary"
        size="small"
        leading={
          <UIArcIcon
            svg={() => (app.dark.get() ? UIARC_ICONS.Moon : UIARC_ICONS.Sun)}
            size={16}
            tone="foreground"
          />
        }
        style={() => ({
          h: 34,
          minH: 34,
          w: 34,
          minW: 34,
          px: 0,
          gap: 0,
          radius: 10,
        })}
        onClick={() => app.dark.set(!app.dark.get())}
      >
        {null}
      </UIArcButton>
      <UIArcButton
        label="Next accent"
        text="Next accent"
        variant="secondary"
        size="small"
        style={compactButton}
        onClick={() => {
          const idx = Accents.indexOf(app.accent.get() as AccentName);
          app.accent.set(Accents[(idx + 1) % Accents.length]);
        }}
      />
      <UIArc.Button
        label="Toggle motion"
        text="Toggle motion"
        variant="secondary"
        size="small"
        style={compactButton}
        onClick={() => app.reduceMotion.set(!app.reduceMotion.get())}
      />
    </Row>
  );
}
