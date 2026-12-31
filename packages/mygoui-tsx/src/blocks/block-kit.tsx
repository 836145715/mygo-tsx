// Reference-aligned helpers shared by the mygoui v0.6.0 parity Blocks.
// Composes core layout primitives + UIArc controls with the reference
// geometry, typography and tokens without changing shared UIArc sources.

import { Box, ButtonBase, Column, For, Grid, Row, Show, Text, Toast, effect, onCleanup, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { mergeStyle } from "../shared/style";
import { strOf } from "../shared/reactive";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { TypeScale, type BadgeTone } from "../theme";
import { UIArcAlert } from "../uiarc/alert";
import { UIArcButton, type ButtonVariant } from "../uiarc/button";
import { UIArcIcon, type UIArcIconName, type UIArcIconTone } from "../uiarc/icons";
import { UIArcMeter } from "../uiarc/meter";
import { UIArcScrollArea } from "../uiarc/scroll-area";
import { UIArcSegmentedControl } from "../uiarc/segmented-control";
import { useCompositionView } from "./shared";

const BLOCK_ICONS: Record<string, string> = {
  TrendingUp: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>',
  TrendingDown: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/></svg>',
  ArrowRight: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
  ArrowLeft: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>',
  GitCompareArrows: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="6" r="3"/><path d="M12 6h5a2 2 0 0 1 2 2v7"/><polyline points="16 12 19 15 22 12"/><circle cx="19" cy="18" r="3"/><path d="M12 18H7a2 2 0 0 1-2-2V9"/><polyline points="8 12 5 9 2 12"/></svg>',
  Sparkles: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/></svg>',
  Terminal: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/></svg>',
  Bell: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
  BellDot: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M13.916 2.314A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673A9.4 9.4 0 0 1 18.667 12"/><circle cx="18" cy="8" r="3"/></svg>',
  RefreshCw: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
  Server: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="8" x="2" y="2" rx="2" ry="2"/><rect width="20" height="8" x="2" y="14" rx="2" ry="2"/><line x1="6" x2="6.01" y1="6" y2="6"/><line x1="6" x2="6.01" y1="18" y2="18"/></svg>',
  Activity: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/></svg>',
  ShieldCheck: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>',
  Inbox: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>',
  ChevronLeft: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
  ChevronRight: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
};

export function BlockIcon(props: {
  name: string;
  size?: number;
  tone?: UIArcIconTone;
  style?: StyleSpec | (() => StyleSpec);
}) {
  const svg = BLOCK_ICONS[props.name];
  const size = props.size === undefined ? 14 : props.size;
  const tone = props.tone || "inherit";
  if (svg) {
    return <UIArcIcon svg={svg} size={size} tone={tone} style={props.style} />;
  }
  return <UIArcIcon name={props.name as UIArcIconName} size={size} tone={tone} style={props.style} />;
}

export function useBlockSmall(): () => boolean {
  const view = useCompositionView();
  return () => view.width() < 600;
}

/** Approximate chart width inside the gallery preview column. */
export function useBlockChartWidth(): () => number {
  const view = useCompositionView();
  return () => {
    const w = view.width();
    if (!Number.isFinite(w) || w <= 0) return 520;
    if (w < 780) return Math.max(200, Math.round(w - 92));
    return Math.max(260, Math.min(720, Math.round(w - 420)));
  };
}

/** Horizontal scroll viewport for wide bars/matrices/tables. */
export function BlockHScroll(props: {
  label: string;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
}) {
  const base = (): StyleSpec => ({
    w: "fill",
    maxW: "fill",
    h: "fit",
    minH: 0,
    p: 0,
    gap: 0,
    radius: 0,
    borderWidth: 0,
    bg: "#00000000",
  });
  return (
    <UIArcScrollArea
      label={props.label}
      orientation="horizontal"
      keepScrollbars={true}
      style={mergeStyle(base, props.style)}
    >
      {props.children}
    </UIArcScrollArea>
  );
}

/** Reference blockFrame: Surface p20 gap16 radius16 (compact 12/12). */
export function BlockFrame(props: {
  key?: string | number;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  children?: unknown;
}) {
  const { t } = useCompositionView();
  const small = useBlockSmall();
  const base = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    p: small() ? 12 : 20,
    gap: small() ? 12 : 16,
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

/** Reference SurfaceMuted: p12 gap8 radius12 SurfaceMuted / BorderSubtle. */
export function BlockMuted(props: {
  key?: string | number;
  label?: Reactive<string>;
  padding?: number;
  gap?: number;
  radius?: number;
  style?: StyleSpec | (() => StyleSpec);
  children?: unknown;
}) {
  const { t } = useCompositionView();
  const base = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    p: props.padding === undefined ? 12 : props.padding,
    gap: props.gap === undefined ? 8 : props.gap,
    radius: props.radius === undefined ? 12 : props.radius,
    borderWidth: 1,
    borderColor: t().borderSubtle,
    bg: t().surfaceMuted,
    animate: { colors: true },
  });
  return (
    <Column label={props.label} style={mergeStyle(base, props.style)}>
      {props.children}
    </Column>
  );
}

/** Reference Card: radius 26, p20 gap16, resting shadow, 18/500 heading. */
export function BlockCard(props: {
  key?: string | number;
  title?: Reactive<string>;
  description?: Reactive<string>;
  trailing?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  compact?: boolean;
  children?: unknown;
}) {
  const { t } = useCompositionView();
  const small = useBlockSmall();
  const base = (): StyleSpec => {
    const tight = props.compact === true && small();
    return {
      w: "fill",
      minW: 0,
      p: tight ? 12 : 20,
      gap: tight ? 12 : 16,
      radius: 26,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      shadow: t().shadows.resting,
      animate: { colors: true, shadow: true },
    };
  };
  const hasHead = props.title !== undefined || props.trailing !== undefined;
  return (
    <Column style={mergeStyle(base, props.style)}>
      {hasHead || props.description !== undefined ? (
        <Column style={{ w: "fill", minW: 0, gap: 4 }}>
          {hasHead ? (
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 10 }}>
              <Text style={() => ({ fg: t().foreground, fontSize: 18, fontWeight: TypeScale.headingWeight, noWrap: false, grow: 1, minW: 0 })}>
                {() => (props.title === undefined ? "" : strOf(props.title))}
              </Text>
              {props.trailing !== undefined ? props.trailing : null}
            </Row>
          ) : null}
          {props.description !== undefined ? (
            <Text style={() => ({ fg: t().textSecondary, fontSize: TypeScale.sm, lineHeight: 1.4, noWrap: false })}>
              {() => strOf(props.description)}
            </Text>
          ) : null}
        </Column>
      ) : null}
      {props.children}
    </Column>
  );
}

/** Reference blockHeaderBar: 16/500 title + 12 TextSecondary subtitle + trailing row. */
export function BlockHeaderBar(props: {
  title: Reactive<string>;
  subtitle?: Reactive<string>;
  trailing?: unknown;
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
        gap: 12,
        wrap: true,
      }}
    >
      <Column style={{ minW: 0, gap: 2, grow: 1 }}>
        <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.base, fontWeight: TypeScale.headingWeight, noWrap: false })}>
          {() => strOf(props.title)}
        </Text>
        {props.subtitle !== undefined ? (
          <Text style={() => ({ fg: t().textSecondary, fontSize: TypeScale.xs, noWrap: false })}>
            {() => strOf(props.subtitle)}
          </Text>
        ) : null}
      </Column>
      {props.trailing !== undefined ? (
        <Row style={{ direction: "horizontal", align: "center", gap: 8, wrap: true, minW: 0, maxW: "fill" }}>
          {props.trailing}
        </Row>
      ) : null}
    </Row>
  );
}

/** Reference blockSegmentedControl: 32px tray radius10, 26px items radius8 XS. */
export function BlockSegmented(props: {
  label: string;
  items: string[];
  value: Reactive<string>;
  onChange?: (value: string) => void;
}) {
  const { t } = useCompositionView();
  const choices = props.items.map((label) => ({ value: label, label }));
  return (
    <UIArcSegmentedControl
      label={props.label}
      items={choices}
      value={props.value}
      onChange={props.onChange ? (v: string | string[]) => props.onChange!(String(v)) : undefined}
      style={() => ({
        h: 32,
        minH: 32,
        p: 2,
        gap: 2,
        radius: 10,
        bg: t().surfaceMuted,
        borderWidth: 1,
        borderColor: t().border,
      })}
      itemStyle={() => ({
        minH: 26,
        h: 26,
        px: 10,
        py: 0,
        radius: 8,
        borderWidth: 0,
        bg: "#00000000",
        checked: { bg: t().surface, fg: t().foreground, shadow: t().shadows.resting },
        hover: { bg: t().surfaceHover },
      })}
      renderItem={(item, state) => (
        <Text
          style={() => ({
            fg: state.checked() ? t().foreground : t().textMuted,
            fontSize: TypeScale.xs,
            fontWeight: TypeScale.labelWeight,
            noWrap: true,
          })}
        >
          {item.label}
        </Text>
      )}
    />
  );
}

/** Compact toggle pill (galleryTogglePill). */
export function TogglePill(props: {
  key?: string | number;
  label: string;
  icon?: string;
  active: () => boolean;
  onClick: () => void;
  height?: number;
  radius?: number;
  style?: StyleSpec | (() => StyleSpec);
}) {
  const { t } = useCompositionView();
  const h = props.height === undefined ? 30 : props.height;
  const radius = props.radius === undefined ? 9 : props.radius;
  return (
    <ButtonBase
      role="togglebutton"
      label={props.label}
      checked={props.active}
      style={mergeStyle(
        (): StyleSpec => ({
          direction: "horizontal",
          align: "center",
          gap: 6,
          h,
          minH: h,
          px: 10,
          py: 0,
          radius,
          borderWidth: 1,
          shrink: 0,
          cursor: "pointer",
          animate: { spring: "snappy", colors: true },
        }),
        () => {
          const tk = t();
          return props.active()
            ? { bg: tk.surfaceMuted, borderColor: tk.foreground, fg: tk.foreground }
            : {
                bg: tk.surface,
                borderColor: tk.border,
                fg: tk.textSecondary,
                hover: { borderColor: tk.borderStrong, fg: tk.foreground },
              };
        }
      )}
      onClick={props.onClick}
    >
      {props.icon ? <BlockIcon name={props.icon} size={13.5} /> : null}
      <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.xs, fontWeight: TypeScale.labelWeight, noWrap: true })}>
        {props.label}
      </Text>
    </ButtonBase>
  );
}

/** pillOption radio pill (active Foreground fill, idle Surface). */
export function PillOption(props: {
  key?: string | number;
  label: string;
  ariaLabel?: string;
  active: () => boolean;
  onClick: () => void;
  height?: number;
  padX?: number;
  fontSize?: number;
  idleMuted?: boolean;
}) {
  const { t } = useCompositionView();
  const height = props.height === undefined ? 26 : props.height;
  const padX = props.padX === undefined ? 10 : props.padX;
  const fontSize = props.fontSize === undefined ? TypeScale.xs : props.fontSize;
  return (
    <ButtonBase
      role="radio"
      label={props.ariaLabel || props.label}
      checked={props.active}
      style={() => {
        const tk = t();
        const base: StyleSpec = {
          direction: "horizontal",
          align: "center",
          justify: "center",
          minH: height,
          h: height,
          px: padX,
          py: 0,
          radius: 999,
          borderWidth: 1,
          shrink: 0,
          cursor: "pointer",
        };
        if (props.active()) {
          return { ...base, bg: tk.foreground, borderColor: tk.foreground, fg: tk.background };
        }
        return {
          ...base,
          bg: props.idleMuted ? tk.surfaceMuted : tk.surface,
          borderColor: tk.border,
          fg: tk.textSecondary,
          hover: { fg: tk.foreground, borderColor: tk.borderStrong },
        };
      }}
      onClick={props.onClick}
    >
      <Text style={() => ({ fontSize, fontWeight: TypeScale.labelWeight, noWrap: true })}>
        {props.label}
      </Text>
    </ButtonBase>
  );
}

/** Inline delta arrow + tabular value (renderDeltaInline). */
export function DeltaInline(props: {
  delta: Reactive<string>;
  dir: () => number;
  positive: () => boolean;
}) {
  const { t } = useCompositionView();
  const color = (): string => {
    const tk = t();
    if (props.dir() === 0) return tk.textMuted;
    return props.positive() ? tk.success : tk.danger;
  };
  return (
    <Row style={{ direction: "horizontal", align: "center", gap: 4, shrink: 0 }}>
      <BlockIcon
        name={props.dir() === 1 ? "TrendingUp" : props.dir() === -1 ? "TrendingDown" : "ArrowRight"}
        size={13}
        style={() => ({ fg: color(), shrink: 0 })}
      />
      <Text
        style={() => ({
          fg: color(),
          fontSize: 12,
          fontWeight: TypeScale.labelWeight,
          fontFeatures: "tnum",
          noWrap: true,
        })}
      >
        {() => strOf(props.delta)}
      </Text>
    </Row>
  );
}

/** galleryKPICard: clickable KPI card with Sparkline body slot. */
export function BlockKpiCard(props: {
  key?: string | number;
  title: string;
  value: Reactive<string>;
  delta: Reactive<string>;
  dir: () => number;
  positive: () => boolean;
  selected?: () => boolean;
  onClick: () => void;
  basis?: number;
  minWidth?: number;
  children?: unknown;
}) {
  const { t } = useCompositionView();
  const minW = props.minWidth === undefined ? 160 : props.minWidth;
  const role = props.selected !== undefined ? "radio" : "button";
  const isSel = () => (props.selected ? props.selected() : false);
  return (
    <ButtonBase
      role={role}
      label={props.title}
      checked={props.selected}
      style={() => {
        const tk = t();
        const base: StyleSpec = {
          w: "fill",
          direction: "vertical",
          align: "start",
          minW,
          p: 12,
          px: 14,
          gap: 6,
          radius: 12,
          borderWidth: 1,
          cursor: "pointer",
          animate: { spring: "snappy", colors: true },
        };
        if (props.selected !== undefined && isSel()) {
          return { ...base, bg: tk.surfaceMuted, borderColor: tk.foreground };
        }
        return {
          ...base,
          bg: tk.surface,
          borderColor: tk.border,
          hover: { bg: tk.surfaceMuted, borderColor: tk.borderStrong },
        };
      }}
      onClick={props.onClick}
    >
      <Text style={() => ({ fg: t().textSecondary, fontSize: TypeScale.xs, noWrap: true, w: "fill" })}>
        {props.title}
      </Text>
      <Row style={{ direction: "horizontal", align: "baseline", gap: 8, wrap: true }}>
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: 22,
            fontWeight: TypeScale.headingWeight,
            fontFeatures: "tnum",
            letterSpacing: -0.5,
            noWrap: true,
          })}
        >
          {() => strOf(props.value)}
        </Text>
        <DeltaInline delta={props.delta} dir={props.dir} positive={props.positive} />
      </Row>
      {props.children}
    </ButtonBase>
  );
}

/** Reference AnimatedCounter readout: smooth tabular-nums interpolation on change. */
export function BlockAnimatedCounter(props: {
  key?: string | number;
  value: () => number;
  prefix?: string;
  decimals?: number;
  style?: StyleSpec | (() => StyleSpec);
  textStyle?: StyleSpec | (() => StyleSpec);
}) {
  const { t, reduce } = useCompositionView();
  const decimals = Math.max(0, Math.floor(props.decimals || 0));
  const format = (raw: number): string => {
    const safe = Number.isFinite(raw) ? raw : 0;
    let text: string;
    if (decimals > 0) {
      text = safe.toFixed(decimals);
      const [whole, frac] = text.split(".");
      const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      text = frac === undefined ? grouped : grouped + "." + frac;
    } else {
      const rounded = Math.round(safe);
      text = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }
    return (props.prefix || "") + text;
  };
  const initial = Number(props.value()) || 0;
  const shown = signal(initial);
  let target = initial;
  let from = initial;
  let startedAt = 0;
  let timer: TimerHandle = null;
  onCleanup(() => cancelTimer(timer));
  effect(() => {
    const next = Number(props.value()) || 0;
    if (next === target) return;
    target = next;
    from = shown.get();
    cancelTimer(timer);
    timer = null;
    if (reduce() || typeof setTimeout !== "function") {
      shown.set(next);
      return;
    }
    startedAt = Date.now();
    const tick = () => {
      const ratio = Math.min(1, Math.max(0, (Date.now() - startedAt) / 360));
      const eased = 1 - Math.pow(1 - ratio, 3);
      if (ratio >= 1) {
        shown.set(target);
        timer = null;
        return;
      }
      shown.set(from + (target - from) * eased);
      timer = scheduleTimer(tick, 24);
    };
    timer = scheduleTimer(tick, 16);
  });
  return (
    <Text
      style={() => {
        const overrides = {
          ...(typeof props.style === "function" ? props.style() : props.style || {}),
          ...(typeof props.textStyle === "function" ? props.textStyle() : props.textStyle || {}),
        };
        return {
          fg: t().foreground,
          fontSize: TypeScale.xl2,
          fontWeight: TypeScale.headingWeight,
          fontFeatures: "tnum",
          letterSpacing: -0.5,
          noWrap: true,
          ...overrides,
        };
      }}
    >
      {() => format(shown.get())}
    </Text>
  );
}

export interface BlockStatItem {
  label: string;
  value: Reactive<string>;
  caption?: string;
  delta?: string;
  trend?: BadgeTone;
  basis?: number;
  minWidth?: number;
}

/** galleryStatStrip: wrapping strip of reference StatCards (28/500 value). */
export function BlockStatStrip(props: { items: BlockStatItem[]; style?: StyleSpec | (() => StyleSpec) }) {
  const { t } = useCompositionView();
  const small = useBlockSmall();
  const minTrack = () => {
    let min = 1000;
    for (const item of props.items) {
      const m = item.minWidth === undefined ? 130 : item.minWidth;
      if (m < min) min = m;
    }
    return min === 1000 ? 130 : min;
  };
  return (
    <Grid
      columns={() => `repeat(auto-fit, minmax(${minTrack()}px, 1fr))`}
      style={mergeStyle((): StyleSpec => ({ gap: 12, w: "fill", minW: 0 }), props.style)}
    >
      {props.items.map((item) => {
        let tone: BadgeTone = item.trend || "neutral";
        if (item.trend === undefined && item.delta) {
          const trimmed = item.delta.trim();
          if (trimmed.startsWith("+")) tone = "success";
          else if (trimmed.startsWith("-")) tone = "danger";
        }
        return (
          <Column
            style={() => ({
              w: "fill",
              minW: 0,
              p: small() ? 12 : 14,
              gap: small() ? 10 : 16,
              radius: 26,
              borderWidth: 1,
              borderColor: t().border,
              bg: t().surface,
              shadow: t().shadows.resting,
              animate: { colors: true, shadow: true },
            })}
          >
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 10 }}>
              <Text style={() => ({ fg: t().textSecondary, fontSize: TypeScale.sm, fontWeight: TypeScale.bodyWeight, noWrap: false, grow: 1, minW: 0 })}>
                {item.label}
              </Text>
              {item.delta ? <Badge tone={tone} pill>{item.delta}</Badge> : null}
            </Row>
            <Column style={{ minW: 0, gap: 6 }}>
              <Text
                style={() => ({
                  fg: t().foreground,
                  fontSize: TypeScale.xl2,
                  fontWeight: TypeScale.headingWeight,
                  fontFeatures: "tnum",
                  letterSpacing: -0.5,
                  noWrap: true,
                })}
              >
                {() => strOf(item.value)}
              </Text>
              {item.caption ? (
                <Text style={() => ({ fg: t().textMuted, fontSize: TypeScale.xs, noWrap: false })}>{item.caption}</Text>
              ) : null}
            </Column>
          </Column>
        );
      })}
    </Grid>
  );
}

/** Reference PropertyList Surface container. */
export function BlockPropertyList(props: { key?: string | number; style?: StyleSpec | (() => StyleSpec); children?: unknown }) {
  const { t } = useCompositionView();
  const base = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    p: 16,
    gap: 12,
    radius: 16,
    borderWidth: 1,
    borderColor: t().border,
    bg: t().surface,
    animate: { colors: true },
  });
  return (
    <Column role="group" style={mergeStyle(base, props.style)}>
      {props.children}
    </Column>
  );
}

export function BlockKeyValue(props: { label: string; value: Reactive<string> }) {
  const { t } = useCompositionView();
  return (
    <Row style={{ direction: "horizontal", align: "center", justify: "spaceBetween", gap: 12, w: "fill", minW: 0 }}>
      <Text style={() => ({ fg: t().textMuted, fontSize: TypeScale.sm, noWrap: true, shrink: 0 })}>{props.label}</Text>
      <Row style={{ direction: "horizontal", align: "center", justify: "end", grow: 1, minW: 0 }}>
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: TypeScale.sm,
            fontWeight: TypeScale.labelWeight,
            fontFeatures: "tnum",
            noWrap: true,
          })}
        >
          {() => strOf(props.value)}
        </Text>
      </Row>
    </Row>
  );
}

export function BlockSeparator() {
  const { t } = useCompositionView();
  return <Row style={() => ({ w: "fill", h: 1, minH: 1, bg: t().borderSubtle })} />;
}

/** Reference UsageMeter: threshold reading, pill bar (UIArcMeter gap noted). */
export function BlockUsageMeter(props: {
  key?: string | number;
  label: string;
  value: Reactive<number>;
  max: Reactive<number>;
  unit?: string;
  warnAt?: number;
  dangerAt?: number;
  valueLabel?: string;
  style?: StyleSpec | (() => StyleSpec);
}) {
  const { t } = useCompositionView();
  const warnAt = props.warnAt === undefined ? 0.8 : props.warnAt;
  const dangerAt = props.dangerAt === undefined ? 0.95 : props.dangerAt;
  const val = () => {
    const raw = readReactiveNumber(props.value);
    return Number.isFinite(raw) ? raw : 0;
  };
  const maxVal = () => {
    const raw = readReactiveNumber(props.max);
    return Number.isFinite(raw) && raw > 0 ? raw : 100;
  };
  const frac = () => Math.max(0, val() / Math.max(1e-9, maxVal()));
  const color = () => (frac() >= dangerAt ? t().danger : frac() >= warnAt ? t().warning : t().control.fill);
  return (
    <UIArcMeter
      label={props.label}
      value={props.value}
      min={0}
      max={props.max}
      format={(v) => {
        if (props.valueLabel) return props.valueLabel;
        if (props.unit) return Math.round(v) + " / " + Math.round(maxVal()) + " " + props.unit;
        return Math.min(999, Math.round((v / Math.max(1e-9, maxVal())) * 100)) + "%";
      }}
      style={props.style}
      headerStyle={{ justify: "spaceBetween", gap: 12 }}
      labelStyle={() => ({ fg: t().foreground, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight, noWrap: true })}
      valueStyle={() => ({
        fg: frac() >= dangerAt ? t().danger : frac() >= warnAt ? t().warning : t().textSecondary,
        fontSize: TypeScale.xs,
        fontWeight: TypeScale.labelWeight,
        fontFeatures: "tnum",
        noWrap: true,
      })}
      trackStyle={() => ({ w: "fill", h: 10, minH: 10, radius: 9999, bg: t().surfaceMuted, overflow: "clip" })}
      fillStyle={() => ({ w: "fill", h: "fill", radius: 9999, bg: color(), animate: { colors: true } })}
    />
  );
}

function readReactiveNumber(v: Reactive<number>): number {
  if (typeof v === "function") return Number((v as () => number)());
  if (v && typeof (v as any).get === "function") return Number((v as any).get());
  return Number(v);
}

/** Reference EmptyState: 48px icon box, 16/500 title, 14 secondary description, action. */
export function BlockEmptyState(props: {
  title: string;
  description?: string;
  action?: unknown;
  style?: StyleSpec | (() => StyleSpec);
}) {
  const { t } = useCompositionView();
  return (
    <Column
      role="group"
      label={props.title}
      style={mergeStyle(
        () => ({
          w: "fill",
          minW: 0,
          align: "center",
          justify: "center",
          p: 28,
          gap: 14,
          shrink: 0,
        }),
        props.style
      )}
    >
      <Box style={() => ({ w: 48, h: 48, minW: 48, minH: 48, radius: 16, borderWidth: 1, borderColor: t().border, bg: t().surfaceMuted, align: "center", justify: "center", shrink: 0 })}>
        <BlockIcon name="Inbox" size={20} tone="secondary" />
      </Box>
      <Column style={{ maxW: 288, gap: 4, align: "center" }}>
        <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.base, fontWeight: TypeScale.labelWeight, noWrap: false })}>
          {props.title}
        </Text>
        {props.description ? (
          <Text style={() => ({ fg: t().textSecondary, fontSize: TypeScale.sm, lineHeight: 1.4, noWrap: false })}>
            {props.description}
          </Text>
        ) : null}
      </Column>
      {props.action ? <Row style={{ wrap: true, justify: "center", gap: 10, pt: 4 }}>{props.action}</Row> : null}
    </Column>
  );
}

/** Reference Alert banner (UIArcAlert with reference geometry). */
export function BlockAlert(props: {
  tone?: "info" | "success" | "warning" | "danger" | "neutral";
  title: Reactive<string>;
  description?: Reactive<string>;
  dismissible?: boolean;
  onDismiss?: () => void;
  style?: StyleSpec | (() => StyleSpec);
}) {
  const { t } = useCompositionView();
  const base = (): StyleSpec => ({ p: 14, px: 16, radius: 18, gap: 12, shadow: t().shadows.resting });
  return (
    <UIArcAlert
      tone={props.tone || "info"}
      title={props.title}
      description={props.description}
      dismissible={props.dismissible}
      onDismiss={props.onDismiss}
      style={mergeStyle(base, props.style)}
    />
  );
}

export function ModalActions(props: { children?: unknown }) {
  return (
    <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "end", gap: 8, wrap: true }}>
      {props.children}
    </Row>
  );
}

export function FieldError(props: { error: Reactive<string> }) {
  const { t } = useCompositionView();
  return (
    <Show when={() => strOf(props.error) !== ""}>
      <Text style={() => ({ fg: t().danger, fontSize: TypeScale.xs, noWrap: false })}>
        {() => strOf(props.error)}
      </Text>
    </Show>
  );
}

export type BlockLabel = string | (() => string);

export function BlockButton(props: {
  key?: string | number;
  label: BlockLabel;
  variant?: ButtonVariant;
  small?: boolean;
  leading?: unknown;
  trailing?: unknown;
  disabled?: Reactive<boolean>;
  loading?: Reactive<boolean>;
  onClick?: () => void;
  style?: StyleSpec | (() => StyleSpec);
  labelProp?: BlockLabel;
}) {
  return (
    <UIArcButton
      label={props.labelProp !== undefined ? props.labelProp : props.label}
      text={props.label}
      variant={props.variant || "primary"}
      size={props.small === false ? "medium" : "small"}
      leading={props.leading}
      trailing={props.trailing}
      disabled={props.disabled as any}
      loading={props.loading as any}
      onClick={props.onClick}
      style={props.style}
    />
  );
}

export function BlockConfirmMorph(props: {
  label: BlockLabel;
  confirmLabel?: BlockLabel;
  cancelLabel?: BlockLabel;
  doneLabel?: string;
  destructive?: boolean;
  disabled?: Reactive<boolean>;
  size?: "small" | "medium";
  onConfirm: () => void;
  style?: StyleSpec | (() => StyleSpec);
}) {
  const { t } = useCompositionView();
  const phase = signal<"idle" | "armed" | "done">("idle");
  let timer: TimerHandle = null;
  onCleanup(() => cancelTimer(timer));
  const arm = () => phase.set("armed");
  const cancel = () => phase.set("idle");
  const confirm = () => {
    props.onConfirm();
    phase.set("done");
    cancelTimer(timer);
    timer = scheduleTimer(() => phase.set("idle"), 2500);
  };
  return (
    <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
      <Show when={() => phase.get() === "idle"}>
        <BlockButton
          label={props.label}
          variant={props.destructive ? "danger" : "secondary"}
          small={props.size !== "medium"}
          disabled={props.disabled}
          onClick={arm}
          style={props.style}
        />
      </Show>
      <Show when={() => phase.get() === "armed"}>
        <BlockButton
          label={props.confirmLabel !== undefined ? props.confirmLabel : "Confirm"}
          variant={props.destructive ? "danger" : "primary"}
          small={props.size !== "medium"}
          disabled={props.disabled}
          onClick={confirm}
        />
        <BlockButton
          label={props.cancelLabel !== undefined ? props.cancelLabel : "Cancel"}
          variant="secondary"
          small={props.size !== "medium"}
          onClick={cancel}
        />
      </Show>
      <Show when={() => phase.get() === "done"}>
        <Row style={() => ({ direction: "horizontal", align: "center", gap: 7, px: 12, h: 36, minH: 36, radius: 18, borderWidth: 1, borderColor: t().borderSubtle, bg: t().surface })}>
          <BlockIcon name="Check" size={15} tone="success" />
          <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight, noWrap: true })}>
            {props.doneLabel || "Done"}
          </Text>
        </Row>
      </Show>
    </Row>
  );
}

export function BlockDirtyBar(props: {
  dirty: () => boolean;
  cleanText: string;
  dirtyText: string;
  discardLabel?: string;
  saveLabel?: string;
  onDiscard: () => void;
  onSave: () => void;
}) {
  const { t } = useCompositionView();
  return (
    <Row
      style={() => ({
        direction: "horizontal",
        align: "center",
        justify: "spaceBetween",
        w: "fill",
        minW: 0,
        p: 10,
        px: 14,
        radius: 12,
        borderWidth: 1,
        borderColor: props.dirty() ? t().borderStrong : t().borderSubtle,
        bg: props.dirty() ? t().surfaceMuted : t().surface,
        gap: 10,
        shrink: 0,
      })}
    >
      <Row style={{ direction: "horizontal", align: "center", gap: 8, grow: 1, minW: 0 }}>
        <Box style={() => ({ w: 7, h: 7, minW: 7, minH: 7, radius: 9999, bg: props.dirty() ? t().warning : t().success, shrink: 0 })} />
        <Text
          style={() => ({
            fg: props.dirty() ? t().foreground : t().textSecondary,
            fontSize: TypeScale.xs,
            fontWeight: TypeScale.labelWeight,
            noWrap: true,
            grow: 1,
            minW: 0,
          })}
        >
          {() => (props.dirty() ? props.dirtyText : props.cleanText)}
        </Text>
      </Row>
      <Row style={{ direction: "horizontal", align: "center", gap: 8, shrink: 0 }}>
        <BlockButton label={props.discardLabel || "Discard"} variant="ghost" disabled={() => !props.dirty()} onClick={props.onDiscard} />
        <BlockButton label={props.saveLabel || "Save changes"} variant="primary" disabled={() => !props.dirty()} onClick={props.onSave} />
      </Row>
    </Row>
  );
}

export interface BlockToastItem {
  id: string;
  title: string;
  description?: string;
  type?: string;
}

export function useBlockToasts() {
  const toasts = signal<BlockToastItem[]>([]);
  let seq = 0;
  const push = (title: string, opts?: { description?: string; type?: string }) => {
    seq++;
    const item: BlockToastItem = { id: "blk-toast-" + seq, title, description: opts?.description, type: opts?.type || "info" };
    toasts.update((list) => [...list, item]);
  };
  const remove = (id: string) => toasts.update((list) => list.filter((item) => item.id !== id));
  return { toasts, push, remove };
}

export function BlockToastOutlet(props: { toasts: Reactive<BlockToastItem[]>; remove: (id: string) => void }) {
  return (
    <For each={() => readToastList(props.toasts)} key={(item: BlockToastItem) => item.id}>
      {(item: BlockToastItem) => (
        <Toast
          id={item.id}
          title={item.title}
          description={item.description || ""}
          type={item.type || "info"}
          timeout={4000}
          onClose={() => props.remove(item.id)}
        />
      )}
    </For>
  );
}

function readToastList(raw: Reactive<BlockToastItem[]>): BlockToastItem[] {
  if (typeof raw === "function") return (raw as () => BlockToastItem[])();
  if (raw && typeof (raw as any).get === "function") return (raw as any).get();
  return Array.isArray(raw) ? (raw as BlockToastItem[]) : [];
}

/** Build a simple unified diff for UIArcDiffViewer from old/new text. */
export function blockUnifiedDiff(oldText: string, newText: string, filename = "file"): string {
  const oldLines = oldText.replace(/\r\n/g, "\n").split("\n");
  const newLines = newText.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [`--- a/${filename}`, `+++ b/${filename}`, `@@ -1,${oldLines.length} +1,${newLines.length} @@`];
  for (const line of oldLines) out.push("-" + line);
  for (const line of newLines) out.push("+" + line);
  return out.join("\n");
}

export function formatIntComma(n: number): string {
  const s = String(Math.round(n));
  const neg = s.startsWith("-");
  const digits = neg ? s.slice(1) : s;
  let out = "";
  const rem = digits.length % 3;
  if (rem > 0) out += digits.slice(0, rem);
  for (let i = rem; i < digits.length; i += 3) {
    if (out.length > 0) out += ",";
    out += digits.slice(i, i + 3);
  }
  return (neg ? "-" : "") + out;
}
