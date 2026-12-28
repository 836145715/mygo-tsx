import { signal, widget, Column, Row, Text, Button, Sidebar, Tabs, List, Dialog } from "@mygo-tsx/core";

const StatusBadge = widget("StatusBadge");

export default function App() {
  const page = signal("inbox");
  const tab = signal(0);
  const selected = signal("a");
  const dialogOpen = signal(false);
  return (
    <Row style={{ w: 820, h: 520, gap: 0, bg: "background" }}>
      <Sidebar
        style={{ w: 180, h: 520, p: 8 }}
        selected={() => page.get()}
        onChange={(e: any) => page.set(String(e.value ?? ""))}
        items={[
          { id: "inbox", label: "Inbox", badge: "3" },
          { id: "settings", label: "Settings" },
        ]}
      />
      <Column style={{ p: 12, gap: 10, grow: 1 }}>
        <Row style={{ gap: 8 }}>
          <Text style={{ fontSize: 18, fg: "fg" }}>Workbench</Text>
          <StatusBadge text={() => "user:" + page.get()} />
          <Button
            style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }}
            onClick={() => dialogOpen.set(true)}
          >
            Open dialog
          </Button>
        </Row>
        <Text style={{ fg: "muted" }}>{() => "Page: " + page.get()}</Text>
        <Tabs
          labels={["Overview", "Activity"]}
          selected={() => tab.get()}
          onChange={(e: any) => tab.set(Number(e.value ?? 0))}
        >
          <Column style={{ gap: 4 }}><Text>Panel A</Text></Column>
          <Column style={{ gap: 4 }}><Text>Panel B</Text></Column>
        </Tabs>
        <List
          style={{ w: 420, h: 170 }}
          items={[
            { key: "a", text: "Alpha", detail: "first item" },
            { key: "b", text: "Beta", detail: "second item" },
          ]}
          selected={() => selected.get()}
          onChange={(e: any) => selected.set(String(e.value ?? ""))}
        />
        <Text>{() => "Selected: " + selected.get()}</Text>
        <Dialog
          open={() => dialogOpen.get()}
          onChange={(e: any) => dialogOpen.set(Boolean(e.value))}
          label="Workbench dialog"
        >
          <Column style={{ p: 12, gap: 8 }}>
            <Text style={{ fontSize: 16, fg: "fg" }}>Dialog content</Text>
            <Button style={{ bg: "surface", fg: "fg", p: 8, radius: 6 }} onClick={() => dialogOpen.set(false)}>
              Close dialog
            </Button>
          </Column>
        </Dialog>
      </Column>
    </Row>
  );
}
