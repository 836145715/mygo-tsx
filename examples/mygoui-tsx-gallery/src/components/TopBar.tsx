import { ButtonBase, Column, Row, Show, Svg, Text, TitleBar } from "@mygo-tsx/core";
import type { Signal, StyleSpec } from "@mygo-tsx/core";
import {
  Accents,
  Kbd,
  themedTokens,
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
  const t = () => themedTokens(app);
  const vp = useViewport();

  const tabStyle = (active: () => boolean) => (): StyleSpec => {
    const tk = t();
    const stacked = vp.isStackedTabs();
    const phone = vp.isPhone();
    return {
      direction: "horizontal",
      align: "center",
      justify: "center",
      h: 34,
      minH: 34,
      px: stacked ? (phone ? 3 : 4) : 8,
      py: 0,
      radius: 9,
      borderWidth: 0,
      w: "fit",
      shrink: 0,
      cursor: "pointer",
      fontSize: stacked ? 12 : 14,
      fontWeight: 500,
      bg: active() ? tk.surfaceMuted : "#00000000",
      fg: active() ? tk.foreground : tk.textSecondary,
      hover: { bg: tk.surfaceMuted, fg: tk.foreground },
      animate: { colors: true },
    };
  };

  const tabRow = (mobile = false) => (
    <Row
      label="Gallery sections"
      role="tablist"
      style={() => ({
        direction: "horizontal",
        align: "center",
        gap: 4,
        shrink: 0,
        justify: mobile ? "spaceBetween" : "start",
        ...(mobile ? { w: "fill", minW: 0 } : {}),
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
              fontSize: vp.isStackedTabs() ? 12 : 14,
              noWrap: true,
            })}
          >
            {section.label}
          </Text>
        </ButtonBase>
      ))}
    </Row>
  );

  return (
    <Column
      label="gallery-topbar"
      style={() => ({
        w: "fill",
        shrink: 0,
        bg: t().background,
      })}
    >
      <TitleBar
        style={() => ({
          w: "fill",
          h: 52,
          minH: 52,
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
          label="MyGo UI Home"
          onClick={onHome}
          style={() => {
            const phone = vp.isPhone();
            const tk = t();
            return {
              direction: "horizontal",
              align: "center",
              gap: phone ? 5 : 7,
              minH: phone ? 30 : 34,
              pl: phone ? 2 : 4,
              pr: phone ? 4 : 8,
              py: 0,
              radius: 10,
              borderWidth: 0,
              w: "fit",
              shrink: 0,
              cursor: "pointer",
              bg: "#00000000",
              fg: tk.foreground,
              hover: { bg: tk.surfaceMuted },
              animate: { colors: true },
            };
          }}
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
              MyGo
            </Text>
          </Show>
          <Show when={() => !vp.isPhone()}>
            <Row
              label="brand-badge"
              style={() => {
                const tk = t();
                return {
                  direction: "horizontal",
                  align: "center",
                  justify: "center",
                  px: 5,
                  py: 1,
                  radius: 6,
                  borderWidth: 1,
                  shrink: 0,
                  bg: tk.dark ? "#5FA8D333" : "#5FA8D324",
                  borderColor: tk.dark ? "#8A86C08C" : "#8A86C073",
                };
              }}
            >
              <Text
                style={() => ({
                  fg: t().dark ? "#8FD0F4" : "#3B6E9C",
                  fontSize: 10,
                  fontWeight: 500,
                  letterSpacing: 0.2,
                  noWrap: true,
                })}
              >
                UI
              </Text>
            </Row>
          </Show>
        </ButtonBase>

        <Show when={() => !vp.isStackedTabs()}>
          <Row label="Gallery sections" role="tablist" style={() => ({ gap: 4, align: "center", shrink: 0, pl: 6 })}>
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
                    fontSize: 14,
                    noWrap: true,
                  })}
                >
                  {section.label}
                </Text>
              </ButtonBase>
            ))}
          </Row>
        </Show>

        <Row style={() => ({ grow: 1, minW: 0 })} />

        <Row
          label="Search trigger"
          accessHidden
          style={() => {
            const phone = vp.isPhone();
            const compact = vp.isCompact();
            const narrow = vp.isNarrowBar();
            const width = phone ? 30 : compact ? 84 : narrow ? 148 : 200;
            const height = phone ? 30 : 34;
            const tk = t();
            return {
              direction: "horizontal",
              align: "center",
              justify: phone ? "center" : "start",
              gap: phone ? 0 : 8,
              w: width,
              h: height,
              minH: height,
              pl: phone ? 0 : 8,
              pr: phone ? 0 : 10,
              py: 0,
              radius: 10,
              borderWidth: 1,
              shrink: 0,
              bg: tk.dark ? tk.surfaceMuted : tk.surface,
              borderColor: tk.border,
              fg: tk.textMuted,
              cursor: "pointer",
              hover: { borderColor: tk.borderStrong, fg: tk.textSecondary },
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
          label="Appearance"
          text={() => (vp.isCompact() ? "" : "Appearance")}
          variant="secondary"
          size="small"
          leading={<UIArcIcon name="SlidersHorizontal" size={14} tone="foreground" />}
          style={() => {
            const tk = t();
            const compact = vp.isCompact();
            const phone = vp.isPhone();
            const height = phone ? 30 : 34;
            return {
              h: height,
              minH: height,
              w: compact ? height : "fit",
              minW: compact ? height : undefined,
              px: compact ? 0 : 11,
              gap: compact ? 0 : 7,
              radius: 10,
              borderColor: tk.border,
              fontSize: 13,
              fontWeight: 500,
              bg: tk.surface,
              fg: tk.foreground,
              hover: { bg: tk.surfaceMuted, borderColor: tk.borderStrong },
            };
          }}
          onClick={() => {
            const idx = Accents.indexOf(app.accent.get() as AccentName);
            app.accent.set(Accents[(idx + 1) % Accents.length]);
          }}
        />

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
          label="Toggle motion"
          variant="secondary"
          size="small"
          leading={<UIArcIcon name="RotateCcw" size={14} tone="foreground" />}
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
          onClick={() => app.reduceMotion.set(!app.reduceMotion.get())}
        >
          {null}
        </UIArcButton>
      </TitleBar>
      <Show when={() => vp.isStackedTabs()}>
        <Row
          label="gallery-mobile-tabs"
          style={() => ({
            w: "fill",
            minH: 36,
            px: vp.isPhone() ? 8 : 12,
            py: 1,
            justify: "start",
            align: "center",
            gap: 4,
            shrink: 0,
            bg: t().background,
          })}
        >
          {tabRow(true)}
        </Row>
      </Show>
      <Show when={() => vp.isStackedTabs()}>
        <Row style={() => ({ w: "fill", h: 1, shrink: 0, bg: t().borderSubtle })} />
      </Show>
    </Column>
  );
}
