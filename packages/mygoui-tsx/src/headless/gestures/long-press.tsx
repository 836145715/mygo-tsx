import { Column, Show, Text, onCleanup, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../../shared/reactive";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../../shared/timers";
import {
  consumeGestureKey,
  isPrimaryPointer,
  pointerKind,
  pointerPoint,
} from "./utils";

export interface HeadlessLongPressProps {
  label?: Reactive<string>;
  description?: Reactive<string>;
  pressingLabel?: Reactive<string>;
  longPressMs?: number;
  moveTolerance?: number;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onPressStart?: () => void;
  onPressCancel?: () => void;
  onLongPress?: () => void;
  style?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  hintStyle?: StyleSpec | (() => StyleSpec);
  children?: unknown;
}

/**
 * Press-and-hold surface. A primary pointer press starts a timer; pressing is
 * cancelled when the pointer moves beyond `moveTolerance`, leaves the element,
 * is released early, or is cancelled. Firing invokes `onLongPress` once.
 * Keyboard users get an immediate Enter/Space activation fallback because the
 * event bridge does not expose key-up events to hold a timer.
 */
export function HeadlessLongPress(props: HeadlessLongPressProps = {}): unknown {
  const pressing = signal(false);
  const triggered = signal(false);
  let timer: TimerHandle = null;
  let startX = 0;
  let startY = 0;
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const longPressMs = () => {
    const ms = Number(props.longPressMs ?? 500);
    return Number.isFinite(ms) && ms > 0 ? ms : 500;
  };
  const tolerance = () => {
    const n = Number(props.moveTolerance ?? 12);
    return Number.isFinite(n) && n >= 0 ? n : 12;
  };
  const label = () => strOf(props.label || "Long press");
  const description = () => strOf(props.description);
  const pressingLabel = () => strOf(props.pressingLabel || "Release to cancel");

  const clearTimer = () => {
    if (timer !== null) {
      cancelTimer(timer);
      timer = null;
    }
  };
  onCleanup(() => clearTimer());

  const cancel = () => {
    clearTimer();
    if (!pressing.get()) return;
    pressing.set(false);
    if (props.onPressCancel) props.onPressCancel();
  };
  const fire = () => {
    clearTimer();
    pressing.set(false);
    triggered.set(true);
    if (props.onLongPress) props.onLongPress();
  };
  const start = (event: EventPayload) => {
    if (disabled() || !isPrimaryPointer(event)) return;
    clearTimer();
    const point = pointerPoint(event);
    startX = point.x;
    startY = point.y;
    triggered.set(false);
    pressing.set(true);
    if (props.onPressStart) props.onPressStart();
    timer = scheduleTimer(() => {
      timer = null;
      if (!pressing.get()) return;
      fire();
    }, longPressMs());
  };
  const onPointer = (event: EventPayload) => {
    const kind = pointerKind(event);
    if (kind === "press") {
      start(event);
      return;
    }
    if (kind === "move") {
      if (!pressing.get()) return;
      const point = pointerPoint(event);
      const dx = point.x - startX;
      const dy = point.y - startY;
      if (Math.sqrt(dx * dx + dy * dy) > tolerance()) cancel();
      return;
    }
    if (kind === "release" || kind === "cancel") cancel();
  };
  const onPointerLeave = () => cancel();
  const onKeyDown = (event: EventPayload): boolean | void => {
    if (disabled()) return false;
    const key = String(event.key || "");
    if (key === "enter" || key === "space") {
      fire();
      return consumeGestureKey(event);
    }
    return false;
  };
  return (
    <Column
      role="button"
      label={label}
      focusable={!disabled()}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      style={props.style}
      onPointer={onPointer}
      onPointerLeave={onPointerLeave}
      onKeyDown={onKeyDown}
    >
      {props.children !== undefined ? (
        props.children
      ) : (
        <Text
          style={props.labelStyle}
          accessSelected={pressing}
        >
          {() => label()}
        </Text>
      )}
      <Show when={() => description() !== ""}>
        <Text style={props.hintStyle}>{() => description()}</Text>
      </Show>
      <Show when={pressing}>
        <Text style={props.hintStyle}>{() => pressingLabel()}</Text>
      </Show>
    </Column>
  );
}
