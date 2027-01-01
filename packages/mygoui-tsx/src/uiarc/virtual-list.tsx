import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessVirtualList,
  type VirtualListProps,
} from "../headless/collections/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcInputMotion, uiarcTheme } from "./styles";

export interface UIArcVirtualListProps extends VirtualListProps {}

/** UIArc virtual list: reference 16px container, 40px rows, subtle dividers and hover. */
export function UIArcVirtualList(props: UIArcVirtualListProps): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, alignSelf: "start", radius: 16 }),
    props.style
  );
  const viewportStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      radius: 16,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
    }),
    props.viewportStyle
  );
  const contentStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 0, p: 6 }),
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
        radius: 6,
        bg: "#00000000",
        fg: t().foreground,
        fontSize: TypeScale.sm,
        cursor: "default",
        hover: { bg: t().surfaceMuted },
        animate: uiarcInputMotion(reduce()),
      }),
      upstream
    );
  };
  const scrollbar =
    props.scrollbar ||
    (() => ({
      thumb: t().dark ? "#ffffff59" : "#00000052",
      hover: t().dark ? "#ffffff59" : "#00000052",
      active: t().dark ? "#ffffff59" : "#00000052",
    }));
  return (
    <HeadlessVirtualList
      {...props}
      fadeEdges={props.fadeEdges}
      scrollbar={scrollbar}
      style={style}
      viewportStyle={viewportStyle}
      contentStyle={contentStyle}
      rowStyle={rowStyle}
      itemStyle={itemStyle}
      rowRole={props.rowRole || "listitem"}
      showDividers={props.showDividers === undefined ? true : props.showDividers}
      dividerColor={props.dividerColor || t().borderSubtle}
    />
  );
}
