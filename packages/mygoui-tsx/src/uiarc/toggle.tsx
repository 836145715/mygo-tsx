import { Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { alpha, TypeScale } from "../theme";
import { HeadlessToggle, type HeadlessToggleProps } from "../headless/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcToggleProps extends HeadlessToggleProps {}

/** UIArc Toggle: pressed-looking toggle row with checked accent tint. */
export function UIArcToggle(props: UIArcToggleProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const baseStyle = (): StyleSpec => {
    const tk = t();
    const red = reduce();
    return {
      alignSelf: "start",
      w: "fit",
      px: 12,
      py: 7,
      radius: 8,
      borderWidth: 0,
      shrink: 0,
      cursor: "pointer",
      bg: tk.surfaceHover,
      fg: tk.foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      hover: { bg: tk.surfacePressed },
      pressed: { scale: red ? 1 : 0.98 },
      checked: { bg: alpha(tk.accent, 0.22) },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: uiarcMotion(red),
    };
  };
  const style = mergeStyle(baseStyle, props.style);
  const children =
    props.children !== undefined
      ? props.children
      : (
        <Text style={() => ({ fg: t().foreground, noWrap: true })}>
          {() => strOf(props.label)}
        </Text>
      );
  return (
    <HeadlessToggle
      {...props}
      style={style}
      children={children}
    />
  );
}
