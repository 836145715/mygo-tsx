import { ButtonBase, Column, Input, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  UIArcButton,
  UIArcDataTable,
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

/** Reference EditableText: bare click-to-edit text without a persistent pencil icon. */
function EditableCell(props: {
  key?: string | number;
  idx: number;
  value: () => string;
  onChange: (next: string) => void;
  t: () => any;
}): unknown {
  const editing = signal(false);
  const draft = signal("");
  const begin = () => {
    draft.set(props.value());
    editing.set(true);
  };
  const commit = () => {
    const next = draft.get();
    props.onChange(next);
    editing.set(false);
  };
  const cancel = () => editing.set(false);
  return (
    <Column style={{ w: "fill", minW: 0, gap: 0, align: "start" }}>
      <Show when={() => editing.get()}>
        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 6 }}>
          <Input
            label={"Edit record " + props.idx}
            value={() => draft.get()}
            onChange={(e: any) => draft.set(e.value === undefined ? "" : String(e.value))}
            onSubmit={() => commit()}
            style={(): StyleSpec => ({
              grow: 1,
              minW: 0,
              h: 32,
              minH: 32,
              px: 8,
              radius: 8,
              borderWidth: 1,
              borderColor: props.t().foreground,
              bg: props.t().surface,
              fg: props.t().foreground,
              fontSize: 14,
            })}
          />
          <UIArcButton label="Save" text="Save" variant="primary" size="small" onClick={commit} />
          <UIArcButton label="Cancel" text="Cancel" variant="ghost" size="small" onClick={cancel} />
        </Row>
      </Show>
      <Show when={() => !editing.get()}>
        <ButtonBase
          label={"Edit " + props.value()}
          onClick={begin}
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            w: "fill",
            minW: 0,
            minH: 32,
            px: 0,
            py: 0,
            radius: 8,
            borderWidth: 0,
            bg: "#00000000",
            fg: props.t().foreground,
            fontSize: 14,
            fontWeight: 400,
            cursor: "text",
            hover: { bg: props.t().surfaceMuted },
          })}
        >
          <Text style={(): StyleSpec => ({ fg: props.t().foreground, fontSize: 14, noWrap: true, singleLine: true })}>
            {() => props.value()}
          </Text>
        </ButtonBase>
      </Show>
    </Column>
  );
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
  const selectedRows = signal<string[]>(["1"]);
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
      render: (_value, row: { idx: number }) => (
        <EditableCell
          key={row.idx}
          idx={row.idx}
          t={t}
          value={() => names.get()[row.idx]}
          onChange={(next) => {
            const copy = names.get().slice();
            copy[row.idx] = next;
            names.set(copy);
          }}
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
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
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
        selectionMode="single"
        selected={selectedRows}
        onSelectionChange={(keys) => selectedRows.set(keys)}
        sort={sort}
        onSortChange={(next) => sort.set(next)}
        rowHeight={48}
        headerHeight={40}
        viewportHeight={340}
        showDividers
        fadeEdges={{ edges: "vertical", size: 18 }}
        style={() => ({ w: "fill", radius: 18, overflow: "clip" })}
      />
    </Column>
  );
});

function BoxSpacer(): unknown {
  return <Row style={{ grow: 1 }} />;
}
