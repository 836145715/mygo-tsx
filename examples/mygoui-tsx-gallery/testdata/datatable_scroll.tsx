import { Column, Text, signal, windowSize } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { UIArcDataTable, type DataGridColumn } from "mygoui-tsx";

const TOTAL = 2000;
const TEAMS = ["Design", "Platform", "Security"];

function recordName(id: number): string {
  return "Standalone " + String(id).padStart(4, "0");
}

// Standalone UIArcDataTable fixture: 2,000 rows with no explicit
// viewportHeight so the body fills a window-responsive panel height and
// resize drives the native ScrollView viewport metrics.
export default function StandaloneDataTable(): unknown {
  const size = windowSize();
  const query = signal("");
  const sort = signal<any>(null);
  const selected = signal<string[]>(["1"]);
  const names = signal<string[]>(Array.from({ length: TOTAL + 1 }, (_, i) => (i === 0 ? "" : recordName(i))));
  const rows = () => {
    const all = names.get();
    const term = query.get().trim().toLowerCase();
    let list: number[] = [];
    for (let i = 1; i <= TOTAL; i++) {
      if (term === "" || all[i].toLowerCase().includes(term)) list.push(i);
    }
    const order = sort.get();
    if (order) {
      const dir = order.direction === "desc" ? -1 : 1;
      list = list.slice().sort((a, b) => {
        if (order.column === "Name") return all[a].localeCompare(all[b]) * dir;
        return (a - b) * dir;
      });
    }
    return list.map((id) => ({ id, name: all[id], team: TEAMS[id % 3] }));
  };
  const columns: DataGridColumn[] = [
    {
      id: "Name",
      header: "Name",
      key: "name",
      render: (value: unknown) => (
        <Text style={(): StyleSpec => ({ fg: "#18181b", fontSize: 14, noWrap: true })}>{String(value ?? "")}</Text>
      ),
    },
    {
      id: "Team",
      header: "Team",
      key: "team",
      width: 130,
      sortable: false,
      render: (value: unknown) => (
        <Text style={(): StyleSpec => ({ fg: "#52525b", fontSize: 14, noWrap: true })}>{String(value ?? "")}</Text>
      ),
    },
    {
      id: "ID",
      header: "ID",
      key: "id",
      width: 90,
      align: "end",
      render: (value: unknown) => (
        <Text style={(): StyleSpec => ({ fg: "#52525b", fontSize: 14, noWrap: true })}>{String(value ?? "")}</Text>
      ),
    },
  ];
  const panelHeight = () => Math.max(180, Math.min(320, size.get().height - 120));
  return (
    <Column style={{ w: "fill", h: "fill", minW: 0, minH: 0, p: 16, gap: 10 }}>
      <UIArcDataTable
        label="Standalone records"
        columns={columns}
        rows={rows}
        rowKey={(row: { id: number }) => row.id}
        selectionMode="single"
        selected={selected}
        onSelectionChange={(keys) => selected.set(keys)}
        sort={sort}
        onSortChange={(next) => sort.set(next)}
        rowHeight={40}
        headerHeight={36}
        showDividers
        style={() => ({ w: "fill", h: panelHeight(), radius: 16, overflow: "clip" })}
      />
    </Column>
  );
}
