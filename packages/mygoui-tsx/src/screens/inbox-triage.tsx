import { Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcInput } from "../uiarc/input";
import {
  type CompositionBaseProps,
  DynamicBadge,
  Inset,
  SectionHeader,
  SelectableRow,
  useCompositionView,
} from "../blocks/shared";
import { ScreenFrame } from "./shared";

export interface InboxTriageScreenProps extends CompositionBaseProps {}

interface Thread {
  id: string;
  sender: string;
  email: string;
  subject: string;
  time: string;
  unread: boolean;
  priority: "High" | "Normal";
  body: string;
}

const INITIAL_THREADS: Thread[] = [
  {
    id: "t1",
    sender: "Northwind Ops",
    email: "ops@northwind.test",
    subject: "Upgrade window for Friday",
    time: "09:42",
    unread: true,
    priority: "High",
    body: "We would like to confirm the Friday upgrade window and expected downtime for the warehouse team.",
  },
  {
    id: "t2",
    sender: "Jonas Weber",
    email: "jonas@acme.test",
    subject: "Review feedback on PR #482",
    time: "08:15",
    unread: true,
    priority: "Normal",
    body: "The persisted sidebar state looks good. Could we add a fallback test for private windows?",
  },
  {
    id: "t3",
    sender: "Billing Bot",
    email: "billing@acme.test",
    subject: "Invoice INV-2048 paid",
    time: "Yesterday",
    unread: false,
    priority: "Normal",
    body: "Payment for invoice INV-2048 has been received. A receipt is attached to the billing record.",
  },
];

export function InboxTriageScreen(props: InboxTriageScreenProps = {}) {
  const { t, compact } = useCompositionView();
  const threads = signal<Thread[]>(INITIAL_THREADS);
  const selectedId = signal("t1");
  const reply = signal("");
  const status = signal("Select a thread to triage");
  const replies: Record<string, Signal<string[]>> = {};
  for (const thread of INITIAL_THREADS) replies[thread.id] = signal<string[]>([]);
  const current = () => threads.get().find((thread) => thread.id === selectedId.get()) || threads.get()[0];
  const currentReplies = () => {
    const id = selectedId.get();
    return replies[id] ? replies[id].get() : [];
  };
  const openThread = (thread: Thread) => {
    selectedId.set(thread.id);
    if (thread.unread) {
      threads.update((list) =>
        list.map((item) => (item.id === thread.id ? { ...item, unread: false } : item))
      );
    }
    status.set(`Opened “${thread.subject}”`);
  };
  const sendReply = () => {
    const text = reply.get().trim();
    if (!text) {
      status.set("Write a reply before sending");
      return;
    }
    const id = selectedId.get();
    if (!replies[id]) replies[id] = signal<string[]>([]);
    replies[id].update((list) => [...list, text]);
    reply.set("");
    status.set("Reply sent");
  };
  const unreadCount = () => threads.get().filter((thread) => thread.unread).length;

  return (
    <ScreenFrame
      label={props.label}
      style={props.style}
      title="Inbox triage"
      subtitle="Support conversations needing a response"
      trailing={<DynamicBadge tone={() => (unreadCount() > 0 ? "warning" : "success")} size="small">{() => `${unreadCount()} unread`}</DynamicBadge>}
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
        <Column style={() => ({ w: compact() ? "fill" : 230, minW: 0, gap: 6 })}>
          <For each={() => threads.get()} key={(thread: Thread) => thread.id + ":" + (thread.unread ? "u" : "r")}>
            {(thread: Thread) => (
              <SelectableRow
                label={`thread-${thread.sender}`}
                active={() => selectedId.get() === thread.id}
                onClick={() => openThread(thread)}
                padding={8}
              >
                <Row style={{ w: "fill", minW: 0, gap: 6, align: "center", justify: "spaceBetween" }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: thread.unread ? 600 : 500, noWrap: true, grow: 1, minW: 0 })}>
                    {thread.sender}
                  </Text>
                  <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: true, shrink: 0 })}>
                    {thread.time}
                  </Text>
                </Row>
                <Text style={() => ({ fg: thread.unread ? t().foreground : t().textSecondary, fontSize: 12, fontWeight: thread.unread ? 500 : 400, noWrap: true })}>
                  {thread.subject}
                </Text>
                <Row style={{ gap: 5, align: "center", wrap: true }}>
                  {thread.unread ? <Badge tone="warning" size="small" dot>Unread</Badge> : null}
                  <Badge tone={thread.priority === "High" ? "danger" : "neutral"} size="small">
                    {thread.priority}
                  </Badge>
                </Row>
              </SelectableRow>
            )}
          </For>
        </Column>
        <Column style={{ grow: 1, minW: 0, gap: 10 }}>
          <Inset style={() => ({ gap: 8 })}>
            <SectionHeader
              title={() => current()?.subject || "Thread"}
              subtitle={() => `${current()?.sender || ""} · ${current()?.email || ""}`}
              trailing={<DynamicBadge tone={() => (current()?.priority === "High" ? "danger" : "neutral")} size="small">{() => current()?.priority || "Normal"}</DynamicBadge>}
            />
            <Text style={() => ({ fg: t().textSecondary, fontSize: 12, lineHeight: 1.5, noWrap: false })}>
              {() => current()?.body || ""}
            </Text>
            <Show when={() => currentReplies().length > 0}>
              <Separator />
              <Column style={{ w: "fill", minW: 0, gap: 6 }}>
                <Text style={{ fg: t().textMuted, fontSize: 10, fontWeight: 500, noWrap: true }}>
                  REPLIES
                </Text>
                <For
                  each={() => currentReplies()}
                  key={(text: string, i: number) => i + ":" + text}
                >
                  {(text: string) => (
                    <Column
                      style={() => ({
                        w: "fill",
                        minW: 0,
                        p: 8,
                        gap: 2,
                        radius: 9,
                        borderWidth: 1,
                        borderColor: t().accentBorder,
                        bg: t().accentSubtle,
                      })}
                    >
                      <Text style={{ fg: t().textMuted, fontSize: 10, noWrap: true }}>You</Text>
                      <Text style={{ fg: t().foreground, fontSize: 12, lineHeight: 1.4, noWrap: false }}>
                        {text}
                      </Text>
                    </Column>
                  )}
                </For>
              </Column>
            </Show>
          </Inset>
          <Column style={() => ({ w: "fill", minW: 0, gap: 5 })}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
              Reply message
            </Text>
            <UIArcInput
              label="Reply to thread"
              placeholder="Write a reply…"
              value={reply}
              style={{ w: "fill", minW: 0 }}
            />
          </Column>
          <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
            <UIArcButton label="Send reply" text="Send reply" variant="primary" size="small" onClick={sendReply} />
            <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
              {() => status.get()}
            </Text>
          </Row>
        </Column>
      </Row>
    </ScreenFrame>
  );
}
