import { signal, widget, Show, Column, Row, Text, Button } from "@mygo-tsx/core";

const StreamProbe = widget("StreamProbe");
const Terminal = widget("Terminal");

export default function App(props: any) {
  const label = signal("probe");
  return (
    <Column style={{ p: 12, gap: 8, bg: "background" }}>
      <Text style={{ fontSize: 18, fg: "fg" }}>custom-widget + stream data plane</Text>
      <Row style={{ gap: 8 }}>
        <Button
          style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }}
          onClick={() => label.set(label.peek() === "probe" ? "renamed" : "probe")}
        >
          Toggle label
        </Button>
        <Text>Stream:</Text>
        <StreamProbe streamId={props.streamId} label={() => label.get()} />
      </Row>
      <Show when={!!props.hasTerminal} fallback={<Text style={{ fg: "muted" }}>terminal disabled in this mount</Text>}>
        <Terminal streamId={props.streamId} style={{ h: 260, w: 680 }} />
      </Show>
    </Column>
  );
}
