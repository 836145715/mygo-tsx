import { Column, Input, Row, Text, signal } from "@mygo-tsx/core";
import {
  UIArcButton,
  UIArcDataTable,
  UIArcInlineEdit,
  type DataGridColumn,
  type DataGridSort,
} from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const TOTAL = 10000;
const TEAMS = ["Design", "Platform", "Security"];

function recordName(idx: number): string {
  return "Record " + String(idx).padStart(5, "0");
}

export default defineControlPage({
  summary: "Virtualized 10,000-row table with sortable headers, restrained selection wash, and inline EditableText.",
  code: [
    'import { UIArcDataTable } from "mygoui-tsx";',
    "",
    "<UIArcDataTable",
    "  rows={rows}",
    "  columns={columns}",
    '  label="Records"',
    "  rowHeight={48}",
    "  viewportHeight={340}",
    "  onSortChange={setSort}",
    "/>",
  ].join("\n"),
  api: [
    { name: "rows / columns", type: "Reactive<any[]> / Reactive<DataGridColumn[]>", defaultValue: "—", description: "Row source and column definitions; 48px default row height." },
    { name: "rowHeight / headerHeight", type: "number", defaultValue: "48 / 40", description: "Fixed table row and header heights." },
    { name: "viewportHeight / overscan", type: "number", defaultValue: "panel height / 2", description: "Body viewport height and overscan rows; only the visible window mounts through native ScrollView metrics." },
    { name: "sort / onSortChange", type: "Reactive<DataGridSort | null>", defaultValue: "uncontrolled", description: "Header clicks cycle asc, desc and none." },
    { name: "selectionMode / selected", type: '"none" | "single" | "multi" | "checkbox"', defaultValue: "none", description: "Row selection with restrained accent wash and select-all." },
    { name: "borderless / showDividers", type: "boolean", defaultValue: "false / true", description: "Outer border and subtle 1px row dividers." },
  ],
  keyboard: [
    { keys: "↑ / ↓", description: "Navigate table rows (focused cell grid)." },
    { keys: "Home / End / PageUp / PageDown", description: "Jump across columns and rows." },
    { keys: "Enter / Space", description: "Toggle row selection." },
  ],
  accessibility: "Role=grid with columnheader buttons, focusable role=cell boxes and selected checkboxes.",
  related: ["Data Grid", "Tree Table", "Filterable Collection"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const query = signal("");
  const sort = signal<DataGridSort | null>(null);
  const names = signal<string[]>(Array.from({ length: TOTAL + 1 }, (_, i) => (i === 0 ? "" : recordName(i))));

  const rows = () => {
    const allNames = names.get();
    const term = query.get().trim().toLowerCase();
    let list: number[] = [];
    for (let i = 1; i <= TOTAL; i++) {
      if (term === "" || allNames[i].toLowerCase().includes(term)) list.push(i);
    }
    const order = sort.get();
    if (order) {
      const dir = order.direction === "desc" ? -1 : 1;
      list = list.slice().sort((a, b) => {
        if (order.column === "Name") return allNames[a].localeCompare(allNames[b]) * dir;
        return (a - b) * dir;
      });
    }
    return list.map((idx) => ({ id: idx, idx, name: allNames[idx], team: TEAMS[idx % 3] }));
  };
  const columns: DataGridColumn[] = [
    {
      id: "Name",
      header: "Name",
      key: "name",
      render: (_value, row: { idx: number }, rowIndex: number) => (
        <UIArcInlineEdit
          key={rowIndex}
          label={"Edit record " + row.idx}
          editLabel={() => "Edit " + names.get()[row.idx]}
          value={() => names.get()[row.idx]}
          onChange={(next) => {
            const copy = names.get().slice();
            copy[row.idx] = next;
            names.set(copy);
          }}
          style={{ w: "fill", minW: 0 }}
          displayButtonStyle={(): import("@mygo-tsx/core").StyleSpec => ({
            w: "fill",
            minW: 0,
            h: 32,
            minH: 32,
            px: 6,
            py: 0,
            radius: 8,
            borderWidth: 0,
            bg: "#00000000",
            fg: t().foreground,
            fontSize: 14,
            cursor: "text",
            hover: { bg: t().surfaceMuted },
          })}
          displayStyle={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().foreground, fontSize: 14, noWrap: true })}
          inputStyle={(): import("@mygo-tsx/core").StyleSpec => ({
            w: "fill",
            minW: 0,
            h: 32,
            minH: 32,
            px: 8,
            radius: 8,
            borderWidth: 1,
            borderColor: t().foreground,
            bg: t().surface,
            fg: t().foreground,
            fontSize: 14,
          })}
          actionStyle={(): import("@mygo-tsx/core").StyleSpec => ({
            w: "fit",
            h: 28,
            minH: 28,
            px: 8,
            radius: 8,
            borderWidth: 1,
            borderColor: t().border,
            bg: t().surface,
            fg: t().foreground,
            fontSize: 12,
            cursor: "pointer",
          })}
        />
      ),
    },
    {
      id: "Team",
      header: "Team",
      key: "team",
      width: 130,
      sortable: false,
      render: (value: unknown) => (
        <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().foreground, fontSize: 14, noWrap: true })}>
          {String(value ?? "")}
        </Text>
      ),
    },
    {
      id: "ID",
      header: "ID",
      key: "idx",
      width: 90,
      align: "end",
      render: (value: unknown) => (
        <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().textSecondary, fontSize: 14, fontFeatures: "tnum", noWrap: true })}>
          {String(value ?? "")}
        </Text>
      ),
    },
  ];
  return (
    <Column style={{ w: "fill", maxW: 680, gap: 10, align: "start" }}>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 8, wrap: true }}>
        <Input
          label="Filter records"
          placeholder="Filter 10,000 records..."
          value={query}
          onChange={(e) => query.set(e.value === undefined ? "" : String(e.value))}
          style={(): import("@mygo-tsx/core").StyleSpec => ({
            w: 240,
            minW: 180,
            h: 36,
            minH: 36,
            px: 10,
            radius: 18,
            borderWidth: 1,
            borderColor: t().border,
            bg: t().surface,
            fg: t().foreground,
            placeholderColor: t().textMuted,
            fontSize: 14,
          })}
        />
        <BoxSpacer />
        <UIArcButton label="First row" text="First row" variant="secondary" size="small" onClick={() => query.set("Record 00001")} />
        <UIArcButton label="Last row" text="Last row" variant="secondary" size="small" onClick={() => query.set(recordName(TOTAL))} />
      </Row>
      <UIArcDataTable
        label="Records"
        columns={columns}
        rows={rows}
        rowKey={(row: { id: number }) => row.id}
        sort={sort}
        onSortChange={(next) => sort.set(next)}
        rowHeight={48}
        viewportHeight={340}
        fadeEdges={{ edges: "vertical", size: 18 }}
        style={() => ({ w: "fill", radius: 18, overflow: "clip" })}
      />
    </Column>
  );
});

function BoxSpacer(): unknown {
  return <Row style={{ grow: 1 }} />;
}
