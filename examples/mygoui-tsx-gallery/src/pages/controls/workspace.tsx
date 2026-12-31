import { Box, ButtonBase, Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessWorkspace, UIArcCheckbox, UIArcIcon, alpha } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

interface MailMessage {
  id: string;
  folder: string;
  sender: string;
  subject: string;
  body: string;
  read: ReturnType<typeof signal<boolean>>;
  flagged: ReturnType<typeof signal<boolean>>;
}

export default defineControlPage({
  summary: "Read messages, swipe to archive and undo changes across the mailbox.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessTitleBar, HeadlessWorkspace } from "mygoui-tsx";',
    "",
    'const folder = signal("Inbox");',
    "const reading = signal(false);",
    "",
    "<HeadlessWorkspace sidebar={mailboxes} inspector={reader}>",
    "  <MessageList messages={rows} />",
    "</HeadlessWorkspace>",
  ].join("\n"),
  api: [
    { name: "Navigation", type: "NavigationOptions", defaultValue: "{}", description: "Configure the sidebar, title bar and compact drawer." },
    { name: "Sidebar, Content, Inspector", type: "func()", defaultValue: "nil", description: "Build the navigation, main view and optional details pane." },
    { name: "InspectorPane", type: "PaneOptions", defaultValue: "{}", description: "Set the trailing width, limits, collapse signal and reset width." },
    { name: "StatusBar", type: "func()", defaultValue: "nil", description: "Build a footer below all panes." },
  ],
  keyboard: [
    { keys: "Left or Right", description: "Move the focused divider by 10 DIPs." },
    { keys: "Up or Down", description: "Select the previous, next, first or last available row." },
    { keys: "Enter or Space", description: "Activate the focused button or checkbox." },
    { keys: "Escape", description: "Dismiss the compact navigation drawer." },
  ],
  accessibility: "Named dividers expose their current size and range. Collapsed panes leave the accessibility tree.",
  related: ["Scaffold (UIArc)", "Split pane (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const messages: MailMessage[] = [
    {
      id: "m1",
      folder: "Inbox",
      sender: "Maya Chen",
      subject: "Review the release notes",
      body: "Could you check the migration steps before we publish on Friday?",
      read: signal(true),
      flagged: signal(false),
    },
    {
      id: "m2",
      folder: "Inbox",
      sender: "Theo Park",
      subject: "Design review",
      body: "I moved the review to 2 pm. Bring the latest sketches.",
      read: signal(false),
      flagged: signal(false),
    },
    {
      id: "m3",
      folder: "Inbox",
      sender: "Ana Silva",
      subject: "Travel plans",
      body: "The hotel is a short walk from the station. See you there!",
      read: signal(false),
      flagged: signal(true),
    },
    {
      id: "m4",
      folder: "Sent",
      sender: "To Maya Chen",
      subject: "Shared the prototype",
      body: "The new build is ready for your team to try.",
      read: signal(true),
      flagged: signal(false),
    },
    {
      id: "m5",
      folder: "Archive",
      sender: "Ben King",
      subject: "Project kickoff",
      body: "Thanks for joining. I added the milestones to our calendar.",
      read: signal(true),
      flagged: signal(false),
    },
  ];
  const folder = signal("Inbox");
  const selectedId = signal("m1");
  const archived = signal<string[]>([]);
  const sidebarOpen = signal(true);
  const inspectorOpen = signal(true);
  const effectiveFolder = (m: MailMessage): string =>
    archived.get().includes(m.id) ? "Archive" : m.folder;
  const visible = (): MailMessage[] =>
    messages.filter((m) => effectiveFolder(m) === folder.get());
  const selectedMessage = (): MailMessage | undefined =>
    messages.find((m) => m.id === selectedId.get());
  const selected = (m: MailMessage): boolean => selectedId.get() === m.id;
  const choose = (m: MailMessage) => {
    selectedId.set(m.id);
    m.read.set(true);
  };
  const toggleSelected = (m: MailMessage) => {
    if (selected(m)) {
      const rest = visible().filter((item) => item.id !== m.id);
      selectedId.set(rest.length > 0 ? rest[0].id : "");
    } else {
      choose(m);
    }
  };
  const setFolder = (name: string) => {
    folder.set(name);
    const rows = messages.filter(
      (m) => (archived.get().includes(m.id) ? "Archive" : m.folder) === name
    );
    selectedId.set(rows.length > 0 ? rows[0].id : "");
  };
  const archive = () => {
    const m = selectedMessage();
    if (!m) return;
    archived.set([...archived.get(), m.id]);
    const rest = visible().filter((item) => item.id !== m.id);
    selectedId.set(rest.length > 0 ? rest[0].id : "");
  };
  const undo = () => {
    const list = archived.get();
    if (list.length === 0) return;
    archived.set(list.slice(0, -1));
  };
  const allRead = (): boolean => {
    const m = selectedMessage();
    return m !== undefined && m.read.get();
  };
  const allFlagged = (): boolean => {
    const m = selectedMessage();
    return m !== undefined && m.flagged.get();
  };
  const actionStyle = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    gap: 6,
    px: 9,
    py: 6,
    radius: 7,
    bg: "#00000000",
    fg: t().foreground,
    fontSize: 13,
    cursor: "pointer",
    hover: { bg: t().surfaceHover },
    focused: { bg: t().surfacePressed },
  });
  const headerButton = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    gap: 6,
    px: 9,
    py: 6,
    radius: 7,
    bg: "#00000000",
    fg: t().foreground,
    fontSize: 13,
    cursor: "pointer",
    hover: { bg: t().surfaceHover },
    focused: { bg: t().surfacePressed },
  });
  return (
    <Column style={{ w: "fill", gap: 0, align: "stretch" }}>
      <Column
        style={() => ({
          w: "fill",
          h: 272,
          minH: 272,
          radius: 12,
          overflow: "clip",
          bg: t().surface,
          gap: 0,
        })}
      >
        <Row
          role="banner"
          label="Mail"
          style={() => ({
            direction: "horizontal",
            align: "center",
            gap: 8,
            w: "fill",
            h: 52,
            minH: 52,
            px: 12,
            bg: t().surface,
          })}
        >
          <ButtonBase label="Folders" style={headerButton} onClick={() => sidebarOpen.set(!sidebarOpen.get())}>
            <Text style={{ noWrap: true, fontSize: 13 }}>Folders</Text>
          </ButtonBase>
          <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
            {() => folder.get()}
          </Text>
          <Box style={{ grow: 1 }} />
          <Show when={() => archived.get().length > 0}>
            <ButtonBase label="Undo" style={headerButton} onClick={undo}>
              <Text style={{ noWrap: true, fontSize: 13 }}>Undo</Text>
            </ButtonBase>
          </Show>
          <ButtonBase label="Details" style={headerButton} onClick={() => inspectorOpen.set(!inspectorOpen.get())}>
            <Text style={{ noWrap: true, fontSize: 13 }}>Details</Text>
          </ButtonBase>
        </Row>
        <HeadlessWorkspace
          label="Mail"
          sidebarWidth={152}
          inspectorWidth={278}
          sidebarOpen={sidebarOpen}
          inspectorOpen={inspectorOpen}
          compactBelow={620}
          style={() => ({ w: "fill", h: 220, minH: 220, gap: 0, p: 0 })}
          sidebarStyle={() => ({ w: 152, minW: 0, shrink: 0, p: 0 })}
          mainStyle={() => ({ grow: 1, w: "fill", minW: 0, gap: 0, p: 0 })}
          inspectorStyle={() => ({ w: 278, minW: 0, shrink: 0, p: 0 })}
          sidebar={
            <Column
              role="navigation"
              label="Mailboxes"
              style={() => ({ w: "fill", h: "fill", p: 8, gap: 3 })}
            >
              {["Inbox", "Sent", "Archive"].map((name) => (
                <ButtonBase
                  label={name}
                  checked={() => folder.get() === name}
                  style={() => ({
                    direction: "horizontal",
                    align: "center",
                    w: "fill",
                    px: 8,
                    py: 8,
                    radius: 7,
                    bg: "#00000000",
                    fg: t().foreground,
                    fontSize: 13,
                    cursor: "pointer",
                    hover: { bg: t().surfaceHover },
                    checked: { bg: alpha(t().accent, 0.22) },
                  })}
                  onClick={() => setFolder(name)}
                >
                  <Text style={{ noWrap: true, fontSize: 13 }}>{name}</Text>
                </ButtonBase>
              ))}
            </Column>
          }
          inspector={
            <Column style={() => ({ w: "fill", h: "fill", p: 14, gap: 10, align: "start", overflow: "scroll" })}>
              <Show when={() => selectedMessage() !== undefined}>
                <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, noWrap: false })}>
                  {() => selectedMessage()?.subject || ""}
                </Text>
                <Text style={() => ({ fg: t().textMuted, fontSize: 13, noWrap: false })}>
                  {() => selectedMessage()?.sender || ""}
                </Text>
                <Text style={() => ({ fg: t().foreground, fontSize: 13, noWrap: false, lineHeight: 1.4 })}>
                  {() => selectedMessage()?.body || ""}
                </Text>
                <Show when={() => selectedMessage() !== undefined}>
                  <UIArcCheckbox
                    label="Read"
                    checked={() => Boolean(selectedMessage()?.read.get())}
                    onChange={(next: boolean) => selectedMessage()?.read.set(Boolean(next))}
                  />
                  <UIArcCheckbox
                    label="Flagged"
                    checked={() => Boolean(selectedMessage()?.flagged.get())}
                    onChange={(next: boolean) => selectedMessage()?.flagged.set(Boolean(next))}
                  />
                </Show>
              </Show>
            </Column>
          }
        >
          <Column style={() => ({ w: "fill", minW: 0, h: "fill", minH: 0, gap: 0 })}>
            <Show when={() => selectedMessage() !== undefined}>
              <Row style={{ direction: "horizontal", align: "center", gap: 4, px: 6, h: 44, minH: 44, wrap: true }}>
                <ButtonBase
                  label="Read"
                  role="toggleButton"
                  checked={allRead}
                  style={actionStyle}
                  onClick={() => {
                    const m = selectedMessage();
                    if (m) m.read.set(!m.read.get());
                  }}
                >
                  <Text style={{ noWrap: true, fontSize: 13 }}>Read</Text>
                </ButtonBase>
                <ButtonBase
                  label="Flag"
                  role="toggleButton"
                  checked={allFlagged}
                  style={actionStyle}
                  onClick={() => {
                    const m = selectedMessage();
                    if (m) m.flagged.set(!m.flagged.get());
                  }}
                >
                  <Text style={{ noWrap: true, fontSize: 13 }}>Flag</Text>
                </ButtonBase>
                <Show when={() => folder.get() !== "Archive"}>
                  <ButtonBase label="Archive" style={actionStyle} onClick={archive}>
                    <Text style={{ noWrap: true, fontSize: 13 }}>Archive</Text>
                  </ButtonBase>
                </Show>
              </Row>
            </Show>
            <Column
              role="list"
              label="Messages"
              style={() => ({ w: "fill", minW: 0, grow: 1, overflow: "scroll", p: 6, gap: 4 })}
            >
              <Show when={() => visible().length === 0}>
                <Text style={() => ({ fg: t().textMuted, fontSize: 13 })}>No messages</Text>
              </Show>
              {visible().map((m) => (
                <Row
                  key={m.id}
                  style={() => ({
                    direction: "horizontal",
                    align: "center",
                    gap: 0,
                    w: "fill",
                    minW: 0,
                    h: 56,
                    minH: 56,
                    shrink: 0,
                    radius: 8,
                    overflow: "clip",
                  })}
                >
                  <ButtonBase
                    label={"Select " + m.subject}
                    role="checkbox"
                    checked={() => selected(m)}
                    style={() => ({
                      direction: "horizontal",
                      align: "center",
                      justify: "center",
                      w: 32,
                      minW: 32,
                      h: "fill",
                      px: 8,
                      bg: selected(m) ? alpha(t().accent, 0.22) : "#00000000",
                      cursor: "pointer",
                    })}
                    onClick={() => toggleSelected(m)}
                  >
                    <Box
                      style={() => ({
                        w: 16,
                        h: 16,
                        minW: 16,
                        minH: 16,
                        radius: 5,
                        align: "center",
                        justify: "center",
                        borderWidth: 1,
                        borderColor: selected(m) ? t().accent : t().textMuted,
                        bg: selected(m) ? t().accent : "#00000000",
                      })}
                    >
                      <Show when={() => selected(m)}>
                        <UIArcIcon name="Check" size={14} tone="inherit" accessHidden />
                      </Show>
                    </Box>
                  </ButtonBase>
                  <ButtonBase
                    label={m.subject}
                    style={() => ({
                      grow: 1,
                      w: "fill",
                      minW: 0,
                      h: "fill",
                      px: 8,
                      py: 8,
                      gap: 3,
                      align: "start",
                      justify: "center",
                      bg: selected(m) ? alpha(t().accent, 0.22) : t().surface,
                      cursor: "pointer",
                      hover: { bg: selected(m) ? alpha(t().accent, 0.22) : t().surfaceHover },
                    })}
                    onClick={() => choose(m)}
                  >
                    <Column style={{ w: "fill", minW: 0, gap: 3, align: "start" }}>
                      <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
                        {() => {
                          let name = m.sender;
                          if (!m.read.get()) name = "? " + name;
                          if (m.flagged.get()) name += "  ⚑";
                          return name;
                        }}
                      </Text>
                      <Text
                        style={() => ({
                          fg: selected(m) ? t().foreground : t().textMuted,
                          fontSize: 13,
                          noWrap: true,
                        })}
                      >
                        {m.subject}
                      </Text>
                    </Column>
                  </ButtonBase>
                </Row>
              ))}
            </Column>
          </Column>
        </HeadlessWorkspace>
      </Column>
    </Column>
  );
});
