import { Column, Row, Text, signal } from "@mygo-tsx/core";
import {
  UIArcButton,
  UIArcDataTable,
  type DataGridColumn,
  type DataGridSort,
} from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const COLUMNS: DataGridColumn[] = [
  { id: "name", header: "Name", key: "name", width: 110 },
  { id: "role", header: "Role", key: "role" },
  { id: "score", header: "Score", key: "score", width: 70, align: "end" },
];

const ROWS = [
  { id: "ada", name: "Ada", role: "Engineer", score: 92 },
  { id: "ben", name: "Ben", role: "Designer", score: 78 },
  { id: "cy", name: "Cy", role: "Manager", score: 85 },
];

export default defineControlPage({
  summary: "UIArc data table with sortable headers, checkbox selection and cell navigation.",
  code: [
    'import { UIArcDataTable } from "mygoui-tsx";',
    "",
    '<UIArcDataTable columns={columns} rows={rows} selectionMode="checkbox" />',
  ].join("\n"),
  api: [
    { name: "columns", type: "Reactive<DataGridColumn[]>", defaultValue: "—", description: "Column headers, keys, widths and alignment." },
    { name: "rows", type: "Reactive<any[]>", defaultValue: "—", description: "Row records." },
    { name: "selectionMode", type: '"none" | "single" | "multi" | "checkbox"', defaultValue: "none", description: "Row selection with themed checkboxes and select-all." },
    { name: "sort / onSortChange", type: "Reactive<DataGridSort | null>", defaultValue: "uncontrolled", description: "Header clicks cycle asc, desc and none." },
    { name: "loading / emptyLabel", type: "Reactive<boolean> / Reactive<string>", defaultValue: "false / No rows", description: "Status rows for loading and empty states." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move the active focusable cell." },
    { keys: "Home / End", description: "Move to the first or last column." },
    { keys: "Enter / Space", description: "Toggle row selection." },
    { keys: "Ctrl / Cmd + A", description: "Toggle select-all." },
  ],
  accessibility: "Role=grid with columnheader buttons, focusable role=cell boxes and selected checkboxes.",
  related: ["Data Grid", "Tree Table", "Filterable Collection"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const selected = signal<string[]>([]);
  const sort = signal<DataGridSort | null>(null);
  const loading = signal(false);
  const rows = signal(ROWS);
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 8, align: "start" }}>
      <UIArcDataTable
        label="UIArc team table"
        columns={COLUMNS}
        rows={rows}
        rowKey={(row) => String(row.id)}
        selectionMode="checkbox"
        selected={selected}
        sort={sort}
        loading={loading}
        style={{ w: "fill" }}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Table loading"
          text="Table loading"
          variant="ghost"
          size="small"
          onClick={() => loading.set(!loading.get())}
        />
        <UIArcButton
          label="Table empty"
          text="Table empty"
          variant="ghost"
          size="small"
          onClick={() => rows.set(rows.get().length === 0 ? ROWS : [])}
        />
      </Row>
      <Text style={stateStyle}>
        {() => {
          const s = sort.get();
          return (
            "data-table: sort=" +
            (s ? s.column + ":" + s.direction : "none") +
            " selected=" +
            (selected.get().length ? selected.get().join(",") : "none")
          );
        }}
      </Text>
    </Column>
  );
});
