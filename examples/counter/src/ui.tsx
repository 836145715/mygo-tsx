import {
  signal,
  Show,
  Box,
  Column,
  Row,
  Text,
  Button,
  Input,
  ScrollView,
} from "@mygo-tsx/core";

export default function App() {
  const count = signal(0);
  const name = signal("");

  return (
    <Column style={{ p: 16, gap: 12, bg: "background" }}>
      <Text style={{ fontSize: 20, fg: "fg" }}>mygo-tsx Counter</Text>
      <Row style={{ gap: 8 }}>
        <Button
          style={{ bg: "accent", fg: "accentText", p: 8, radius: 6, hover: { bg: "accentHover" }, pressed: { bg: "accentPressed" } }}
          onClick={() => count.update((n) => n + 1)}
        >
          Increment
        </Button>
        <Button
          style={{ bg: "surface", fg: "fg", p: 8, radius: 6, hover: { bg: "surfaceHover" } }}
          onClick={() => count.set(0)}
        >
          Reset
        </Button>
      </Row>
      <Text style={{ fg: "fg" }}>Count: {() => count.get()}</Text>
      <Show
        when={() => count.get() > 0}
        fallback={<Text style={{ fg: "muted" }}>还没有点击</Text>}
      >
        <Text style={{ fg: "accent" }}>
          条件显示: 计数大于 0（{() => count.get()}）
        </Text>
      </Show>
      <Input
        value={() => name.get()}
        onChange={(e) => name.set(e.value || "")}
        placeholder="输入名字"
        style={{ bg: "surface", fg: "fg", borderColor: "border", borderWidth: 1, p: 8, radius: 6 }}
      />
      <Text style={{ fg: "fg" }}>Hello, {() => name.get() || "world"}</Text>
    </Column>
  );
}
