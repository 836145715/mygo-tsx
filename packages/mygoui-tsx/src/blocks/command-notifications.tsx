import { Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Kbd } from "../components/kbd";
import { UIArcButton } from "../uiarc/button";
import { UIArcInput } from "../uiarc/input";
import {
  type CompositionBaseProps,
  SectionHeader,
  SelectableRow,
  Surface,
  useCompositionView,
} from "./shared";

export interface CommandNotificationsBlockProps extends CompositionBaseProps {}

interface CommandDef {
  id: string;
  label: string;
  hint: string;
  shortcut: string;
}

interface Notice {
  id: string;
  title: string;
  tone: "info" | "success" | "warning";
}

const COMMANDS: CommandDef[] = [
  { id: "deploy", label: "Open deployments", hint: "View builds and logs", shortcut: "G D" },
  { id: "invite", label: "Invite teammate", hint: "Send a workspace invitation", shortcut: "I" },
  { id: "theme", label: "Toggle theme", hint: "Switch light and dark appearance", shortcut: "T" },
  { id: "palette", label: "Change accent", hint: "Cycle the UIArc accent palette", shortcut: "A" },
];

export function CommandNotificationsBlock(props: CommandNotificationsBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const query = signal("");
  const selectedId = signal("deploy");
  const notices = signal<Notice[]>([
    { id: "n1", title: "Deployment v2.8.1 finished successfully", tone: "success" },
    { id: "n2", title: "Priya requested changes on PR #482", tone: "warning" },
  ]);
  const counter = signal(2);
  const status = signal("Ready for a command");
  const filtered = () => {
    const q = query.get().trim().toLowerCase();
    if (!q) return COMMANDS;
    return COMMANDS.filter(
      (c) => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q)
    );
  };
  const selected = () => filtered().find((c) => c.id === selectedId.get()) || filtered()[0] || COMMANDS[0];
  const runSelected = () => {
    const cmd = selected();
    status.set(`Ran: ${cmd.label}`);
    const id = "n" + (counter.get() + 1);
    counter.set(counter.get() + 1);
    notices.update((list) => [
      { id, title: `Command “${cmd.label}” completed`, tone: "info" },
      ...list,
    ]);
  };
  const clear = () => {
    notices.set([]);
    status.set("Notifications cleared");
  };

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Command & notifications"
        subtitle="Searchable command palette with an inline notification tray"
        trailing={<Badge tone="info" size="small">{() => `${notices.get().length} notices`}</Badge>}
      />
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 10,
          align: "start",
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <Column style={{ grow: 1, minW: 0, gap: 8 }}>
          <UIArcInput
            label="Search commands"
            placeholder="Search commands…"
            search
            value={query}
            style={{ w: "fill", minW: 0 }}
          />
          <Column
            style={() => ({
              w: "fill",
              minW: 0,
              gap: 4,
              p: 6,
              radius: 12,
              borderWidth: 1,
              borderColor: t().borderSubtle,
              bg: t().surfaceMuted,
            })}
          >
            <Row style={{ w: "fill", minW: 0, align: "center", justify: "spaceBetween", px: 4 }}>
              <Text style={() => ({ fg: t().textMuted, fontSize: 10, fontWeight: 500, noWrap: true })}>
                COMMANDS
              </Text>
              <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: true })}>
                {() => `${filtered().length} results`}
              </Text>
            </Row>
            <For each={() => filtered()} key={(c: CommandDef) => c.id}>
              {(cmd: CommandDef) => (
                <SelectableRow
                  label={`command-${cmd.id}`}
                  active={() => selectedId.get() === cmd.id}
                  onClick={() => {
                    selectedId.set(cmd.id);
                    status.set(`Selected: ${cmd.label}`);
                  }}
                  padding={7}
                >
                  <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween" }}>
                    <Column style={{ minW: 0, gap: 1, grow: 1 }}>
                      <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
                        {cmd.label}
                      </Text>
                      <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: true })}>
                        {cmd.hint}
                      </Text>
                    </Column>
                    <Kbd subtle>{cmd.shortcut}</Kbd>
                  </Row>
                </SelectableRow>
              )}
            </For>
            <Show when={() => filtered().length === 0}>
              <Text style={() => ({ fg: t().textMuted, fontSize: 11, px: 4, py: 6, noWrap: false })}>
                No commands match that search.
              </Text>
            </Show>
          </Column>
          <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
            <UIArcButton label="Run command" text="Run command" variant="primary" size="small" onClick={runSelected} />
            <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
              {() => status.get()}
            </Text>
          </Row>
        </Column>
        <Column
          style={() => ({
            w: compact() ? "fill" : 230,
            minW: 0,
            p: 10,
            gap: 8,
            radius: 12,
            borderWidth: 1,
            borderColor: t().borderSubtle,
            bg: t().surfaceMuted,
          })}
        >
          <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween" }}>
            <Text style={{ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true }}>
              NOTIFICATIONS
            </Text>
            <UIArcButton label="Clear notifications" text="Clear" variant="ghost" size="small" onClick={clear} />
          </Row>
          <Show when={() => notices.get().length === 0}>
            <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false })}>
              You are all caught up.
            </Text>
          </Show>
          <For each={() => notices.get()} key={(n: Notice) => n.id}>
            {(notice: Notice) => (
              <Row
                style={() => ({
                  w: "fill",
                  minW: 0,
                  p: 8,
                  gap: 6,
                  radius: 9,
                  borderWidth: 1,
                  borderColor: t().border,
                  bg: t().surface,
                  align: "start",
                })}
              >
                <Badge tone={notice.tone} size="small" dot />
                <Text style={() => ({ fg: t().textSecondary, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
                  {notice.title}
                </Text>
              </Row>
            )}
          </For>
        </Column>
      </Row>
    </Surface>
  );
}
