// Internal UIArc checkbox visuals shared by checkbox, tri-state and group
// components. Not part of the public barrel.

import { Box, Show, Text } from "@mygo-tsx/core";
import type { AnimationSpec } from "@mygo-tsx/core";
import { TypeScale, type Tokens } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcSpring } from "./styles";

function markMotion(reduce: () => boolean): AnimationSpec {
  if (reduce()) {
    return { duration: -1, colors: true, pose: true, opacity: true };
  }
  return { spring: uiarcSpring("snappy"), colors: true, pose: true, opacity: true };
}

function markGlyph(
  t: () => Tokens,
  reduce: () => boolean,
  checked: () => boolean,
  mixed: () => boolean
) {
  const glyphStyle = () => ({
    fg: t().control.glyph,
    enter: { scale: 0.6, opacity: 0 },
    exit: { scale: 0.6, opacity: 0 },
    animate: markMotion(reduce),
  });
  return (
    <>
      <Show when={() => mixed()}>
        <UIArcIcon name="Minus" size={14} style={glyphStyle} />
      </Show>
      <Show when={() => checked() && !mixed()}>
        <UIArcIcon name="Check" size={14} style={glyphStyle} />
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
      style={() => {
        const tk = t();
        const on = active();
        const red = reduce();
        return {
          w: 18,
          h: 18,
          radius: 5,
          align: "center",
          justify: "center",
          shrink: 0,
          borderWidth: 1,
          borderColor: on ? tk.control.on : tk.borderStrong,
          bg: on ? tk.control.on : tk.surface,
          groupHover: { borderColor: on ? tk.control.on : tk.textMuted },
          groupPressed: { scale: red ? 1 : 0.95 },
          animate: markMotion(reduce),
        };
      }}
    >
      {markGlyph(t, reduce, checked, mixed)}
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
