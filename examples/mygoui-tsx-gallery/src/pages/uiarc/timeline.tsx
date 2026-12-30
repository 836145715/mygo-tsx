import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcTimeline } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Show a chronological sequence of events with tone markers and rails.",
  code: [
    'import { UIArcTimeline } from "mygoui-tsx";',
    "",
    'const items = [{ title: "Deployed", time: "09:42", tone: "success", description: "Build 482 is live." }];',
    "",
    "<UIArcTimeline items={items} label=\"Release activity\" />",
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<TimelineItem[]>", defaultValue: "[]", description: "Ordered entries with title, time, description, tone and icon." },
    { name: "label", type: "Reactive<string>", defaultValue: "Timeline", description: "Accessible list name." },
  ],
  keyboard: [{ keys: "Tab", description: "Timeline entries are static list items." }],
  accessibility: "Renders role=list/listitem so assistive technology announces the sequence.",
  related: ["Log viewer", "Chat thread", "Notification center"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const items = signal<Array<{ id: string; title: string; time?: string; tone?: any; icon?: any; description?: string }>>([
    { id: "1", title: "Pull request opened", time: "09:12", tone: "info", description: "Add feedback and display components." },
    { id: "2", title: "Checks passed", time: "09:28", tone: "success", icon: "Check", description: "Typecheck and Go tests succeeded." },
  ]);
  return (
    <Column style={{ w: "fill", maxW: 440, gap: 12, align: "start" }}>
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
                { id, title: "Deployment started", time: "09:42", tone: "warning", description: "Rolling out to production." },
              ])
            );
          }}
        />
        <Text style={stateStyle}>{() => "events: " + items.get().length}</Text>
      </Row>
    </Column>
  );
});
