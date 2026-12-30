import { Column, Row, Text, Box, signal } from "@mygo-tsx/core";
import { UIArcTreeTable, type TreeTableColumn, type TreeTableSort, type TreeNode } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

interface SpendNode extends TreeNode {
  name: string;
  region?: string;
  owner: string;
  ownerTone: string;
  resources: number;
  monthly: number;
  children?: SpendNode[];
}

function formatIntComma(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function sampleSpendTree(): SpendNode[] {
  return [
    {
      id: "platform", label: "Platform", name: "Platform", owner: "Nathan", ownerTone: "#5eead4", resources: 48, monthly: 4450,
      children: [
        {
          id: "api-gw", label: "API gateway", name: "API gateway", owner: "Daniel", ownerTone: "#7dd3fc", resources: 16, monthly: 2150,
          children: [
            { id: "api-prod", label: "api-prod", name: "api-prod", region: "us-east-1", owner: "Daniel", ownerTone: "#7dd3fc", resources: 12, monthly: 1840 },
            { id: "api-staging", label: "api-staging", name: "api-staging", region: "us-east-1", owner: "Daniel", ownerTone: "#7dd3fc", resources: 4, monthly: 310 },
          ],
        },
        {
          id: "auth", label: "Auth service", name: "Auth service", owner: "Olivia", ownerTone: "#c4b5fd", resources: 8, monthly: 1180,
          children: [
            { id: "oauth-edge", label: "oauth-edge", name: "oauth-edge", region: "global", owner: "Olivia", ownerTone: "#c4b5fd", resources: 5, monthly: 720 },
            { id: "token-signer", label: "token-signer", name: "token-signer", region: "us-east-1", owner: "Olivia", ownerTone: "#c4b5fd", resources: 3, monthly: 460 },
          ],
        },
        { id: "runners", label: "Build runners", name: "Build runners", owner: "Marcus", ownerTone: "#f9a8d4", resources: 24, monthly: 1120 },
      ],
    },
    {
      id: "data", label: "Data", name: "Data", owner: "Chloe", ownerTone: "#86efac", resources: 21, monthly: 4150,
      children: [
        { id: "warehouse-pg", label: "warehouse-pg", name: "warehouse-pg", region: "us-west-2", owner: "Chloe", ownerTone: "#86efac", resources: 14, monthly: 2950 },
        { id: "stream-ingest", label: "stream-ingest", name: "stream-ingest", region: "us-west-2", owner: "Chloe", ownerTone: "#86efac", resources: 7, monthly: 1200 },
      ],
    },
    {
      id: "growth", label: "Growth", name: "Growth", owner: "Ava", ownerTone: "#fde047", resources: 7, monthly: 600,
      children: [
        { id: "analytics-events", label: "analytics-events", name: "analytics-events", region: "eu-west-1", owner: "Ava", ownerTone: "#fde047", resources: 7, monthly: 600 },
      ],
    },
    {
      id: "legacy", label: "Legacy services", name: "Legacy services", owner: "Nathan", ownerTone: "#a7f3d0", resources: 4, monthly: 635,
      children: [
        { id: "billing-v1", label: "billing-v1", name: "billing-v1", region: "us-east-1", owner: "Nathan", ownerTone: "#a7f3d0", resources: 4, monthly: 635 },
      ],
    },
  ];
}

const ROOTS = sampleSpendTree();
const LEAF_SPEND: Record<string, number> = {};
(function walk(nodes: SpendNode[]) {
  for (const n of nodes) {
    const kids = n.children || [];
    if (kids.length === 0) LEAF_SPEND[n.id] = n.monthly;
    else walk(kids);
  }
})(ROOTS);

export default defineControlPage({
  summary: "A table with nested rows, tri-state selection, hierarchy-preserving sort, and lazy-loaded children.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcTreeTable } from "mygoui-tsx";',
    "",
    'const expanded = signal(["platform", "api-gw"]);',
    "const selected = signal<string[]>([]);",
    "",
    "<UIArcTreeTable",
    "  items={roots}",
    "  columns={cols}",
    "  selectable",
    "  expanded={expanded}",
    "  selected={selected}",
    "  showFooter",
    '  summary={(keys) => keys.length === 0 ? "Select rows to total their spend" : keys.length + " selected"}',
    "/>",
  ].join("\n"),
  api: [
    { name: "items / columns", type: "Reactive<TreeNode[]> / Reactive<TreeTableColumn[]>", defaultValue: "—", description: "Nested rows and aligned column definitions with optional compare/accessor/render." },
    { name: "selectable / selected / summary", type: "boolean / Reactive<string[]> / (keys) => string", defaultValue: "false / [] / —", description: "Tri-state cascading selection, select-all header and optional footer summary." },
    { name: "expanded / sort", type: "Reactive<string[]> / Reactive<TreeTableSort>", defaultValue: "[] / none", description: "Expanded keys and hierarchy-preserving sibling sort cycle (asc → desc → none)." },
    { name: "hasChildren / loadChildren", type: "function", defaultValue: "—", description: "Lazy branch scheduling with Loading…/Couldn't load and Retry." },
    { name: "rowHeight / headerHeight / onReset", type: "number / () => void", defaultValue: "44 / 40 / —", description: "Geometry and optional Reset handler in the footer bar." },
  ],
  keyboard: [
    { keys: "↑ / ↓", description: "Move focus across visible tree rows." },
    { keys: "← / →", description: "Collapse / expand row or move to parent / first child." },
    { keys: "Space", description: "Toggle tri-state selection of focused row." },
    { keys: "Enter", description: "Toggle expansion or trigger OnActivate." },
    { keys: "Cmd+A", description: "Select or clear all rows." },
  ],
  accessibility: "Role=grid with row headers, columnheader cells and tri-state checkboxes; hierarchy depth and expanded states stay synchronized.",
  related: ["Tree View", "Data Table", "Data Grid"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const expanded = signal<string[]>(["platform", "api-gw"]);
  const selected = signal<string[]>([]);
  const sort = signal<TreeTableSort>({ column: "", descending: false });
  const cols: TreeTableColumn[] = [
    {
      id: "Name",
      title: "Name",
      minWidth: 180,
      sortable: true,
      compare: (a: SpendNode, b: SpendNode) => a.name.localeCompare(b.name),
      render: (node: TreeNode, depth: number) => {
        const n = node as SpendNode;
        return (
          <>
            <Text
              style={(): import("@mygo-tsx/core").StyleSpec => ({
                fg: t().foreground,
                fontSize: 14,
                fontWeight: depth === 0 ? 500 : 400,
                noWrap: true,
              })}
            >
              {n.name}
            </Text>
            {n.region ? (
              <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
                {n.region}
              </Text>
            ) : null}
          </>
        );
      },
    },
    {
      id: "Owner",
      title: "Owner",
      width: 118,
      render: (node: TreeNode) => {
        const n = node as SpendNode;
        return (
          <Row style={{ direction: "horizontal", align: "center", gap: 8, minW: 0 }}>
            <Box style={{ w: 20, h: 20, minW: 20, minH: 20, radius: 999, shrink: 0, bg: n.ownerTone }} />
            <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().textSecondary, fontSize: 14, noWrap: true })}>
              {n.owner}
            </Text>
          </Row>
        );
      },
    },
    {
      id: "Resources",
      title: "Resources",
      width: 118,
      align: "end",
      sortable: true,
      compare: (a: SpendNode, b: SpendNode) => a.resources - b.resources,
      render: (node: TreeNode) => {
        const n = node as SpendNode;
        return (
          <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().textSecondary, fontSize: 14, fontFeatures: "tnum", noWrap: true })}>
            {String(n.resources)}
          </Text>
        );
      },
    },
    {
      id: "Monthly",
      title: "Monthly",
      width: 98,
      align: "end",
      sortable: true,
      compare: (a: SpendNode, b: SpendNode) => a.monthly - b.monthly,
      render: (node: TreeNode) => {
        const n = node as SpendNode;
        return (
          <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().textSecondary, fontSize: 14, fontFeatures: "tnum", noWrap: true })}>
            {"$" + formatIntComma(n.monthly)}
          </Text>
        );
      },
    },
  ];
  return (
    <Column style={{ w: "fill", maxW: 720, gap: 10, align: "start" }}>
      <UIArcTreeTable
        label="Service spend tree"
        items={ROOTS}
        columns={cols}
        selectable
        expanded={expanded}
        selected={selected}
        sort={sort}
        showFooter
        rowLabel={(n) => (n as SpendNode).name}
        style={{ h: 442 }}
        summary={(keys) => {
          if (keys.length === 0) return "Select rows to total their spend";
          let total = 0;
          let leafCount = 0;
          for (const k of keys) {
            if (LEAF_SPEND[k] !== undefined) {
              total += LEAF_SPEND[k];
              leafCount++;
            }
          }
          if (leafCount === 0) return keys.length + " selected";
          return leafCount + " service(s) selected · $" + formatIntComma(total) + "/mo";
        }}
        onReset={() => {
          selected.set([]);
          sort.set({ column: "", descending: false });
          expanded.set(["platform", "api-gw"]);
        }}
      />
    </Column>
  );
});
