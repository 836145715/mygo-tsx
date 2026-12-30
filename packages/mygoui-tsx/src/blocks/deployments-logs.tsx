import { Box, ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcDiffViewer } from "../uiarc/diff-viewer";
import { UIArcLogViewer } from "../uiarc/log-viewer";
import {
  BlockButton,
  BlockConfirmMorph,
  BlockFrame,
  BlockHeaderBar,
  BlockIcon,
  BlockToastOutlet,
  blockUnifiedDiff,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface DeploymentsLogsBlockProps extends CompositionBaseProps {}

interface DeploymentItem {
  id: string;
  env: string;
  commit: string;
  status: string;
  time: string;
}

interface LogLine {
  time: string;
  level: string;
  message: string;
}

const INITIAL_DEPLOYMENTS: DeploymentItem[] = [
  { id: "dep-1", env: "prod-us-east", commit: "git checkout a4c91f2", status: "Healthy", time: "4m ago" },
  { id: "dep-2", env: "prod-eu-west", commit: "git checkout a4c91f2", status: "Healthy", time: "5m ago" },
  { id: "dep-3", env: "canary", commit: "git checkout 9d20e4b", status: "Degraded", time: "12m ago" },
];

const INITIAL_LOGS: LogLine[] = [
  { time: "14:20:01", level: "info", message: "[prod-us-east] worker pool warmed 12 replicas" },
  { time: "14:20:09", level: "debug", message: "[prod-eu-west] edge-router refreshed 24 PoP route tables" },
  { time: "14:21:14", level: "warn", message: "[canary] replica #3 exceeded 180ms p95 budget" },
  { time: "14:22:02", level: "error", message: "[canary] webhook sink returned HTTP 502; retry scheduled in 2s" },
  { time: "14:22:18", level: "info", message: "[prod-us-east] retry succeeded; delivery queue drained" },
];

const ENV_CONFIGS: Record<string, [string, string]> = {
  "dep-1": [
    'replicas: 12\ntimeout_ms: 250\ncache_control: "public, max-age=30"',
    'replicas: 16\ntimeout_ms: 150\ncache_control: "no-store"',
  ],
  "dep-2": [
    'replicas: 8\ntimeout_ms: 220\nregion: "eu-west-1"',
    'replicas: 10\ntimeout_ms: 160\nregion: "eu-west-1"',
  ],
  "dep-3": [
    "canary_weight: 5\nstrict_tls: true",
    "canary_weight: 25\nstrict_tls: true",
  ],
};

export function DeploymentsLogsBlock(props: DeploymentsLogsBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const inspectorTab = signal("logs");
  const selectedDep = signal("dep-1");
  const deployments = signal<DeploymentItem[]>(INITIAL_DEPLOYMENTS.map((d) => ({ ...d })));
  const logs = signal<LogLine[]>(INITIAL_LOGS.map((l) => ({ ...l })));
  let logSeq = 5;

  const envForID = (id: string): string => {
    const found = deployments.get().find((d) => d.id === id);
    return found ? found.env : "prod-us-east";
  };

  const filterLogsFor = (depID: string, all: LogLine[]): LogLine[] => {
    const env = envForID(depID);
    const filtered = all.filter((entry) => entry.message.includes("[" + env + "]"));
    return filtered.length === 0 ? all : filtered;
  };

  const setDeploymentStatus = (id: string, status: string, logMsg: string) => {
    deployments.update((list) => list.map((d) => (d.id === id ? { ...d, status } : d)));
    logSeq++;
    const env = envForID(id);
    const cur = logs.get().slice();
    cur.push({ time: `14:23:${String(logSeq % 60).padStart(2, "0")}`, level: "warn", message: `[${env}] ${logMsg}` });
    logs.set(cur);
  };

  const emitLog = () => {
    logSeq++;
    const env = envForID(selectedDep.get());
    const cur = logs.get().slice();
    cur.push({
      time: `14:23:${String(logSeq % 60).padStart(2, "0")}`,
      level: "info",
      message: `[${env}] health probe #0${logSeq} passed (28 ms)`,
    });
    logs.set(cur);
  };

  const configFor = (depID: string): [string, string] => ENV_CONFIGS[depID] || ENV_CONFIGS["dep-1"];

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="Deployments & stream"
        subtitle="Select an environment to filter logs/config diffs and manage rollbacks"
        trailing={
          <BlockButton
            label="Emit log event"
            variant="secondary"
            leading={<BlockIcon name="Terminal" size={13} />}
            onClick={emitLog}
          />
        }
      />

      <Column style={{ w: "fill", minW: 0, gap: 8 }}>
        <For each={() => deployments.get()} key={(dep: DeploymentItem) => dep.id}>
          {(dep: DeploymentItem) => {
            const isSel = (): boolean => selectedDep.get() === dep.id;
            return (
              <ButtonBase
                role="radio"
                label={"Inspect " + dep.env}
                checked={isSel}
                style={() => ({
                  w: "fill",
                  minW: 0,
                  p: 10,
                  px: 12,
                  radius: 12,
                  borderWidth: 1,
                  borderColor: isSel() ? t().foreground : t().borderSubtle,
                  bg: t().surfaceMuted,
                  cursor: "pointer",
                  hover: isSel() ? undefined : { borderColor: t().borderStrong },
                })}
                onClick={() => selectedDep.set(dep.id)}
              >
                <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 10 }}>
                  <Row style={{ direction: "horizontal", align: "center", gap: 8, wrap: true }}>
                    <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>{dep.env}</Text>
                    <Badge tone="neutral" size="small" pill>{dep.status}</Badge>
                    <BlockButton
                      label={dep.commit}
                      labelProp={"Commit " + dep.id}
                      variant="secondary"
                      style={{ minH: 28, h: 28, px: 8, py: 0, fontFamily: "monospace", fontSize: 12.5 }}
                      onClick={() => toasts.push("Copied " + dep.commit)}
                    />
                  </Row>
                  <Row style={{ direction: "horizontal", align: "center", gap: 8 }}>
                    <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>{dep.time}</Text>
                    <Show
                      when={() => dep.status === "Rolled back"}
                      fallback={
                        <BlockConfirmMorph
                          label="Rollback"
                          confirmLabel="Revert"
                          cancelLabel="Cancel"
                          doneLabel="Reverted"
                          destructive={true}
                          onConfirm={() => {
                            setDeploymentStatus(dep.id, "Rolled back", "manual rollback executed");
                            toasts.push("Rolled back deployment " + dep.env);
                          }}
                        />
                      }
                    >
                      <BlockButton
                        label="Redeploy"
                        variant="secondary"
                        onClick={() => {
                          setDeploymentStatus(dep.id, "Healthy", "redeployed release to " + dep.env);
                          toasts.push("Redeployed " + dep.env, { type: "success" });
                        }}
                      />
                    </Show>
                  </Row>
                </Row>
              </ButtonBase>
            );
          }}
        </For>
      </Column>

      <Row role="tablist" label="Deployment inspector tabs" style={{ direction: "horizontal", align: "center", gap: 4, w: "fit", alignSelf: "start" }}>
        {[
          { id: "logs", label: "Runtime logs" },
          { id: "diff", label: "Config diff" },
        ].map((tab) => (
          <ButtonBase
            key={tab.id}
            role="tab"
            label={tab.label}
            checked={() => inspectorTab.get() === tab.id}
            accessSelected={() => inspectorTab.get() === tab.id}
            style={() => ({
              direction: "vertical",
              align: "center",
              gap: 6,
              px: 12,
              py: 6,
              borderWidth: 0,
              bg: "#00000000",
              cursor: "pointer",
              fg: inspectorTab.get() === tab.id ? t().foreground : t().textSecondary,
            })}
            onClick={() => inspectorTab.set(tab.id)}
          >
            <Text style={() => ({ fg: inspectorTab.get() === tab.id ? t().foreground : t().textSecondary, fontSize: 14, fontWeight: 500, noWrap: true })}>
              {tab.label}
            </Text>
            <Box style={() => ({ w: "fill", h: 2, minH: 2, bg: inspectorTab.get() === tab.id ? t().foreground : "#00000000", radius: 1 })} />
          </ButtonBase>
        ))}
      </Row>

      <Show
        when={() => inspectorTab.get() === "logs"}
        fallback={
          <UIArcDiffViewer
            filename={() => envForID(selectedDep.get()) + ".yaml"}
            diff={() => {
              const [oldCfg, newCfg] = configFor(selectedDep.get());
              return blockUnifiedDiff(oldCfg, newCfg, envForID(selectedDep.get()) + ".yaml");
            }}
            maxHeight={220}
          />
        }
      >
        <UIArcLogViewer
          label="Runtime log viewer"
          lines={() => filterLogsFor(selectedDep.get(), logs.get())}
          maxHeight={220}
        />
      </Show>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
