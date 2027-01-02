import { Text, measureText, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessRadioGroup,
  type HeadlessRadioGroupProps,
  type HeadlessRadioOption,
  type HeadlessRadioRenderState,
} from "../headless/controls/index";
import { isSignalLike, readReactive } from "../shared/reactive";
import { mergeStyle, resolveStyleSpec } from "../shared/style";
import { raisedTabStyle, trayStyle } from "./choices-helpers";
import { createSlidingIndicator } from "./sliding-indicator";
import { uiarcTheme } from "./styles";

export interface UIArcSegmentedRenderState extends HeadlessRadioRenderState {
  /** Legacy toggle-group alias for the selected state. */
  checked: () => boolean;
}

export interface UIArcSegmentedControlProps
  extends Omit<HeadlessRadioGroupProps, "orientation" | "renderItem"> {
  /** Legacy toggle-group alias accepted for controlled compatibility. */
  defaultModeValue?: string;
  renderItem?: (
    item: HeadlessRadioOption,
    state: UIArcSegmentedRenderState
  ) => unknown;
}

function numberOr(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/** UIArc segmented control: p3/r18 tray with measured neutral raised indicator. */
export function UIArcSegmentedControl(
  props: UIArcSegmentedControlProps = {}
): unknown {
  const { t, reduce } = uiarcTheme();
  const items = props.items || [];
  const initial =
    props.defaultValue !== undefined
      ? String(props.defaultValue)
      : props.defaultModeValue !== undefined
      ? String(props.defaultModeValue)
      : "";
  const local = signal(initial);
  const valueNow = (): string =>
    props.value !== undefined
      ? String(readReactive(props.value, ""))
      : local.get();
  const activeIndex = (): number => {
    const list = props.items || [];
    if (list.length === 0) return -1;
    const current = valueNow();
    const idx = list.findIndex((it) => it.value === current);
    return idx >= 0 ? idx : 0;
  };
  const trayBase = (): StyleSpec =>
    trayStyle(t(), reduce(), 3, 2, t().surfaceMuted, {
      align: "center",
      position: "relative",
    });
  const itemBase = (): StyleSpec =>
    raisedTabStyle(t(), reduce(), t().foreground, 15, true);
  const itemOverride =
    props.itemStyle !== undefined ? props.itemStyle : undefined;
  const resolvedTray = (): StyleSpec => {
    const base = trayBase();
    const over = props.style
      ? typeof props.style === "function"
        ? resolveStyleSpec(props.style as () => StyleSpec)
        : resolveStyleSpec(props.style)
      : undefined;
    return over ? { ...base, ...over } : base;
  };
  const resolvedItem = (): StyleSpec => {
    const base = itemBase();
    if (!itemOverride) return base;
    let raw: unknown = itemOverride;
    if (typeof itemOverride === "function" && (itemOverride as any).length >= 2) {
      const item = (props.items || [])[activeIndex()];
      raw = (itemOverride as any)(
        { selected: () => true, value: valueNow, select: () => {} },
        item
      );
    }
    const over = resolveStyleSpec(raw as StyleSpec | (() => StyleSpec) | undefined);
    return over ? { ...base, ...over } : base;
  };
  const measureIndicator = () => {
    const list = props.items || [];
    const idx = activeIndex();
    if (idx < 0 || idx >= list.length) return null;
    const tray = resolvedTray();
    const item = resolvedItem();
    const trayPad = numberOr(tray.p, 0);
    const padX = numberOr(tray.px, trayPad);
    const padY = numberOr(tray.py, trayPad);
    const gap = numberOr(tray.gap, 0);
    const itemPad = numberOr(item.p, 0);
    const itemPadX = numberOr(item.px, itemPad);
    const itemBorder = numberOr(item.borderWidth, 0);
    const itemHeight = numberOr(
      item.h,
      numberOr(item.minH, 36)
    );
    const fontSize = numberOr(item.fontSize, 14);
    const fontWeight = numberOr(item.fontWeight, 500);
    const widths = list.map((it) => {
      const metrics = measureText(String(it.label ?? ""), {
        style: { fontSize, fontWeight, noWrap: true },
      });
      return metrics.width + itemPadX * 2 + itemBorder * 2;
    });
    // Absolute children are positioned from the padding box inside the tray
    // border, while the measured item bounds include the border offset.
    let left = padX;
    for (let i = 0; i < idx; i++) left += widths[i] + gap;
    return {
      left,
      top: padY,
      width: widths[idx],
      height: itemHeight,
    };
  };
  const indicator = createSlidingIndicator({
    kind: "raised",
    activeIndex,
    count: () => (props.items || []).length,
    radius: 15,
    measure: measureIndicator,
  });
  const style = mergeStyle(trayBase, props.style);
  const itemStyle = mergeStyle(itemBase, props.itemStyle as any);
  const userRenderItem = props.renderItem;
  const renderItem = userRenderItem
    ? (item: HeadlessRadioOption, state: HeadlessRadioRenderState) =>
        userRenderItem(item, {
          ...state,
          checked: state.selected,
        })
    : (item: HeadlessRadioOption, _state: HeadlessRadioRenderState) => (
        <Text style={{ fontSize: 14, fontWeight: 500, noWrap: true, zIndex: 1 }}>
          {item.label}
        </Text>
      );
  return (
    <HeadlessRadioGroup
      {...props}
      orientation="horizontal"
      items={items}
      style={style}
      itemStyle={itemStyle}
      renderItem={renderItem}
      leading={indicator.node}
      rootRef={indicator.listRef}
      itemRef={(_item, index) => indicator.itemRef(index)}
      value={props.value !== undefined ? props.value : local}
      onChange={(value) => {
        const next = String(value);
        if (props.value === undefined) {
          local.set(next);
          if (props.onChange) props.onChange(next);
          return;
        }
        if (props.onChange) {
          props.onChange(next);
          return;
        }
        if (isSignalLike<string>(props.value)) (props.value as any).set(next);
      }}
    />
  );
}
