import { Column, For, Row, Show, Text, onCleanup, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcDialog } from "../uiarc/dialog";
import { UIArcProgressWith } from "../uiarc/progress";
import { UIArcSelect } from "../uiarc/select";
import { UIArcTextArea } from "../uiarc/text-area";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import {
  BlockButton,
  BlockFrame,
  BlockHeaderBar,
  BlockMuted,
  BlockToastOutlet,
  ModalActions,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface ReleaseReadinessBlockProps extends CompositionBaseProps {}

interface GateItem {
  id: string;
  release: string;
  title: string;
  owner: string;
  status: "Passed" | "Failed" | "Pending" | "Running";
  detail: string;
}

const INITIAL_GATES: GateItem[] = [
  { id: "ci-tests", release: "v0.6.0-rc2", title: "Go & race test suite", owner: "CI Runner", status: "Passed", detail: "All 142 tests passed with -race enabled (18.4s)." },
  { id: "wasm-size", release: "v0.6.0-rc2", title: "WASM gzip size budget (< 12 MB)", owner: "Build Bot", status: "Failed", detail: "Current gzip 12.14 MB exceeds 12.00 MB soft cap by 140 KB; re-run after trimming unused symbols." },
  { id: "sast-scan", release: "v0.6.0-rc2", title: "Security & dependency audit", owner: "SecOps", status: "Passed", detail: "go mod verify & govulncheck reported 0 advisories." },
  { id: "db-mig", release: "v0.6.0-rc2", title: "Schema migration dry-run", owner: "Maya Lin", status: "Passed", detail: "024_indexes.sql verified idempotent on staging snapshot." },
  { id: "signoff", release: "v0.6.0-rc2", title: "Release lead sign-off", owner: "Elena Vance", status: "Pending", detail: "Requires manual confirmation after blocking gates pass." },
  { id: "hf-ci", release: "v0.5.9-hotfix", title: "Hotfix regression tests", owner: "CI Runner", status: "Passed", detail: "Targeted regression suite passed in 6.2s." },
  { id: "hf-sign", release: "v0.5.9-hotfix", title: "On-call lead sign-off", owner: "Samir Patel", status: "Passed", detail: "Approved for immediate rollout." },
];

function statusTone(status: string): "success" | "danger" | "warning" | "sky" {
  if (status === "Failed") return "danger";
  if (status === "Pending") return "warning";
  if (status === "Running") return "sky";
  return "success";
}

export function ReleaseReadinessBlock(props: ReleaseReadinessBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const selectedRelease = signal("v0.6.0-rc2");
  const activeGateID = signal("wasm-size");
  const shipDialogOpen = signal(false);
  const releaseNotes = signal("Batch 3 gallery expansion + checkerboard icon plates");
  const shippedReleases = signal<Record<string, boolean>>({});
  const gates = signal<GateItem[]>(INITIAL_GATES);
  let rerunTimer: TimerHandle = null;
  onCleanup(() => cancelTimer(rerunTimer));

  const releaseGates = (): GateItem[] => gates.get().filter((g) => g.release === selectedRelease.get());

  const statsFor = (): { passed: number; blockers: number; ratio: number } => {
    const list = releaseGates();
    let passed = 0;
    let blockers = 0;
    for (const g of list) {
      if (g.status === "Passed") passed++;
      else blockers++;
    }
    return { passed, blockers, ratio: list.length > 0 ? passed / list.length : 0 };
  };

  const activeGate = (): GateItem => {
    const list = releaseGates();
    const found = list.find((g) => g.id === activeGateID.get());
    return found || list[0] || INITIAL_GATES[0];
  };

  const setGateStatus = (id: string, status: GateItem["status"], detail: string) => {
    gates.update((list) =>
      list.map((g) => (g.id === id ? { ...g, status, detail: detail !== "" ? detail : g.detail } : g))
    );
  };

  const shipLabel = (): string => {
    if (shippedReleases.get()[selectedRelease.get()]) return "Shipped";
    const { blockers } = statsFor();
    if (blockers > 0) return `Blocked (${blockers})`;
    return "Ship release";
  };

  const shipDisabled = (): boolean => {
    if (shippedReleases.get()[selectedRelease.get()]) return true;
    return statsFor().blockers > 0;
  };

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="Release readiness"
        subtitle="Verify automated gates, resolve blockers, and sign off production ship"
        trailing={
          <>
            <UIArcSelect
              label="Target release"
              options={["v0.6.0-rc2", "v0.5.9-hotfix"]}
              value={selectedRelease}
              style={{ maxW: 200 }}
              triggerStyle={{ minW: 148, h: 30, minH: 30 }}
            />
            <BlockButton
              label={() => shipLabel()}
              variant="primary"
              disabled={() => shipDisabled()}
              onClick={() => shipDialogOpen.set(true)}
            />
          </>
        }
      />

      <UIArcProgressWith
        label="Gate completion"
        showValue
        value={() => statsFor().ratio}
        style={{ maxW: "fill" }}
      />

      <Column style={{ w: "fill", minW: 0, gap: 8 }}>
        <For each={releaseGates} key={(gate: GateItem) => gate.id}>
          {(gate: GateItem) => {
            const isActive = (): boolean => activeGate().id === gate.id;
            return (
              <Row
                style={() => ({
                  w: "fill",
                  minW: 0,
                  direction: "horizontal",
                  align: "center",
                  justify: "spaceBetween",
                  p: 10,
                  px: 12,
                  radius: 10,
                  borderWidth: 1,
                  borderColor: isActive() ? t().borderStrong : t().borderSubtle,
                  bg: isActive() ? t().surfaceMuted : t().surface,
                  gap: 10,
                  wrap: true,
                })}
              >
                <Column style={{ grow: 1, minW: 200, gap: 2 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: false })}>
                    {gate.title}
                  </Text>
                  <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, noWrap: true })}>
                    {"Owner: " + gate.owner}
                  </Text>
                </Column>
                <Row style={{ direction: "horizontal", align: "center", gap: 8, shrink: 0 }}>
                  <Badge tone={statusTone(gate.status)} size="small" pill>{gate.status}</Badge>
                  <BlockButton
                    label="Inspect"
                    variant="ghost"
                    onClick={() => activeGateID.set(gate.id)}
                  />
                  <Show when={() => gate.status !== "Passed"}>
                    <BlockButton
                      label={() =>
                        gate.status === "Pending"
                          ? "Approve"
                          : gate.status === "Running"
                          ? "Running..."
                          : "Re-run"
                      }
                      variant="secondary"
                      disabled={() => gate.status === "Running"}
                      onClick={() => {
                        activeGateID.set(gate.id);
                        if (gate.status === "Pending") {
                          setGateStatus(gate.id, "Passed", "Signed off by release lead.");
                          return;
                        }
                        setGateStatus(gate.id, "Running", "Re-running verification check...");
                        cancelTimer(rerunTimer);
                        rerunTimer = scheduleTimer(() => {
                          setGateStatus(gate.id, "Passed", "Verified green on re-run: gzip 10.62 MB (< 12.00 MB budget).");
                        }, 150);
                      }}
                    />
                  </Show>
                </Row>
              </Row>
            );
          }}
        </For>
      </Column>

      <BlockMuted padding={12} gap={4} radius={10}>
        <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: false })}>
          {() => `Gate detail · ${activeGate().title} (${activeGate().status})`}
        </Text>
        <Text style={() => ({ fg: t().textSecondary, fontSize: 12, lineHeight: 1.45, noWrap: false })}>
          {() => activeGate().detail}
        </Text>
      </BlockMuted>

      <UIArcDialog
        open={shipDialogOpen}
        onOpenChange={(open: boolean) => shipDialogOpen.set(open)}
        title="Confirm production release"
        label="Ship release confirmation"
        showClose={false}
        style={{ w: 420, maxW: "fill" }}
      >
        <Column style={{ w: "fill", minW: 0, gap: 12 }}>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 14, lineHeight: 1.4, noWrap: false })}>
            {() => `All verification gates passed for ${selectedRelease.get()}. Add release notes to publish.`}
          </Text>
          <Column style={{ w: "fill", minW: 0, gap: 6 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>Release notes</Text>
            <UIArcTextArea
              label="Release notes"
              placeholder="Summary of changes..."
              value={releaseNotes}
              rows={3}
            />
          </Column>
          <ModalActions>
            <BlockButton label="Cancel" variant="ghost" onClick={() => shipDialogOpen.set(false)} />
            <BlockButton
              label="Confirm & ship"
              variant="primary"
              onClick={() => {
                const rel = selectedRelease.get();
                shippedReleases.update((map) => ({ ...map, [rel]: true }));
                shipDialogOpen.set(false);
                toasts.push(`Shipped ${rel} to production`, { type: "success" });
              }}
            />
          </ModalActions>
        </Column>
      </UIArcDialog>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
