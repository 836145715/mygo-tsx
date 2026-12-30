// Internal UIArc checkbox visuals shared by checkbox, tri-state and group
// components. Not part of the public barrel.
import { Box, Draw, Text } from "@mygo-tsx/core";
import type { AnimationSpec, DrawLayer } from "@mygo-tsx/core";
import { TypeScale, type Tokens } from "../theme";
import { uiarcPoseMotion } from "./controls-helpers";

function markMotion(reduce: () => boolean): AnimationSpec {
  return uiarcPoseMotion(reduce(), true);
}

const CHECK_POINTS: Array<[number, number]> = [
  [4.25 / 18, 9.25 / 18],
  [7.25 / 18, 12.25 / 18],
  [13.75 / 18, 5.75 / 18],
];

function glyphBox(
  reduce: () => boolean,
  active: () => boolean,
  layers: () => DrawLayer[]
) {
  return (
    <Box
      style={() => ({
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        align: "center",
        justify: "center",
        scale: active() ? 1 : 0,
        animate: markMotion(reduce),
      })}
    >
      <Draw style={{ w: 18, h: 18 }} layers={layers} />
    </Box>
  );
}

/** 18px checkbox mark with check/minus glyph and optional accessible label. */
export function checkboxMark(
  t: () => Tokens,
  reduce: () => boolean,
  checked: () => boolean,
  mixed: () => boolean,
  markLabel?: string,
  opticalTop = false
) {
  const active = () => checked() || mixed();
  const checkActive = () => checked() && !mixed();
  return (
    <Box
      label={markLabel || undefined}
      checked={active}
      style={() => {
        const tk = t();
        const red = reduce();
        return {
          w: 18,
          h: 18,
          minW: 18,
          minH: 18,
          mt: opticalTop ? 1 : undefined,
          radius: 5,
          align: "center",
          justify: "center",
          shrink: 0,
          borderWidth: 1,
          borderColor: tk.borderStrong,
          bg: tk.surface,
          groupHover: { borderColor: tk.textMuted },
          groupPressed: { scale: red ? 1 : 0.95 },
          checked: {
            bg: tk.control.on,
            borderColor: tk.control.on,
          },
          animate: markMotion(reduce),
        };
      }}
    >
      {glyphBox(reduce, checkActive, () => [
        {
          shape: "polyline",
          points: CHECK_POINTS,
          fill: null,
          stroke: t().control.glyph,
          strokeWidth: 1.85,
          lineCap: "round",
          lineJoin: "round",
        },
      ])}
      {glyphBox(reduce, mixed, () => [
        {
          shape: "line",
          x1: 3.75 / 18,
          y1: 0.5,
          x2: 14.25 / 18,
          y2: 0.5,
          fill: null,
          stroke: t().control.glyph,
          strokeWidth: 2,
          lineCap: "round",
        },
      ])}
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
      <Box
        style={{
          direction: "vertical",
          gap: 2,
          minW: 0,
          shrink: 1,
          align: "start",
        }}
      >
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: TypeScale.sm,
            fontWeight: TypeScale.labelWeight,
            noWrap: false,
          })}
        >
          {() => label()}
        </Text>
        <Text
          style={() => ({
            fg: t().textMuted,
            fontSize: TypeScale.xs,
            noWrap: false,
          })}
        >
          {() => description()}
        </Text>
      </Box>
    );
  }
  return (
    <Text
      style={() => ({
        fg: t().foreground,
        fontSize: TypeScale.sm,
        fontWeight: TypeScale.bodyWeight,
        noWrap: false,
      })}
    >
      {() => label()}
    </Text>
  );
}
