import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcAvatar } from "../uiarc/avatar";
import { UIArcButton } from "../uiarc/button";
import { UIArcDialog } from "../uiarc/dialog";
import { UIArcField } from "../uiarc/field";
import { UIArcRadioGroup } from "../uiarc/radio-group";
import { UIArcSelect } from "../uiarc/select";
import {
  type CompositionBaseProps,
  DynamicBadge,
  SectionHeader,
  SelectableRow,
  Surface,
  useCompositionView,
} from "./shared";

export interface TeamAccessBlockProps extends CompositionBaseProps {}

interface Member {
  id: string;
  name: string;
  email: string;
  initialRole: string;
  status: "Active" | "Invited";
}

const MEMBERS: Member[] = [
  { id: "maya", name: "Maya Chen", email: "maya@acme.test", initialRole: "Owner", status: "Active" },
  { id: "devon", name: "Devon Ruiz", email: "devon@acme.test", initialRole: "Admin", status: "Active" },
  { id: "priya", name: "Priya Nair", email: "priya@acme.test", initialRole: "Editor", status: "Active" },
  { id: "jonas", name: "Jonas Weber", email: "jonas@acme.test", initialRole: "Viewer", status: "Invited" },
];

const ROLE_OPTIONS = ["Admin", "Editor", "Viewer"];

export function TeamAccessBlock(props: TeamAccessBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const selectedId = signal("maya");
  const roleSignals: Record<string, Signal<string>> = {};
  for (const member of MEMBERS) roleSignals[member.id] = signal(member.initialRole);
  const pendingRole = signal("Owner");
  const status = signal("4 members · 1 invite pending");
  const dialogOpen = signal(false);
  const inviteEmail = signal("");
  const inviteRole = signal("Editor");
  const members = signal(MEMBERS.map((m) => ({ ...m })));

  const active = () => members.get().find((m) => m.id === selectedId.get()) || members.get()[0];
  const role = (id: string) => (roleSignals[id] ? roleSignals[id].get() : "Viewer");
  const selectMember = (id: string) => {
    selectedId.set(id);
    pendingRole.set(role(id));
  };
  const saveRole = () => {
    const current = active();
    if (!current || current.initialRole === "Owner") {
      status.set("Owner role cannot be changed");
      return;
    }
    if (roleSignals[current.id]) roleSignals[current.id].set(pendingRole.get());
    status.set(`Saved ${current.name} as ${pendingRole.get()}`);
  };
  const sendInvite = () => {
    const email = inviteEmail.get().trim();
    if (!email) {
      status.set("Enter an email address to send an invite");
      return;
    }
    const id = "inv-" + members.get().length;
    roleSignals[id] = signal(inviteRole.get());
    members.update((list) => [
      ...list,
      { id, name: email.split("@")[0] || "Invitee", email, initialRole: inviteRole.get(), status: "Invited" },
    ]);
    status.set(`Invite sent to ${email} as ${inviteRole.get()}`);
    inviteEmail.set("");
    dialogOpen.set(false);
  };

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Team & access"
        subtitle="Workspace members, roles and pending invitations"
        trailing={<Badge tone="info" size="small">4 seats used</Badge>}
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
        <Column style={() => ({ w: compact() ? "fill" : 340, grow: 1, minW: 0, gap: 6 })}>
          <Column style={{ w: "fill", minW: 0, gap: 6 }}>
            <For each={() => members.get()} key={(member: Member) => member.id}>
              {(member: Member) => (
                <SelectableRow
                  label={`member-${member.name}`}
                  active={() => selectedId.get() === member.id}
                  onClick={() => selectMember(member.id)}
                >
                  <Row style={{ w: "fill", minW: 0, align: "center", gap: 8 }}>
                    <UIArcAvatar name={member.name} size="small" />
                    <Column style={{ minW: 0, gap: 1, grow: 1 }}>
                      <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                        {member.name}
                      </Text>
                      <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
                        {member.email}
                      </Text>
                    </Column>
                    <Text style={() => ({ fg: t().textSecondary, fontSize: 11, fontWeight: 500, noWrap: true })}>
                      {() => role(member.id)}
                    </Text>
                    <Badge tone={member.status === "Active" ? "success" : "warning"} size="small">
                      {member.status}
                    </Badge>
                  </Row>
                </SelectableRow>
              )}
            </For>
          </Column>
          <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
            <UIArcButton
              label="Invite member"
              text="Invite member"
              variant="primary"
              size="small"
              onClick={() => dialogOpen.set(true)}
            />
            <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
              {() => status.get()}
            </Text>
          </Row>
        </Column>
        <Column
          style={() => ({
            w: compact() ? "fill" : 220,
            minW: 0,
            p: 12,
            gap: 8,
            radius: 14,
            borderWidth: 1,
            borderColor: t().borderSubtle,
            bg: t().surfaceMuted,
          })}
        >
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
            SELECTED MEMBER
          </Text>
          <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, noWrap: true })}>
            {() => active().name}
          </Text>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: false })}>
            {() => active().email}
          </Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
            ROLE
          </Text>
          <UIArcSelect
            label="Member role"
            options={ROLE_OPTIONS}
            value={pendingRole}
            style={{ w: "fill", maxW: "fill" }}
          />
          <Row style={{ w: "fill", minW: 0, gap: 8, wrap: true }}>
            <UIArcButton
              label="Save role"
              text="Save role"
              variant="secondary"
              size="small"
              onClick={saveRole}
            />
            <DynamicBadge tone={() => (pendingRole.get() === "Admin" ? "warning" : "neutral")} size="small">
              {() => pendingRole.get()}
            </DynamicBadge>
          </Row>
        </Column>
      </Row>
      <UIArcDialog
        open={dialogOpen}
        onOpenChange={(open: boolean) => dialogOpen.set(open)}
        title="Invite teammate"
        description="They will receive an email link to join the Acme workspace."
        showClose
        actions={
          <Row style={{ w: "fill", gap: 8, wrap: true }}>
            <UIArcButton
              label="Send invite"
              text="Send invite"
              variant="primary"
              size="small"
              onClick={sendInvite}
            />
            <UIArcButton
              label="Cancel invite"
              text="Cancel"
              variant="ghost"
              size="small"
              onClick={() => dialogOpen.set(false)}
            />
          </Row>
        }
      >
        <Column style={{ w: "fill", minW: 0, gap: 10 }}>
          <UIArcField label="Email address" placeholder="teammate@acme.test" value={inviteEmail} />
          <UIArcRadioGroup
            label="Invite role"
            orientation="horizontal"
            items={[
              { value: "Admin", label: "Admin" },
              { value: "Editor", label: "Editor" },
              { value: "Viewer", label: "Viewer" },
            ]}
            value={inviteRole}
          />
        </Column>
      </UIArcDialog>
    </Surface>
  );
}
