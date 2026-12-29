/// <reference path="./host-bindings.d.ts" />
import {
  signal,
  Show,
  For,
  Column,
  Row,
  Text,
  Button,
  Badge,
  Divider,
} from "@mygo-tsx/core";
import { Add, Describe, Divide, FetchGreeting, Format, SlowGreeting, Sum } from "host:calculator";
import { Clear, Counts, List, Put, Remove, SessionID } from "host:store";
import type { Operation, Result } from "host:calculator";
import type { Item } from "host:store";

const errorText = (e: unknown): string => String((e as any)?.message ?? e);

export default function App(props: any) {
  const name = String(props?.name ?? "app");

  const calc = signal(
    "Add(2,3)=" +
      Add(2, 3) +
      ", Sum=" +
      Sum([1, 2, 3.5]) +
      ", Format=" +
      Format(4.5, "usd", true) +
      ", Session=" +
      SessionID(),
  );
  const items = signal<Item[]>(List());
  const counts = signal<Record<string, number>>(Counts());
  const status = signal("ready");
  const error = signal("");
  const greeting = signal("idle");
  const greetingError = signal("");

  const describe = () => {
    try {
      const op: Operation = {
        kind: "sum",
        args: [3, 4, 5],
        options: { precision: 1, label: "demo" },
      };
      const res: Result = Describe(op);
      status.set("describe=" + res.text + ":" + res.value);
      error.set("");
    } catch (e) {
      error.set(errorText(e));
    }
  };

  const put = () => {
    try {
      const id = "item-" + name.toLowerCase();
      const saved: Item = Put(id, {
        id,
        title: name + " item",
        done: false,
        tags: ["demo", "typed"],
      });
      items.set(List());
      counts.set(Counts());
      status.set("put=" + saved.id);
      error.set("");
    } catch (e) {
      error.set(errorText(e));
    }
  };

  const remove = () => {
    try {
      const id = "item-" + name.toLowerCase();
      const existed = Remove(id);
      items.set(List());
      counts.set(Counts());
      status.set("remove=" + existed);
      error.set("");
    } catch (e) {
      error.set(errorText(e));
    }
  };

  const divide = () => {
    try {
      const value = Divide(10, 0);
      status.set("divide=" + value);
    } catch (e) {
      error.set(errorText(e));
    }
  };

  const badCall = () => {
    try {
      Add("bad" as any, 1);
      error.set("arg=not-thrown");
    } catch (e) {
      error.set("arg:" + errorText(e));
    }
  };

  const clear = () => {
    Clear();
    items.set(List());
    counts.set(Counts());
    status.set("cleared");
    error.set("");
  };

  const greet = (target: string) => {
    greeting.set("loading:" + target);
    greetingError.set("");
    FetchGreeting(target).then(
      (message: string) => {
        greeting.set(message);
      },
      (e: unknown) => {
        greeting.set("idle");
        greetingError.set(errorText(e));
      },
    );
  };

  const slowGreet = () => {
    greeting.set("slow:loading");
    greetingError.set("");
    SlowGreeting(name, 1500).then(
      (message: string) => {
        greeting.set(message);
      },
      (e: unknown) => {
        greeting.set("idle");
        greetingError.set(errorText(e));
      },
    );
  };

  return (
    <Column style={{ p: 14, gap: 8, bg: "background", w: 660, h: 880 }}>
      <Row style={{ gap: 8, align: "center" }}>
        <Badge text={name} />
        <Text style={{ fontSize: 18, fg: "fg" }}>{"Typed Bindings: " + name}</Text>
      </Row>
      <Text style={{ fg: "fg" }}>{() => "calc: " + calc.get()}</Text>
      <Text style={{ fg: "fg" }}>
        {() =>
          "items: " +
          items.get().length +
          " [" +
          items.get().map((it) => it.title).join(", ") +
          "]"
        }
      </Text>
      <Text style={{ fg: "fg" }}>
        {() => {
          const c = counts.get();
          const tags = Object.keys(c)
            .sort()
            .map((k) => k + "=" + c[k])
            .join(",");
          return "tags: " + (tags || "-");
        }}
      </Text>
      <Text style={{ fg: "muted" }}>{() => "status: " + status.get()}</Text>
      <Text style={{ fg: "danger" }}>{() => "error: " + (error.get() || "-")}</Text>
      <Row style={{ gap: 8, align: "center" }}>
        <Button
          label={"Put " + name}
          style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }}
          onClick={put}
        >
          {"Put " + name}
        </Button>
        <Button
          label={"Describe " + name}
          style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }}
          onClick={describe}
        >
          {"Describe " + name}
        </Button>
        <Button
          label={"Divide " + name}
          style={{ bg: "surface", fg: "fg", p: 8, radius: 6, hover: { bg: "surfaceHover" } }}
          onClick={divide}
        >
          {"Divide " + name}
        </Button>
        <Button
          label={"Bad " + name}
          style={{ bg: "surface", fg: "fg", p: 8, radius: 6, hover: { bg: "surfaceHover" } }}
          onClick={badCall}
        >
          {"Bad " + name}
        </Button>
      </Row>
      <Row style={{ gap: 8, align: "center" }}>
        <Button
          label={"Remove " + name}
          style={{ bg: "surface", fg: "fg", p: 8, radius: 6, hover: { bg: "surfaceHover" } }}
          onClick={remove}
        >
          {"Remove " + name}
        </Button>
        <Button
          label={"Clear " + name}
          style={{ bg: "surface", fg: "fg", p: 8, radius: 6, hover: { bg: "surfaceHover" } }}
          onClick={clear}
        >
          {"Clear " + name}
        </Button>
      </Row>
      <Divider />
      <Text style={{ fg: "fg" }}>{() => "greeting: " + greeting.get()}</Text>
      <Text style={{ fg: "danger" }}>
        {() => "greeting error: " + (greetingError.get() || "-")}
      </Text>
      <Row style={{ gap: 8, align: "center" }}>
        <Button
          label={"Greet " + name}
          style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }}
          onClick={() => greet(name)}
        >
          {"Greet " + name}
        </Button>
        <Button
          label={"Greet Error"}
          style={{ bg: "surface", fg: "fg", p: 8, radius: 6, hover: { bg: "surfaceHover" } }}
          onClick={() => greet("error")}
        >
          {"Greet Error"}
        </Button>
        <Button
          label={"Slow Greet " + name}
          style={{ bg: "surface", fg: "fg", p: 8, radius: 6, hover: { bg: "surfaceHover" } }}
          onClick={slowGreet}
        >
          {"Slow Greet " + name}
        </Button>
      </Row>
      <Divider />
      <Show
        when={() => items.get().length > 0}
        fallback={<Text style={{ fg: "muted" }}>No stored items</Text>}
      >
        <Column style={{ gap: 4 }}>
          <For each={() => items.get()} key={(it: Item) => it.id}>
            {(it: Item) => (
              <Text style={{ fg: "fg" }}>
                {"item: " + it.id + " - " + it.title + " [" + it.tags.join(",") + "]"}
              </Text>
            )}
          </For>
        </Column>
      </Show>
    </Column>
  );
}
