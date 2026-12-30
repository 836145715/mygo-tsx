// Shared building blocks for the composed Blocks and Screens templates.
// Internal module: not re-exported from the package barrel. All visuals use
// theme tokens from the active Appearance (no hardcoded colors) and read the
// window size signal so compositions reflow on compact windows.

import { Box, ButtonBase, Column, For, Row, Text, windowSize } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { strOf, type TextSource } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { alpha, mixOklab, TypeScale, type BadgeTone, type Tokens } from "../theme";
import { uiarcTheme } from "../uiarc/styles";

export interface CompositionBaseProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  key?: string | number;
}

export interface CompositionView {
  t: () => Tokens;
  reduce: () => boolean;
  width: () => number;
  /** Narrower than 760 DIPs: stack secondary columns. */
  compact: () => boolean;
  /** Narrower than 560 DIPs: phone-like single column. */
  phone: () => boolean;
}

export function useCompositionView(): CompositionView {
  const { t, reduce } = uiarcTheme();
  const size = windowSize();
  const width = () => size.get().width;
  return {
    t,
    reduce,
    width,
    compact: () => width() < 760,
    phone: () => width() < 560,
  };
}

export type AccentTone = "accent" | "success" | "warning" | "danger" | "info";

export function toneColor(t: Tokens, tone: AccentTone): string {
  switch (tone) {
    case "success":
      return t.success;
    case "warning":
      return t.warning;
    case "danger":
      return t.danger;
    case "info":
      return t.info;
    default:
      return t.accent;
  }
}

/** Main bordered surface used by every block and screen template. */
export function Surface(props: {
  key?: string | number;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  gap?: number;
  padding?: number;
  children?: unknown;
}) {
  const { t } = useCompositionView();
  const base = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    p: props.padding === undefined ? 14 : props.padding,
    gap: props.gap === undefined ? 12 : props.gap,
    radius: 16,
    borderWidth: 1,
    borderColor: t().border,
    bg: t().surface,
    animate: { colors: true },
  });
  return (
    <Column label={props.label} style={mergeStyle(base, props.style)}>
      {props.children}
    </Column>
  );
}

/** Recessed muted panel for secondary lists, code and detail panes. */
export function Inset(props: {
  key?: string | number;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  gap?: number;
  padding?: number;
  children?: unknown;
}) {
  const { t } = useCompositionView();
  const base = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    p: props.padding === undefined ? 10 : props.padding,
    gap: props.gap === undefined ? 8 : props.gap,
    radius: 12,
    bg: t().surfaceMuted,
    animate: { colors: true },
  });
  return (
    <Column label={props.label} style={mergeStyle(base, props.style)}>
      {props.children}
    </Column>
  );
}

/** Title + optional subtitle row with an optional trailing slot. */
export function SectionHeader(props: {
  key?: string | number;
  title: Reactive<string>;
  subtitle?: Reactive<string>;
  trailing?: unknown;
}) {
  const { t } = useCompositionView();
  return (
    <Row
      style={() => ({
        w: "fill",
        minW: 0,
        direction: "horizontal",
        align: "center",
        justify: "spaceBetween",
        gap: 10,
        wrap: true,
      })}
    >
      <Column style={{ minW: 0, gap: 2, grow: 1 }}>
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: 15,
            fontWeight: TypeScale.headingWeight,
            letterSpacing: -0.2,
            noWrap: false,
          })}
        >
          {() => strOf(props.title)}
        </Text>
        {props.subtitle ? (
          <Text
            style={() => ({
              fg: t().textMuted,
              fontSize: TypeScale.xs,
              lineHeight: 1.4,
              noWrap: false,
            })}
          >
            {() => strOf(props.subtitle)}
          </Text>
        ) : null}
      </Column>
      {props.trailing !== undefined ? props.trailing : null}
    </Row>
  );
}

/** Badge whose tone/text remount when a reactive tone changes. */
export function DynamicBadge(props: {
  key?: string | number;
  tone: () => BadgeTone;
  size?: "small" | "medium" | "large";
  dot?: boolean;
  children?: TextSource;
}) {
  return (
    <For each={() => [props.tone()]} key={(tone: BadgeTone) => tone}>
      {(tone: BadgeTone) => (
        <Badge tone={tone} size={props.size} dot={props.dot}>
          {props.children === undefined ? "" : props.children}
        </Badge>
      )}
    </For>
  );
}

/** Compact KPI tile with a label, large value and optional delta badge slot. */
export function StatTile(props: {
  key?: string | number;
  label: Reactive<string>;
  value: Reactive<string>;
  hint?: Reactive<string>;
  trailing?: unknown;
  padding?: number;
}) {
  const { t } = useCompositionView();
  return (
    <Column
      style={() => ({
        w: "fill",
        minW: 0,
        p: props.padding === undefined ? 12 : props.padding,
        gap: 5,
        radius: 14,
        borderWidth: 1,
        borderColor: t().border,
        bg: mixOklab(t().surface, t().background, 0.35),
        animate: { colors: true },
      })}
    >
      <Row style={{ w: "fill", gap: 6, align: "center", justify: "spaceBetween" }}>
        <Text
          style={() => ({
            fg: t().textMuted,
            fontSize: 12,
            fontWeight: 500,
            noWrap: false,
            grow: 1,
            minW: 0,
          })}
        >
          {() => strOf(props.label)}
        </Text>
        {props.trailing !== undefined ? props.trailing : null}
      </Row>
      <Text
        style={() => ({
          fg: t().foreground,
          fontSize: props.padding !== undefined && props.padding <= 10 ? 20 : 22,
          fontWeight: 600,
          fontFeatures: "tnum",
          letterSpacing: -0.4,
          noWrap: true,
        })}
      >
        {() => strOf(props.value)}
      </Text>
      {props.hint ? (
        <Text
          style={() => ({
            fg: t().textSecondary,
            fontSize: 11,
            lineHeight: 1.35,
            noWrap: false,
          })}
        >
          {() => strOf(props.hint)}
        </Text>
      ) : null}
    </Column>
  );
}

/** Labelled horizontal bar with numeric value readout. */
export function BarRow(props: {
  key?: string | number;
  label: string;
  value: number | (() => number);
  max?: number;
  suffix?: string;
  tone?: AccentTone;
}) {
  const { t } = useCompositionView();
  const read = (): number => (typeof props.value === "function" ? props.value() : props.value);
  const max = props.max === undefined || props.max <= 0 ? 100 : props.max;
  const ratio = (): number => Math.max(0, Math.min(1, read() / max));
  const fill = toneColor(t(), props.tone || "accent");
  return (
    <Column style={{ w: "fill", minW: 0, gap: 4 }}>
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween" }}>
        <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true, grow: 1, minW: 0 })}>
          {props.label}
        </Text>
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: 11,
            fontWeight: 500,
            fontFeatures: "tnum",
            noWrap: true,
            shrink: 0,
          })}
        >
          {() => String(read()) + (props.suffix || "%")}
        </Text>
      </Row>
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          h: 6,
          minH: 6,
          radius: 3,
          gap: 0,
          overflow: "clip",
          bg: t().surfaceHover,
        })}
      >
        <Box
          style={() => {
            const r = ratio();
            return {
              grow: r,
              minW: r > 0 ? 2 : 0,
              h: "fill",
              bg: fill,
              animate: { colors: true },
            };
          }}
        />
        <Box style={() => ({ grow: Math.max(0.0001, 1 - ratio()), h: "fill" })} />
      </Row>
    </Column>
  );
}

/** Tiny column chart built from token-colored bars. */
export function SparkBars(props: {
  key?: string | number;
  values: number[] | (() => number[]);
  height?: number;
  tone?: AccentTone;
}) {
  const { t } = useCompositionView();
  const height = props.height === undefined ? 48 : props.height;
  const read = () => (typeof props.values === "function" ? props.values() : props.values);
  const values = read();
  const max = Math.max(1, ...values);
  const fill = toneColor(t(), props.tone || "accent");
  return (
    <Row
      style={() => ({
        w: "fill",
        minW: 0,
        h: height,
        gap: 3,
        align: "end",
        wrap: false,
      })}
    >
      <For each={() => read()} key={(_v: number, i: number) => i}>
        {(v: number) => (
          <Box
            style={() => ({
              grow: 1,
              minW: 0,
              h: Math.max(3, Math.round((Math.max(0, v) / max) * height)),
              radius: 3,
              bg: fill,
              opacity: 0.85,
              animate: { colors: true },
            })}
          />
        )}
      </For>
    </Row>
  );
}

/** Selectable list row with active accent tint. */
export function SelectableRow(props: {
  key?: string | number;
  label: string;
  active: () => boolean;
  onClick: () => void;
  children?: unknown;
  padding?: number;
}) {
  const { t } = useCompositionView();
  const p = props.padding === undefined ? 9 : props.padding;
  return (
    <ButtonBase
      label={props.label}
      onClick={props.onClick}
      style={() => ({
        w: "fill",
        minW: 0,
        h: "fit",
        p,
        gap: 8,
        radius: 10,
        borderWidth: 1,
        borderColor: props.active() ? t().accentBorder : t().borderSubtle,
        bg: props.active() ? t().accentSubtle : t().surface,
        fg: t().foreground,
        direction: "vertical",
        align: "start",
        cursor: "pointer",
        hover: { bg: props.active() ? t().accentSubtle : t().surfaceHover },
        pressed: { bg: t().surfacePressed },
        animate: { colors: true },
      })}
    >
      {props.children}
    </ButtonBase>
  );
}

/** Compact key/value metadata line. */
export function LabelValue(props: {
  key?: string | number;
  label: string;
  value: Reactive<string>;
  mono?: boolean;
}) {
  const { t } = useCompositionView();
  return (
    <Row
      style={{
        w: "fill",
        minW: 0,
        direction: "horizontal",
        align: "center",
        justify: "spaceBetween",
        gap: 10,
      }}
    >
      <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true, shrink: 0 })}>
        {props.label}
      </Text>
      <Text
        style={() => ({
          fg: t().foreground,
          fontSize: 12,
          fontWeight: 500,
          fontFeatures: "tnum",
          fontFamily: props.mono ? "monospace" : undefined,
          noWrap: false,
          grow: 1,
          minW: 0,
          justify: "end",
        })}
      >
        {() => strOf(props.value)}
      </Text>
    </Row>
  );
}

export interface MonoLine {
  text: string;
  tone?: "muted" | "normal" | "added" | "removed" | "accent";
}

/** Monospace log/diff panel with optional semantic line colors. */
export function MonoBlock(props: {
  key?: string | number;
  lines: () => MonoLine[];
  maxH?: number;
  label?: string;
}) {
  const { t } = useCompositionView();
  const lineColor = (line: MonoLine) => {
    switch (line.tone) {
      case "muted":
        return t().textMuted;
      case "added":
        return t().success;
      case "removed":
        return t().danger;
      case "accent":
        return t().accent;
      default:
        return t().textSecondary;
    }
  };
  return (
    <Column
      label={props.label}
      style={() => ({
        w: "fill",
        minW: 0,
        maxH: props.maxH,
        p: 10,
        gap: 2,
        radius: 10,
        borderWidth: 1,
        borderColor: t().borderSubtle,
        bg: t().surfaceMuted,
        overflow: "clip",
      })}
    >
      <For each={() => props.lines()} key={(_line: MonoLine, i: number) => i}>
        {(line: MonoLine) => (
          <Text
            style={() => ({
              fg: lineColor(line),
              fontSize: 11,
              fontFamily: "monospace",
              lineHeight: 1.5,
              noWrap: false,
            })}
          >
            {line.text}
          </Text>
        )}
      </For>
    </Column>
  );
}

/** Small status pill using the Badge component from mygoui-tsx. */
export function toneTint(t: Tokens, tone: AccentTone): string {
  return mixOklab(t.surface, toneColor(t, tone), 0.14);
}

export function borderTint(t: Tokens, tone: AccentTone): string {
  return alpha(toneColor(t, tone), 0.35);
}
