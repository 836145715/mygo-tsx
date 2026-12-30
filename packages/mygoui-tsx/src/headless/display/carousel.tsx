import { Box } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive } from "../../shared/reactive";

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
  onIndexChange?: (index: number) => void;
  render?: (state: {
    index: () => number;
    count: () => number;
    next: () => void;
    prev: () => void;
    goTo: (index: number) => void;
    atStart: () => boolean;
    atEnd: () => boolean;
  }) => unknown;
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
    if (target !== index()) ctrl.sync(target);
  };
  const next = () => goTo(index() + 1);
  const prev = () => goTo(index() - 1);
  const state = { index, count, next, prev, goTo, atStart, atEnd };
  return (
    <Box
      role="region"
      label={props.label}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      {props.render ? props.render(state) : null}
    </Box>
  );
}
