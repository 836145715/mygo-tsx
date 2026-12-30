import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcButton } from "../uiarc/button";
import { UIArcInput } from "../uiarc/input";
import { UIArcSelect } from "../uiarc/select";
import {
  type CompositionBaseProps,
  Inset,
  SectionHeader,
  SelectableRow,
  useCompositionView,
} from "../blocks/shared";
import { ScreenFrame } from "./shared";

export interface AiWorkbenchScreenProps extends CompositionBaseProps {}

interface ThreadMeta {
  id: string;
  title: string;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
}

const MODELS = ["Fast", "Balanced", "Reasoning"];

export function AiWorkbenchScreen(props: AiWorkbenchScreenProps = {}) {
  const { t, compact } = useCompositionView();
  const threads = signal<ThreadMeta[]>([
    { id: "c1", title: "Release planning" },
    { id: "c2", title: "SQL troubleshooting" },
  ]);
  const selectedId = signal("c1");
  const model = signal("Balanced");
  const prompt = signal("");
  const status = signal("Ready");
  const conversations: Record<string, Signal<Message[]>> = {
    c1: signal<Message[]>([
      { id: "m1", role: "assistant", text: "Let's draft the v2.8 release plan. Which milestones are still open?" },
      { id: "m2", role: "user", text: "Dashboard rebuild and beta rollout." },
    ]),
    c2: signal<Message[]>([
      { id: "m3", role: "assistant", text: "Share the query and I can suggest an index." },
    ]),
  };
  const counter = signal(3);
  const currentMessages = () => {
    const id = selectedId.get();
    return conversations[id] ? conversations[id].get() : [];
  };
  const reply = (text: string) => {
    const lower = text.toLowerCase();
    if (lower.includes("sql") || lower.includes("index")) {
      return "Try a composite index on (workspace_id, created_at) and filter by the selected range first.";
    }
    if (lower.includes("release") || lower.includes("milestone")) {
      return "I would keep Dashboard rebuild in review and move Beta rollout to next sprint so QA has a buffer.";
    }
    return "Noted. I will fold that into the current thread and keep the next step small.";
  };
  const send = () => {
    const text = prompt.get().trim();
    if (!text) {
      status.set("Write a message before running");
      return;
    }
    const id = selectedId.get();
    if (!conversations[id]) conversations[id] = signal<Message[]>([]);
    const n = counter.get();
    counter.set(n + 2);
    conversations[id].update((list) => [
      ...list,
      { id: "m" + n, role: "user", text },
      { id: "m" + (n + 1), role: "assistant", text: reply(text) },
    ]);
    prompt.set("");
    status.set(`Replied with ${model.get()} model`);
  };
  const newChat = () => {
    const n = threads.get().length + 1;
    const id = "c" + n;
    threads.update((list) => [...list, { id, title: "New conversation" }]);
    conversations[id] = signal<Message[]>([
      { id: "m" + counter.get(), role: "assistant", text: "New workbench thread ready. What should we explore?" },
    ]);
    counter.set(counter.get() + 1);
    selectedId.set(id);
    status.set("Started a new conversation");
  };

  return (
    <ScreenFrame
      label={props.label}
      style={props.style}
      title="AI Workbench"
      subtitle="Multi-thread assistant workspace"
      badge="Local preview"
      trailing={<Badge tone="info" size="small">{() => `${threads.get().length} threads`}</Badge>}
    >
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 10,
          align: "start",
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <Column style={() => ({ w: compact() ? "fill" : 190, minW: 0, gap: 6 })}>
          <UIArcButton label="New workbench chat" text="New chat" variant="secondary" size="small" onClick={newChat} />
          <For each={() => threads.get()} key={(thread: ThreadMeta) => thread.id}>
            {(thread: ThreadMeta) => (
              <SelectableRow
                label={`workbench-${thread.title}`}
                active={() => selectedId.get() === thread.id}
                onClick={() => {
                  selectedId.set(thread.id);
                  status.set(`Opened ${thread.title}`);
                }}
                padding={8}
              >
                <Text style={{ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true }}>
                  {thread.title}
                </Text>
              </SelectableRow>
            )}
          </For>
        </Column>
        <Column style={{ grow: 1, minW: 0, gap: 8 }}>
          <Row
            style={() => ({
              w: "fill",
              minW: 0,
              gap: 8,
              align: "end",
              direction: compact() ? "vertical" : "horizontal",
            })}
          >
            <Column style={() => ({ w: compact() ? "fill" : 160, minW: 0, gap: 4 })}>
              <Text style={{ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true }}>
                MODEL
              </Text>
              <UIArcSelect
                label="Workbench model"
                options={MODELS}
                value={model}
                style={{ w: "fill", maxW: "fill" }}
              />
            </Column>
            <Text style={{ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 }}>
              {() => status.get()}
            </Text>
          </Row>
          <Column
            style={() => ({
              w: "fill",
              minW: 0,
              maxH: compact() ? 220 : 260,
              gap: 8,
              p: 10,
              radius: 12,
              borderWidth: 1,
              borderColor: t().borderSubtle,
              bg: t().surfaceMuted,
              overflow: "clip",
            })}
          >
            <For each={() => currentMessages()} key={(msg: Message) => msg.id}>
              {(msg: Message) => (
                <Row
                  style={() => ({
                    w: "fill",
                    minW: 0,
                    justify: msg.role === "user" ? "end" : "start",
                  })}
                >
                  <Column
                    style={() => ({
                      maxW: compact() ? "fill" : 430,
                      w: "fit",
                      minW: 0,
                      p: 8,
                      gap: 2,
                      radius: 10,
                      borderWidth: 1,
                      borderColor: msg.role === "user" ? t().accentBorder : t().border,
                      bg: msg.role === "user" ? t().accentSubtle : t().surface,
                    })}
                  >
                    <Text style={{ fg: t().textMuted, fontSize: 10, fontWeight: 500, noWrap: true }}>
                      {msg.role === "user" ? "You" : "Assistant"}
                    </Text>
                    <Text style={{ fg: t().foreground, fontSize: 12, lineHeight: 1.45, noWrap: false }}>
                      {msg.text}
                    </Text>
                  </Column>
                </Row>
              )}
            </For>
          </Column>
          <Row
            style={() => ({
              w: "fill",
              minW: 0,
              gap: 8,
              align: "center",
              direction: compact() ? "vertical" : "horizontal",
            })}
          >
            <UIArcInput
              label="Workbench message"
              placeholder="Message the assistant…"
              value={prompt}
              style={{ w: "fill", minW: 0, grow: 1 }}
            />
            <UIArcButton label="Send workbench message" text="Run" variant="primary" size="small" onClick={send} />
          </Row>
          <Inset style={() => ({ gap: 4, p: 8 })}>
            <SectionHeader title="Thread context" subtitle="2 reference files attached" />
          </Inset>
        </Column>
      </Row>
    </ScreenFrame>
  );
}
