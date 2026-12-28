/// <reference path="./host-launcher.d.ts" />
import {
  signal,
  Show,
  For,
  Column,
  Row,
  Text,
  Button,
  Input,
  List,
  Badge,
  Divider,
  Popover,
  widget,
} from "@mygo-tsx/core";
import { listItems, openPath } from "host:launcher";

const StatusFeed = widget("StatusFeed");

export default function App(props: any) {
  const title = String(props?.title ?? "Launcher");
  const plugin = String(props?.plugin ?? "unknown");
  const all = listItems();

  const query = signal("");
  const results = signal(all);
  const selected = signal(all.length > 0 ? all[0].key : "");
  const detailsOpen = signal(false);
  const status = signal("ready");
  const opened = signal("");
  const recent = signal<Array<{ key: string; label: string }>>([]);

  const currentItem = () => {
    const key = selected.get();
    return results.get().find((it) => it.key === key) ?? null;
  };

  const applyQuery = (raw: string) => {
    const q = raw.trim().toLowerCase();
    query.set(raw);
    const next =
      q === ""
        ? all
        : all.filter((it) =>
            (it.text + " " + it.detail + " " + it.path + " " + it.kind).toLowerCase().includes(q),
          );
    results.set(next);
    const cur = next.find((it) => it.key === selected.peek()) ?? next[0] ?? null;
    selected.set(cur ? cur.key : "");
    if (!cur) detailsOpen.set(false);
  };

  const selectKey = (value: string) => {
    if (value) selected.set(value);
  };

  const openSelected = () => {
    const it = currentItem();
    if (!it) return;
    const result = openPath(it.key, it.path);
    opened.set(result.message);
    status.set("opened #" + result.seq);
    recent.update((list) => [{ key: it.key + ":" + result.seq, label: result.message }, ...list].slice(0, 3));
  };

  return (
    <Column style={{ p: 14, gap: 8, bg: "background", w: 540, h: 640 }}>
      <Row style={{ gap: 8, align: "center" }}>
        <Badge text={plugin} />
        <Text style={{ fontSize: 18, fg: "fg" }}>{title}</Text>
        <StatusFeed streamId={props.streamId} label={() => plugin + "/" + (currentItem()?.key ?? "-")} />
      </Row>
      <Text style={{ fg: "muted" }}>
        {() => results.get().length + "/" + all.length + ' results · query "' + query.get() + '"'}
      </Text>
      <Input
        value={() => query.get()}
        onChange={(e: any) => applyQuery(String(e.value ?? ""))}
        onSubmit={() => {
          if (currentItem()) detailsOpen.set(true);
        }}
        placeholder={"Search " + plugin}
        label={"Search " + plugin}
        style={{ bg: "surface", fg: "fg", borderColor: "border", borderWidth: 1, p: 8, radius: 6 }}
      />
      <Row style={{ gap: 8, align: "center" }}>
        <Popover
          open={() => detailsOpen.get()}
          onChange={(e: any) => detailsOpen.set(Boolean(e.value))}
          anchor={"Details " + plugin}
          placement="bottom"
        >
          <Column style={{ p: 10, gap: 6, bg: "surface", w: 320 }}>
            <Show
              when={() => currentItem() !== null}
              fallback={<Text style={{ fg: "muted" }}>No result selected</Text>}
            >
              <Text style={{ fg: "fg", fontSize: 15 }}>{() => currentItem()?.text ?? ""}</Text>
              <Text style={{ fg: "muted" }}>{() => currentItem()?.detail ?? ""}</Text>
              <Text style={{ fg: "accent" }}>{() => currentItem()?.path ?? ""}</Text>
              <Button
                label={"Open result " + plugin}
                style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }}
                onClick={openSelected}
              >
                {"Open result " + plugin}
              </Button>
            </Show>
          </Column>
        </Popover>
        <Button
          label={"Open " + plugin}
          style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }}
          onClick={openSelected}
        >
          {"Open " + plugin}
        </Button>
        <Text style={{ fg: "muted" }}>{() => "status: " + status.get()}</Text>
      </Row>
      <Show
        when={() => results.get().length > 0}
        fallback={
          <Column style={{ w: 510, h: 300 }}>
            <Text style={{ fg: "muted" }}>{() => 'No matches for "' + query.get() + '"'}</Text>
          </Column>
        }
      >
        <List
          style={{ w: 510, h: 300 }}
          items={() => results.get()}
          selected={() => selected.get()}
          onChange={(e: any) => selectKey(String(e.value ?? ""))}
          onActivate={(e: any) => {
            selectKey(String(e.value ?? ""));
            detailsOpen.set(true);
          }}
        />
      </Show>
      <Text style={{ fg: "fg" }}>{() => "Selected: " + (currentItem()?.text ?? "none")}</Text>
      <Text style={{ fg: "fg" }}>{() => "Opened: " + (opened.get() || "-")}</Text>
      <Divider />
      <Text style={{ fg: "muted" }}>Recent opens</Text>
      <For each={() => recent.get()} key={(it: any) => it.key}>
        {(it: any) => <Text style={{ fg: "muted" }}>{it.label}</Text>}
      </For>
    </Column>
  );
}
