import { Box, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcCheckbox } from "../uiarc/checkbox";
import type { HeadlessControlState } from "../shared/types";
import {
  type CompositionBaseProps,
  SectionHeader,
  Surface,
  useCompositionView,
} from "./shared";

export interface NotificationMatrixBlockProps extends CompositionBaseProps {}

const EVENTS = [
  { id: "mentions", label: "Mentions & replies", hint: "Someone @mentions you" },
  { id: "assignments", label: "Assignments", hint: "A task or review is assigned to you" },
  { id: "deploys", label: "Deploy failures", hint: "A production deployment fails" },
  { id: "digest", label: "Weekly digest", hint: "A Monday summary of workspace activity" },
];
const CHANNELS = ["Email", "Push", "Slack"];

const DEFAULTS: Record<string, boolean[]> = {
  mentions: [true, true, true],
  assignments: [true, true, false],
  deploys: [true, true, true],
  digest: [true, false, false],
};

export function NotificationMatrixBlock(props: NotificationMatrixBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const cells: Record<string, Signal<boolean>> = {};
  for (const ev of EVENTS) {
    for (let c = 0; c < CHANNELS.length; c++) {
      cells[ev.id + ":" + CHANNELS[c]] = signal(Boolean(DEFAULTS[ev.id][c]));
    }
  }
  const enabledCount = () => {
    let n = 0;
    for (const ev of EVENTS) {
      for (const ch of CHANNELS) {
        if (cells[ev.id + ":" + ch].get()) n++;
      }
    }
    return n;
  };
  const reset = () => {
    for (const ev of EVENTS) {
      for (let c = 0; c < CHANNELS.length; c++) {
        cells[ev.id + ":" + CHANNELS[c]].set(Boolean(DEFAULTS[ev.id][c]));
      }
    }
  };

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Notification matrix"
        subtitle="Per-event delivery channels for workspace members"
        trailing={<Badge tone="info" size="small">{() => `${enabledCount()} channels on`}</Badge>}
      />
      <Column
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 4,
          p: 10,
          radius: 12,
          borderWidth: 1,
          borderColor: t().borderSubtle,
          bg: t().surfaceMuted,
        })}
      >
        <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: false }}>
          <Text style={() => ({ grow: 1, minW: 0, fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
            EVENT
          </Text>
          {CHANNELS.map((ch) => (
            <Text
              key={ch}
              style={() => ({
                w: compact() ? 44 : 56,
                shrink: 0,
                fg: t().textMuted,
                fontSize: 11,
                fontWeight: 500,
                noWrap: true,
              })}
            >
              {() => (compact() ? ch.slice(0, 4) : ch)}
            </Text>
          ))}
        </Row>
        <For each={() => EVENTS} key={(ev: { id: string; label: string; hint: string }) => ev.id}>
          {(ev: { id: string; label: string; hint: string }) => (
            <Column style={{ w: "fill", minW: 0, gap: 4 }}>
              <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: false }}>
                <Column style={{ grow: 1, minW: 0, gap: 1 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
                    {ev.label}
                  </Text>
                  <Show when={() => !compact()}>
                    <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: false })}>
                      {ev.hint}
                    </Text>
                  </Show>
                </Column>
                {CHANNELS.map((ch) => {
                  const sig = cells[ev.id + ":" + ch];
                  return (
                    <Row key={ch} style={() => ({ w: compact() ? 44 : 56, shrink: 0, justify: "center" })}>
                      <UIArcCheckbox
                        label={`${ev.label} via ${ch}`}
                        checked={sig}
                        style={{ w: "fit", p: 4, gap: 0 }}
                      >
                        {(state: HeadlessControlState) => (
                          <Box
                            style={() => ({
                              w: 18,
                              h: 18,
                              radius: 5,
                              borderWidth: 1,
                              borderColor: state.checked() ? t().accent : t().textMuted,
                              bg: state.checked() ? t().accent : t().surface,
                              align: "center",
                              justify: "center",
                              animate: { colors: true },
                            })}
                          >
                            <Show when={() => state.checked()}>
                              <Text style={() => ({ fg: t().accentForeground, fontSize: 11, fontWeight: 700, noWrap: true })}>
                                ✓
                              </Text>
                            </Show>
                          </Box>
                        )}
                      </UIArcCheckbox>
                    </Row>
                  );
                })}
              </Row>
              <Separator />
            </Column>
          )}
        </For>
      </Column>
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        <UIArcButton label="Reset notifications" text="Reset defaults" variant="ghost" size="small" onClick={reset} />
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
          Changes apply to future events only; critical deploy failures always email workspace admins.
        </Text>
      </Row>
    </Surface>
  );
}
