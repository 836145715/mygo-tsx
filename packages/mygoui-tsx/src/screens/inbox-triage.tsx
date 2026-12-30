import { Box, ButtonBase, Column, For, Row, ScrollView, Show, Text, signal } from "@mygo-tsx/core";
import { UIArcButton } from "../uiarc/button";
import { Input } from "@mygo-tsx/core";
import {
  EmptyState,
  KeyValue,
  PillOption,
  PropertyList,
  ScreenAvatar,
  ScreenCard,
  ScreenShell,
  SegmentedControl,
  Separator,
  SidebarItem,
  SplitLayout,
  TitleButton,
  useScreenKit,
  useScreenToasts,
  type CompositionBaseProps,
} from "./shared";

export interface InboxTriageScreenProps extends CompositionBaseProps {}

interface InboxMessage {
  id: string;
  author: string;
  role: "user" | "assistant";
  timestamp: string;
  text: string;
}

interface InboxThread {
  id: string;
  sender: string;
  company: string;
  plan: string;
  mrr: string;
  subject: string;
  channel: string;
  time: string;
  unread: boolean;
  starred: boolean;
  archived: boolean;
  messages: InboxMessage[];
}

/** Source inbox triage: Triage three-pane workspace (screens_commerce_inbox.go). */
export function InboxTriageScreen(props: InboxTriageScreenProps = {}) {
  const { t } = useScreenKit();
  const toasts = useScreenToasts();
  const queueNav = signal("All open");
  const channelFilter = signal("All");
  const collapsed = signal(false);
  const activeID = signal("inb-1");
  const replyMode = signal(0);
  const threads = signal<InboxThread[]>([
    {
      id: "inb-1", sender: "Clara Lindqvist", company: "Nordic Freight", plan: "Enterprise", mrr: "$2,400/mo",
      subject: "SSO metadata XML rotation failing on eu-west", channel: "Email", time: "4m", unread: true, starred: true, archived: false,
      messages: [
        { id: "im-1", author: "Clara Lindqvist", role: "user", timestamp: "10:12", text: "We uploaded our new Okta IdP certificate, but eu-west nodes still return 401 invalid_signature." },
        { id: "im-2", author: "Maya Lin", role: "assistant", timestamp: "10:15", text: "Checking eu-west SAML cache TTL — looks like edge workers hold metadata for 15 minutes unless flushed." },
      ],
    },
    {
      id: "inb-2", sender: "Devon Brooks", company: "Kestrel Labs", plan: "Growth", mrr: "$490/mo",
      subject: "Seat overage alert after adding CI bots", channel: "Chat", time: "22m", unread: true, starred: false, archived: false,
      messages: [
        { id: "im-3", author: "Devon Brooks", role: "user", timestamp: "09:54", text: "Do service accounts count toward billable seats on the Growth plan?" },
      ],
    },
    {
      id: "inb-3", sender: "Sora Takahashi", company: "Aether Robotics", plan: "Scale", mrr: "$1,150/mo",
      subject: "Webhook retry backoff headers missing v2", channel: "GitHub", time: "1h", unread: false, starred: true, archived: false,
      messages: [
        { id: "im-4", author: "Sora Takahashi", role: "user", timestamp: "09:10", text: "Our receiver logs show X-Retry-Attempt is omitted on the third exponential attempt." },
      ],
    },
    {
      id: "inb-4", sender: "Hannah Meyer", company: "Veridian Bio", plan: "Starter", mrr: "$49/mo",
      subject: "Invoice PDF tax ID update for Q3", channel: "Email", time: "3h", unread: false, starred: false, archived: true,
      messages: [
        { id: "im-5", author: "Hannah Meyer", role: "user", timestamp: "07:05", text: "Please add DE318492011 to our billing profile." },
        { id: "im-6", author: "Billing Desk", role: "assistant", timestamp: "07:20", text: "Updated and re-issued INV-2026-09." },
      ],
    },
  ]);
  let msgSeq = 7;
  const draftMessage = signal("");

  const visibleIDs = (): string[] => {
    const q = queueNav.get();
    const ch = channelFilter.get();
    return threads
      .get()
      .filter((th) => {
        if (q === "Unread") {
          if (!th.unread || th.archived) return false;
        } else if (q === "Starred") {
          if (!th.starred || th.archived) return false;
        } else if (q === "Archived") {
          if (!th.archived) return false;
        } else if (th.archived) {
          return false;
        }
        if (ch !== "All" && th.channel !== ch) return false;
        return true;
      })
      .map((th) => th.id);
  };
  const findThread = (id: string): InboxThread | undefined => threads.get().find((th) => th.id === id);
  const currentThread = (): InboxThread | undefined => {
    const direct = findThread(activeID.get());
    if (direct) return direct;
    const vis = visibleIDs();
    if (vis.length > 0) return findThread(vis[0]);
    return undefined;
  };
  const mutateThread = (id: string, fn: (th: InboxThread) => void) => {
    threads.set(
      threads.get().map((th) => {
        if (th.id !== id) return th;
        const copy = { ...th, messages: th.messages.slice() };
        fn(copy);
        return copy;
      })
    );
  };
  const toggleStar = () => {
    const th = currentThread();
    if (!th) return;
    mutateThread(th.id, (it) => {
      it.starred = !it.starred;
    });
  };
  const toggleRead = () => {
    const th = currentThread();
    if (!th) return;
    mutateThread(th.id, (it) => {
      it.unread = !it.unread;
    });
  };
  const toggleArchive = () => {
    const th = currentThread();
    if (!th) return;
    const prev = threads.get().slice();
    mutateThread(th.id, (it) => {
      it.archived = !it.archived;
    });
    toasts.push({
      title: "Updated " + th.sender,
      action: "Undo",
      onAction: () => threads.set(prev),
    });
  };
  const sendMessage = () => {
    const trimmed = draftMessage.get().trim();
    if (trimmed === "") return;
    const th = currentThread();
    if (!th) return;
    msgSeq += 1;
    const prefix = replyMode.get() === 1 ? "[Internal note] " : "";
    mutateThread(th.id, (it) => {
      it.messages = [
        ...it.messages,
        {
          id: `im-${msgSeq}`,
          author: "You",
          role: "assistant",
          timestamp: "Now",
          text: prefix + trimmed,
        },
      ];
    });
    draftMessage.set("");
  };

  return (
    <ScreenShell
      label={props.label}
      style={props.style}
      height={660}
      sidebarWidth={186}
      collapseSignal={collapsed}
      toggleLabel="Toggle inbox sidebar"
      brandIcon="Inbox"
      brandName="Triage"
      scrollContent
      scrollLabel="Inbox triage workspace"
      contentPadding={0}
      contentGap={0}
      toasts={toasts}
      titleLeading={
        <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
          {() => queueNav.get()}
        </Text>
      }
      trailing={
        <>
          <TitleButton
            text={() => (currentThread() && currentThread()!.unread ? "Mark read" : "Mark unread")}
            disabled={() => !currentThread()}
            onClick={toggleRead}
          />
          <TitleButton
            text={() => (currentThread() && currentThread()!.archived ? "Restore" : "Archive")}
            variant="primary"
            disabled={() => !currentThread()}
            onClick={toggleArchive}
          />
        </>
      }
      sidebar={
        <>
          <SidebarItem label="All open" icon="Inbox" active={() => queueNav.get() === "All open"} onClick={() => queueNav.set("All open")} />
          <SidebarItem label="Unread" icon="MailOpen" active={() => queueNav.get() === "Unread"} onClick={() => queueNav.set("Unread")} />
          <SidebarItem label="Starred" icon="Star" active={() => queueNav.get() === "Starred"} onClick={() => queueNav.set("Starred")} />
          <SidebarItem label="Archived" icon="Archive" active={() => queueNav.get() === "Archived"} onClick={() => queueNav.set("Archived")} />
        </>
      }
      content={
        <Column style={{ w: "fill", minW: 0, p: 12, px: 14, gap: 10 }}>
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, gap: 6 }}>
            <For each={() => ["All", "Email", "Chat", "GitHub"]} key={(ch: string) => ch}>
              {(ch: string) => (
                <PillOption
                  label={ch}
                  active={() => channelFilter.get() === ch}
                  onClick={() => channelFilter.set(ch)}
                />
              )}
            </For>
          </Row>

          <SplitLayout
            padding={16}
            gap={14}
            mainBasis={260}
            inspectorBasis={340}
            main={
              <Show
                when={() => visibleIDs().length > 0}
                fallback={
                  <EmptyState
                    title="Queue cleared"
                    description="No conversations match this queue and channel filter."
                    action={
                      <UIArcButton
                        text="View all open"
                        size="small"
                        onClick={() => {
                          queueNav.set("All open");
                          channelFilter.set("All");
                        }}
                        style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
                      />
                    }
                  />
                }
              >
                <Column style={{ w: "fill", minW: 0, gap: 6 }}>
                  <For each={() => visibleIDs()} key={(tid: string) => tid}>
                    {(tid: string) => {
                      const initial = findThread(tid);
                      if (!initial) return null;
                      const live = () => findThread(tid) || initial;
                      const active = () => currentThread()?.id === tid;
                      return (
                        <ButtonBase
                          role="radio"
                          label={"Open " + initial.subject}
                          checked={active}
                          onClick={() => {
                            activeID.set(tid);
                            mutateThread(tid, (it) => {
                              it.unread = false;
                            });
                          }}
                          style={() => ({
                            direction: "vertical",
                            align: "start",
                            w: "fill",
                            minW: 0,
                            p: 10,
                            px: 12,
                            gap: 4,
                            radius: 10,
                            borderWidth: 1,
                            cursor: "pointer",
                            bg: active() ? t().surfaceMuted : t().surface,
                            borderColor: active() ? t().foreground : t().borderSubtle,
                          })}
                        >
                          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 6 }}>
                            <Row style={{ direction: "horizontal", align: "center", gap: 6, grow: 1, minW: 0 }}>
                              <Show when={() => live().unread}>
                                <Box style={() => ({ w: 6, h: 6, radius: 999, shrink: 0, bg: t().accent })} />
                              </Show>
                              <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
                                {initial.sender}
                              </Text>
                            </Row>
                            <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true, shrink: 0 })}>
                              {`${initial.channel} · ${initial.time}`}
                            </Text>
                          </Row>
                          <Text style={() => ({ fg: t().textSecondary, fontSize: 13, noWrap: true, w: "fill" })}>
                            {initial.subject}
                          </Text>
                        </ButtonBase>
                      );
                    }}
                  </For>
                </Column>
              </Show>
            }
            inspector={
              <Show when={() => !!currentThread()}>
                <ScreenCard>
                  <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
                    <Text style={() => ({ fg: t().foreground, fontSize: 16, fontWeight: 500, grow: 1, minW: 0, noWrap: false })}>
                      {() => currentThread()?.subject || ""}
                    </Text>
                    <UIArcButton
                      text={currentThread() && currentThread()!.starred ? "Starred ★" : "Star"}
                      variant="ghost"
                      size="small"
                      onClick={toggleStar}
                      style={{ minH: 28, h: 28, px: 8, radius: 8, fontSize: 12 }}
                    />
                  </Row>
                  <PropertyList>
                    <KeyValue
                      label="Customer"
                      value={() => {
                        const th = currentThread();
                        return th ? `${th.company} (${th.plan})` : "";
                      }}
                    />
                    <Separator />
                    <KeyValue label="MRR" value={() => currentThread()?.mrr || ""} />
                  </PropertyList>
                  <SegmentedControl label="Reply mode" items={["Public reply", "Internal note"]} value={replyMode} />
                  <ChatPanel
                    messages={() => currentThread()?.messages || []}
                    draft={draftMessage}
                    placeholder="Write a reply or internal note..."
                    onSend={sendMessage}
                  />
                </ScreenCard>
              </Show>
            }
          />
        </Column>
      }
    />
  );
}

function ChatPanel(props: {
  messages: () => InboxMessage[];
  draft: { get: () => string; set: (v: string) => void };
  placeholder: string;
  onSend: () => void;
}) {
  const { t } = useScreenKit();
  return (
    <Column style={{ w: "fill", minW: 0, gap: 10 }}>
      <ScrollView
        label="Conversation thread"
        keepScrollbars={false}
        style={() => ({ w: "fill", minW: 0, h: 210, overflow: "scroll" })}
      >
        <Column style={{ w: "fill", minW: 0, gap: 9, p: 2 }}>
          <For each={props.messages} key={(m: InboxMessage) => m.id}>
            {(m: InboxMessage) => (
              <Row
                style={() => ({
                  w: "fill",
                  minW: 0,
                  direction: "horizontal",
                  align: "start",
                  justify: m.role === "assistant" ? "end" : "start",
                  gap: 8,
                })}
              >
                <Show when={() => m.role !== "assistant"}>
                  <ScreenAvatar name={m.author} size="sm" />
                </Show>
                <Column style={{ maxW: 250, minW: 0, gap: 3, align: m.role === "assistant" ? "end" : "start" }}>
                  <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
                    <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
                      {m.author}
                    </Text>
                    <Text style={() => ({ fg: t().textMuted, fontSize: 10.5, noWrap: true })}>
                      {m.timestamp}
                    </Text>
                  </Row>
                  <Row
                    style={() => ({
                      px: 10,
                      py: 7,
                      radius: 12,
                      bg: m.role === "assistant" ? t().accent : t().surfaceMuted,
                      borderWidth: m.role === "assistant" ? 0 : 1,
                      borderColor: t().border,
                    })}
                  >
                    <Text
                      style={() => ({
                        fg: m.role === "assistant" ? t().accentForeground : t().foreground,
                        fontSize: 12.5,
                        lineHeight: 1.42,
                        noWrap: false,
                      })}
                    >
                      {m.text}
                    </Text>
                  </Row>
                </Column>
              </Row>
            )}
          </For>
        </Column>
      </ScrollView>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", gap: 6 }}>
        <Row
          style={() => ({
            direction: "horizontal",
            align: "center",
            grow: 1,
            minW: 0,
            h: 34,
            minH: 34,
            px: 9,
            radius: 9,
            borderWidth: 1,
            borderColor: t().border,
            bg: t().surface,
          })}
        >
          <Input
            label="Message"
            placeholder={props.placeholder}
            value={() => props.draft.get()}
            onChange={(e: { value?: unknown }) => props.draft.set(String(e.value === undefined ? "" : e.value))}
            onSubmit={props.onSend}
            style={() => ({
              w: "fill",
              minW: 0,
              grow: 1,
              h: 28,
              minH: 28,
              px: 0,
              py: 0,
              borderWidth: 0,
              bg: "#00000000",
              fg: t().foreground,
              placeholderColor: t().textMuted,
              fontSize: 12.5,
              cursor: "text",
            })}
          />
        </Row>
        <UIArcButton
          text="Send"
          variant="secondary"
          size="small"
          onClick={props.onSend}
          style={{ minH: 34, h: 34, px: 11, radius: 9, fontSize: 12 }}
        />
      </Row>
    </Column>
  );
}
