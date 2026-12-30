import { ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import { UIArcButton } from "../uiarc/button";
import { UIArcDataTable } from "../uiarc/data-table";
import { Badge } from "../components/badge";
import {
  DialogButton,
  FieldError,
  KeyValue,
  PillOption,
  PropertyList,
  ScreenAvatar,
  ScreenDialog,
  ScreenDrawer,
  ScreenField,
  ScreenSelectField,
  ScreenShell,
  SearchInput,
  SegmentedControl,
  Separator,
  SidebarHeading,
  SidebarItem,
  TitleButton,
  useScreenKit,
  useScreenToasts,
  type CompositionBaseProps,
} from "./shared";

export interface TeamDirectoryScreenProps extends CompositionBaseProps {}

interface TeamMember {
  id: string;
  name: string;
  role: string;
  department: string;
  office: string;
  localTime: string;
  status: string;
  reportsTo: string;
  skills: string[];
}

/** Source team directory: Directory people & operations (screens_operations.go). */
export function TeamDirectoryScreen(props: TeamDirectoryScreenProps = {}) {
  const { t } = useScreenKit();
  const toasts = useScreenToasts();
  const officeNav = signal("All offices");
  const deptFilter = signal("All");
  const query = signal("");
  const viewMode = signal(0);
  const collapsed = signal(false);
  const profileOpen = signal(false);
  const inviteOpen = signal(false);
  const selectedMemberID = signal("tm-1");
  const inviteName = signal("");
  const inviteRole = signal("Staff Engineer");
  const inviteOffice = signal("San Francisco");
  const inviteErr = signal("");
  const members = signal<TeamMember[]>([
    { id: "tm-1", name: "Maya Lin", role: "Principal Systems Engineer", department: "Engineering", office: "San Francisco", localTime: "09:40 PST", status: "Active", reportsTo: "CTO", skills: ["Go", "WASM", "GPU"] },
    { id: "tm-2", name: "Liam Chen", role: "Staff Backend Engineer", department: "Engineering", office: "Berlin", localTime: "18:40 CET", status: "Remote", reportsTo: "Maya Lin", skills: ["Postgres", "gRPC", "Sharding"] },
    { id: "tm-3", name: "Elena Vance", role: "Lead Product Designer", department: "Design", office: "San Francisco", localTime: "09:40 PST", status: "Active", reportsTo: "VP Design", skills: ["Design Systems", "Motion", "Figma"] },
    { id: "tm-4", name: "Kenji Sato", role: "Site Reliability Lead", department: "Operations", office: "Tokyo", localTime: "01:40 JST", status: "OOO", reportsTo: "VP Infra", skills: ["Kubernetes", "eBPF", "Prometheus"] },
    { id: "tm-5", name: "Amara Okafor", role: "Security Architect", department: "Engineering", office: "Berlin", localTime: "18:40 CET", status: "Active", reportsTo: "Maya Lin", skills: ["SSO", "WebAuthn", "Crypto"] },
    { id: "tm-6", name: "Noah Kim", role: "iOS & Mobile Lead", department: "Engineering", office: "Tokyo", localTime: "01:40 JST", status: "Remote", reportsTo: "Maya Lin", skills: ["SwiftUI", "Metal", "Accessibility"] },
  ]);
  let nextMemberSeq = 7;

  const filteredIDs = (): string[] => {
    const off = officeNav.get();
    const dept = deptFilter.get();
    const q = query.get().trim().toLowerCase();
    return members
      .get()
      .filter((m) => {
        if (off !== "All offices" && m.office !== off) return false;
        if (dept !== "All" && m.department !== dept) return false;
        if (q !== "" && !`${m.name} ${m.role} ${m.department}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .map((m) => m.id);
  };
  const findMember = (id: string): TeamMember | undefined => members.get().find((m) => m.id === id);
  const filteredMembers = (): TeamMember[] => filteredIDs().map((id) => findMember(id)).filter((m): m is TeamMember => !!m);
  const updateStatus = (id: string, status: string) => {
    members.set(
      members.get().map((m) => (m.id === id ? { ...m, status } : m))
    );
  };
  const openProfile = (id: string) => {
    selectedMemberID.set(id);
    profileOpen.set(true);
  };

  return (
    <>
      <ScreenShell
        label={props.label}
        style={props.style}
        height={660}
        sidebarWidth={194}
        collapseSignal={collapsed}
        toggleLabel="Toggle roadmap sidebar"
        brandIcon="Users"
        brandName="Directory"
        scrollContent
        scrollLabel="Team directory list"
        contentPadding={0}
        contentGap={0}
        toasts={toasts}
        sidebarFooter={
          <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
            {() => `${filteredIDs().length} matching people`}
          </Text>
        }
        titleLeading={
          <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
            {() => officeNav.get()}
          </Text>
        }
        trailing={
          <>
            <SegmentedControl label="Directory layout" items={["Cards", "Table"]} value={viewMode} />
            <TitleButton
              text="Invite member"
              variant="primary"
              onClick={() => {
                inviteName.set("");
                inviteErr.set("");
                inviteOpen.set(true);
              }}
            />
          </>
        }
        sidebar={
          <>
            <SidebarItem label="All offices" icon="Globe" active={() => officeNav.get() === "All offices"} onClick={() => officeNav.set("All offices")} />
            <SidebarHeading text="Hubs & timezones" />
            <SidebarItem label="San Francisco" text="San Francisco (PST)" icon="Building2" active={() => officeNav.get() === "San Francisco"} onClick={() => officeNav.set("San Francisco")} />
            <SidebarItem label="Berlin" text="Berlin (CET)" icon="Building2" active={() => officeNav.get() === "Berlin"} onClick={() => officeNav.set("Berlin")} />
            <SidebarItem label="Tokyo" text="Tokyo (JST)" icon="Building2" active={() => officeNav.get() === "Tokyo"} onClick={() => officeNav.set("Tokyo")} />
          </>
        }
        content={
          <Column style={{ w: "fill", minW: 0, p: 14, px: 16, gap: 12 }}>
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, align: "center", justify: "spaceBetween", gap: 8 }}>
              <SearchInput
                label="Search team"
                placeholder="Search name or role..."
                value={query}
                height={34}
                style={{ grow: 210, minW: 160 }}
              />
              <Row style={{ direction: "horizontal", wrap: true, gap: 6 }}>
                <For each={() => ["All", "Engineering", "Design", "Operations"]} key={(d: string) => d}>
                  {(d: string) => (
                    <PillOption label={d} active={() => deptFilter.get() === d} onClick={() => deptFilter.set(d)} />
                  )}
                </For>
              </Row>
            </Row>

            <Show when={() => viewMode.get() === 1}>
              <TeamTable members={filteredMembers} onOpen={openProfile} />
            </Show>

            <Show when={() => viewMode.get() === 0}>
              <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, gap: 12 }}>
                <For each={() => filteredIDs()} key={(id: string) => id}>
                  {(id: string) => {
                    const m = findMember(id);
                    if (!m) return null;
                    return (
                      <ButtonBase
                        role="button"
                        label={"Profile " + m.name}
                        onClick={() => openProfile(id)}
                        style={() => ({
                          direction: "vertical",
                          align: "start",
                          grow: 230,
                          minW: 200,
                          p: 14,
                          gap: 10,
                          radius: 12,
                          borderWidth: 1,
                          cursor: "pointer",
                          bg: t().surface,
                          borderColor: t().border,
                          hover: { bg: t().surfaceMuted, borderColor: t().borderStrong },
                        })}
                      >
                        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 10 }}>
                          <ScreenAvatar name={m.name} size="md" />
                          <Column style={{ grow: 1, minW: 0, gap: 2 }}>
                            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                              {m.name}
                            </Text>
                            <Text style={() => ({ fg: t().textSecondary, fontSize: 11.5, noWrap: true })}>
                              {m.role}
                            </Text>
                          </Column>
                        </Row>
                        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween" }}>
                          <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontFeatures: "tnum", noWrap: true })}>
                            {`${m.office} · ${m.localTime}`}
                          </Text>
                          <Badge tone="neutral" size="small" pill>{m.status}</Badge>
                        </Row>
                      </ButtonBase>
                    );
                  }}
                </For>
              </Row>
            </Show>
          </Column>
        }
      />

      <ScreenDrawer open={profileOpen} title="Member profile" label="Team member profile drawer" width={360}>
        <For
          each={() => {
            const m = findMember(selectedMemberID.get());
            return [m ? m.id + ":" + m.status : ""];
          }}
          key={(k: string) => k}
        >
          {(_k: string) => {
            const m = findMember(selectedMemberID.get());
            if (!m) return null;
            return (
              <Column style={{ w: "fill", minW: 0, gap: 14 }}>
                <Row style={{ direction: "horizontal", align: "center", gap: 12 }}>
                  <ScreenAvatar name={m.name} size="md" />
                  <Column style={{ gap: 2, minW: 0, grow: 1 }}>
                    <Text style={() => ({ fg: t().foreground, fontSize: 16, fontWeight: 500, noWrap: false })}>
                      {m.name}
                    </Text>
                    <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: false })}>
                      {m.role}
                    </Text>
                  </Column>
                </Row>
                <PropertyList>
                  <KeyValue label="Department" value={m.department} />
                  <Separator />
                  <KeyValue label="Office" value={`${m.office} (${m.localTime})`} />
                  <Separator />
                  <KeyValue label="Reports to" value={m.reportsTo} />
                  <Separator />
                  <KeyValue label="Availability" value={m.status} />
                </PropertyList>
                <Row style={{ w: "fill", direction: "horizontal", wrap: true, gap: 6 }}>
                  <For each={() => ["Active", "Remote", "OOO"]} key={(st: string) => st}>
                    {(st: string) => (
                      <UIArcButton
                        text={"Set " + st}
                        variant="secondary"
                        size="small"
                        onClick={() => updateStatus(m.id, st)}
                        style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
                      />
                    )}
                  </For>
                </Row>
              </Column>
            );
          }}
        </For>
      </ScreenDrawer>

      <ScreenDialog
        open={inviteOpen}
        title="Invite team member"
        label="Invite team member dialog"
        width={400}
        footer={
          <>
            <DialogButton text="Cancel" variant="ghost" onClick={() => inviteOpen.set(false)} />
            <DialogButton
              text="Send invite"
              variant="primary"
              onClick={() => {
                const n = inviteName.get().trim();
                if (n === "") {
                  inviteErr.set("Enter a member name.");
                  return;
                }
                nextMemberSeq += 1;
                members.set([
                  ...members.get(),
                  {
                    id: `tm-${nextMemberSeq}`,
                    name: n,
                    role: inviteRole.get(),
                    department: "Engineering",
                    office: inviteOffice.get(),
                    localTime: "Local",
                    status: "Active",
                    reportsTo: "Maya Lin",
                    skills: [],
                  },
                ]);
                inviteOpen.set(false);
                toasts.push({ title: "Invited " + n + " to directory", tone: "success" });
              }}
            />
          </>
        }
      >
        <Column style={{ w: "fill", minW: 0, gap: 10 }}>
          <ScreenField label="Full name" value={inviteName} placeholder="Jordan Alvarez" />
          <ScreenField label="Role" value={inviteRole} placeholder="Staff Engineer" />
          <ScreenSelectField label="Office" options={["San Francisco", "Berlin", "Tokyo"]} value={inviteOffice} />
          <FieldError error={inviteErr} />
        </Column>
      </ScreenDialog>
    </>
  );
}

function TeamTable(props: { members: () => TeamMember[]; onOpen: (id: string) => void }) {
  const { t } = useScreenKit();
  const columns = [
    { id: "member", header: "Member", accessor: (m: TeamMember) => m.name, sortable: true },
    { id: "role", header: "Role", accessor: (m: TeamMember) => m.role, width: 150, sortable: false },
    { id: "office", header: "Office", accessor: (m: TeamMember) => m.office, width: 112, sortable: false },
    { id: "status", header: "Status", accessor: (m: TeamMember) => m.status, width: 88, sortable: false },
  ];
  return (
    <UIArcDataTable
      label="Team members table"
      columns={columns}
      rows={props.members}
      rowKey={(m: TeamMember) => m.id}
      style={() => ({ w: "fill", maxW: "fill", h: 290, radius: 12, borderColor: t().border, bg: t().surface })}
      headerStyle={() => ({ h: 40, minH: 40, bg: t().surfaceMuted, borderWidth: 0 })}
      rowStyle={() => ({ h: 44, minH: 44, borderWidth: 0 })}
      headerCellStyle={() => ({ h: 40, minH: 40, px: 10, fg: t().textSecondary, fontSize: 12, fontWeight: 500 })}
      cellStyle={() => ({ h: 44, minH: 44, px: 10, fontSize: 12 })}
      renderCell={(col, m: TeamMember) => {
        if (col.id === "member") {
          return (
            <ButtonBase
              role="button"
              label={"Open " + m.name}
              onClick={() => props.onOpen(m.id)}
              style={{ direction: "horizontal", align: "center", w: "fill", h: "fill", borderWidth: 0, bg: "#00000000", cursor: "pointer" }}
            >
              <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>{m.name}</Text>
            </ButtonBase>
          );
        }
        if (col.id === "role") {
          return <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}>{m.role}</Text>;
        }
        if (col.id === "office") {
          return <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>{m.office}</Text>;
        }
        const tone = m.status === "OOO" ? "warning" : m.status === "Remote" ? "sky" : "success";
        return <Badge tone={tone} size="small" pill>{m.status}</Badge>;
      }}
    />
  );
}
