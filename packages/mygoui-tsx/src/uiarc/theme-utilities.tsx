import { Box, ButtonBase, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import type { Appearance } from "../appearance";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { Accents, Palette, TypeScale, type AccentName } from "../theme";
import { UIArcButton } from "./button";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcThemeSwitchProps {
  appearance?: Appearance;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  key?: string | number;
}

/** Reference ThemeSwitch: 38px secondary icon button toggling dark mode with Moon/Sun icon. */
export function UIArcThemeSwitch(props: UIArcThemeSwitchProps = {}): unknown {
  const { app, t, reduce } = uiarcTheme();
  const appearance = props.appearance || app;
  return (
    <ButtonBase
      label={props.label !== undefined ? props.label : "Dark mode"}
      role="button"
      checked={() => appearance.dark.get()}
      style={mergeStyle(
        (): StyleSpec => {
          const tk = t();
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
            hover: { borderColor: tk.borderStrong, bg: tk.surfaceMuted },
            pressed: { bg: tk.surfacePressed },
            animate: uiarcMotion(reduce()),
          };
        },
        props.style
      )}
      onClick={() => appearance.dark.set(!appearance.dark.get())}
      key={props.key}
    >
      <Show
        when={() => appearance.dark.get()}
        fallback={<UIArcIcon name="Moon" size={16} />}
      >
        <UIArcIcon name="Sun" size={16} />
      </Show>
    </ButtonBase>
  );
}

export interface UIArcAccentSwatchesProps {
  appearance?: Appearance;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  key?: string | number;
}

/** Reference accent pill row: every accent with a 12px Control.On dot and 12px label. */
export function UIArcAccentSwatches(props: UIArcAccentSwatchesProps = {}): unknown {
  const { app, t, reduce } = uiarcTheme();
  const appearance = props.appearance || app;
  const accentList: AccentName[] = Accents.slice();
  return (
    <Row
      role="group"
      label={props.label !== undefined ? props.label : "Accent palettes"}
      style={mergeStyle(
        (): StyleSpec => ({
          direction: "horizontal",
          align: "center",
          gap: 6,
          wrap: true,
          w: "fill",
          minW: 0,
          animate: uiarcMotion(reduce()),
        }),
        props.style
      )}
      key={props.key}
    >
      <For each={() => accentList} key={(accent: AccentName) => accent}>
        {(accent: AccentName) => (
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
        )}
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
  const { app, t, reduce } = uiarcTheme();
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
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const cycleAccent = () => {
    const current = appearance.accent.get();
    const index = Accents.indexOf(current);
    const next = Accents[(index + 1) % Accents.length];
    appearance.accent.set(next);
  };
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
          label="Toggle theme"
          text={() => (appearance.dark.get() ? "Theme: dark" : "Theme: light")}
          variant="secondary"
          size="small"
          onClick={() => appearance.dark.set(!appearance.dark.get())}
        />
      </Show>
      <Show when={() => props.showAccent !== false}>
        <UIArcButton
          label="Next accent"
          text={() => "Accent: " + appearance.accent.get()}
          variant="secondary"
          size="small"
          onClick={cycleAccent}
        />
      </Show>
      <Show when={() => props.showMotion !== false}>
        <UIArcButton
          label="Toggle motion"
          text={() => (appearance.reduceMotion.get() ? "Motion: reduced" : "Motion: full")}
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
