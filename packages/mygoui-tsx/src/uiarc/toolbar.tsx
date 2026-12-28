import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessToolbar, type HeadlessToolbarProps } from "../headless/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { uiarcTrayStyle } from "./styles";

export interface UIArcToolbarProps extends HeadlessToolbarProps {}

/** UIArc Toolbar: segmented tray + roving focus via HeadlessToolbar. */
export function UIArcToolbar(props: UIArcToolbarProps = {}): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const orientation = props.orientation || "horizontal";
  const style = mergeStyle(
    (): StyleSpec => {
      const tray = uiarcTrayStyle(t(), reduce());
      return {
        ...tray,
        direction: orientation === "vertical" ? "vertical" : "horizontal",
        align: orientation === "vertical" ? "start" : "center",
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
