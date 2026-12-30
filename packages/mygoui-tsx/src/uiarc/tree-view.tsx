import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessTreeView,
  type HeadlessTreeViewProps,
  type TreeViewState,
} from "../headless/collections/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcTreeViewProps extends HeadlessTreeViewProps {}

/** UIArc tree view: reference 16px container, 36px rows, guide lines and spring chevrons. */
export function UIArcTreeView(props: UIArcTreeViewProps): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      alignSelf: "start",
      p: 6,
      gap: 2,
      radius: 16,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const contentStyle = mergeStyle(
    (): StyleSpec => ({
      h: 36,
      minH: 36,
    }),
    props.contentStyle
  );
  const indicatorStyle = mergeStyle(
    (): StyleSpec => ({
      w: 14,
      minW: 14,
      h: 16,
      minH: 16,
      p: 0,
      borderWidth: 0,
      radius: 6,
      bg: "#00000000",
      fg: t().textMuted,
      cursor: "pointer",
      shrink: 0,
      align: "center",
      justify: "center",
    }),
    props.indicatorStyle
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      noWrap: true,
      grow: 1,
      minW: 0,
    }),
    props.labelStyle
  );
  const rowStyle = (node: any, state: TreeViewState): StyleSpec | (() => StyleSpec) => {
    const upstream = props.rowStyle ? props.rowStyle(node, state) : undefined;
    return mergeStyle(
      (): StyleSpec => {
        const tk = t();
        const selected = state.selected();
        return {
          direction: "horizontal",
          align: "center",
          gap: 6,
          w: "fill",
          minW: 0,
          h: 36,
          minH: 36,
          px: 10,
          radius: 6,
          bg: selected ? tk.surfaceMuted : "#00000000",
          fg: tk.foreground,
          fontSize: TypeScale.sm,
          cursor: "pointer",
          hover: { bg: tk.surfaceMuted },
          animate: uiarcMotion(reduce()),
        };
      },
      upstream
    );
  };
  const renderIndicator =
    props.renderIndicator ||
    ((state: TreeViewState) => (
      <UIArcIcon
        name="ChevronRight"
        size={14}
        tone="muted"
        style={(): StyleSpec => ({
          rotate: state.expanded() ? 90 : 0,
          animate: reduce()
            ? { duration: -1 }
            : { spring: "snappy", pose: true, colors: true },
        })}
      />
    ));
  return (
    <HeadlessTreeView
      {...props}
      rowHeight={props.rowHeight === undefined ? 36 : props.rowHeight}
      fadeEdges={props.fadeEdges === undefined ? { edges: "vertical", size: 16 } : props.fadeEdges}
      indentSize={props.indentSize === undefined ? 18 : props.indentSize}
      basePadding={props.basePadding === undefined ? 10 : props.basePadding}
      rowGap={props.rowGap === undefined ? 6 : props.rowGap}
      showGuides={props.showGuides === undefined ? true : props.showGuides}
      guideOffset={props.guideOffset === undefined ? 17 : props.guideOffset}
      guideHeight={props.guideHeight === undefined ? 36 : props.guideHeight}
      guideStyle={
        props.guideStyle ||
        ((): StyleSpec => ({
          bg: reduce() ? t().border : t().border,
        }))
      }
      style={style}
      contentStyle={contentStyle}
      indicatorStyle={indicatorStyle}
      labelStyle={labelStyle}
      rowStyle={rowStyle}
      renderIndicator={renderIndicator}
    />
  );
}
