import { Box, Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcAvatar } from "../uiarc/avatar";
import { UIArcButton } from "../uiarc/button";
import { UIArcDataTable } from "../uiarc/data-table";
import { UIArcDialog } from "../uiarc/dialog";
import { UIArcInput } from "../uiarc/input";
import { UIArcPopconfirm } from "../uiarc/popconfirm";
import { UIArcScrollArea } from "../uiarc/scroll-area";
import { UIArcSearchInput } from "../uiarc/search-input";
import { UIArcSelect } from "../uiarc/select";
import {
  BlockButton,
  BlockEmptyState,
  BlockFrame,
  BlockHeaderBar,
  BlockIcon,
  BlockMuted,
  BlockToastOutlet,
  FieldError,
  ModalActions,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface TeamAccessBlockProps extends CompositionBaseProps {}

interface MemberRow {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
}

const ROLES = ["Owner", "Admin", "Member", "Viewer"];
const BULK_ROLES = ["Admin", "Member", "Viewer"];
const INITIAL_MEMBERS: MemberRow[] = [
  { id: "m-1", name: "Elena Rostova", email: "elena@acme.dev", role: "Owner", status: "Active" },
  { id: "m-2", name: "Marcus Chen", email: "marcus@acme.dev", role: "Admin", status: "Active" },
  { id: "m-3", name: "Sora Takahashi", email: "sora@acme.dev", role: "Member", status: "Active" },
  { id: "m-4", name: "Devon Brooks", email: "devon@acme.dev", role: "Viewer", status: "Invited" },
];

export function TeamAccessBlock(props: TeamAccessBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const members = signal<MemberRow[]>(INITIAL_MEMBERS);
  const query = signal("");
  const roleFilter = signal("All roles");
  const statusFilter = signal("All statuses");
  const selected = signal<string[]>([]);
  const bulkRole = signal("Member");
  const openRole = signal("");
  const inviteOpen = signal(false);
  const inviteEmail = signal("");
  const inviteRole = signal("Member");
  const inviteErr = signal("");
  let nextSeq = 5;

  const filteredRows = (): MemberRow[] => {
    const q = query.get().toLowerCase().trim();
    const rf = roleFilter.get();
    const sf = statusFilter.get();
    return members.get().filter((m) => {
      if (q !== "" && !`${m.name} ${m.email} ${m.role}`.toLowerCase().includes(q)) return false;
      if (rf !== "All roles" && m.role !== rf) return false;
      if (sf !== "All statuses" && m.status !== sf) return false;
      return true;
    });
  };

  const memberById = (id: string): MemberRow => members.get().find((m) => m.id === id) || INITIAL_MEMBERS[0];

  const updateRole = (id: string, nextRole: string) => {
    members.update((list) => list.map((m) => (m.id === id ? { ...m, role: nextRole } : m)));
    toasts.push("Updated role to " + nextRole);
  };

  const removeMember = (id: string, name: string) => {
    selected.update((cur) => cur.filter((x) => x !== id));
    members.update((list) => list.filter((m) => m.id !== id));
    toasts.push(`Removed ${name} from workspace`);
  };

  const applyBulkRole = (nextRole: string) => {
    const ids = selected.get();
    if (ids.length === 0) return;
    let changed = 0;
    members.update((list) =>
      list.map((m) => {
        if (ids.includes(m.id) && m.role !== "Owner") {
          changed++;
          return { ...m, role: nextRole };
        }
        return m;
      })
    );
    selected.set([]);
    if (changed > 0) toasts.push(`Updated ${changed} member roles to ${nextRole}`);
  };

  const resetInvite = () => {
    inviteEmail.set("");
    inviteRole.set("Member");
    inviteErr.set("");
  };

  const sendInvite = () => {
    const addr = inviteEmail.get().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) {
      inviteErr.set("Enter a valid email address.");
      return;
    }
    const dup = members.get().some((m) => m.email.toLowerCase() === addr.toLowerCase());
    if (dup) {
      inviteErr.set("This email is already a workspace member or invited.");
      return;
    }
    inviteErr.set("");
    const local = addr.split("@")[0];
    const name = local.length > 0 ? local[0].toUpperCase() + local.slice(1) : addr;
    nextSeq++;
    members.update((list) => [
      ...list,
      { id: `m-${nextSeq}`, name, email: addr, role: inviteRole.get(), status: "Invited" },
    ]);
    inviteOpen.set(false);
    toasts.push(`Invitation sent to ${addr}`);
  };

  const clearFilters = () => {
    query.set("");
    roleFilter.set("All roles");
    statusFilter.set("All statuses");
  };

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="Workspace members"
        subtitle="Manage roles, pending invitations, and access removal"
        trailing={
          <BlockButton
            label="Invite member"
            variant="primary"
            leading={<BlockIcon name="Plus" size={14} />}
            onClick={() => {
              resetInvite();
              inviteOpen.set(true);
            }}
          />
        }
      />

      <Row
        role="toolbar"
        label="Team filters"
        style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 8, wrap: true }}
      >
        <UIArcSearchInput
          label="Search members"
          placeholder="Filter by name or email..."
          value={query}
          clearable={true}
          style={{ grow: 1, minW: 180, maxW: 360 }}
          onChange={(v) => query.set(v)}
        />
        <UIArcSelect
          label="Role filter"
          options={["All roles", ...ROLES]}
          value={roleFilter}
          style={{ maxW: 150 }}
          triggerStyle={{ h: 32, minH: 32 }}
        />
        <UIArcSelect
          label="Status filter"
          options={["All statuses", "Active", "Invited"]}
          value={statusFilter}
          style={{ maxW: 160 }}
          triggerStyle={{ h: 32, minH: 32 }}
        />
        <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
          {() => `${filteredRows().length} members`}
        </Text>
      </Row>

      <Show when={() => selected.get().length > 0}>
        <BlockMuted padding={8} gap={8} radius={10} style={{ px: 12 }}>
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 8 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
              {() => `${selected.get().length} selected`}
            </Text>
            <Row style={{ direction: "horizontal", align: "center", gap: 8 }}>
              <UIArcSelect
                label="Bulk role"
                options={BULK_ROLES}
                value={bulkRole}
                style={{ w: 116, maxW: 116 }}
                triggerStyle={{ minH: 28, h: 28, minW: 0, px: 8 }}
                onChange={(v: string) => {
                  bulkRole.set(v);
                  applyBulkRole(v);
                }}
              />
              <BlockButton label="Clear" variant="ghost" onClick={() => selected.set([])} />
            </Row>
          </Row>
        </BlockMuted>
      </Show>

      <Show
        when={() => filteredRows().length > 0}
        fallback={
          <BlockEmptyState
            title="No matching members"
            description="Clear active search or role filters to view all workspace members."
            action={<BlockButton label="Clear filters" variant="primary" onClick={clearFilters} />}
          />
        }
      >
        <UIArcScrollArea
          label="Team members viewport"
          style={() => ({
            w: "fill",
            maxW: "fill",
            h: openRole.get() !== "" ? 460 : 250,
            minH: 0,
            p: 0,
            gap: 0,
            radius: 14,
            borderWidth: 1,
            borderColor: t().border,
            bg: t().surface,
          } as StyleSpec)}
        >
          <UIArcDataTable
            label="Team members"
            columns={[
              {
                id: "member",
                header: "Member",
                sortable: false,
                accessor: (row: MemberRow) => row.name,
                render: (_v: unknown, row: MemberRow) => (
                  <Row style={{ direction: "horizontal", align: "center", gap: 10, minW: 0 }}>
                    <Box style={{ position: "relative", w: 32, h: 32, minW: 32, minH: 32 }}>
                      <UIArcAvatar name={row.name} size="small" />
                      <Box
                        style={() => ({
                          position: "absolute",
                          right: 0,
                          bottom: 0,
                          w: 9,
                          h: 9,
                          minW: 9,
                          minH: 9,
                          radius: 9999,
                          borderWidth: 2,
                          borderColor: t().surface,
                          bg: row.status === "Active" ? t().success : t().textMuted,
                        })}
                      />
                    </Box>
                    <Column style={{ minW: 0, gap: 1 }}>
                      <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>{row.name}</Text>
                      <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>{row.email}</Text>
                    </Column>
                  </Row>
                ),
              },
              {
                id: "role",
                header: "Role",
                width: 140,
                sortable: false,
                accessor: (row: MemberRow) => row.role,
                render: (_v: unknown, row: MemberRow) => (
                  <UIArcSelect
                    label={"Role for " + row.name}
                    options={ROLES}
                    value={() => memberById(row.id).role}
                    style={{ w: "fill", maxW: "fill" }}
                    triggerStyle={{ minH: 30, h: 30, minW: 0, w: "fill" }}
                    onOpenChange={(open: boolean) => {
                      if (open) openRole.set(row.id);
                      else if (openRole.get() === row.id) openRole.set("");
                    }}
                    onChange={(next: string) => {
                      openRole.set("");
                      if (next !== memberById(row.id).role) updateRole(row.id, next);
                    }}
                  />
                ),
              },
              {
                id: "status",
                header: "Status",
                width: 92,
                sortable: false,
                accessor: (row: MemberRow) => row.status,
                render: (_v: unknown, row: MemberRow) => (
                  <Badge tone={row.status === "Active" ? "success" : "warning"} size="small" pill>
                    {row.status}
                  </Badge>
                ),
              },
              {
                id: "actions",
                header: "Actions",
                width: 176,
                align: "end",
                sortable: false,
                accessor: (row: MemberRow) => row.name,
                render: (_v: unknown, row: MemberRow) => {
                  if (row.role === "Owner") {
                    return <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>Locked</Text>;
                  }
                  return (
                    <Row style={{ direction: "horizontal", align: "center", justify: "end", gap: 4 }}>
                      {row.status === "Invited" ? (
                        <UIArcButton
                          label={"Resend " + row.name}
                          text="Resend"
                          variant="ghost"
                          size="small"
                          style={{ minH: 28, h: 28, px: 6, py: 0, radius: 8 }}
                          onClick={() => toasts.push("Resent invite to " + row.email, { type: "success" })}
                        />
                      ) : null}
                      <UIArcPopconfirm
                        triggerLabel="Remove"
                        title={`Remove ${row.name}?`}
                        message="They will immediately lose access to this workspace."
                        confirmLabel="Remove"
                        destructive={true}
                        anchorStyle={() => ({
                          bg: "#00000000",
                          fg: t().textSecondary,
                          borderWidth: 0,
                          fontSize: 12,
                          fontWeight: 500,
                          h: 28,
                          minH: 28,
                          px: 8,
                          py: 0,
                          radius: 8,
                        })}
                        onConfirm={() => removeMember(row.id, row.name)}
                      />
                    </Row>
                  );
                },
              },
            ]}
            rows={filteredRows}
            rowKey={(row: MemberRow) => row.id}
            selectionMode="multi"
            selected={selected}
            onSelectionChange={(keys: string[]) => selected.set(keys)}
            style={{ w: "fill", maxW: "fill" }}
            headerStyle={() => ({ h: 36, minH: 36, bg: t().surfaceMuted })}
            headerCellStyle={() => ({ px: 10, h: 36, minH: 36, fg: t().textSecondary, fontSize: 12, fontWeight: 500 })}
            rowStyle={(row: MemberRow) =>
              openRole.get() === row.id
                ? { h: "fit", minH: 54, bg: t().surface, hover: { bg: t().surface } }
                : { h: 54, minH: 54, bg: "#00000000", hover: { bg: t().surfaceHover } }
            }
            cellStyle={(col: { id: string }, row: MemberRow) =>
              col.id === "role" && openRole.get() === row.id
                ? { px: 10, minH: 54, h: "fit", fontSize: 14, align: "start" }
                : { px: 10, h: 54, minH: 54, fontSize: 14 }
            }
          />
        </UIArcScrollArea>
      </Show>

      <UIArcDialog
        open={inviteOpen}
        onOpenChange={(open: boolean) => inviteOpen.set(open)}
        title="Invite team member"
        description="Send a workspace invitation with an assigned RBAC role."
        label="Invite member dialog"
        showClose={false}
        style={{ w: 420, maxW: "fill" }}
      >
        <Column style={{ w: "fill", minW: 0, gap: 12 }}>
          <Column style={{ w: "fill", minW: 0, gap: 4 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>Email address</Text>
            <UIArcInput
              label="Invite email"
              placeholder="alex@company.dev"
              value={inviteEmail}
              onChange={(v: string) => {
                inviteEmail.set(v);
                inviteErr.set("");
              }}
            />
            <FieldError error={inviteErr} />
          </Column>
          <Column style={{ w: "fill", minW: 0, gap: 6 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>Role</Text>
            <UIArcSelect
              label="Invite role"
              options={BULK_ROLES}
              value={inviteRole}
              style={{ maxW: "fill" }}
            />
          </Column>
          <ModalActions>
            <BlockButton
              label="Cancel"
              variant="secondary"
              onClick={() => {
                resetInvite();
                inviteOpen.set(false);
              }}
            />
            <BlockButton label="Send invite" variant="primary" onClick={sendInvite} />
          </ModalActions>
        </Column>
      </UIArcDialog>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
