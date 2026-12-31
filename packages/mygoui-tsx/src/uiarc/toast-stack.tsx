import { Box, ButtonBase, Column, For, Row, Text, createRef, onCleanup, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../headless/hooks";
import type { HeadlessToastStackProps, ToastStackItem } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { MotionTokens, TypeScale, type Tokens } from "../theme";
import { toneColors, type FeedbackTone } from "./feedback-parts";
import { UIArcIcon, type UIArcIconName } from "./icons";
import { uiarcTheme } from "./styles";

export type UIArcToastPosition =
  | "bottom-right"
  | "bottom-left"
  | "bottom-center"
  | "top-right"
  | "top-center"
  | "top-left";

/** Reference toast.go deck constants. */
const UIArcToastDeck = {
  peek: 12,
  gap: 10,
  step: 0.04,
  tuckedHeight: 46,
  width: 380,
  swipeFadeDistance: 280,
  hoverGrace: 80,
} as const;

export interface UIArcToastItem extends ToastStackItem {
  action?: string;
  type?: string;
  onAction?: () => void;
}

export interface UIArcToastStackProps extends Omit<HeadlessToastStackProps, "items" | "renderItem"> {
  items?: Reactive<UIArcToastItem[]>;
  maxWidth?: number;
  actionLabel?: Reactive<string>;
  closeLabel?: Reactive<string>;
  /** Corner/edge order for the deck; default bottom-right (newest at the bottom). */
  position?: UIArcToastPosition;
  /** Maximum cards kept in the deck (default 3; matches MyGo's native limit). */
  visibleCount?: number;
}

function asItems(raw: unknown): UIArcToastItem[] {
  return Array.isArray(raw) ? (raw as UIArcToastItem[]) : [];
}

function isTopPosition(position: UIArcToastPosition | undefined): boolean {
  return position === "top-right" || position === "top-center" || position === "top-left";
}

function semanticIcon(item: UIArcToastItem): UIArcIconName {
  const type = item.type || item.tone || "";
  if (type === "loading") return "LoaderCircle";
  switch (type) {
    case "success":
      return "CircleCheck";
    case "warning":
      return "TriangleAlert";
    case "error":
    case "danger":
      return "CircleAlert";
    case "info":
    case "accent":
      return "Info";
    default:
      return "Bell";
  }
}

function semanticColor(item: UIArcToastItem, t: Tokens): string {
  const type = item.type || item.tone || "";
  if (type === "success") return t.success;
  if (type === "warning") return t.warning;
  if (type === "error" || type === "danger") return t.danger;
  if (type === "info" || type === "accent") return t.info;
  if (type === "neutral") return t.textMuted;
  const tone: FeedbackTone =
    item.tone === "success" || item.tone === "warning" || item.tone === "danger" || item.tone === "info" || item.tone === "neutral"
      ? item.tone
      : "info";
  return toneColors(t, tone).mark;
}

function ToastCard(props: {
  item: UIArcToastItem;
  dismiss: () => void;
  t: Tokens;
  reduce: boolean;
  actionLabel?: string;
  closeLabel: () => string;
  tucked: () => boolean;
  depth?: number;
  topPlacement?: boolean;
  onFocusCount?: (delta: number) => void;
  onHoverIn?: () => void;
  onHoverOut?: () => void;
}): unknown {
  const { item, t, reduce } = props;
  const topPlacement = props.topPlacement === true;
  const cardRef = createRef<NodeHandle>();
  const dx = signal(0);
  const pressing = signal(false);
  const startX = signal(0);
  const width = signal<number>(UIArcToastDeck.width);
  const opacity = () => {
    const dist = Math.abs(dx.get());
    return 1 - Math.min(dist / UIArcToastDeck.swipeFadeDistance, 1) * 0.75;
  };
  const onPointer = (event: EventPayload) => {
    const kind = String(event.kind || "");
    const wx = Number(event.windowX ?? event.x ?? 0);
    if (kind === "press") {
      pressing.set(true);
      startX.set(wx);
      dx.set(0);
      try {
        const b = cardRef.current?.bounds();
        if (b && b.width > 0) width.set(b.width);
      } catch (_) {
        // bounds are optional in headless tests
      }
      return;
    }
    if (kind === "move" && pressing.get()) {
      dx.set(wx - startX.get());
      return;
    }
    if (kind === "release" || kind === "cancel") {
      const wasPressing = pressing.get();
      pressing.set(false);
      if (!wasPressing) return;
      const delta = dx.get();
      const threshold = Math.max(56, width.get() * 0.28);
      if (kind === "release" && Math.abs(delta) >= threshold) {
        props.dismiss();
      } else {
        dx.set(0);
      }
    }
  };
  const action = item.action || props.actionLabel || "";
  const cardStyle = (): StyleSpec => {
    const isTucked = props.tucked();
    const base: StyleSpec = {
      direction: "horizontal",
      align: "start",
      w: "fill",
      minW: 0,
      pt: 12,
      pb: 12,
      pl: 14,
      pr: 12,
      gap: 10,
      radius: 18,
      borderWidth: 1,
      bg: isTucked ? t.surfaceMuted : t.surfaceRaised,
      fg: t.foreground,
      borderColor: t.border,
      shadow: isTucked ? t.shadows.raised : t.shadows.floating,
      overflow: "clip",
      x: dx.get(),
      opacity: opacity(),
      enter: { opacity: 0, y: topPlacement ? -16 : 16 },
      animate: reduce
        ? { duration: -1, colors: true, pose: true, shadow: true, position: true }
        : { spring: { ...MotionTokens.spring.smooth }, colors: true, pose: true, shadow: true, position: true },
    };
    if (isTucked) {
      const scale = Math.max(0.88, 1 - (props.depth ?? 1) * UIArcToastDeck.step);
      return {
        ...base,
        position: "absolute",
        left: 0,
        right: 0,
        top: topPlacement ? undefined : 0,
        bottom: topPlacement ? 0 : undefined,
        h: UIArcToastDeck.tuckedHeight,
        minH: UIArcToastDeck.tuckedHeight,
        scale,
      };
    }
    return base;
  };
  const inner = (
    <>
      <Row style={{ w: 20, h: 20, minW: 20, minH: 20, align: "center", justify: "center", shrink: 0 }}>
        <UIArcIcon
          name={semanticIcon(item)}
          size={17}
          accessHidden
          style={() => ({ fg: semanticColor(item, t), shrink: 0 })}
        />
      </Row>
      <Column style={{ grow: 1, minW: 0, gap: 2 }}>
        {item.title ? (
          <Text style={() => ({ fg: t.foreground, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight, noWrap: false })}>
            {item.title}
          </Text>
        ) : null}
        {item.description ? (
          <Text style={() => ({ fg: t.textSecondary, fontSize: TypeScale.sm, fontWeight: TypeScale.bodyWeight, noWrap: false })}>
            {item.description}
          </Text>
        ) : null}
      </Column>
      {action ? (
        <ButtonBase
          label={action}
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            justify: "center",
            w: "fit",
            h: 28,
            minH: 28,
            px: 12,
            py: 0,
            my: -4,
            radius: 9999,
            borderWidth: 1,
            borderColor: t.border,
            bg: t.surface,
            fg: t.foreground,
            fontSize: TypeScale.xs,
            fontWeight: TypeScale.labelWeight,
            cursor: "pointer",
            hover: { bg: t.surfaceMuted, borderColor: t.borderStrong },
            pressed: { bg: t.surfaceMuted, borderColor: t.borderStrong, scale: reduce ? 1 : 0.97 },
            animate: reduce
              ? { duration: -1, colors: true, pose: true }
              : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true },
          })}
          onFocusChange={(e: EventPayload) => props.onFocusCount?.(e.value ? 1 : -1)}
          onClick={() => {
            props.dismiss();
            if (item.onAction) item.onAction();
          }}
        >
          <Text style={{ noWrap: true }}>{action}</Text>
        </ButtonBase>
      ) : null}
      <ButtonBase
        label={props.closeLabel()}
        style={(): StyleSpec => ({
          direction: "horizontal",
          align: "center",
          justify: "center",
          w: 28,
          h: 28,
          minW: 28,
          minH: 28,
          p: 0,
          my: -4,
          radius: 9999,
          borderWidth: 1,
          borderColor: "#00000000",
          bg: "#00000000",
          fg: t.textMuted,
          cursor: "pointer",
          hover: { bg: t.surfaceMuted, fg: t.foreground },
          pressed: { bg: t.surfaceMuted, fg: t.foreground, scale: reduce ? 1 : 0.97 },
          animate: reduce
            ? { duration: -1, colors: true, pose: true }
            : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true },
        })}
        onFocusChange={(e: EventPayload) => props.onFocusCount?.(e.value ? 1 : -1)}
        onClick={props.dismiss}
      >
        <UIArcIcon name="X" size={14} tone="inherit" accessHidden />
      </ButtonBase>
    </>
  );
  const rowProps = {
    ref: (handle: NodeHandle | null) => {
      cardRef.current = handle;
    },
    role: "status",
    label: item.title || item.description || "Toast",
    onPointer,
    onPointerEnter: props.onHoverIn,
    onPointerLeave: props.onHoverOut,
  };
  // Tucked cards keep their content mounted (matching the reference deck's
  // opacity transition) while only the peek strip of the card remains visible.
  return (
    <Row {...rowProps} style={cardStyle}>
      <Row
        style={(): StyleSpec => ({
          direction: "horizontal",
          align: "start",
          gap: 10,
          w: "fill",
          minW: 0,
          opacity: props.tucked() ? 0 : 1,
          animate: reduce
            ? { duration: -1, opacity: true }
            : { duration: MotionTokens.duration.instant, easing: MotionTokens.ease.inOut, opacity: true },
        })}
      >
        {inner}
      </Row>
    </Row>
  );
}

/** UIArc toast stack: reference raised deck cards with tucking, peek, hover expansion, actions and swipe dismiss. */
export function UIArcToastStack(props: UIArcToastStackProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useValueControl<UIArcToastItem[]>({
    value: props.items,
    defaultValue: (props.defaultItems || []) as UIArcToastItem[],
    onChange: props.onChange as ((items: UIArcToastItem[]) => void) | undefined,
    normalize: asItems,
  });
  const hovered = signal(false);
  const focused = signal(0);
  const expanded = signal(false);
  let graceTimer: TimerHandle = null;
  const clearGrace = () => {
    cancelTimer(graceTimer);
    graceTimer = null;
  };
  const updateExpanded = (hold: boolean) => {
    if (hold) {
      clearGrace();
      expanded.set(true);
      return;
    }
    if (expanded.get()) {
      clearGrace();
      graceTimer = scheduleTimer(() => {
        graceTimer = null;
        if (!hovered.get() && focused.get() <= 0) expanded.set(false);
      }, UIArcToastDeck.hoverGrace);
    }
  };
  onCleanup(clearGrace);
  const items = () => asItems(ctrl.read());
  const dismiss = (id: string) => {
    ctrl.sync(items().filter((item) => item.id !== id));
    if (props.onDismiss) props.onDismiss(id);
  };
  const label = () => strOf(props.label);
  const closeLabel = (item: UIArcToastItem) => {
    if (props.closeLabel !== undefined) return strOf(props.closeLabel);
    return "Dismiss " + (item.title || item.id);
  };
  const visibleCount = () => {
    const n = Number(props.visibleCount);
    return Number.isFinite(n) && n > 0 ? Math.min(3, Math.floor(n)) : 3;
  };
  const topPlacement = () => isTopPosition(props.position);
  const deckItems = () => {
    const list = items();
    const out: Array<{ item: UIArcToastItem; depth: number }> = [];
    for (let i = 0; i < list.length; i++) {
      const depth = list.length - 1 - i;
      if (depth < visibleCount()) out.push({ item: list[i], depth });
    }
    // Visual order: bottom placement puts the newest (depth 0) last; top
    // placement puts the newest first so tipped cards tuck under it.
    return out.sort((a, b) => (topPlacement() ? a.depth - b.depth : b.depth - a.depth));
  };
  const onFocusDelta = (delta: number) => {
    focused.update((n) => Math.max(0, n + delta));
    updateExpanded(focused.get() > 0 || hovered.get());
  };
  const hoverIn = () => {
    hovered.set(true);
    updateExpanded(true);
  };
  const hoverOut = () => {
    hovered.set(false);
    updateExpanded(focused.get() > 0);
  };
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "vertical",
      w: "fill",
      minW: 0,
      maxW: props.maxWidth || UIArcToastDeck.width,
      gap: UIArcToastDeck.gap,
    }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: expanded.get() ? UIArcToastDeck.gap : 0,
      position: "relative",
    }),
    props.listStyle
  );
  return (
    <Box
      role="region"
      label={label}
      style={style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      onPointerEnter={hoverIn}
      onPointerLeave={hoverOut}
    >
      <Column style={listStyle}>
        <For each={deckItems} key={(entry: { item: UIArcToastItem; depth: number }) => entry.item.id}>
          {(entry: { item: UIArcToastItem; depth: number }) => {
            const isTucked = () => entry.depth > 0 && !expanded.get();
            return (
              <Column
                key={entry.item.id}
                style={(): StyleSpec =>
                  isTucked()
                    ? {
                        w: "fill",
                        minW: 0,
                        h: UIArcToastDeck.peek,
                        minH: UIArcToastDeck.peek,
                        shrink: 0,
                        overflow: "clip",
                        position: "relative",
                      }
                    : { w: "fill", minW: 0, shrink: 0, position: "relative" }
                }
              >
                <ToastCard
                  item={entry.item}
                  dismiss={() => dismiss(entry.item.id)}
                  t={t()}
                  reduce={reduce()}
                  actionLabel={props.actionLabel !== undefined ? strOf(props.actionLabel) : undefined}
                  closeLabel={() => closeLabel(entry.item)}
                  tucked={isTucked}
                  depth={entry.depth}
                  topPlacement={topPlacement()}
                  onFocusCount={onFocusDelta}
                  onHoverIn={hoverIn}
                  onHoverOut={hoverOut}
                />
              </Column>
            );
          }}
        </For>
      </Column>
    </Box>
  );
}
