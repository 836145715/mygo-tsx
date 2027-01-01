import { Column, Row, Text, signal } from "@mygo-tsx/core";
import {
  HeadlessDataGrid,
  UIArcButton,
  type DataGridColumn,
  type DataGridSort,
} from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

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
  summary: "Configure columns, sort rows, select with checkboxes and navigate cells with keys.",
  code: [
    'import { HeadlessDataGrid } from "mygoui-tsx";',
    "",
    '<HeadlessDataGrid columns={columns} rows={rows} selectionMode="checkbox" />',
  ].join("\n"),
  api: [
    { name: "columns", type: "Reactive<DataGridColumn[]>", defaultValue: "—", description: "Column id/header/accessor/render/width/align/sortable config." },
    { name: "rows", type: "Reactive<any[]>", defaultValue: "—", description: "Row data; rowKey defaults to id/key or index." },
    { name: "selectionMode", type: '"none" | "single" | "multi" | "checkbox"', defaultValue: "none", description: "Row selection model; multi/checkbox render checkboxes and select-all." },
    { name: "sort / onSortChange", type: "Reactive<DataGridSort | null>", defaultValue: "uncontrolled", description: "Header clicks cycle asc, desc, none." },
    { name: "loading / emptyLabel", type: "Reactive<boolean> / Reactive<string>", defaultValue: "false / No rows", description: "Status rows shown while loading or when no rows exist." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move the active cell across rows and columns." },
    { keys: "Home / End", description: "First or last column; Ctrl+Home/End jumps to grid corners." },
    { keys: "Enter / Space", description: "Toggle selection of the active row." },
    { keys: "Ctrl / Cmd + A", description: "Toggle select-all in checkbox modes." },
  ],
  accessibility: "Role=grid with role=row, columnheader header buttons and focusable role=cell boxes; selected rows expose aria-selected.",
  related: ["Data Table", "Tree View", "Box Select"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const selected = signal<string[]>([]);
  const sort = signal<DataGridSort | null>(null);
  const loading = signal(false);
  const rows = signal(ROWS);
  return (
    <Column style={{ w: "fill", maxW: 540, gap: 8, align: "start" }}>
      <HeadlessDataGrid
        label="Team grid"
        columns={COLUMNS}
        rows={rows}
        rowKey={(row) => String(row.id)}
        selectionMode="checkbox"
        selected={selected}
        sort={sort}
        loading={loading}
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 0,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          overflow: "clip",
        })}
        headerStyle={() => ({
          direction: "horizontal",
          align: "center",
          w: "fill",
          minW: 0,
          h: 34,
          minH: 34,
          bg: t().surfaceMuted,
        })}
        headerCellStyle={() => () => ({
          px: 8,
          h: 34,
          minH: 34,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          fontSize: 12,
          fontWeight: 600,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        rowStyle={(_row, _index, state) => () => ({
          bg: state.selected() ? t().accentSubtle : "#00000000",
          hover: { bg: state.selected() ? t().accentSubtle : t().surfaceHover },
        })}
        cellStyle={(_col, _row, _index, state) => () => ({
          px: 8,
          h: 34,
          minH: 34,
          borderWidth: 0,
          bg: state.active() ? t().surfacePressed : "#00000000",
          fg: t().foreground,
          fontSize: 13,
          cursor: "default",
        })}
        stateStyle={() => ({ w: "fill", px: 10, py: 12, fg: t().textMuted, fontSize: 12 })}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Grid loading"
          text="Grid loading"
          variant="ghost"
          size="small"
          onClick={() => loading.set(!loading.get())}
        />
        <UIArcButton
          label="Grid empty"
          text="Grid empty"
          variant="ghost"
          size="small"
          onClick={() => rows.set(rows.get().length === 0 ? ROWS : [])}
        />
      </Row>
      <Text style={stateStyle}>
        {() => {
          const s = sort.get();
          return (
            "data-grid: sort=" +
            (s ? s.column + ":" + s.direction : "none") +
            " selected=" +
            (selected.get().length ? selected.get().join(",") : "none")
          );
        }}
      </Text>
    </Column>
  );
});
