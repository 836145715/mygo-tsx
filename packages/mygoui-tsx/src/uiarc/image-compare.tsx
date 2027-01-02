// UIArc image compare: before/after layers clipped with native clipInset,
// divider line, corner labels and a centered focusable slider handle.

import { Box, ButtonBase, Image, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../headless/hooks";
import { NeutralScale, TypeScale, alpha } from "../theme";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcImageCompareProps {
  before?: Reactive<string>;
  after?: Reactive<string>;
  /** Custom light/before layer; rendered in place of the before image. */
  beforeContent?: unknown;
  /** Custom dark/after layer; rendered in place of the after image. */
  afterContent?: unknown;
  beforeLabel?: Reactive<string>;
  afterLabel?: Reactive<string>;
  value?: Reactive<number>;
  defaultValue?: number;
  height?: number;
  /** Accessible name of the comparison slider handle. */
  label?: Reactive<string>;
  onChange?: (value: number) => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function clampPercent(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 50;
  return Math.max(0, Math.min(100, n));
}

/** Before/after image comparison with a clipInset wipe and keyboard handle. */
export function UIArcImageCompare(props: UIArcImageCompareProps): unknown {
  const { t } = uiarcTheme();
  const ctrl = useValueControl<number>({
    value: props.value,
    defaultValue: props.defaultValue === undefined ? 50 : props.defaultValue,
    normalize: clampPercent,
    onChange: props.onChange,
    onChangePolicy: "delegate",
  });
  const position = () => clampPercent(ctrl.read());
  const before = () => strOf(props.before);
  const after = () => strOf(props.after);
  const height = props.height === undefined || props.height <= 0 ? 240 : props.height;
  const handleLabel = () => strOf(props.label) || "Before and after comparison";

  const frameRef = createRef<NodeHandle>();
  let dragging = false;
  const setFromWindowPoint = (wx: number) => {
    if (!Number.isFinite(wx)) return;
    let bounds: { x: number; y: number; width: number; height: number } | null = null;
    try {
      bounds = frameRef.current?.bounds() || null;
    } catch (_) {
      bounds = null;
    }
    if (!bounds || bounds.width <= 0) return;
    // Match the reference MyGo float32 bounds/pointer arithmetic before
    // widening to float64, so the exposed slider value matches exactly.
    const rel = Math.fround(Math.fround(wx - bounds.x) / bounds.width);
    ctrl.sync(clampPercent(rel * 100));
  };
  const onDragPointer = (event: EventPayload) => {
    const kind = String(event.kind || "");
    if (kind === "press") {
      if (Number(event.button) !== 0) return;
      dragging = true;
      setFromWindowPoint(Number(event.windowX));
      if (Number(event.clicks) === 2) ctrl.sync(50);
      return;
    }
    if (kind === "move") {
      if (dragging) setFromWindowPoint(Number(event.windowX));
      return;
    }
    if (kind === "release" || kind === "cancel") dragging = false;
  };
  const onHandleKeyDown = (event: EventPayload): boolean | void => {
    const key = String(event.key || "").toLowerCase();
    const mods = Array.isArray(event.mods) ? (event.mods as unknown[]).map(String) : [];
    const step = mods.includes("shift") ? 10 : 1;
    const cur = position();
    switch (key) {
      case "left":
      case "up":
        ctrl.sync(clampPercent(cur - step));
        return true;
      case "right":
      case "down":
        ctrl.sync(clampPercent(cur + step));
        return true;
      case "home":
        ctrl.sync(0);
        return true;
      case "end":
        ctrl.sync(100);
        return true;
      default:
        return false;
    }
  };

  const layerStyle = (): StyleSpec => ({
    position: "absolute",
    top: 0,
    left: 0,
    w: "fill",
    h: "fill",
    minW: 0,
  });
  const beforeLayerStyle = (): StyleSpec => {
    const p = position();
    return {
      ...layerStyle(),
      clipInset: { right: 100 - Math.max(0.01, p), percent: true },
    };
  };
  const frameStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      h: height,
      minH: height,
      radius: 26,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surfaceMuted,
      overflow: "clip",
      cursor: "ew-resize",
      shrink: 0,
      shadow: t().shadows.resting,
    }),
    props.style
  );
  const labelChipStyle = (side: "before" | "after"): StyleSpec => {
    const tk = t();
    const p = position();
    const edge = side === "before" ? { left: 12 } : { right: 12 };
    const opacity = side === "before" ? (p < 18 ? 0.25 : 1) : (p > 82 ? 0.25 : 1);
    return {
      position: "absolute",
      top: 12,
      ...edge,
      px: 10,
      py: 4,
      radius: 9999,
      borderWidth: 1,
      borderColor: tk.border,
      bg: alpha(tk.surfaceRaised, 0.9),
      fg: tk.foreground,
      fontSize: 11,
      fontWeight: TypeScale.labelWeight,
      opacity,
      shrink: 0,
    };
  };
  const dividerStyle = (): StyleSpec => ({
    position: "absolute",
    top: 0,
    bottom: 0,
    w: 2,
    minW: 2,
    ml: -1,
    left: { percent: position() },
    bg: alpha(NeutralScale[0], 0.92),
    shadow: { spread: 0.75, blur: 3, color: alpha(NeutralScale[11], 0.26) },
    shrink: 0,
  });
  const handleStyle = (): StyleSpec => {
    const tk = t();
    return {
      position: "absolute",
      left: { percent: position() },
      top: { percent: 50 },
      mt: -18,
      ml: -18,
      w: 36,
      h: 36,
      minW: 36,
      minH: 36,
      p: 0,
      px: 0,
      py: 0,
      radius: 9999,
      borderWidth: 1,
      borderColor: tk.borderStrong,
      bg: tk.surfaceRaised,
      fg: tk.foreground,
      align: "center",
      justify: "center",
      cursor: "ew-resize",
      shrink: 0,
      shadow: tk.shadows.raised,
    };
  };

  return (
    <Box
      ref={(node: NodeHandle | null) => {
        frameRef.current = node;
        // Prime NodeHandle.bounds() so the cached last-frame frame rect is
        // ready before the first pointer press/move queries it.
        if (node && typeof node.bounds === "function") node.bounds();
      }}
      onPointer={onDragPointer}
      style={frameStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <Box style={layerStyle}>
        {props.afterContent !== undefined ? (
          props.afterContent
        ) : (
          <Image src={after} fit="cover" style={{ w: "fill", h: "fill" }} />
        )}
      </Box>
      <Box hidden={() => position() <= 0} style={beforeLayerStyle}>
        {props.beforeContent !== undefined ? (
          props.beforeContent
        ) : (
          <Image src={before} fit="cover" style={{ w: "fill", h: "fill" }} />
        )}
      </Box>
      <Box passThrough style={(): StyleSpec => labelChipStyle("before")}>
        <Text
          style={(): StyleSpec => ({
            fg: t().foreground,
            fontSize: 11,
            fontWeight: TypeScale.labelWeight,
            noWrap: true,
          })}
        >
          {() => strOf(props.beforeLabel) || "Before"}
        </Text>
      </Box>
      <Box passThrough style={(): StyleSpec => labelChipStyle("after")}>
        <Text
          style={(): StyleSpec => ({
            fg: t().foreground,
            fontSize: 11,
            fontWeight: TypeScale.labelWeight,
            noWrap: true,
          })}
        >
          {() => strOf(props.afterLabel) || "After"}
        </Text>
      </Box>
      <Box passThrough accessHidden style={dividerStyle} />
      <ButtonBase
        role="slider"
        label={handleLabel}
        range={() => ({ min: 0, max: 100, now: position() })}
        focusable
        onPointer={onDragPointer}
        onKeyDown={onHandleKeyDown}
        style={handleStyle}
      >
        <UIArcIcon name="ChevronsLeftRight" size={16} accessHidden />
      </ButtonBase>
    </Box>
  );
}
