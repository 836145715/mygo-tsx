import { Column } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive } from "../../shared/reactive";

export interface HeadlessCarouselState {
  index: () => number;
  count: () => number;
  next: () => void;
  prev: () => void;
  goTo: (index: number) => void;
  atStart: () => boolean;
  atEnd: () => boolean;
}

export interface HeadlessCarouselProps {
  count: Reactive<number>;
  index?: Reactive<number>;
  defaultIndex?: number;
  loop?: boolean;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  /** Make the carousel region focusable for arrow/Home/End navigation. */
  focusable?: boolean;
  /** Handle Left/Right/Home/End keys on the focused region. */
  keyboard?: boolean;
  onIndexChange?: (index: number) => void;
  /** Called after the active index changes via navigation (scrollIntoView hook). */
  onNavigate?: (index: number) => void;
  render?: (state: HeadlessCarouselState) => unknown;
}

function normalizeIndex(raw: unknown, count: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  if (count <= 0) return 0;
  return Math.max(0, Math.min(count - 1, Math.round(n)));
}

/**
 * Carousel state behavior: controlled/uncontrolled active index, clamped
 * navigation with optional looping and an accessible slide region. Visual
 * tracks, controls and indicators are supplied through the render slot.
 */
export function HeadlessCarousel(props: HeadlessCarouselProps): unknown {
  const count = () => Math.max(0, Math.floor(Number(readReactive(props.count, 0)) || 0));
  const ctrl = useValueControl<number>({
    value: props.index,
    defaultValue: props.defaultIndex ?? 0,
    onChange: props.onIndexChange,
    normalize: (raw) => normalizeIndex(raw, count()),
  });
  const index = () => normalizeIndex(ctrl.read(), count());
  const atStart = () => index() <= 0;
  const atEnd = () => count() <= 0 || index() >= count() - 1;
  const goTo = (next: number) => {
    const n = count();
    if (n <= 0) return;
    let target = Math.round(next);
    if (props.loop) {
      target = ((target % n) + n) % n;
    } else {
      target = Math.max(0, Math.min(n - 1, target));
    }
    if (target !== index()) {
      ctrl.sync(target);
      if (props.onNavigate) props.onNavigate(target);
    }
  };
  const next = () => goTo(index() + 1);
  const prev = () => goTo(index() - 1);
  const state: HeadlessCarouselState = { index, count, next, prev, goTo, atStart, atEnd };
  const onKeyDown = (event: EventPayload): boolean | void => {
    if (!props.keyboard) return false;
    const mods = event.mods;
    if (mods && ((Array.isArray(mods) && mods.length > 0) || (typeof mods === "string" && mods !== ""))) {
      return false;
    }
    const n = state.count();
    if (n < 2) return false;
    const cur = state.index();
    switch (String(event.key || "").toLowerCase()) {
      case "left":
        if (props.loop || cur > 0) {
          state.goTo(cur - 1);
          return true;
        }
        return false;
      case "right":
        if (props.loop || cur < n - 1) {
          state.goTo(cur + 1);
          return true;
        }
        return false;
      case "home":
        state.goTo(0);
        return true;
      case "end":
        state.goTo(n - 1);
        return true;
      default:
        return false;
    }
  };
  return (
    <Column
      role="region"
      label={props.label}
      focusable={props.focusable ? true : undefined}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      onKeyDown={props.keyboard ? onKeyDown : undefined}
    >
      {props.render ? props.render(state) : null}
    </Column>
  );
}
