import { Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { Radii, TypeScale } from "../theme";
import { HeadlessToggle, type HeadlessToggleProps } from "../headless/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcToggleProps extends HeadlessToggleProps {}

/** UIArc Toggle: pill chip with pressed accent tint and spring motion. */
export function UIArcToggle(props: UIArcToggleProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const baseStyle = (): StyleSpec => {
    const tk = t();
    const red = reduce();
    return {
      direction: "horizontal",
      align: "center",
      justify: "center",
      alignSelf: "start",
      w: "fit",
      h: "fit",
      minH: 36,
      px: 14,
      py: 0,
      gap: 6,
      radius: Radii.pill,
      borderWidth: 1,
      borderColor: tk.border,
      shrink: 0,
      cursor: "pointer",
      bg: tk.surface,
      fg: tk.textSecondary,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      hover: { bg: tk.surface, borderColor: tk.borderStrong, fg: tk.foreground },
      pressed: { scale: red ? 1 : 0.97 },
      checked: {
        bg: tk.accentSubtle,
        borderColor: tk.accentBorder,
        fg: tk.accentStrong,
        shadow: { inset: true, spread: 0.5, color: tk.accentBorder },
      },
      disabled: { opacity: 0.5, cursor: "default" },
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
