import { ButtonBase, Column, For, Grid, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcButton } from "../uiarc/button";
import { UIArcDataTable } from "../uiarc/data-table";
import { UIArcDonutChart } from "../uiarc/donut-chart";
import { UIArcDrawer } from "../uiarc/drawer";
import { UIArcFilterToolbar, type FilterChip, type FilterField } from "../uiarc/filter-toolbar";
import { UIArcPagination } from "../uiarc/pagination";
import { UIArcScrollArea } from "../uiarc/scroll-area";
import {
  BlockButton,
  BlockCard,
  BlockEmptyState,
  BlockFrame,
  BlockKeyValue,
  BlockMuted,
  BlockPropertyList,
  BlockSeparator,
  BlockToastOutlet,
  BlockUsageMeter,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface AccountHealthBlockProps extends CompositionBaseProps {}

interface AccountRow {
  id: string;
  name: string;
  plan: string;
  seats: string;
  health: string;
  renewal: string;
}

interface SortState {
  column: string;
  direction: "asc" | "desc";
}

const INITIAL_ACCOUNTS: AccountRow[] = [
  { id: "acc-1", name: "Northstar Labs", plan: "Enterprise", seats: "84 / 100", health: "Healthy", renewal: "Oct 14" },
  { id: "acc-2", name: "Helios Robotics", plan: "Enterprise", seats: "48 / 50", health: "At risk", renewal: "Sep 28" },
  { id: "acc-3", name: "Kestrel Systems", plan: "Growth", seats: "24 / 30", health: "Healthy", renewal: "Nov 02" },
  { id: "acc-4", name: "Vesper Media", plan: "Growth", seats: "7 / 25", health: "Critical", renewal: "Sep 19" },
  { id: "acc-5", name: "Boreal Analytics", plan: "Enterprise", seats: "112 / 120", health: "Healthy", renewal: "Dec 01" },
  { id: "acc-6", name: "Cinder AI", plan: "Starter", seats: "4 / 10", health: "At risk", renewal: "Oct 05" },
];

const HEALTH_VALUES = ["Healthy", "At risk", "Critical"];
const PLAN_VALUES = ["Enterprise", "Growth", "Starter"];
const PAGE_SIZE = 4;

function healthTone(health: string): "success" | "warning" | "danger" {
  if (health === "At risk") return "warning";
  if (health === "Critical") return "danger";
  return "success";
}

export function AccountHealthBlock(props: AccountHealthBlockProps = {}) {
  const { t, width } = useCompositionView();
  const toasts = useBlockToasts();
  const accounts = signal<AccountRow[]>(INITIAL_ACCOUNTS);
  const query = signal("");
  const filters = signal<FilterChip[]>([]);
  const pinnedAccount = signal(false);
  const showRenewal = signal(true);
  const selected = signal<string[]>([]);
  const page = signal(1);
  const sort = signal<SortState | null>(null);
  const reviewAccountID = signal("");
  const reviewDrawerOpen = signal(false);
  const actionLog = signal<Record<string, string>>({
    "acc-2": "Flagged seat saturation on Oct 1",
    "acc-4": "Dropped below 30% seat utilization",
  });

  const matchesTerms = (row: AccountRow, q: string): boolean => {
    const terms = q.trim().toLowerCase().split(/\s+/).filter((s) => s !== "");
    if (terms.length === 0) return true;
    const hay = `${row.name} ${row.plan} ${row.health}`.toLowerCase();
    return terms.every((term) => hay.includes(term));
  };

  const chipValue = (id: "health" | "plan"): string => {
    const found = filters.get().find((chip) => chip.id === id);
    return found ? found.value : "";
  };
  const setChip = (id: "health" | "plan", label: string, value: string) => {
    const current = chipValue(id);
    if (current === value) {
      filters.set(filters.get().filter((chip) => chip.id !== id));
    } else {
      const rest = filters.get().filter((chip) => chip.id !== id);
      filters.set([...rest, { id, label, value }]);
    }
    page.set(1);
  };
  const matchesFilters = (row: AccountRow, ignore?: "health" | "plan"): boolean => {
    const hf = chipValue("health");
    const pf = chipValue("plan");
    if (ignore !== "health" && hf !== "" && row.health !== hf) return false;
    if (ignore !== "plan" && pf !== "" && row.plan !== pf) return false;
    return matchesTerms(row, query.get());
  };

  const filteredRows = (): AccountRow[] => {
    const list = accounts.get().filter((r) => matchesFilters(r));
    const s = sort.get();
    if (!s) return list;
    const val = (row: AccountRow): string | number => {
      switch (s.column) {
        case "account":
          return row.name;
        case "plan":
          return row.plan;
        case "seats":
          return Number(row.seats.split("/")[0].trim());
        case "health":
          return row.health;
        case "renewal":
          return row.renewal;
        default:
          return row.name;
      }
    };
    const dir = s.direction === "desc" ? -1 : 1;
    return list.slice().sort((a, b) => {
      const av = val(a);
      const bv = val(b);
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
      return String(av).localeCompare(String(bv), undefined, { numeric: true }) * dir;
    });
  };

  const pageCount = (): number => Math.max(1, Math.ceil(filteredRows().length / PAGE_SIZE));
  const currentPage = (): number => Math.max(1, Math.min(pageCount(), page.get()));
  const pageRows = (): AccountRow[] => {
    const all = filteredRows();
    const start = (currentPage() - 1) * PAGE_SIZE;
    return all.slice(start, start + PAGE_SIZE);
  };

  const facetCount = (field: "health" | "plan", value: string): number => {
    const hf = chipValue("health");
    const pf = chipValue("plan");
    return accounts.get().filter((row) => {
      if (row[field] !== value) return false;
      return matchesTerms(row, query.get()) &&
        (field === "health" || hf === "" || row.health === hf) &&
        (field === "plan" || pf === "" || row.plan === pf);
    }).length;
  };

  const healthCounts = () => {
    let healthy = 0;
    let risk = 0;
    let critical = 0;
    for (const a of accounts.get()) {
      if (a.health === "Healthy") healthy++;
      else if (a.health === "At risk") risk++;
      else critical++;
    }
    return { healthy, risk, critical };
  };

  const healthyPct = (): number => {
    const { healthy, risk, critical } = healthCounts();
    const tot = healthy + risk + critical;
    return tot === 0 ? 0 : (healthy / tot) * 100;
  };
  const seatPct = (): number => {
    const { risk, critical } = healthCounts();
    return Math.max(40, Math.min(95, 76 + (risk + critical) * 3.5));
  };

  const allPageSelected = (): boolean => {
    const rows = pageRows();
    if (rows.length === 0) return false;
    const sel = selected.get();
    return rows.every((r) => sel.includes(r.id));
  };
  const allFilteredSelected = (): boolean => {
    const rows = filteredRows();
    if (rows.length === 0) return false;
    const sel = selected.get();
    return rows.every((r) => sel.includes(r.id));
  };

  const toggleSelectPage = () => {
    const ids = pageRows().map((r) => r.id);
    if (allPageSelected()) {
      selected.update((cur) => cur.filter((id) => !ids.includes(id)));
    } else {
      selected.update((cur) => Array.from(new Set([...cur, ...ids])));
    }
  };
  const toggleSelectMatching = () => {
    const ids = filteredRows().map((r) => r.id);
    if (allFilteredSelected()) {
      selected.update((cur) => cur.filter((id) => !ids.includes(id)));
    } else {
      selected.update((cur) => Array.from(new Set([...cur, ...ids])));
    }
  };

  const clearFilters = () => {
    query.set("");
    filters.set([]);
    selected.set([]);
    page.set(1);
  };

  const currentAccount = (): AccountRow => {
    const id = reviewAccountID.get();
    return accounts.get().find((a) => a.id === id) || accounts.get()[0] || INITIAL_ACCOUNTS[0];
  };

  const updateAccountHealth = (id: string, nextHealth: string, note: string) => {
    accounts.update((list) => list.map((row) => (row.id === id ? { ...row, health: nextHealth } : row)));
    actionLog.update((log) => ({ ...log, [id]: note }));
    toasts.push(note, { type: "success" });
  };

  const columns = () => {
    const list: any[] = [
      {
        id: "account",
        header: "Account",
        width: pinnedAccount.get() ? 150 : undefined,
        sortable: true,
        render: (_v: unknown, row: AccountRow) => (
          <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>{row.name}</Text>
        ),
        accessor: (row: AccountRow) => row.name,
      },
      {
        id: "plan",
        header: "Plan",
        width: 96,
        sortable: true,
        render: (_v: unknown, row: AccountRow) => (
          <Text style={() => ({ fg: t().textSecondary, fontSize: 14, noWrap: true })}>{row.plan}</Text>
        ),
        accessor: (row: AccountRow) => row.plan,
      },
      {
        id: "seats",
        header: "Seats",
        width: 90,
        align: "end",
        sortable: true,
        render: (_v: unknown, row: AccountRow) => (
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>{row.seats}</Text>
        ),
        accessor: (row: AccountRow) => Number(row.seats.split("/")[0].trim()),
      },
      {
        id: "health",
        header: "Health",
        width: 96,
        sortable: true,
        render: (_v: unknown, row: AccountRow) => (
          <Badge tone={healthTone(row.health)} size="small" pill>{row.health}</Badge>
        ),
        accessor: (row: AccountRow) => row.health,
      },
    ];
    if (showRenewal.get()) {
      list.push({
        id: "renewal",
        header: "Renewal",
        width: 76,
        align: "end",
        sortable: true,
        render: (_v: unknown, row: AccountRow) => (
          <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>{row.renewal}</Text>
        ),
        accessor: (row: AccountRow) => row.renewal,
      });
    }
    list.push({
      id: "action",
      header: "Action",
      width: 96,
      align: "end",
      sortable: false,
      render: (_v: unknown, row: AccountRow) => (
        <UIArcButton
          label={"Review " + row.name}
          text="Review"
          variant="ghost"
          size="small"
          style={{ minH: 26, h: 26, px: 8, py: 0, radius: 8 }}
          onClick={() => {
            reviewAccountID.set(row.id);
            reviewDrawerOpen.set(true);
          }}
        />
      ),
      accessor: (row: AccountRow) => row.name,
    });
    return list;
  };

  const accountFields: FilterField[] = [
    { id: "health", label: "Health", options: HEALTH_VALUES.map((v) => ({ value: v })) },
    { id: "plan", label: "Plan", options: PLAN_VALUES.map((v) => ({ value: v })) },
  ];
  const facetPill = (field: "health" | "plan", fieldLabel: string, value: string) => {
    const active = () => chipValue(field) === value;
    const count = () => facetCount(field, value);
    const click = () => setChip(field, fieldLabel, value);
    return (
      <ButtonBase
        key={field + "-" + value}
        role="togglebutton"
        label={`Facet ${fieldLabel}: ${value}`}
        checked={active}
        disabled={() => !active() && count() === 0}
        style={() => {
          const tk = t();
          if (active()) {
            return {
              direction: "horizontal",
              align: "center",
              gap: 5,
              h: 26,
              minH: 26,
              px: 9,
              py: 0,
              radius: 999,
              borderWidth: 1,
              borderColor: tk.foreground,
              bg: tk.surfaceMuted,
              fg: tk.foreground,
              shrink: 0,
              cursor: "pointer",
            };
          }
          return {
            direction: "horizontal",
            align: "center",
            gap: 5,
            h: 26,
            minH: 26,
            px: 9,
            py: 0,
            radius: 999,
            borderWidth: 1,
            borderColor: tk.border,
            bg: tk.surface,
            fg: tk.textSecondary,
            shrink: 0,
            cursor: "pointer",
            hover: { borderColor: tk.borderStrong, fg: tk.foreground },
            disabled: { opacity: 0.45, cursor: "default" },
          };
        }}
        onClick={click}
      >
        <Text style={() => ({ fontSize: 12, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
          {() => `${value} · ${count()}`}
        </Text>
      </ButtonBase>
    );
  };

  const totalFiltered = () => filteredRows().length;
  const displayRange = (): string => {
    const tot = totalFiltered();
    if (tot === 0) return "0 accounts";
    const start = (currentPage() - 1) * PAGE_SIZE + 1;
    const end = Math.min(tot, start + pageRows().length - 1);
    return `Showing ${start}–${end} of ${tot}`;
  };

  return (
    <BlockFrame label={props.label} style={props.style}>
      <Row style={{ direction: "horizontal", wrap: true, align: "stretch", gap: 14, w: "fill", minW: 0 }}>
        <UIArcDonutChart
          title="Account health"
          subtitle={() => `${healthCounts().healthy + healthCounts().risk + healthCounts().critical} monitored customer workspaces`}
          centerLabel="Accounts"
          centerValue={() => String(healthCounts().healthy + healthCounts().risk + healthCounts().critical)}
          size={164}
          data={() => [
            { id: "healthy", label: "Healthy", value: healthCounts().healthy },
            { id: "risk", label: "At risk", value: healthCounts().risk },
            { id: "critical", label: "Critical", value: healthCounts().critical },
          ]}
          style={{ grow: 1, basis: 320, minW: 260, w: "auto" }}
        />
        <BlockCard
          title="Portfolio thresholds"
          description="Adoption and retention targets across cohorts"
          style={{ grow: 1, basis: 280, minW: 240, w: "auto" }}
        >
          <BlockUsageMeter label="Healthy share" value={() => healthyPct()} max={100} warnAt={0.9} dangerAt={0.98} />
          <BlockUsageMeter label="Seat utilization" value={() => seatPct()} max={100} warnAt={0.85} dangerAt={0.96} />
          <BlockUsageMeter label="Onboarding completion" value={92} max={100} warnAt={1.01} dangerAt={1.01} />
        </BlockCard>
      </Row>

      <UIArcFilterToolbar
        label="Account filters"
        query={() => query.get()}
        onQueryChange={(v: string) => {
          query.set(v);
          page.set(1);
        }}
        search={{ label: "Filter accounts", placeholder: "Search accounts..." }}
        filters={() => filters.get()}
        fields={accountFields}
        onAdd={(chip: FilterChip) => {
          filters.update((list) => [...list.filter((c) => c.id !== chip.id), chip]);
          page.set(1);
        }}
        onRemove={(id: string) => {
          filters.update((list) => list.filter((c) => c.id !== id));
          page.set(1);
        }}
        onClear={() => {
          query.set("");
          filters.set([]);
          page.set(1);
        }}
        resultCount={() => `${totalFiltered()} shown`}
      />

      <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, align: "center", gap: 6 }}>
        {HEALTH_VALUES.map((v) => facetPill("health", "Health", v))}
        {PLAN_VALUES.map((v) => facetPill("plan", "Plan", v))}
      </Row>

      <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, align: "center", justify: "spaceBetween", gap: 8 }}>
        <Row style={{ direction: "horizontal", wrap: true, align: "center", gap: 8, minW: 0 }}>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
            {() => (selected.get().length === 0 ? "No accounts selected" : `${selected.get().length} selected`)}
          </Text>
          <UIArcButton
            label={() => (allPageSelected() ? "Clear page" : "Select page")}
            text={() => (allPageSelected() ? "Clear page" : "Select page")}
            variant="secondary"
            size="small"
            disabled={() => pageRows().length === 0}
            style={{ minH: 28, h: 28, px: 10, py: 0, radius: 8 }}
            onClick={toggleSelectPage}
          />
          <UIArcButton
            label={() => (allFilteredSelected() ? "Deselect matching" : "Select matching")}
            text={() => (allFilteredSelected() ? "Deselect matching" : "Select matching")}
            variant="ghost"
            size="small"
            disabled={() => totalFiltered() === 0}
            style={{ minH: 28, h: 28, px: 10, py: 0, radius: 8 }}
            onClick={toggleSelectMatching}
          />
        </Row>
        <Row style={{ direction: "horizontal", wrap: true, align: "center", gap: 6, minW: 0 }}>
          <UIArcButton
            label="Pin account"
            text={() => (pinnedAccount.get() ? "Unpin account" : "Pin account")}
            variant="secondary"
            size="small"
            style={{ minH: 28, h: 28, px: 10, py: 0, radius: 8 }}
            onClick={() => pinnedAccount.set(!pinnedAccount.get())}
          />
          <UIArcButton
            label="Hide renewal"
            text={() => (showRenewal.get() ? "Hide renewal" : "Show renewal")}
            variant="secondary"
            size="small"
            style={{ minH: 28, h: 28, px: 10, py: 0, radius: 8 }}
            onClick={() => showRenewal.set(!showRenewal.get())}
          />
          <UIArcButton
            label="Reset widths"
            text="Reset widths"
            variant="ghost"
            size="small"
            style={{ minH: 28, h: 28, px: 10, py: 0, radius: 8 }}
            onClick={() => {
              pinnedAccount.set(false);
              showRenewal.set(true);
            }}
          />
        </Row>
      </Row>

      <Show
        when={() => totalFiltered() > 0}
        fallback={
          <BlockEmptyState
            title="No matching accounts"
            description="Clear active filters to view all customer accounts."
            action={<BlockButton label="Clear filters" variant="primary" onClick={clearFilters} />}
          />
        }
      >
        <UIArcScrollArea
          label="Account health table viewport"
          style={() => ({
            w: "fill",
            maxW: "fill",
            h: 250,
            minH: 0,
            p: 0,
            gap: 0,
            radius: 14,
            borderWidth: 1,
            borderColor: t().border,
            bg: t().surface,
          } as StyleSpec)}
        >
          <UIArcDataTable
            label="Account health directory"
            columns={columns}
            rows={pageRows}
            rowKey={(row: AccountRow) => row.id}
            selectionMode="multi"
            selected={selected}
            onSelectionChange={(keys: string[]) => selected.set(keys)}
            sort={sort}
            onSortChange={(next: SortState | null) => sort.set(next)}
            style={{ w: "fill", maxW: "fill" }}
            headerStyle={() => ({ h: 36, minH: 36, bg: t().surfaceMuted })}
            headerCellStyle={() => ({ px: 10, h: 36, minH: 36, fg: t().textSecondary, fontSize: 12, fontWeight: 500 })}
            rowStyle={() => ({ h: 44, minH: 44 })}
            cellStyle={() => ({ px: 10, h: 44, minH: 44, fontSize: 14 })}
          />
        </UIArcScrollArea>
      </Show>

      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8, wrap: true }}>
        <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
          {() => displayRange()}
        </Text>
        <UIArcPagination
          label="Account health pages"
          totalPages={() => pageCount()}
          page={page}
          onPageChange={(p: number) => page.set(p)}
        />
      </Row>

      <UIArcDrawer
        open={reviewDrawerOpen}
        onOpenChange={(open: boolean) => reviewDrawerOpen.set(open)}
        title="Account health review"
        label="Account health playbook drawer"
        side="right"
        showClose={true}
        style={() => ({ w: 390, maxW: Math.max(280, Math.round(width() * 0.92)) })}
      >
        <Column style={{ w: "fill", minW: 0, gap: 14 }}>
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 16, fontWeight: 500, noWrap: false })}>
              {() => currentAccount().name}
            </Text>
            <For each={() => [currentAccount().health]} key={(h: string) => h}>
              {(h: string) => <Badge tone={healthTone(h)} pill>{h}</Badge>}
            </For>
          </Row>
          <BlockPropertyList>
            <BlockKeyValue label="Plan tier" value={() => currentAccount().plan} />
            <BlockSeparator />
            <BlockKeyValue label="Seat adoption" value={() => currentAccount().seats} />
            <BlockSeparator />
            <BlockKeyValue label="Renewal date" value={() => currentAccount().renewal} />
            <BlockSeparator />
            <BlockKeyValue
              label="Latest note"
              value={() => actionLog.get()[currentAccount().id] || "Routine weekly telemetry check"}
            />
          </BlockPropertyList>
          <BlockMuted padding={12} gap={6}>
            <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontWeight: 500, noWrap: false })}>
              Signal breakdown
            </Text>
            <BlockKeyValue label="Weekly active users" value="88%" />
            <BlockKeyValue label="API error budget" value="99.94%" />
            <BlockKeyValue label="Support SLA compliance" value="100%" />
            <BlockKeyValue label="Exec sponsor engaged" value="Yes" />
            <BlockKeyValue label="Invoice delinquency" value="0 days" />
          </BlockMuted>
          <Column style={{ w: "fill", minW: 0, gap: 8 }}>
            <BlockButton
              label="Schedule QBR & mark healthy"
              variant="primary"
              small={false}
              style={{ w: "fill" }}
              onClick={() => updateAccountHealth(currentAccount().id, "Healthy", "QBR scheduled for " + currentAccount().name)}
            />
            <Grid columns={() => "1fr 1fr"} style={{ gap: 8, w: "fill" }}>
              <BlockButton
                label="Send renewal reminder"
                variant="secondary"
                small={false}
                style={{ w: "fill" }}
                onClick={() => toasts.push("Sent renewal reminder to " + currentAccount().name)}
              />
              <BlockButton
                label="Flag at risk"
                variant="ghost"
                small={false}
                style={{ w: "fill" }}
                onClick={() => updateAccountHealth(currentAccount().id, "At risk", "Flagged " + currentAccount().name + " for CSM follow-up")}
              />
            </Grid>
          </Column>
        </Column>
      </UIArcDrawer>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
