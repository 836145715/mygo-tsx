import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcCheckbox } from "../uiarc/checkbox";
import { UIArcProgress } from "../uiarc/progress";
import {
  type CompositionBaseProps,
  DynamicBadge,
  SectionHeader,
  Surface,
  useCompositionView,
} from "./shared";

export interface ReleaseReadinessBlockProps extends CompositionBaseProps {}

const CHECKS = [
  { id: "changelog", label: "Changelog reviewed", detail: "Release notes and migration guide approved" },
  { id: "qa", label: "QA sign-off complete", detail: "Regression suite passed on staging" },
  { id: "migration", label: "Migration tested", detail: "Upgrade and rollback rehearsed on snapshot" },
  { id: "rollback", label: "Rollback plan posted", detail: "On-call runbook linked in release ticket" },
];

export function ReleaseReadinessBlock(props: ReleaseReadinessBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const checks: Array<{ id: string; label: string; detail: string; done: Signal<boolean> }> = CHECKS.map((c, i) => ({
    ...c,
    done: signal(i < 2),
  }));
  const doneCount = () => checks.filter((c) => c.done.get()).length;
  const allDone = () => doneCount() === checks.length;
  const status = signal("Preparing v2.8 release");
  const publish = () => {
    if (!allDone()) {
      status.set("Complete every checklist item before publishing");
      return;
    }
    status.set("Release v2.8 marked ready to ship");
  };

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Release readiness"
        subtitle="Go / no-go checklist for the v2.8 production release"
        trailing={
          <DynamicBadge tone={() => (allDone() ? "success" : "warning")} size="small" dot>
            {() => (allDone() ? "Ready" : `${doneCount()}/${checks.length} done`)}
          </DynamicBadge>
        }
      />
      <UIArcProgress
        label="Release checklist"
        value={() => doneCount() / checks.length}
        min={0}
        max={1}
        format={(v: number) => Math.round(v * checks.length) + " / " + checks.length + " ready"}
        style={{ w: "fill", maxW: "fill" }}
      />
      <Column style={{ w: "fill", minW: 0, gap: 6 }}>
        <For each={() => checks} key={(c: { id: string; label: string; detail: string; done: Signal<boolean> }) => c.id}>
          {(check: { id: string; label: string; detail: string; done: Signal<boolean> }) => (
            <Row
              style={() => ({
                w: "fill",
                minW: 0,
                direction: compact() ? "vertical" : "horizontal",
                align: "center",
                justify: "spaceBetween",
                gap: 8,
                p: 9,
                radius: 10,
                borderWidth: 1,
                borderColor: check.done.get() ? t().accentBorder : t().borderSubtle,
                bg: check.done.get() ? t().accentSubtle : t().surfaceMuted,
                animate: { colors: true },
              })}
            >
              <UIArcCheckbox
                label={check.label}
                description={check.detail}
                checked={check.done}
              />
            </Row>
          )}
        </For>
      </Column>
      <Separator />
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Publish release"
          text="Publish release"
          variant="primary"
          size="small"
          disabled={() => !allDone()}
          onClick={publish}
        />
        <UIArcButton
          label="Reset readiness"
          text="Reset"
          variant="ghost"
          size="small"
          onClick={() => {
            checks.forEach((c, i) => c.done.set(i < 2));
            status.set("Preparing v2.8 release");
          }}
        />
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
          {() => status.get()}
        </Text>
      </Row>
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        <Badge tone="neutral" size="small">Target: v2.8.0</Badge>
        <Badge tone="info" size="small">Window: Thu 14:00 UTC</Badge>
      </Row>
    </Surface>
  );
}
