import { Box } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";

export interface HeadlessSeparatorProps {
  orientation?: "horizontal" | "vertical";
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Structural divider exposing role=separator and its axis. */
export function HeadlessSeparator(props: HeadlessSeparatorProps = {}): unknown {
  const orientation = props.orientation === "vertical" ? "vertical" : "horizontal";
  const baseStyle = (): StyleSpec => {
    const raw = typeof props.style === "function" ? props.style() : props.style || {};
    const structural: StyleSpec =
      orientation === "vertical"
        ? { w: 1, h: "fill", minH: 16, shrink: 0, alignSelf: "stretch" }
        : { w: "fill", h: 1, minW: 16, shrink: 0, alignSelf: "stretch" };
    return { ...structural, ...raw };
  };
  return (
    <Box
      role="separator"
      orientation={orientation}
      label={props.label}
      hidden={props.hidden}
      style={baseStyle}
      key={props.key}
    />
  );
}
