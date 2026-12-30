import { Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { propText, labelProp } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { Radii, TypeScale } from "../theme";
import type { KbdProps } from "../components/kbd";
import { uiarcTheme } from "./styles";

export interface UIArcKbdProps extends KbdProps {}

/** Flat, vertically centered keyboard shortcut badge or subtle inline hint. */
export function UIArcKbd(props: UIArcKbdProps = {}): unknown {
  const { t } = uiarcTheme();
  const text = propText(props, "");
  const subtle = Boolean(props.subtle);
  const style = mergeStyle(
    (): StyleSpec => {
      const visual: StyleSpec = {
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: "fit",
        h: "fit",
        shrink: 0,
        fontWeight: TypeScale.labelWeight,
        fontSize: TypeScale.xs,
        fontFeatures: "tnum",
      };
      if (subtle) {
        return {
          ...visual,
          px: 0,
          py: 0,
          gap: 2,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textMuted,
        };
      }
      return {
        ...visual,
        minW: 22,
        minH: 22,
        h: 22,
        px: 6,
        py: 0,
        gap: 3,
        radius: Radii.badge,
        borderWidth: 1,
        bg: t().surfaceMuted,
        borderColor: t().border,
        fg: t().textMuted,
      };
    },
    props.style
  );
  return (
    <Row
      style={style}
      label={labelProp(props, text)}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Text style={{ shrink: 0, noWrap: true }}>{() => text()}</Text>
    </Row>
  );
}
