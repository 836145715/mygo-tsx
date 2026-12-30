import { Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessToggle, type HeadlessToggleProps } from "../headless/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { chipFaceStyle } from "./controls-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcToggleProps extends HeadlessToggleProps {}

/** UIArc Toggle: pill chip with pressed accent tint and spring motion. */
export function UIArcToggle(props: UIArcToggleProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const baseStyle = (): StyleSpec => chipFaceStyle(t(), reduce());
  const style = mergeStyle(baseStyle, props.style);
  const children =
    props.children !== undefined
      ? props.children
      : (
        <Text style={{ noWrap: true, shrink: 0 }}>
          {() => strOf(props.label)}
        </Text>
      );
  return <HeadlessToggle {...props} style={style} children={children} />;
}
