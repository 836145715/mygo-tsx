import {
  signal,
  defineDevState,
  Column,
  Row,
  Text,
  Button,
} from "@mygo-tsx/core";

export default function App(props: any) {
  const count = signal(0);
  const note = signal(String(props.note || "none"));

  // Explicit, coarse-grained dev state: only these declared values survive a
  // development Reload when the host enables Instance.EnableDevState. This is
  // not module-level HMR or automatic preservation of every signal.
  defineDevState({
    snapshot: () => ({ count: count.get(), note: note.get() }),
    restore: (state: any) => {
      if (state && typeof state === "object") {
        count.set(Number(state.count) || 0);
        note.set(String(state.note || "none"));
      }
    },
  });

  return (
    <Column style={{ p: 16, gap: 12, bg: "background" }}>
      <Text style={{ fontSize: 20, fg: "fg" }}>mygo-tsx Dev State</Text>
      <Row style={{ gap: 8 }}>
        <Button
          style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }}
          onClick={() => count.update((n) => n + 1)}
        >
          Increment
        </Button>
        <Button
          style={{ bg: "surface", fg: "fg", p: 8, radius: 6 }}
          onClick={() => count.set(0)}
        >
          Reset
        </Button>
      </Row>
      <Text style={{ fg: "fg" }}>Count: {() => count.get()}</Text>
      <Text style={{ fg: "muted" }}>Note: {() => note.get()}</Text>
    </Column>
  );
}
