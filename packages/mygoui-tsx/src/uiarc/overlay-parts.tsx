// Shared JSX pieces for the UIArc overlay/menu/picker family.

import { Box, ButtonBase, Column, Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { MotionTokens, TypeScale, alpha, type Tokens } from "../theme";
import { UIArcIcon } from "./icons";
import { arcOverlaySurface } from "./overlay-styles";

/** Rotating ChevronDown (15px, TextMuted, Snappy pose/colors). */
export function ArcChevron(props: {
  open: () => boolean;
  reduce: boolean;
  size?: number;
  style?: StyleSpec | (() => StyleSpec);
}): unknown {
  const size = props.size ?? 15;
  const base = (): StyleSpec => ({
    rotate: props.open() ? 180 : 0,
    animate: props.reduce
      ? { duration: -1, pose: true, colors: true }
      : { spring: { ...MotionTokens.spring.snappy }, pose: true, colors: true },
  });
  return (
    <UIArcIcon
      name="ChevronDown"
      size={size}
      tone="muted"
      accessHidden
      style={() => {
        const b = base();
        const o = typeof props.style === "function" ? props.style() : props.style;
        return o ? { ...b, ...o } : b;
      }}
    />
  );
}

/** Selected check glyph (14px, Foreground, enter/exit scale, hidden from a11y). */
export function ArcCheckGlyph(props: { reduce?: boolean } = {}): unknown {
  return (
    <UIArcIcon
      name="Check"
      size={14}
      tone="foreground"
      accessHidden
      style={() => ({
        shrink: 0,
        enter: { opacity: 0, scale: 0.5 },
        exit: { opacity: 0, scale: 0.6 },
        animate: props.reduce
          ? { duration: -1, pose: true, opacity: true }
          : {
              spring: { ...MotionTokens.spring.snappy },
              pose: true,
              opacity: true,
              exitDuration: MotionTokens.duration.instant,
            },
      })}
    />
  );
}

/** Modal close icon button (32px, r12, SurfaceMuted .55, X 16). */
export function ArcModalCloseButton(props: {
  t: Tokens;
  reduce: boolean;
  label: string;
  onClick: () => void;
  pill?: boolean;
  style?: StyleSpec | (() => StyleSpec);
}): unknown {
  const { t, reduce } = props;
  const base = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    justify: "center",
    w: 32,
    h: 32,
    minW: 32,
    minH: 32,
    p: 0,
    shrink: 0,
    radius: props.pill ? 9999 : 12,
    borderWidth: 1,
    borderColor: t.border,
    bg: alpha(t.surfaceMuted, 0.55),
    fg: t.textSecondary,
    cursor: "pointer",
    hover: { bg: t.surfaceMuted, borderColor: t.borderStrong, fg: t.foreground },
    pressed: { bg: t.surfaceMuted, fg: t.foreground, scale: reduce ? 1 : 0.97 },
    animate: reduce
      ? { duration: -1, colors: true, pose: true }
      : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true },
  });
  return (
    <ButtonBase
      label={props.label}
      role="button"
      style={() => {
        const b = base();
        const o = typeof props.style === "function" ? props.style() : props.style;
        return o ? { ...b, ...o } : b;
      }}
      onClick={props.onClick}
    >
      <UIArcIcon name="X" size={16} tone="inherit" accessHidden />
    </ButtonBase>
  );
}

/** Sheet grabber: 36x5 pill BorderStrong, hover TextMuted. */
export function ArcSheetGrabber(props: { t: Tokens }): unknown {
  const { t } = props;
  return (
    <Row
      style={{
        direction: "horizontal",
        w: "fill",
        justify: "center",
        pt: 10,
        pb: 2,
        shrink: 0,
      }}
    >
      <Box
        style={{
          w: 36,
          h: 5,
          minW: 36,
          minH: 5,
          radius: 9999,
          bg: t.borderStrong,
          hover: { bg: t.textMuted },
        }}
      />
    </Row>
  );
}

/** Small section header row used by popovers/command groups. */
export function ArcSectionLabel(props: {
  text: Reactive<string> | string;
  t: Tokens;
  style?: StyleSpec | (() => StyleSpec);
}): unknown {
  return (
    <Text
      style={() => ({
        fg: props.t.foreground,
        fontSize: TypeScale.sm,
        fontWeight: TypeScale.labelWeight,
        noWrap: true,
        ...(typeof props.style === "function" ? props.style() : props.style || {}),
      })}
    >
      {typeof props.text === "function" ? props.text : () => String(props.text)}
    </Text>
  );
}

/** Shared footer/action row style. */
export function arcActionsRowStyle(): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "end",
    gap: 8,
    w: "fill",
  };
}

/** Surface panel wrapper with reference raised/floating surface tokens. */
export function ArcSurface(props: {
  t: Tokens;
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  role?: string;
  children?: unknown;
}): unknown {
  return (
    <Column
      label={props.label}
      role={props.role}
      style={() => {
        const o = typeof props.style === "function" ? props.style() : props.style;
        return arcOverlaySurface(props.t, o);
      }}
    >
      {props.children}
    </Column>
  );
}
