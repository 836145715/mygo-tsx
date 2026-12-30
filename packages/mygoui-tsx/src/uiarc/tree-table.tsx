import { Box, Column, For, Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessTreeView,
  type HeadlessTreeViewProps,
  type TreeNode,
  type TreeViewState,
} from "../headless/collections/index";
import { asArray } from "../headless/collections/utils";
import { readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface TreeTableColumn {
  id: string;
  header: string;
  width?: number;
  align?: "start" | "center" | "end";
  accessor?: (node: TreeNode) => string | number | null | undefined;
  render?: (node: TreeNode, depth: number) => unknown;
}

export interface UIArcTreeTableProps extends Omit<HeadlessTreeViewProps, "renderNode"> {
  columns: Reactive<TreeTableColumn[]>;
}

function columnValue(col: TreeTableColumn, node: TreeNode): string {
  if (col.accessor) {
    const v = col.accessor(node);
    return v === undefined || v === null ? "" : String(v);
  }
  const raw = node[col.id];
  return raw === undefined || raw === null ? "" : String(raw);
}

/** UIArc tree table: nested tree rows with aligned column config and headers. */
export function UIArcTreeTable(props: UIArcTreeTableProps): unknown {
  const { t, reduce } = uiarcTheme();
  const columns = () => asArray<TreeTableColumn>(readReactive<TreeTableColumn[]>(props.columns, []));
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      maxW: 460,
      alignSelf: "start",
      gap: 0,
      radius: 14,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      overflow: "clip",
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const headerStyle = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    w: "fill",
    minW: 0,
    h: 32,
    minH: 32,
    shrink: 0,
    px: 6,
    gap: 2,
    bg: t().surfaceMuted,
  });
  const indicatorStyle = mergeStyle(
    (): StyleSpec => ({
      w: 24,
      h: 24,
      minW: 24,
      minH: 24,
      p: 0,
      borderWidth: 0,
      radius: 6,
      bg: "#00000000",
      fg: t().textSecondary,
      cursor: "pointer",
      hover: { bg: t().surfaceHover, fg: t().foreground },
      animate: uiarcMotion(reduce()),
    }),
    props.indicatorStyle
  );
  const rowStyle = (node: TreeNode, state: TreeViewState): StyleSpec | (() => StyleSpec) => {
    const upstream = props.rowStyle ? props.rowStyle(node, state) : undefined;
    return mergeStyle(
      (): StyleSpec => ({
        direction: "horizontal",
        align: "center",
        gap: 2,
        w: "fill",
        minW: 0,
        px: 6,
        radius: 0,
        bg: state.selected() ? t().accentSubtle : "#00000000",
        fg: t().foreground,
        cursor: "pointer",
        hover: { bg: state.selected() ? t().accentSubtle : t().surfaceHover },
        animate: uiarcMotion(reduce()),
      }),
      upstream
    );
  };
  const renderNode = (node: TreeNode, state: TreeViewState) => (
    <Row style={{ direction: "horizontal", align: "center", w: "fill", minW: 0, gap: 2 }}>
      <For each={columns} key={(col: TreeTableColumn) => col.id}>
        {(col: TreeTableColumn) => (
          <Box
            style={() => ({
              w: col.width ?? "fill",
              minW: 0,
              shrink: col.width ? 0 : 1,
              direction: "horizontal",
              align: "center",
              justify: col.align === "center" ? "center" : col.align === "end" ? "end" : "start",
              gap: 4,
            })}
          >
            {col.render ? (
              col.render(node, state.depth())
            ) : (
              <Text
                style={() => ({
                  fg: t().foreground,
                  fontSize: TypeScale.sm,
                  noWrap: true,
                })}
              >
                {columnValue(col, node)}
              </Text>
            )}
          </Box>
        )}
      </For>
    </Row>
  );
  return (
    <Column style={style} hidden={props.hidden} key={props.key}>
      <Row style={headerStyle}>
        <Box style={{ w: 24, minW: 24, shrink: 0 }} />
        <For each={columns} key={(col: TreeTableColumn) => col.id}>
          {(col: TreeTableColumn) => (
            <Box
              style={() => ({
                w: col.width ?? "fill",
                minW: 0,
                shrink: col.width ? 0 : 1,
                direction: "horizontal",
                align: "center",
                justify: col.align === "center" ? "center" : col.align === "end" ? "end" : "start",
              })}
            >
              <Text
                style={() => ({
                  fg: t().textSecondary,
                  fontSize: TypeScale.xs,
                  fontWeight: TypeScale.labelWeight,
                  noWrap: true,
                })}
              >
                {col.header}
              </Text>
            </Box>
          )}
        </For>
      </Row>
      <HeadlessTreeView
        {...props}
        style={{ w: "fill", minW: 0, gap: 0 }}
        indicatorStyle={indicatorStyle}
        rowStyle={rowStyle}
        renderNode={renderNode}
        renderIndicator={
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
          ))
        }
      />
    </Column>
  );
}
