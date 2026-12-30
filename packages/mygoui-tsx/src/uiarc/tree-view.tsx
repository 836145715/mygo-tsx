import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessTreeView,
  type HeadlessTreeViewProps,
  type TreeViewState,
} from "../headless/collections/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcIconButton, uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcTreeViewProps extends HeadlessTreeViewProps {}

/** UIArc tree view: bordered panel, hover/selected rows and rotating chevrons. */
export function UIArcTreeView(props: UIArcTreeViewProps): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      maxW: 340,
      alignSelf: "start",
      p: 6,
      gap: 2,
      radius: 14,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const indicatorStyle = mergeStyle(
    () => uiarcIconButton(t(), reduce(), { w: 24, h: 24, minW: 24, minH: 24 }),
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
      (): StyleSpec => ({
        direction: "horizontal",
        align: "center",
        gap: 4,
        w: "fill",
        minW: 0,
        px: 6,
        radius: 8,
        bg: state.selected() ? t().accentSubtle : "#00000000",
        fg: t().foreground,
        fontSize: TypeScale.sm,
        cursor: "pointer",
        hover: { bg: state.selected() ? t().accentSubtle : t().surfaceHover },
        animate: uiarcMotion(reduce()),
      }),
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
        style={() => ({
          rotate: state.expanded() ? 90 : 0,
          animate: {
            duration: reduce() ? -1 : 140,
            easing: "easeOut",
            pose: true,
          },
        })}
      />
    ));
  return (
    <HeadlessTreeView
      {...props}
      style={style}
      indicatorStyle={indicatorStyle}
      labelStyle={labelStyle}
      rowStyle={rowStyle}
      renderIndicator={renderIndicator}
    />
  );
}
