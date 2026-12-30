import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessVirtualList,
  type VirtualListProps,
} from "../headless/collections/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcVirtualListProps extends VirtualListProps {}

/** UIArc virtual list: bordered surface with windowed rows and hover states. */
export function UIArcVirtualList(props: UIArcVirtualListProps): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 360, alignSelf: "start" }),
    props.style
  );
  const viewportStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      radius: 12,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      overflow: "clip",
    }),
    props.viewportStyle
  );
  const contentStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 0 }),
    props.contentStyle
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      noWrap: true,
    }),
    props.itemStyle
  );
  const rowStyle = (item: any, index: number): StyleSpec | (() => StyleSpec) => {
    const upstream = props.rowStyle ? props.rowStyle(item, index) : undefined;
    return mergeStyle(
      (): StyleSpec => ({
        direction: "horizontal",
        align: "center",
        w: "fill",
        minW: 0,
        px: 10,
        gap: 8,
        shrink: 0,
        radius: 0,
        bg: "#00000000",
        fg: t().foreground,
        fontSize: TypeScale.sm,
        cursor: "default",
        hover: { bg: t().surfaceHover },
        animate: uiarcMotion(reduce()),
      }),
      upstream
    );
  };
  return (
    <HeadlessVirtualList
      {...props}
      style={style}
      viewportStyle={viewportStyle}
      contentStyle={contentStyle}
      rowStyle={rowStyle}
      itemStyle={itemStyle}
    />
  );
}
