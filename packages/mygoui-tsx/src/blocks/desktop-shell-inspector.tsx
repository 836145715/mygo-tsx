import { Box, ButtonBase, Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { mergeStyle } from "../shared/style";
import { UIArcDataTable } from "../uiarc/data-table";
import { UIArcLineChart } from "../uiarc/line-chart";
import { UIArcScaffold } from "../uiarc/scaffold";
import { UIArcScrollArea } from "../uiarc/scroll-area";
import { UIArcSidebar } from "../uiarc/sidebar";
import { UIArcSplitPane } from "../uiarc/split-pane";
import { UIArcStatusBar } from "../uiarc/toolbar-status-bar";
import { UIArcSwitch } from "../uiarc/switch";
import { UIArcTitleBar } from "../uiarc/title-bar";
import {
  BlockButton,
  BlockCard,
  BlockIcon,
  BlockPropertyList,
  BlockKeyValue,
  BlockSeparator,
  BlockStatStrip,
  BlockUsageMeter,
  BlockToastOutlet,
  useBlockChartWidth,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface DesktopShellInspectorBlockProps extends CompositionBaseProps {}

interface ClusterNodeRow {
  id: string;
  name: string;
  region: string;
  role: string;
  cpu: number;
  mem: string;
  status: string;
}

const INITIAL_NODES: ClusterNodeRow[] = [
  { id: "n-1", name: "api-prod-01", region: "us-east-1", role: "Gateway", cpu: 42, mem: "11.2 / 32 GB", status: "Healthy" },
  { id: "n-2", name: "api-prod-02", region: "us-east-1", role: "Gateway", cpu: 38, mem: "10.4 / 32 GB", status: "Healthy" },
  { id: "n-3", name: "infer-gpu-04", region: "eu-west-1", role: "Inference", cpu: 86, mem: "54.8 / 64 GB", status: "Busy" },
  { id: "n-4", name: "pg-primary", region: "us-east-1", role: "Database", cpu: 51, mem: "24.0 / 64 GB", status: "Healthy" },
  { id: "n-5", name: "redis-edge-02", region: "ap-northeast-1", role: "Cache", cpu: 24, mem: "6.1 / 16 GB", status: "Healthy" },
];

const NAV_ICONS: Record<string, string> = {
  Overview: "LayoutGrid",
  Nodes: "Server",
  Metrics: "Activity",
  Security: "ShieldCheck",
};

export function DesktopShellInspectorBlock(props: DesktopShellInspectorBlockProps = {}) {
  const { t } = useCompositionView();
  const chartWidth = useBlockChartWidth();
  const toasts = useBlockToasts();
  const sidebarOpen = signal(true);
  const nav = signal("Nodes");
  // Reference SplitOptions{Second: true} with size 200 pins the inspector to
  // ~200px and lets the table fill the remaining ~420px. HeadlessSplitPane
  // sizes its first pane, so seed the first pane with the remaining width.
  const splitWidth = signal(412);
  const selectedID = signal("n-1");
  const mtlsEnforced = signal(true);
  const rbacAudit = signal(true);
  const nodes = signal<ClusterNodeRow[]>(INITIAL_NODES.map((n) => ({ ...n })));

  const selectedNode = (): ClusterNodeRow => {
    const id = selectedID.get();
    const list = nodes.get();
    return list.find((n) => n.id === id) || list[0] || INITIAL_NODES[0];
  };

  const healthyCount = (): number => nodes.get().filter((n) => n.status === "Healthy").length;

  const toggleDrain = (id: string) => {
    let toastTitle = "";
    let toastType: string | undefined;
    nodes.update((list) =>
      list.map((n) => {
        if (n.id !== id) return n;
        if (n.status === "Draining") {
          toastTitle = "Uncordoned " + n.name;
          toastType = "success";
          return { ...n, status: "Healthy" };
        }
        toastTitle = "Draining " + n.name;
        return { ...n, status: "Draining" };
      })
    );
    if (toastTitle !== "") toasts.push(toastTitle, toastType ? { type: toastType } : undefined);
  };

  const navItems = ["Overview", "Nodes", "Metrics", "Security"].map((id) => ({ id, label: id, icon: NAV_ICONS[id] }));

  const nodesContent = (
    <UIArcSplitPane
      label="Cluster node split"
      orientation="horizontal"
      size={splitWidth}
      minSize={240}
      maxSize={460}
      style={{ w: "fill", minW: 0, minH: 0, grow: 1, h: "fill" }}
      firstStyle={() => ({ p: 0, gap: 0, radius: 0, borderWidth: 0, bg: t().surface, overflow: "clip" })}
      secondStyle={() => ({ p: 0, gap: 0, radius: 0, borderWidth: 0, bg: t().background, overflow: "clip" })}
      first={
        <UIArcDataTable
          label="Cluster nodes"
          columns={[
            {
              id: "node",
              header: "Node",
              sortable: false,
              accessor: (row: ClusterNodeRow) => row.name,
              render: (_v: unknown, row: ClusterNodeRow) => (
                <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>{row.name}</Text>
              ),
            },
            {
              id: "region",
              header: "Region",
              width: 116,
              sortable: false,
              accessor: (row: ClusterNodeRow) => row.region,
              render: (_v: unknown, row: ClusterNodeRow) => (
                <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>{row.region}</Text>
              ),
            },
            {
              id: "status",
              header: "Status",
              width: 84,
              align: "end",
              sortable: false,
              accessor: (row: ClusterNodeRow) => row.status,
              render: (_v: unknown, row: ClusterNodeRow) => (
                <Badge tone={row.status === "Healthy" ? "success" : "warning"} size="small" pill>{row.status}</Badge>
              ),
            },
          ]}
          rows={() => nodes.get()}
          rowKey={(row: ClusterNodeRow) => row.id}
          selectionMode="single"
          selected={() => [selectedID.get()]}
          onSelectionChange={(keys: string[]) => {
            if (keys.length > 0) selectedID.set(keys[0]);
          }}
          style={() => ({ w: "fill", maxW: "fill", radius: 0, borderWidth: 0, bg: t().surface, h: "fill" })}
          headerStyle={() => ({ h: 36, minH: 36, bg: t().surfaceMuted })}
          headerCellStyle={() => ({ px: 10, h: 36, minH: 36, fg: t().textSecondary, fontSize: 12, fontWeight: 500 })}
          rowStyle={() => ({ h: 42, minH: 42 })}
          cellStyle={() => ({ px: 10, h: 42, minH: 42, fontSize: 14 })}
        />
      }
      second={
        <UIArcScrollArea
          label="Node inspector"
          style={() => ({
            w: "fill",
            maxW: "fill",
            h: "fill",
            minH: 0,
            p: 0,
            gap: 0,
            radius: 0,
            borderWidth: 0,
            bg: "#00000000",
          })}
        >
          <Column style={{ w: "fill", minW: 0, p: 16, gap: 12 }}>
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
              <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>Inspector</Text>
              <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>{() => selectedNode().status}</Text>
            </Row>
            <Text style={() => ({ fg: t().foreground, fontSize: 16, fontWeight: 500, noWrap: false })}>
              {() => selectedNode().name}
            </Text>
            <BlockUsageMeter label="CPU utilization" value={() => selectedNode().cpu} max={100} warnAt={0.8} dangerAt={0.95} />
            <BlockPropertyList>
              <BlockKeyValue label="Role" value={() => selectedNode().role} />
              <BlockSeparator />
              <BlockKeyValue label="Region" value={() => selectedNode().region} />
              <BlockSeparator />
              <BlockKeyValue label="Memory" value={() => selectedNode().mem} />
            </BlockPropertyList>
            <BlockButton
              label={() => (selectedNode().status === "Draining" ? "Uncordon node" : "Drain node")}
              variant="secondary"
              style={{ w: "fill" }}
              onClick={() => toggleDrain(selectedNode().id)}
            />
          </Column>
        </UIArcScrollArea>
      }
    />
  );

  return (
    <Box
      label={props.label}
      style={mergeStyle(
        () => ({
          w: "fill",
          minW: 0,
          h: 460,
          minH: 460,
          radius: 16,
          borderWidth: 1,
          borderColor: t().border,
          overflow: "clip",
        }),
        props.style
      )}
    >
        <UIArcScaffold
          label="Cluster Studio"
          sidebarOpen={sidebarOpen}
          onSidebarOpenChange={(open: boolean) => sidebarOpen.set(open)}
          style={() => ({ w: "fill", minW: 0, h: "fill", minH: 0, radius: 0, borderWidth: 0, bg: t().background })}
          sidebarStyle={() => ({ w: 164, minW: 0, shrink: 0, p: 0, gap: 0, bg: t().surface, borderWidth: 0 })}
          mainStyle={() => ({ w: "fill", minW: 0, minH: 0, gap: 0, p: 0, bg: t().background })}
          statusBarStyle={() => ({ w: "fill", minW: 0, p: 0, gap: 0, borderWidth: 0 })}
          titleBar={
            <UIArcTitleBar
              label="Cluster Studio title bar"
              title="Cluster Studio"
              showWindowControls={false}
              style={() => ({ w: "fill", minW: 0, h: 44, minH: 44, px: 10, py: 0, bg: t().surfaceMuted, borderWidth: 0, radius: 0 })}
              leading={
                <ButtonBase
                  label="Toggle cluster sidebar"
                  style={() => ({
                    w: 28,
                    h: 28,
                    minW: 28,
                    minH: 28,
                    px: 0,
                    py: 0,
                    radius: 8,
                    borderWidth: 0,
                    bg: "#00000000",
                    fg: t().textSecondary,
                    cursor: "pointer",
                    hover: { bg: t().surfaceHover, fg: t().foreground },
                  })}
                  onClick={() => sidebarOpen.set(!sidebarOpen.get())}
                >
                  <Show when={() => sidebarOpen.get()} fallback={<BlockIcon name="PanelLeftOpen" size={15} />}>
                    <BlockIcon name="PanelLeftClose" size={15} />
                  </Show>
                </ButtonBase>
              }
              trailing={
                <Badge tone="neutral" size="small" pill>
                  {() => `${healthyCount()}/${nodes.get().length} healthy`}
                </Badge>
              }
            />
          }
          sidebar={
            <UIArcSidebar
              label="Cluster sections"
              title=""
              collapsible={false}
              width={164}
              items={() => navItems}
              selected={nav}
              onSelect={(id: string) => nav.set(id)}
              renderIcon={(item: { id: string }) => <BlockIcon name={NAV_ICONS[item.id] || "LayoutGrid"} size={14} />}
              style={() => ({ w: 164, maxW: 164, p: 8, gap: 6, bg: t().surface })}
            />
          }
          statusBar={
            <UIArcStatusBar
              label="Cluster status bar"
              leading={<Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontWeight: 500, noWrap: true })}>{() => "Section: " + nav.get()}</Text>}
              trailing={<Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontWeight: 500, noWrap: true })}>{() => "Selected: " + selectedNode().name}</Text>}
            />
          }
        >
          <Show when={() => nav.get() === "Nodes"}>{nodesContent}</Show>
          <Show when={() => nav.get() === "Overview"}>
            <UIArcScrollArea
              label="Cluster overview"
              style={() => ({ w: "fill", maxW: "fill", h: "fill", minH: 0, p: 0, gap: 0, radius: 0, borderWidth: 0, bg: "#00000000" })}
            >
              <Column style={{ w: "fill", minW: 0, p: 16, gap: 12 }}>
                <BlockStatStrip
                  items={[
                    { label: "Total nodes", value: () => String(nodes.get().length), caption: "Across 3 regions", basis: 130 },
                    { label: "Fleet CPU", value: "48.2%", caption: "160 vCPU allocated", basis: 130 },
                    { label: "Active pods", value: "128", caption: "99.98% ready", basis: 130 },
                  ]}
                />
                <BlockPropertyList>
                  <BlockKeyValue label="Control plane" value="v1.31.2 · Healthy" />
                  <BlockSeparator />
                  <BlockKeyValue label="Ingress gateway" value="32 PoPs active" />
                  <BlockSeparator />
                  <BlockKeyValue label="Last autoscaler cycle" value="14 seconds ago" />
                </BlockPropertyList>
              </Column>
            </UIArcScrollArea>
          </Show>
          <Show when={() => nav.get() === "Metrics"}>
            <UIArcScrollArea
              label="Cluster metrics"
              style={() => ({ w: "fill", maxW: "fill", h: "fill", minH: 0, p: 0, gap: 0, radius: 0, borderWidth: 0, bg: "#00000000" })}
            >
              <Column style={{ w: "fill", minW: 0, p: 16, gap: 12 }}>
                <UIArcLineChart
                  title="Cluster utilization"
                  labels={["10m", "8m", "6m", "4m", "2m", "Now"]}
                  series={() => [
                    { name: "Cluster CPU (%)", values: [41, 44, 53, 49, 46, 48] },
                    { name: "Memory (%)", values: [62, 63, 65, 64, 64, 65], dashed: true },
                  ]}
                  height={220}
                  width={chartWidth()}
                  formatValue={(v: number) => `${Math.round(v)}%`}
                />
              </Column>
            </UIArcScrollArea>
          </Show>
          <Show when={() => nav.get() === "Security"}>
            <UIArcScrollArea
              label="Cluster security"
              style={() => ({ w: "fill", maxW: "fill", h: "fill", minH: 0, p: 0, gap: 0, radius: 0, borderWidth: 0, bg: "#00000000" })}
            >
              <Column style={{ w: "fill", minW: 0, p: 16, gap: 12 }}>
                <BlockCard title="Cluster security controls" description="Mesh encryption and workload admission policies" compact={true}>
                  <UIArcSwitch label="Enforce strict mTLS between all cluster pods" checked={mtlsEnforced} />
                  <BlockSeparator />
                  <UIArcSwitch label="Stream Kubernetes RBAC audit logs to collector" checked={rbacAudit} />
                </BlockCard>
              </Column>
            </UIArcScrollArea>
          </Show>
        </UIArcScaffold>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </Box>
  );
}
