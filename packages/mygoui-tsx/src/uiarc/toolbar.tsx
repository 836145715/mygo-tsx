import { host } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessToolbar, type HeadlessToolbarProps } from "../headless/index";
import { mergeStyle } from "../shared/style";
import { uiarcTheme } from "./styles";

export interface UIArcToolbarProps extends HeadlessToolbarProps {}

/** UIArc Toolbar: app bar (minH48, py8 px12 gap8, bottom border) + roving focus. */
export function UIArcToolbar(props: UIArcToolbarProps = {}): unknown {
  const { t } = uiarcTheme();
  const orientation = props.orientation || "horizontal";
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      let vibrant = false;
      try {
        vibrant = Boolean(host.window.vibrancy().get());
      } catch (_) {
        vibrant = false;
      }
      const horizontal = orientation !== "vertical";
      return {
        direction: horizontal ? "horizontal" : "vertical",
        align: horizontal ? "center" : "start",
        w: "fill",
        minW: 0,
        minH: 48,
        py: 8,
        px: 12,
        gap: 8,
        borderWidth: 0,
        borderBottomWidth: horizontal ? 1 : 0,
        borderRightWidth: horizontal ? 0 : 1,
        borderColor: tk.border,
        bg: vibrant ? "#00000000" : tk.background,
        fg: tk.foreground,
        alignSelf: "stretch",
        shrink: 0,
      };
    },
    props.style
  );
  return (
    <HeadlessToolbar
      {...props}
      orientation={orientation}
      style={style}
    />
  );
}
