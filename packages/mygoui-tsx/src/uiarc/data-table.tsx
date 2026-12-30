import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessDataGrid,
  type DataGridColumn,
  type DataGridProps,
} from "../headless/collections/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { checkboxMark } from "./checkbox-parts";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcDataTableProps extends DataGridProps {}

/** UIArc data table: token-styled sortable grid with row selection surfaces. */
export function UIArcDataTable(props: UIArcDataTableProps): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      maxW: 500,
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
  const headerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      w: "fill",
      minW: 0,
      h: 36,
      minH: 36,
      shrink: 0,
      gap: 0,
      bg: t().surfaceMuted,
    }),
    props.headerStyle
  );
  const headerCellStyle = (col: DataGridColumn): StyleSpec | (() => StyleSpec) => {
    const upstream = props.headerCellStyle ? props.headerCellStyle(col) : undefined;
    return mergeStyle(
      (): StyleSpec => ({
        px: 10,
        h: 36,
        minH: 36,
        minW: 0,
        gap: 4,
        borderWidth: 0,
        bg: "#00000000",
        fg: t().textSecondary,
        fontSize: TypeScale.xs,
        fontWeight: TypeScale.labelWeight,
        cursor: "pointer",
        hover: { bg: t().surfaceHover, fg: t().foreground },
        animate: uiarcMotion(reduce()),
      }),
      upstream
    );
  };
  const rowStyle = (
    row: any,
    index: number,
    state: { selected: () => boolean }
  ): StyleSpec | (() => StyleSpec) => {
    const upstream = props.rowStyle ? props.rowStyle(row, index, state) : undefined;
    return mergeStyle(
      (): StyleSpec => ({
        direction: "horizontal",
        align: "center",
        w: "fill",
        minW: 0,
        h: 36,
        minH: 36,
        px: 0,
        gap: 0,
        bg: state.selected() ? t().accentSubtle : "#00000000",
        hover: state.selected() ? { bg: t().accentSubtle } : { bg: t().surfaceHover },
        animate: uiarcMotion(reduce()),
      }),
      upstream
    );
  };
  const cellStyle = (
    col: DataGridColumn,
    row: any,
    index: number,
    state: { selected: () => boolean; active: () => boolean }
  ): StyleSpec | (() => StyleSpec) => {
    const upstream = props.cellStyle ? props.cellStyle(col, row, index, state) : undefined;
    return mergeStyle(
      (): StyleSpec => ({
        px: 10,
        h: 36,
        minH: 36,
        minW: 0,
        gap: 4,
        borderWidth: 0,
        bg: state.active() ? t().surfacePressed : "#00000000",
        fg: t().foreground,
        fontSize: TypeScale.sm,
        cursor: "default",
      }),
      upstream
    );
  };
  const checkboxStyle = mergeStyle(
    (): StyleSpec => ({
      w: 18,
      h: 18,
      minW: 18,
      minH: 18,
      p: 0,
      bg: "#00000000",
    }),
    props.checkboxStyle
  );
  const stateStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      px: 12,
      py: 14,
      fg: t().textMuted,
      fontSize: TypeScale.sm,
      noWrap: true,
    }),
    props.stateStyle
  );
  return (
    <HeadlessDataGrid
      {...props}
      style={style}
      headerStyle={headerStyle}
      headerCellStyle={headerCellStyle}
      rowStyle={rowStyle}
      cellStyle={cellStyle}
      checkboxStyle={checkboxStyle}
      stateStyle={stateStyle}
      renderCheckbox={
        props.renderCheckbox ||
        ((state) => checkboxMark(t, reduce, state.checked, state.mixed))
      }
    />
  );
}
