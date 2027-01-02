import { ScrollView } from "@mygo-tsx/core";
import type { Reactive, ScrollbarStyleSpec, StyleSpec } from "@mygo-tsx/core";

export interface HeadlessScrollAreaProps {
  label?: Reactive<string>;
  children?: unknown;
  /** Scroll axis; vertical is the default ScrollView behavior. */
  orientation?: "vertical" | "horizontal" | "both";
  /** Keep native scroll bars visible at rest while content overflows. */
  keepScrollbars?: Reactive<boolean>;
  scrollbar?: ScrollbarStyleSpec | (() => ScrollbarStyleSpec);
  style?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/**
 * Native scrolling viewport with visible, draggable scroll bars. Vertical
 * scrolling is MyGo's ScrollView; horizontal/both override the overflow mode
 * while keeping wheel, drag and bar interaction native.
 */
export function HeadlessScrollArea(props: HeadlessScrollAreaProps = {}): unknown {
  const orientation = props.orientation || "vertical";
  const keep = props.keepScrollbars === undefined ? false : props.keepScrollbars;
  const baseStyle = (): StyleSpec => {
    const raw = typeof props.style === "function" ? props.style() : props.style || {};
    const base: StyleSpec = { ...raw };
    if (orientation === "horizontal" && base.overflow === undefined) base.overflow = "scrollX";
    if (orientation === "both" && base.overflow === undefined) base.overflow = "scrollBoth";
    return base;
  };
  return (
    <ScrollView
      label={props.label}
      keepScrollbars={keep}
      scrollbar={props.scrollbar}
      disabled={props.disabled}
      hidden={props.hidden}
      style={baseStyle}
      key={props.key}
    >
      {props.children}
    </ScrollView>
  );
}
