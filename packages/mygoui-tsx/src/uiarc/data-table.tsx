import type { DataGridProps } from "../headless/collections/index";
import { LegacyDataTable } from "./data-table-legacy";
import { ReferenceDataTable } from "./data-table-reference";

export interface UIArcDataTableProps extends DataGridProps {
  /** Omit the outer 1px border while keeping the rounded surface. */
  borderless?: boolean;
}

function usesLegacyGrid(props: UIArcDataTableProps): boolean {
  return (
    props.headerStyle !== undefined ||
    props.headerCellStyle !== undefined ||
    props.rowStyle !== undefined ||
    props.cellStyle !== undefined ||
    props.checkboxStyle !== undefined ||
    props.stateStyle !== undefined ||
    props.renderCell !== undefined ||
    props.renderCheckbox !== undefined ||
    props.selectionMode === "multi" ||
    props.selectionMode === "checkbox" ||
    props.loading !== undefined
  );
}

/** UIArc data table: reference 32px header, 48px rows, restrained selection wash and subtle dividers. */
export function UIArcDataTable(props: UIArcDataTableProps): unknown {
  if (usesLegacyGrid(props)) return <LegacyDataTable {...props} />;
  return <ReferenceDataTable {...props} />;
}
