import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcBadge, UIArcButton, UIArcTimeline } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Vertical activity timeline with 1px connectors, semantic icon/dot nodes, tabular monospace timestamps, and custom slots.",
  code: [
    'import { UIArcBadge, UIArcTimeline } from "mygoui-tsx";',
    "",
    'const items = [',
    '  { actor: "Production", title: "rollout reached 100% of edge regions", time: "14:30", tone: "success", icon: "Check" },',
    '  { actor: "Elena", title: "promoted canary build #419", time: "14:18", tone: "info", icon: "Rocket" },',
    "];",
    "",
    '<UIArcTimeline items={items} label="Release activity" />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<TimelineItem[]>", defaultValue: "[]", description: "Events with actor, title, description, time, tone, icon and optional content slot." },
    { name: "label", type: "Reactive<string>", defaultValue: "Timeline", description: "Accessible list name." },
  ],
  keyboard: [{ keys: "Tab", description: "Timeline entries are static list items." }],
  accessibility: "Renders role=list/listitem so assistive technology announces the sequence.",
  related: ["Log viewer", "Chat thread", "Notification center"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const items = signal<Array<{ id: string; actor?: string; title: string; time?: string; tone?: any; icon?: any; description?: string; content?: unknown }>>([
    {
      id: "1",
      actor: "Production",
      title: "rollout reached 100% of edge regions",
      description: "Zero 5xx regressions detected across 120k requests.",
      time: "14:30",
      tone: "success",
      icon: "Check",
      content: <UIArcBadge text="v0.5.0-rc2" tone="success" pill size="small" />,
    },
    {
      id: "2",
      actor: "Elena",
      title: "promoted canary build #419",
      description: "Verified Oklab contrast and ReduceMotion transitions.",
      time: "14:18",
      tone: "info",
      icon: "Rocket",
    },
    {
      id: "3",
      actor: "Security scan",
      title: "flagged outdated transitive checksum",
      time: "13:52",
      tone: "warning",
    },
    {
      id: "4",
      actor: "Build agent",
      title: "signing macOS universal binary...",
      time: "Now",
      tone: "neutral",
    },
  ]);
  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcTimeline items={items} label="Release activity" />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Add event"
          text="Add event"
          variant="secondary"
          size="small"
          onClick={() => {
            const id = String(items.get().length + 1);
            items.set(
              items.get().concat([
                {
                  id,
                  actor: "Deploy",
                  title: "deployment started",
                  time: "Now",
                  tone: "warning",
                  description: "Rolling out to production.",
                },
              ])
            );
          }}
        />
        <Text style={stateStyle}>{() => "events: " + items.get().length}</Text>
      </Row>
    </Column>
  );
});
