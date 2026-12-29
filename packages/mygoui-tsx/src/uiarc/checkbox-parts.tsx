// Internal UIArc checkbox visuals shared by checkbox, tri-state and group
// components. Not part of the public barrel.

import { Box, Show, Text } from "@mygo-tsx/core";
import { TypeScale, type Tokens } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcMotion } from "./styles";

function markGlyph(
  reduce: () => boolean,
  checked: () => boolean,
  mixed: () => boolean
) {
  return (
    <>
      <Show when={() => mixed()}>
        <UIArcIcon
          name="Minus"
          size={14}
          tone="accentForeground"
          style={() => ({
            enter: { scale: 0.7, opacity: 0 },
            animate: {
              duration: reduce() ? 0 : 160,
              easing: "easeOut",
              opacity: true,
              pose: true,
            },
          })}
        />
      </Show>
      <Show when={() => checked() && !mixed()}>
        <UIArcIcon
          name="Check"
          size={14}
          tone="accentForeground"
          style={() => ({
            enter: { scale: 0.6, opacity: 0 },
            animate: {
              duration: reduce() ? 0 : 160,
              easing: "easeOut",
              opacity: true,
              pose: true,
            },
          })}
        />
      </Show>
    </>
  );
}

/** 18px checkbox mark with check/minus glyph and optional accessible label. */
export function checkboxMark(
  t: () => Tokens,
  reduce: () => boolean,
  checked: () => boolean,
  mixed: () => boolean,
  markLabel?: string
) {
  const active = () => checked() || mixed();
  return (
    <Box
      label={markLabel || undefined}
      style={() => ({
        w: 18,
        h: 18,
        radius: 5,
        align: "center",
        justify: "center",
        shrink: 0,
        borderWidth: 1,
        borderColor: active() ? t().accent : t().textMuted,
        bg: active() ? t().accent : "#00000000",
        animate: uiarcMotion(reduce()),
      })}
    >
      {markGlyph(reduce, checked, mixed)}
    </Box>
  );
}

/** Checkbox/tri-state label text with an optional muted description line. */
export function checkboxLabel(
  label: () => string,
  description: (() => string) | undefined,
  t: () => Tokens
) {
  if (description) {
    return (
      <Box style={{ direction: "vertical", gap: 2, align: "start", shrink: 1 }}>
        <Text style={() => ({ fg: t().foreground, fontWeight: 500, noWrap: true })}>
          {() => label()}
        </Text>
        <Text style={() => ({ fg: t().textMuted, fontSize: TypeScale.xs, noWrap: false })}>
          {() => description()}
        </Text>
      </Box>
    );
  }
  return (
    <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.sm, noWrap: true })}>
      {() => label()}
    </Text>
  );
}
