import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessToolbar, type HeadlessToolbarProps } from "../headless/index";
import { mergeStyle } from "../headless/utils";
import { uiarcTheme, uiarcTrayStyle } from "./styles";

export interface UIArcToolbarProps extends HeadlessToolbarProps {}

/** UIArc Toolbar: segmented tray + roving focus via HeadlessToolbar. */
export function UIArcToolbar(props: UIArcToolbarProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "horizontal";
  const style = mergeStyle(
    (): StyleSpec =>
      uiarcTrayStyle(t(), reduce(), {
        direction: orientation === "vertical" ? "vertical" : "horizontal",
        align: orientation === "vertical" ? "start" : "center",
      }),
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
