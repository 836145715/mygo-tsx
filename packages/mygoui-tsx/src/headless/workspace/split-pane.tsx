import { Box, Split, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, SplitGripSpec, SplitLimitsSpec, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";

export interface HeadlessSplitPaneProps {
  orientation?: "horizontal" | "vertical";
  percent?: boolean;
  size?: Reactive<number>;
  defaultSize?: number;
  minSize?: number;
  maxSize?: number;
  /** Trailing pane limits forwarded to native Split limits. */
  secondMin?: number;
  secondMax?: number;
  /** Whole native SplitLimits override (takes precedence over min/max fields). */
  limits?: SplitLimitsSpec;
  /** Hide the sized pane and divider while the trailing pane fills the room. */
  collapsed?: Reactive<boolean>;
  gap?: number;
  reset?: number;
  /** Size the trailing pane instead of the leading one. */
  secondSized?: boolean;
  step?: number;
  first?: unknown;
  second?: unknown;
  label?: Reactive<string>;
  separatorLabel?: Reactive<string>;
  dividerLabel?: Reactive<string>;
  onSizeChange?: (size: number) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  style?: StyleSpec | (() => StyleSpec);
  firstStyle?: StyleSpec | (() => StyleSpec);
  secondStyle?: StyleSpec | (() => StyleSpec);
  /** Theme-colored pill grip overlay painted natively on the divider. */
  grip?: Reactive<SplitGripSpec>;
  /** @deprecated Native Split paints the divider/grip; retained for API compatibility. */
  handleStyle?: StyleSpec | (() => StyleSpec);
  /** @deprecated Native Split owns divider rendering. */
  renderDivider?: (state: { hovered: () => boolean; dragging: () => boolean }) => unknown;
  /** @deprecated Native Split owns divider rendering. */
  renderGrip?: (state: { hovered: () => boolean; dragging: () => boolean }) => unknown;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/**
 * Two-pane split layout delegated to the native MyGo Split element: drag,
 * keyboard arrows, focus, role=splitter range/value, limits and collapsed
 * semantics are all native. Size may be controlled via a Signal/getter or left
 * uncontrolled with `defaultSize`.
 */
export function HeadlessSplitPane(props: HeadlessSplitPaneProps = {}): unknown {
  const orientation = props.orientation || "horizontal";
  const internal = signal(Number.isFinite(Number(props.defaultSize)) ? Number(props.defaultSize) : 240);
  const size = (): number => {
    const raw = props.size !== undefined ? Number(readReactive(props.size, internal.get())) : internal.get();
    return Number.isFinite(raw) ? raw : internal.get();
  };
  const writeSize = (next: number) => {
    const value = Number.isFinite(next) ? next : internal.get();
    if (props.size === undefined) {
      internal.set(value);
    } else if (isSignalLike<number>(props.size)) {
      props.size.set(value);
    }
    if (props.onSizeChange) props.onSizeChange(value);
  };
  const limits = (): SplitLimitsSpec | undefined => {
    if (props.limits !== undefined) return props.limits;
    const lim: SplitLimitsSpec = {};
    if (props.minSize !== undefined) lim.firstMin = props.minSize;
    if (props.maxSize !== undefined) lim.firstMax = props.maxSize;
    if (props.secondMin !== undefined) lim.secondMin = props.secondMin;
    if (props.secondMax !== undefined) lim.secondMax = props.secondMax;
    return Object.keys(lim).length > 0 ? lim : undefined;
  };
  const dividerLabel = () => {
    if (props.dividerLabel !== undefined) return strOf(props.dividerLabel);
    if (props.separatorLabel !== undefined) return strOf(props.separatorLabel);
    if (props.label !== undefined) return strOf(props.label);
    return "";
  };
  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      minH: 0,
      align: "stretch",
    }),
    props.style
  );
  const paneBase = (): StyleSpec => ({ w: "fill", minW: 0, h: "fill", minH: 0 });
  const firstStyle = mergeStyle(paneBase, props.firstStyle);
  const secondPaneStyle = mergeStyle(paneBase, props.secondStyle);
  return (
    <Split
      size={() => size()}
      orientation={orientation}
      percent={props.percent}
      limits={limits()}
      collapsed={props.collapsed !== undefined ? () => Boolean(readReactive(props.collapsed, false)) : undefined}
      gap={props.gap}
      reset={props.reset}
      second={props.secondSized}
      dividerLabel={dividerLabel() === "" ? undefined : () => dividerLabel()}
      grip={props.grip === undefined ? undefined : () => readReactive(props.grip!, {} as SplitGripSpec)}
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      onChange={(event: EventPayload) => writeSize(Number(event.value))}
    >
      <Box style={firstStyle}>{props.first}</Box>
      <Box style={secondPaneStyle}>{props.second}</Box>
    </Split>
  );
}
