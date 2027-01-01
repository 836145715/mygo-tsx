// Legacy UIArc data table wrapper for custom-styled composite grids used by
// blocks/screens. Offers focusable named cells, cell navigation and checkbox
// selection on top of HeadlessDataGrid.
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessDataGrid,
  type DataGridColumn,
  type DataGridProps,
} from "../headless/collections/index";
import { mergeStyle } from "../shared/style";
import { Radii, TypeScale, alpha, mixOklab } from "../theme";
import { checkboxMark } from "./checkbox-parts";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface LegacyDataTableProps extends DataGridProps {
  borderless?: boolean;
}

export function LegacyDataTable(props: LegacyDataTableProps): unknown {
  const { t, reduce } = uiarcTheme();
  const rowHeight = () => Math.max(24, Number(props.rowHeight ?? 48) || 48);
  const headerHeight = () => Math.max(24, Number(props.headerHeight ?? 40) || 40);
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      alignSelf: "start",
      gap: 0,
      radius: Radii.control,
      borderWidth: props.borderless ? 0 : 1,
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
      shrink: 0,
      gap: 0,
      bg: t().surface,
    }),
    props.headerStyle
  );
  const headerCellStyle = (col: DataGridColumn): StyleSpec | (() => StyleSpec) => {
    const upstream = props.headerCellStyle ? props.headerCellStyle(col) : undefined;
    const interactive = col.sortable !== false && col.id !== "__select__";
    return mergeStyle(
      (): StyleSpec => {
        const tk = t();
        const base: StyleSpec = {
          px: 12,
          h: headerHeight(),
          minH: headerHeight(),
          minW: 0,
          gap: 4,
          borderWidth: 0,
          bg: tk.surface,
          fg: tk.textMuted,
          fontSize: TypeScale.xs,
          fontWeight: TypeScale.labelWeight,
          cursor: interactive ? "pointer" : "default",
          animate: uiarcMotion(reduce()),
        };
        if (interactive) {
          base.hover = { bg: tk.surfaceHover, fg: tk.foreground };
        }
        return base;
      },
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
      (): StyleSpec => {
        const tk = t();
        const selectedBg = alpha(tk.accent, 0.08);
        const hoverBg = mixOklab(tk.surface, tk.foreground, 0.03);
        return {
          direction: "horizontal",
          align: "center",
          w: "fill",
          minW: 0,
          h: rowHeight(),
          minH: rowHeight(),
          px: 0,
          gap: 0,
          bg: state.selected() ? selectedBg : "#00000000",
          hover: { bg: state.selected() ? selectedBg : hoverBg },
          animate: uiarcMotion(reduce()),
        };
      },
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
        px: 12,
        h: rowHeight(),
        minH: rowHeight(),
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
      rowHeight={rowHeight()}
      headerHeight={headerHeight()}
      showDividers={props.showDividers === undefined ? true : props.showDividers}
      dividerColor={props.dividerColor || t().borderSubtle}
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
