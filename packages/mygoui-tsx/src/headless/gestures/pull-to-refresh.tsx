import { ButtonBase, Column, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import {
  clampValue,
  consumeGestureKey,
  isPrimaryPointer,
  pointerKind,
  pointerPoint,
} from "./utils";

export interface HeadlessPullToRefreshProps {
  label?: Reactive<string>;
  pullLabel?: Reactive<string>;
  readyLabel?: Reactive<string>;
  refreshingLabel?: Reactive<string>;
  refreshLabel?: Reactive<string>;
  refreshing?: Reactive<boolean>;
  defaultRefreshing?: boolean;
  threshold?: number;
  maxPull?: number;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onRefresh?: () => void;
  onRefreshingChange?: (refreshing: boolean) => void;
  style?: StyleSpec | (() => StyleSpec);
  indicatorStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  children?: unknown;
}

/**
 * Pull-down refresh surface with a threshold, a refreshing state owned by the
 * host (controlled `refreshing` or uncontrolled) and a visible Refresh button
 * as the keyboard/pointer fallback. Dragging down updates the pull distance
 * from pointer events; releasing past `threshold` invokes `onRefresh`.
 */
export function HeadlessPullToRefresh(props: HeadlessPullToRefreshProps = {}): unknown {
  const ctrl = useValueControl<boolean>({
    value: props.refreshing,
    defaultValue: Boolean(props.defaultRefreshing),
    onChange: props.onRefreshingChange,
    normalize: (raw) => Boolean(raw),
  });
  const pull = signal(0);
  let dragging = false;
  let startY = 0;
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const refreshing = () => Boolean(ctrl.read());
  const threshold = () => {
    const n = Number(props.threshold ?? 64);
    return Number.isFinite(n) && n > 0 ? n : 64;
  };
  const maxPull = () => {
    const n = Number(props.maxPull ?? 96);
    return Number.isFinite(n) && n > 0 ? n : 96;
  };
  const label = () => strOf(props.label || "Pull to refresh");
  const indicatorText = () => {
    if (refreshing()) return strOf(props.refreshingLabel || "Refreshing...");
    if (pull.get() >= threshold()) return strOf(props.readyLabel || "Release to refresh");
    return strOf(props.pullLabel || "Pull down to refresh");
  };
  const trigger = () => {
    if (disabled() || refreshing()) return;
    pull.set(0);
    ctrl.sync(true);
    if (props.onRefresh) props.onRefresh();
  };
  const onPointer = (event: EventPayload) => {
    if (disabled()) return;
    const kind = pointerKind(event);
    if (kind === "press") {
      if (!isPrimaryPointer(event)) return;
      dragging = true;
      startY = pointerPoint(event).y;
      pull.set(0);
      return;
    }
    if (kind === "move") {
      if (!dragging) return;
      const dy = pointerPoint(event).y - startY;
      pull.set(dy > 0 ? clampValue(dy, 0, maxPull()) : 0);
      return;
    }
    if (kind === "release" || kind === "cancel") {
      if (!dragging) return;
      dragging = false;
      const distance = pull.get();
      if (kind === "release" && distance >= threshold()) {
        trigger();
      } else {
        pull.set(0);
      }
    }
  };
  const onKeyDown = (event: EventPayload): boolean | void => {
    if (disabled()) return false;
    const key = String(event.key || "");
    if (key === "r" || key === "enter" || key === "space") {
      trigger();
      return consumeGestureKey(event);
    }
    return false;
  };
  return (
    <Column
      role="group"
      label={label}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Text
        style={props.indicatorStyle}
        accessSelected={refreshing}
      >
        {() => indicatorText()}
      </Text>
      <Column
        role="group"
        label={label}
        focusable={!disabled()}
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          y: pull.get(),
          ...(typeof props.contentStyle === "function"
            ? props.contentStyle()
            : props.contentStyle || {}),
        })}
        onPointer={onPointer}
        onKeyDown={onKeyDown}
      >
        {props.children !== undefined ? (
          props.children
        ) : (
          <Text style={{ noWrap: true }}>{() => label()}</Text>
        )}
      </Column>
      <ButtonBase
        label={() => strOf(props.refreshLabel || "Refresh")}
        disabled={() => disabled() || refreshing()}
        style={props.buttonStyle}
        onClick={trigger}
      >
        <Text style={{ noWrap: true }}>{() => strOf(props.refreshLabel || "Refresh")}</Text>
      </ButtonBase>
    </Column>
  );
}
