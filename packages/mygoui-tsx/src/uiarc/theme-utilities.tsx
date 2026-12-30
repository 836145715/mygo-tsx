import { Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import type { Appearance } from "../appearance";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { Accents, TypeScale } from "../theme";
import { UIArcButton } from "./button";
import { uiarcMotion, uiarcTheme } from "./styles";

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
