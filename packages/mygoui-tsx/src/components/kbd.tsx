import { Row, Text } from "@mygo-tsx/core";
import { currentAppearance, themedTokens } from "../appearance";
import { Radii, TypeScale } from "../theme";
import type { ComponentBaseProps } from "../types";
import { labelProp, propText, type TextSource } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import type { StyleSpec } from "@mygo-tsx/core";

export interface KbdProps extends ComponentBaseProps {
  text?: string | number | (() => string | number);
  children?: TextSource;
  subtle?: boolean;
}

/** Flat keyboard shortcut badge or subtle hint, matching mygoui KbdText. */
export function Kbd(props: KbdProps = {}): unknown {
  const app = currentAppearance();
  const text = propText(props, "");
  const subtle = Boolean(props.subtle);
  const baseStyle = (): StyleSpec => {
    const t = themedTokens(app);
    const visual = {
      direction: "horizontal" as const,
      align: "center" as const,
      justify: "center" as const,
      w: "fit" as const,
      h: "fit" as const,
      shrink: 0,
      fontWeight: 500,
      fontSize: TypeScale.xs,
    };
    if (subtle) {
      return {
        ...visual,
        px: 0,
        py: 0,
        gap: 2,
        borderWidth: 0,
        bg: "#00000000",
        fg: t.textMuted,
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
      bg: t.surfaceMuted,
      borderColor: t.border,
      fg: t.textMuted,
    };
  };
  const style = mergeStyle(baseStyle, props.style);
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

export const KbdText = Kbd;
export const KbdSubtle = (props: Omit<KbdProps, "subtle">): unknown => Kbd({ ...props, subtle: true });
