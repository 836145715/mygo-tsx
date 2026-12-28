import { ButtonBase, Column, Row, Show, Svg, Text } from "@mygo-tsx/core";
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
import { SECTIONS, type SectionId } from "../catalog";
import { useViewport } from "../responsive";

export interface TopBarProps {
  app: Appearance;
  activeSection: Signal<string>;
  sidebarOpen: () => boolean;
  onToggleSidebar: () => void;
  onSelectSection: (sectionId: SectionId) => void;
  onHome: () => void;
}

export function TopBar(props: TopBarProps) {
  const { app, activeSection, sidebarOpen, onToggleSidebar, onSelectSection, onHome } = props;
  const t = () => Palette(app.dark.get(), app.accent.get());
  const vp = useViewport();

  const tabStyle = (active: () => boolean) => (): StyleSpec => {
    const tk = t();
    const stacked = vp.isStackedTabs();
    const phone = vp.isPhone();
    return {
      direction: "horizontal",
      align: "center",
      justify: "center",
      h: stacked ? 30 : 34,
      minH: stacked ? 30 : 34,
      px: stacked ? (phone ? 5 : 6) : 10,
      py: 0,
      radius: stacked ? 8 : 9,
      borderWidth: 0,
      w: "fit",
      shrink: 0,
      cursor: "pointer",
      fontSize: stacked ? (phone ? 11 : 12) : 14,
      fontWeight: 500,
      bg: active() ? tk.surfaceMuted : "#00000000",
      fg: active() ? tk.foreground : tk.textSecondary,
      hover: { bg: tk.surfaceMuted, fg: tk.foreground },
      animate: { colors: true },
    };
  };

  const tabRow = (
    <Row
      label="Gallery sections"
      role="tablist"
      style={() => ({
        direction: "horizontal",
        align: "center",
        gap: 4,
        shrink: 0,
      })}
    >
      {SECTIONS.map((section) => (
        <ButtonBase
          key={section.id}
          label={"tab-" + section.label}
          role="tab"
          accessSelected={() => activeSection.get() === section.id}
          onClick={() => onSelectSection(section.id)}
          style={tabStyle(() => activeSection.get() === section.id)}
        >
          <Text
            style={() => ({
              fontSize: vp.isStackedTabs() ? (vp.isPhone() ? 11 : 12) : 14,
              noWrap: true,
            })}
          >
            {section.label}
          </Text>
        </ButtonBase>
      ))}
    </Row>
  );

  const compactButton = (): StyleSpec => {
    const narrow = vp.isNarrowBar();
    const phone = vp.isPhone();
    return {
      h: phone ? 30 : 34,
      minH: phone ? 30 : 34,
      w: narrow ? (phone ? 30 : 34) : "fit",
      minW: narrow ? (phone ? 30 : 34) : undefined,
      px: narrow ? 0 : 10,
      gap: narrow ? 0 : 8,
      radius: 10,
      fontSize: 13,
      fontWeight: 500,
    };
  };

  return (
    <Column
      label="gallery-topbar"
      style={() => ({
        w: "fill",
        shrink: 0,
        bg: t().background,
      })}
    >
      <Row
        style={() => ({
          w: "fill",
          h: 52,
          minH: 52,
          px: vp.isPhone() ? 8 : 12,
          gap: vp.isPhone() ? 4 : 8,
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
                sidebarOpen() ? UIARC_ICONS.PanelLeftClose : UIARC_ICONS.PanelLeftOpen
              }
              size={16}
              tone="secondary"
            />
          }
          style={() => ({
            w: vp.isPhone() ? 30 : 34,
            minW: vp.isPhone() ? 30 : 34,
            h: vp.isPhone() ? 30 : 34,
            minH: vp.isPhone() ? 30 : 34,
            px: 0,
            gap: 0,
            radius: 10,
            borderWidth: 0,
          })}
          onClick={onToggleSidebar}
        >
          {null}
        </UIArcButton>

        <ButtonBase
          label="mygoui-tsx Gallery"
          onClick={onHome}
          style={() => ({
            direction: "horizontal",
            align: "center",
            gap: 7,
            h: 34,
            minH: 34,
            px: vp.isPhone() ? 4 : 6,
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
          <Show when={() => !vp.isPhone()}>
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
          </Show>
          <Show when={() => !vp.isPhone()}>
            <Badge label="brand-badge" tone="violet" size="small">
              UIArc
            </Badge>
          </Show>
        </ButtonBase>

        <Show when={() => !vp.isStackedTabs()}>
          <Row style={{ pl: 6 }}>{tabRow}</Row>
        </Show>

        <Row style={() => ({ grow: 1, minW: 0 })} />

        <Row
          label="Search trigger"
          accessHidden
          style={() => {
            const phone = vp.isPhone();
            const compact = vp.isCompact();
            const narrow = vp.isNarrowBar();
            const width = phone ? 34 : compact ? 84 : narrow ? 148 : 150;
            const height = phone ? 30 : 34;
            return {
              direction: "horizontal",
              align: "center",
              justify: phone ? "center" : "start",
              gap: phone ? 0 : 8,
              w: width,
              h: height,
              minH: height,
              px: phone ? 0 : 8,
              py: 0,
              radius: 10,
              borderWidth: 1,
              shrink: 0,
              bg: t().dark ? t().surfaceMuted : t().surface,
              borderColor: t().border,
              cursor: "pointer",
              hover: { borderColor: t().borderStrong, bg: t().surfaceMuted },
              animate: { colors: true },
            };
          }}
        >
          <UIArcIcon name="Search" size={14} tone="muted" />
          <Show when={() => !vp.isPhone()}>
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
          </Show>
          <Show when={() => !vp.isCompact()}>
            <Kbd subtle>Ctrl K</Kbd>
          </Show>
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
          style={() => {
            const size = vp.isPhone() ? 30 : 34;
            return {
              h: size,
              minH: size,
              w: size,
              minW: size,
              px: 0,
              gap: 0,
              radius: 10,
            };
          }}
          onClick={() => app.dark.set(!app.dark.get())}
        >
          {null}
        </UIArcButton>
        <UIArcButton
          label="Next accent"
          text={() => (vp.isNarrowBar() ? "" : "Next accent")}
          variant="secondary"
          size="small"
          leading={
            <Show when={() => vp.isNarrowBar()}>
              <UIArcIcon name="SlidersHorizontal" size={15} tone="foreground" />
            </Show>
          }
          style={compactButton}
          onClick={() => {
            const idx = Accents.indexOf(app.accent.get() as AccentName);
            app.accent.set(Accents[(idx + 1) % Accents.length]);
          }}
        />
        <UIArc.Button
          label="Toggle motion"
          text={() => (vp.isNarrowBar() ? "" : "Toggle motion")}
          variant="secondary"
          size="small"
          leading={
            <Show when={() => vp.isNarrowBar()}>
              <UIArcIcon name="RotateCcw" size={15} tone="foreground" />
            </Show>
          }
          style={compactButton}
          onClick={() => app.reduceMotion.set(!app.reduceMotion.get())}
        />
      </Row>
      <Show when={() => vp.isStackedTabs()}>
        <Row
          label="gallery-mobile-tabs"
          style={() => ({
            w: "fill",
            h: 36,
            minH: 36,
            px: vp.isPhone() ? 8 : 12,
            py: 0,
            justify: "start",
            align: "center",
            gap: 4,
            shrink: 0,
            bg: t().background,
          })}
        >
          {tabRow}
        </Row>
      </Show>
      <Show when={() => vp.isStackedTabs()}>
        <Row style={() => ({ w: "fill", h: 1, shrink: 0, bg: t().borderSubtle })} />
      </Show>
    </Column>
  );
}
