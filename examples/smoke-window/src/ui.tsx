import {
  signal,
  Show,
  For,
  Column,
  Row,
  Text,
  Button,
  Input,
  Checkbox,
  ScrollView,
  Popover,
  Dialog,
  Menu,
  Shortcut,
} from "@mygo-tsx/core";

const scrollRows: string[] = [];
for (let i = 0; i < 20; i++) {
  scrollRows.push("scroll-" + String(i).padStart(2, "0"));
}

export default function App() {
  const count = signal(0);
  const name = signal("");
  const submitted = signal("");
  const showPanel = signal(true);
  const items = signal<string[]>(["item-0"]);
  const nextItem = signal(1);
  const flag = signal(false);
  const shortcutCount = signal(0);
  const dialogOpen = signal(false);
  const popoverOpen = signal(false);
  const menuOpen = signal(false);
  const menuChoice = signal("none");

  return (
    <Row style={{ p: 16, gap: 16, bg: "background", align: "start" }}>
      <Column style={{ gap: 10, w: 470 }}>
        <Text style={{ fontSize: 20, fg: "fg" }}>mygo-tsx Real Window Smoke</Text>

        <Row style={{ gap: 8 }}>
          <Button
            style={{ bg: "accent", fg: "accentText", p: 8, radius: 6, hover: { bg: "accentHover" }, pressed: { bg: "accentPressed" } }}
            onClick={() => count.update((n) => n + 1)}
          >
            Increment
          </Button>
          <Button style={{ bg: "surface", fg: "fg", p: 8, radius: 6 }} onClick={() => count.set(0)}>
            Reset
          </Button>
          <Button
            style={{ bg: "surface", fg: "fg", p: 8, radius: 6 }}
            onClick={() => {
              const id = nextItem.get();
              nextItem.set(id + 1);
              items.update((list) => list.concat(["item-" + id]));
            }}
          >
            Add item
          </Button>
        </Row>

        <Row style={{ gap: 8 }}>
          <Button
            style={{ bg: "surface", fg: "fg", p: 8, radius: 6 }}
            onClick={() => items.update((list) => list.slice(0, Math.max(0, list.length - 1)))}
          >
            Remove item
          </Button>
          <Button style={{ bg: "surface", fg: "fg", p: 8, radius: 6 }} onClick={() => showPanel.set(!showPanel.get())}>
            Toggle panel
          </Button>
          <Button
            style={{ bg: "surface", fg: "fg", p: 8, radius: 6 }}
            onClick={() => {
              dialogOpen.set(true);
            }}
          >
            Open dialog
          </Button>
        </Row>

        <Text style={{ fg: "fg" }}>Count: {() => count.get()}</Text>
        <Show when={() => count.get() > 0} fallback={<Text style={{ fg: "muted" }}>还没有点击</Text>}>
          <Text style={{ fg: "accent" }}>
            条件显示: 计数大于 0（{() => count.get()}）
          </Text>
        </Show>

        <Show when={() => showPanel.get()} fallback={<Text style={{ fg: "muted" }}>面板已隐藏</Text>}>
          <Column style={{ gap: 4 }}>
            <Text style={{ fg: "fg" }}>Rows: {() => items.get().length}</Text>
            <Row style={{ gap: 10 }}>
              {For({
                each: () => items.get(),
                key: (item: string) => item,
                children: (item: string) => <Text style={{ fg: "accent" }}>{item}</Text>,
              })}
            </Row>
          </Column>
        </Show>

        <Row style={{ gap: 10 }}>
          <Input
            label="Name input"
            value={() => name.get()}
            onChange={(e: any) => name.set(String(e.value ?? ""))}
            onSubmit={(e: any) => submitted.set(String(e.value ?? name.get()))}
            placeholder="输入名字"
            style={{ bg: "surface", fg: "fg", borderColor: "border", borderWidth: 1, p: 8, radius: 6, w: 260 }}
          />
          <Checkbox
            label="Enable flag"
            checked={() => flag.get()}
            onChange={(e: any) => flag.set(Boolean(e.value))}
          />
        </Row>
        <Text style={{ fg: "fg" }}>Hello, {() => name.get() || "world"}</Text>
        <Text style={{ fg: "fg" }}>Submitted: {() => submitted.get() || "-"}</Text>
        <Text style={{ fg: "fg" }}>Flag: {() => (flag.get() ? "on" : "off")}</Text>
        <Text style={{ fg: "fg" }}>Shortcut: {() => shortcutCount.get()}</Text>
        <Shortcut hotkey="ctrl+shift+k" onTrigger={() => shortcutCount.update((n) => n + 1)} />

        <Row style={{ gap: 12 }}>
          <Popover
            open={() => popoverOpen.get()}
            onChange={(e: any) => popoverOpen.set(Boolean(e.value))}
            anchor="Open popover"
            placement="bottom"
          >
            <Column style={{ p: 10, gap: 4, bg: "surface" }}>
              <Text style={{ fg: "fg" }}>Popover content</Text>
              <Button style={{ bg: "surface", fg: "fg", p: 4, radius: 4 }} onClick={() => popoverOpen.set(false)}>
                Close popover
              </Button>
            </Column>
          </Popover>
          <Menu
            label="File menu"
            items={[
              { label: "Menu Alpha", value: "a" },
              { label: "Menu Beta", value: "b" },
            ]}
            open={() => menuOpen.get()}
            onChange={(e: any) => menuOpen.set(Boolean(e.value))}
            onSelect={(e: any) => menuChoice.set(String(e.value ?? ""))}
          />
          <Text style={{ fg: "fg" }}>Menu: {() => menuChoice.get()}</Text>
        </Row>

        <Button
          style={{ bg: "danger", fg: "accentText", p: 8, radius: 6 }}
          onClick={() => {
            throw new Error("real-window smoke boom");
          }}
        >
          Throw error
        </Button>

        <Dialog
          open={() => dialogOpen.get()}
          onChange={(e: any) => dialogOpen.set(Boolean(e.value))}
          label="Smoke dialog"
        >
          <Column style={{ p: 16, gap: 8, bg: "surface" }}>
            <Text style={{ fontSize: 16, fg: "fg" }}>Dialog content</Text>
            <Button style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }} onClick={() => dialogOpen.set(false)}>
              Close dialog
            </Button>
          </Column>
        </Dialog>
      </Column>

      <Column style={{ gap: 6, w: 330 }}>
        <Text style={{ fontSize: 16, fg: "fg" }}>Scroll list (20)</Text>
        <ScrollView style={{ w: 330, h: 150, p: 6, borderWidth: 1, borderColor: "border", radius: 4 }}>
          <Column style={{ gap: 2 }}>
            {For({
              each: scrollRows,
              key: (row: string) => row,
              children: (row: string) => <Text style={{ fg: "fg" }}>{row}</Text>,
            })}
          </Column>
        </ScrollView>
        <Text style={{ fg: "fg" }}>End of scroll</Text>
      </Column>
    </Row>
  );
}
