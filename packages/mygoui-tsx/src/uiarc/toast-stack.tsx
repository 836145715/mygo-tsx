import {
  Box,
  ButtonBase,
  Column,
  For,
  Row,
  Shortcut,
  Show,
  Text,
  afterNextFrame,
  createRef,
  effect,
  onCleanup,
  signal,
} from "@mygo-tsx/core";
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
  exitDuration: 120,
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
  if (item.tone === undefined) return t.textMuted;
  return toneColors(t, tone).mark;
}

function ToastCard(props: {
  item: UIArcToastItem;
  t: Tokens;
  reduce: boolean;
  actionLabel: () => string;
  closeLabel: () => string;
  dismiss: () => void;
  tucked: () => boolean;
  depth: () => number;
  topPlacement: boolean;
  registerAction?: (handle: NodeHandle | null) => void;
  registerClose?: (handle: NodeHandle | null) => void;
  onFocusAction?: (event: EventPayload) => void;
  onFocusClose?: (event: EventPayload) => void;
  onPointer?: (event: EventPayload) => void;
  onHoverIn?: () => void;
  onHoverOut?: () => void;
}): unknown {
  const { item, t, reduce } = props;
  const topPlacement = props.topPlacement;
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
  const actionText = () => item.action || props.actionLabel();
  const cardStyle = (): StyleSpec => {
    const isTucked = props.tucked();
    const base: StyleSpec = {
      direction: "horizontal",
      align: "start",
      pt: 12,
      pb: 12,
      pl: 14,
      pr: 12,
      gap: 10,
      radius: 18,
      borderWidth: 1,
      borderColor: t.border,
      fg: t.foreground,
      overflow: "clip",
      x: dx.get(),
      opacity: opacity(),
      animate: reduce
        ? { duration: -1, colors: true, pose: true, shadow: true, position: true }
        : { spring: { ...MotionTokens.spring.smooth }, colors: true, pose: true, shadow: true, position: true },
    };
    if (isTucked) {
      const scale = Math.max(0.88, 1 - props.depth() * UIArcToastDeck.step);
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
        origin: [0.5, topPlacement ? 1 : 0],
        bg: t.surfaceMuted,
        borderColor: t.border,
        shadow: t.shadows.raised,
      };
    }
    return {
      ...base,
      w: "fill",
      minW: 0,
      scale: 1,
      bg: t.surfaceRaised,
      borderColor: t.border,
      shadow: t.shadows.floating,
    };
  };
  return (
    <Row
      ref={(handle: NodeHandle | null) => {
        cardRef.current = handle;
      }}
      onPointer={onPointer}
      onPointerEnter={props.onHoverIn}
      onPointerLeave={props.onHoverOut}
      style={cardStyle}
    >
      <Row
        ignoreInput={() => props.tucked()}
        style={(): StyleSpec => ({
          direction: "horizontal",
          align: "start",
          gap: 10,
          grow: 1,
          minW: 0,
          opacity: props.tucked() ? 0 : 1,
          animate: reduce
            ? { duration: -1, opacity: true }
            : { duration: MotionTokens.duration.instant, easing: MotionTokens.ease.inOut, opacity: true },
        })}
      >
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
        <Show when={() => actionText() !== ""}>
          <ButtonBase
            ref={props.registerAction}
            label={actionText}
            style={(): StyleSpec => ({
              direction: "horizontal",
              align: "center",
              justify: "center",
              shrink: 0,
              gap: 8,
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
                ? { duration: -1, colors: true, pose: true, shadow: true }
                : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true, shadow: true },
            })}
            onFocusChange={props.onFocusAction}
            onClick={() => {
              props.dismiss();
              if (item.onAction) item.onAction();
            }}
          >
            <Text style={{ noWrap: true }}>{actionText}</Text>
          </ButtonBase>
        </Show>
        <ButtonBase
          ref={props.registerClose}
          label={props.closeLabel}
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            justify: "center",
            shrink: 0,
            gap: 8,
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
            fontSize: TypeScale.xs,
            fontWeight: TypeScale.labelWeight,
            cursor: "pointer",
            hover: { bg: t.surfaceMuted, fg: t.foreground },
            pressed: { bg: t.surfaceMuted, fg: t.foreground, scale: reduce ? 1 : 0.97 },
            animate: reduce
              ? { duration: -1, colors: true, pose: true, shadow: true }
              : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true, shadow: true },
          })}
          onFocusChange={props.onFocusClose}
          onClick={props.dismiss}
        >
          <UIArcIcon name="X" size={14} tone="inherit" accessHidden />
        </ButtonBase>
      </Row>
    </Row>
  );
}

/** UIArc toast stack: reference raised deck cards with tucking, peek, hover expansion, actions, F6/Escape dismissal and swipe close. */
export function UIArcToastStack(props: UIArcToastStackProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useValueControl<UIArcToastItem[]>({
    value: props.items,
    defaultValue: (props.defaultItems || []) as UIArcToastItem[],
    onChange: props.onChange as ((items: UIArcToastItem[]) => void) | undefined,
    normalize: asItems,
  });
  const hovered = signal(false);
  const expanded = signal(false);
  const focusTick = signal(0);
  const focusId = signal("");
  const focusKeys = new Set<string>();
  const controlRefs = new Map<string, { action: NodeHandle | null; close: NodeHandle | null }>();
  // Reference ToastDeck keeps a per-row depth signal and reindexes it in
  // AfterFrame(syncRows): a new row is built with depth 0 while existing rows
  // keep their previous depth until the frame after addition. Mirror that
  // staged depth map so existing rows first lay out at old depths, then
  // retarget their native position tracks when the reindex commits.
  const stagedDepths = signal<Record<string, number>>({});
  let stagedRowIds: string[] = [];
  let pendingReindex: (() => void) | null = null;
  const cancelPendingReindex = () => {
    if (!pendingReindex) return;
    const cancel = pendingReindex;
    pendingReindex = null;
    cancel();
  };
  const visibleIds = (list: UIArcToastItem[]): string[] => {
    const vc = visibleCount();
    return list.slice(Math.max(0, list.length - vc)).map((item) => item.id);
  };
  const finalDepths = (ids: string[]): Record<string, number> => {
    const next: Record<string, number> = {};
    for (let i = 0; i < ids.length; i++) next[ids[i]] = ids.length - 1 - i;
    return next;
  };
  const scheduleDepthReindex = () => {
    cancelPendingReindex();
    const cancel = afterNextFrame(() => {
      if (pendingReindex === cancel) pendingReindex = null;
      const ids = visibleIds(items());
      stagedRowIds = ids;
      stagedDepths.set(finalDepths(ids));
    });
    pendingReindex = cancel;
  };
  let graceTimer: TimerHandle = null;
  const clearGrace = () => {
    cancelTimer(graceTimer);
    graceTimer = null;
  };
  const focusWithin = () => {
    focusTick.get();
    return focusKeys.size > 0;
  };
  const hoverIn = () => {
    hovered.set(true);
    clearGrace();
    expanded.set(true);
  };
  const hoverOut = () => {
    hovered.set(false);
    if (focusWithin()) return;
    if (expanded.get()) {
      clearGrace();
      graceTimer = scheduleTimer(() => {
        graceTimer = null;
        if (!hovered.get() && !focusWithin()) expanded.set(false);
      }, UIArcToastDeck.hoverGrace);
    }
  };
  const items = () => asItems(ctrl.read());
  const visibleCount = () => {
    const n = Number(props.visibleCount);
    return Number.isFinite(n) && n > 0 ? Math.min(3, Math.floor(n)) : 3;
  };
  const topPlacement = () => isTopPosition(props.position);
  const ordered = () => {
    const list = items();
    const vc = visibleCount();
    const shown = list.slice(Math.max(0, list.length - vc));
    return topPlacement() ? shown.slice().reverse() : shown;
  };
  effect(() => {
    const list = items();
    const ids = visibleIds(list);
    const previous = new Set(stagedRowIds);
    const added = ids.filter((id) => !previous.has(id));
    const retained = ids.filter((id) => previous.has(id));
    if (added.length > 0 && retained.length > 0) {
      // Incremental row arrival: existing rows keep the depth they last
      // showed while new rows start at depth 0 until the after-frame reindex.
      const old = stagedDepths.peek();
      const next: Record<string, number> = {};
      for (const id of ids) {
        next[id] = previous.has(id) && id in old ? old[id] : 0;
      }
      stagedRowIds = ids;
      stagedDepths.set(next);
      scheduleDepthReindex();
      return;
    }
    cancelPendingReindex();
    stagedRowIds = ids;
    stagedDepths.set(finalDepths(ids));
  });
  const depthOf = (id: string) => {
    const staged = stagedDepths.get();
    if (id in staged) return staged[id];
    const ids = visibleIds(items());
    const idx = ids.indexOf(id);
    return idx < 0 ? 0 : ids.length - 1 - idx;
  };
  const label = () => strOf(props.label);
  const actionLabel = () => (props.actionLabel !== undefined ? strOf(props.actionLabel) : "");
  const closeLabel = () => (props.closeLabel !== undefined ? strOf(props.closeLabel) : "Dismiss");

  const focusTarget = (list: UIArcToastItem[]) => {
    for (let i = list.length - 1; i >= 0; i--) {
      const item = list[i];
      const refs = controlRefs.get(item.id);
      if (!refs) continue;
      const hasAction = Boolean(item.action || actionLabel());
      const kind: "action" | "close" = hasAction && refs.action ? "action" : "close";
      const target = hasAction ? refs.action || refs.close : refs.close;
      if (target) return { item, kind, target };
    }
    return null;
  };
  const focusNewest = (list: UIArcToastItem[]) => {
    const found = focusTarget(list);
    if (!found) return;
    // Reference ToastDeck focuses natively; FocusWithin expands the deck in
    // the same frame, so commit the focus state synchronously with the focus
    // request rather than waiting for onFocusChange delivery.
    const key = found.item.id + ":" + found.kind;
    if (!focusKeys.has(key)) {
      focusKeys.add(key);
      focusTick.update((n) => n + 1);
    }
    focusId.set(found.item.id);
    clearGrace();
    expanded.set(true);
    found.target.focus({ preventScroll: true });
  };
  const onF6 = () => {
    if (focusWithin()) return;
    focusNewest(items());
  };

  const clearItemFocus = (id: string) => {
    let changed = false;
    for (const key of Array.from(focusKeys)) {
      if (key.startsWith(id + ":")) {
        focusKeys.delete(key);
        changed = true;
      }
    }
    if (focusId.get() === id) {
      focusId.set("");
      changed = true;
    }
    if (changed) focusTick.update((n) => n + 1);
  };
  const dismiss = (id: string) => {
    const list = items();
    const idx = list.findIndex((it) => it.id === id);
    if (idx < 0) return;
    const hadFocus =
      focusId.get() === id || Array.from(focusKeys).some((k) => k.startsWith(id + ":"));
    clearItemFocus(id);
    const remaining = list.filter((it) => it.id !== id);
    ctrl.sync(remaining);
    if (props.onDismiss) props.onDismiss(id);
    if (hadFocus) focusNewest(remaining);
  };
  const onFocusControl = (id: string, kind: "action" | "close") => (event: EventPayload) => {
    const key = id + ":" + kind;
    let changed = false;
    if (event.value) {
      if (!focusKeys.has(key)) {
        focusKeys.add(key);
        changed = true;
      }
      focusId.set(id);
    } else if (focusKeys.delete(key)) {
      changed = true;
      if (focusId.get() === id && !Array.from(focusKeys).some((k) => k.startsWith(id + ":"))) {
        focusId.set("");
      }
    }
    if (changed) focusTick.update((n) => n + 1);
    if (focusKeys.size > 0) {
      clearGrace();
      expanded.set(true);
    } else if (!hovered.get()) {
      expanded.set(false);
    }
  };
  onCleanup(() => {
    clearGrace();
    cancelPendingReindex();
  });

  const style = mergeStyle(
    (): StyleSpec => {
      const top = topPlacement();
      const placement: StyleSpec = {};
      if (props.position === "bottom-left" || props.position === "top-left") {
        placement.left = 16;
      } else if (props.position === "bottom-center" || props.position === "top-center") {
        placement.left = 0;
        placement.right = 0;
      } else {
        placement.right = 16;
      }
      const listStyle =
        typeof props.listStyle === "function" ? props.listStyle() : props.listStyle || {};
      return {
        direction: "vertical",
        position: "absolute",
        top: 16,
        bottom: 16,
        w: UIArcToastDeck.width,
        maxW: { percent: 90 },
        minW: 0,
        gap: 0,
        justify: top ? "start" : "end",
        align: "stretch",
        ...placement,
        ...listStyle,
      };
    },
    props.style
  );

  const renderSlot = (item: UIArcToastItem) => {
    const id = item.id;
    const depth = () => depthOf(id);
    const tucked = () => depth() > 0 && !expanded.get();
    const labelText = () => item.title || item.description || "Toast";
    const slotStyle = (): StyleSpec => {
      const d = depth();
      const top = topPlacement();
      const vc = visibleCount();
      const base: StyleSpec = {
        w: "fill",
        minW: 0,
        shrink: 0,
        position: "relative",
        animate: reduce()
          ? { duration: -1, opacity: true, position: true }
          : {
              spring: { ...MotionTokens.spring.smooth },
              opacity: true,
              position: true,
              exitDuration: UIArcToastDeck.exitDuration,
              exitEasing: "easeOut",
            },
        enter: { opacity: 0, y: top ? -16 : 16 },
        exit: { opacity: 0 },
      };
      const z = Math.max(1, vc - d);
      if (tucked()) {
        return { ...base, zIndex: z, h: UIArcToastDeck.peek, minH: UIArcToastDeck.peek };
      }
      if (d === 0) return { ...base, zIndex: z };
      return top
        ? { ...base, zIndex: z, mt: UIArcToastDeck.gap }
        : { ...base, zIndex: z, mb: UIArcToastDeck.gap };
    };
    const register = (kind: "action" | "close") => (handle: NodeHandle | null) => {
      let refs = controlRefs.get(id);
      if (!refs) {
        refs = { action: null, close: null };
        controlRefs.set(id, refs);
      }
      refs[kind] = handle;
    };
    return (
      <Row
        role="status"
        label={labelText}
        style={slotStyle}
        onKeyDown={(event: EventPayload): boolean | void => {
          const key = String(event.key || "").toLowerCase();
          const mods = event.mods;
          if (Array.isArray(mods) && mods.length > 0) return false;
          if (typeof mods === "number" && mods !== 0) return false;
          if (key === "escape") {
            dismiss(id);
            return true;
          }
          return false;
        }}
        onPointerEnter={hoverIn}
        onPointerLeave={hoverOut}
      >
        <ToastCard
          item={item}
          t={t()}
          reduce={reduce()}
          actionLabel={actionLabel}
          closeLabel={closeLabel}
          dismiss={() => dismiss(id)}
          tucked={tucked}
          depth={depth}
          topPlacement={topPlacement()}
          registerAction={register("action")}
          registerClose={register("close")}
          onFocusAction={onFocusControl(id, "action")}
          onFocusClose={onFocusControl(id, "close")}
        />
      </Row>
    );
  };

  return (
    <Box
      role={label() !== "" ? "region" : undefined}
      label={label}
      passThrough
      style={style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      onPointerEnter={hoverIn}
      onPointerLeave={hoverOut}
    >
      <Shortcut
        keyName="F6"
        onTrigger={onF6}
        style={{ position: "absolute", w: 0, h: 0 }}
      />
      <For each={ordered} key={(item: UIArcToastItem) => item.id}>
        {(item: UIArcToastItem) => renderSlot(item)}
      </For>
    </Box>
  );
}
