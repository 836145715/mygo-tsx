import { Box, ButtonBase, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import type { Appearance } from "../appearance";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { Accents, Palette, TypeScale, type AccentName } from "../theme";
import { UIArcButton } from "./button";
import { UIArcIcon, UIARC_ICONS } from "./icons";
import { uiarcControlMotion, uiarcReduce } from "./controls-helpers";
import { uiarcMotion, uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcThemeSwitchProps {
  appearance?: Appearance;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  key?: string | number;
}

/**
 * Reference ThemeSwitch: 38px secondary icon toggle with Moon (dark) / Sun
 * (light) glyph, togglebutton role and checked state bound to appearance.dark.
 */
export function UIArcThemeSwitch(props: UIArcThemeSwitchProps = {}): unknown {
  const { app, t, reduce } = uiarcTheme();
  const appearance = props.appearance || app;
  return (
    <ButtonBase
      label={props.label !== undefined ? props.label : "Dark mode"}
      role="togglebutton"
      checked={() => appearance.dark.get()}
      style={mergeStyle(
        (): StyleSpec => {
          const tk = t();
          const red = uiarcReduce(reduce);
          return {
            direction: "horizontal",
            align: "center",
            justify: "center",
            w: 38,
            minW: 38,
            h: 38,
            minH: 38,
            px: 0,
            py: 0,
            radius: 12,
            borderWidth: 1,
            borderColor: tk.border,
            bg: tk.surface,
            fg: tk.foreground,
            cursor: "pointer",
            shrink: 0,
            alignSelf: "center",
            hover: {
              bg: tk.surfaceMuted,
              borderColor: tk.borderStrong,
              shadow: tk.shadows.resting,
            },
            pressed: {
              bg: tk.surfaceMuted,
              borderColor: tk.borderStrong,
              scale: red ? 1 : 0.95,
            },
            animate: uiarcControlMotion(red),
          };
        },
        props.style
      )}
      onClick={() => appearance.dark.set(!appearance.dark.get())}
      key={props.key}
    >
      <UIArcIcon
        size={16}
        svg={() => (appearance.dark.get() ? UIARC_ICONS.Moon : UIARC_ICONS.Sun)}
        contentTransition={{ animation: { spring: uiarcSpring("snappy") } }}
      />
    </ButtonBase>
  );
}

export interface UIArcAccentSwatchesProps {
  appearance?: Appearance;
  label?: Reactive<string>;
  /**
   * Optional interactive variant (named group of selectable accent buttons).
   * Default matches the reference Theme & Utilities page: a static wrap row of
   * accent pills with 12px Control.On dots and 12px labels.
   */
  interactive?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  key?: string | number;
}

/** Reference accent pill row: every accent with a 12px Control.On dot and 12px label. */
export function UIArcAccentSwatches(props: UIArcAccentSwatchesProps = {}): unknown {
  const { app, t, reduce } = uiarcTheme();
  const appearance = props.appearance || app;
  const interactive = () => props.interactive === true;
  const accentList: AccentName[] = Accents.slice();
  return (
    <Row
      role={interactive() || props.label !== undefined ? "group" : undefined}
      label={
        props.label !== undefined
          ? props.label
          : interactive()
            ? "Accent palettes"
            : undefined
      }
      style={mergeStyle(
        (): StyleSpec => ({
          direction: "horizontal",
          align: "center",
          gap: 6,
          wrap: true,
          w: "fill",
          minW: 0,
          ...(interactive() ? { animate: uiarcMotion(reduce()) } : {}),
        }),
        props.style
      )}
      key={props.key}
    >
      <For each={() => accentList} key={(accent: AccentName) => accent}>
        {(accent: AccentName) =>
          interactive() ? (
            <ButtonBase
              label={() => "Accent " + accent}
              role="button"
              checked={() => appearance.accent.get() === accent}
              accessSelected={() => appearance.accent.get() === accent}
              style={mergeStyle(
                (): StyleSpec => {
                  const tk = t();
                  const selected = appearance.accent.get() === accent;
                  return {
                    direction: "horizontal",
                    align: "center",
                    gap: 6,
                    w: "fit",
                    px: 10,
                    py: 4,
                    radius: 9999,
                    borderWidth: 1,
                    borderColor: selected ? tk.borderStrong : tk.border,
                    bg: selected ? tk.surfaceMuted : tk.surface,
                    cursor: "pointer",
                    hover: { borderColor: tk.borderStrong, bg: tk.surfaceMuted },
                    animate: uiarcMotion(reduce()),
                  };
                },
                undefined
              )}
              onClick={() => appearance.accent.set(accent)}
            >
              <Box
                style={(): StyleSpec => ({
                  w: 12,
                  h: 12,
                  minW: 12,
                  minH: 12,
                  radius: 9999,
                  bg: Palette(t().dark, accent).control.on,
                  shrink: 0,
                })}
              />
              <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 12, noWrap: true })}>
                {accent}
              </Text>
            </ButtonBase>
          ) : (
            <Row
              style={(): StyleSpec => {
                const tk = t();
                return {
                  direction: "horizontal",
                  align: "center",
                  gap: 6,
                  w: "fit",
                  px: 10,
                  py: 4,
                  radius: 9999,
                  borderWidth: 1,
                  borderColor: tk.border,
                  bg: tk.surface,
                  shrink: 0,
                };
              }}
            >
              <Box
                style={(): StyleSpec => ({
                  w: 12,
                  h: 12,
                  minW: 12,
                  minH: 12,
                  radius: 9999,
                  bg: Palette(t().dark, accent).control.on,
                  shrink: 0,
                })}
              />
              <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 12, noWrap: true })}>
                {accent}
              </Text>
            </Row>
          )
        }
      </For>
    </Row>
  );
}

export interface UIArcThemeUtilitiesProps {
  label?: Reactive<string>;
  appearance?: Appearance;
  showTheme?: boolean;
  showAccent?: boolean;
  showMotion?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/**
 * UIArc theme utilities: compact token-driven controls for toggling light/dark
 * mode, cycling accent palettes and toggling reduced motion on the active (or
 * supplied) Appearance.
 */
export function UIArcThemeUtilities(props: UIArcThemeUtilitiesProps = {}): unknown {
  const { app, t } = uiarcTheme();
  const appearance = props.appearance || app;
  const label = () => (props.label !== undefined ? strOf(props.label) : "Theme utilities");
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 6,
      w: "fit",
      minW: 0,
      wrap: true,
    }),
    props.style
  );
  const cycleAccent = () => {
    const current = appearance.accent.get();
    const index = Accents.indexOf(current);
    const next = Accents[(index + 1) % Accents.length];
    appearance.accent.set(next);
  };
  const themeText = () => (appearance.dark.get() ? "Theme: dark" : "Theme: light");
  const accentText = () => "Accent: " + appearance.accent.get();
  const motionText = () =>
    appearance.reduceMotion.get() ? "Motion: reduced" : "Motion: full";
  const statusStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
    }),
    undefined
  );
  return (
    <Row role="group" label={label} style={style} hidden={props.hidden} key={props.key}>
      <Show when={() => props.showTheme !== false}>
        <UIArcButton
          label={themeText}
          text={themeText}
          variant="secondary"
          size="small"
          onClick={() => appearance.dark.set(!appearance.dark.get())}
        />
      </Show>
      <Show when={() => props.showAccent !== false}>
        <UIArcButton
          label={accentText}
          text={accentText}
          variant="secondary"
          size="small"
          onClick={cycleAccent}
        />
      </Show>
      <Show when={() => props.showMotion !== false}>
        <UIArcButton
          label={motionText}
          text={motionText}
          variant="secondary"
          size="small"
          onClick={() => appearance.reduceMotion.set(!appearance.reduceMotion.get())}
        />
      </Show>
      <Text style={statusStyle}>
        {() =>
          (appearance.dark.get() ? "dark" : "light") +
          " / " +
          appearance.accent.get() +
          " / motion " +
          (appearance.reduceMotion.get() ? "off" : "on")
        }
      </Text>
    </Row>
  );
}
