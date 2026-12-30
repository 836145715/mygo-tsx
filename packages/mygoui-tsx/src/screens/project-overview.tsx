import { Box, Column, For, Row, Show, Text, signal, type Signal } from "@mygo-tsx/core";
import { UIArcButton } from "../uiarc/button";
import { ScreenIcon } from "./icons";
import {
  CheckboxRow,
  DialogButton,
  KeyValue,
  ProgressBar,
  PropertyList,
  ScreenAvatar,
  ScreenDialog,
  ScreenField,
  ScreenSelect,
  ScreenShell,
  ScreenSurface,
  SegmentedControl,
  Separator,
  SidebarHeading,
  SidebarItem,
  SplitLayout,
  StatCard,
  TitleButton,
  pageSlug,
  useScreenKit,
  useScreenToasts,
  type CompositionBaseProps,
} from "./shared";

export interface ProjectOverviewScreenProps extends CompositionBaseProps {}

interface ProjectMeta {
  name: string;
  summary: string;
  target: string;
  days: string;
  cycle: string;
  lead: string;
  status: Signal<string>;
}

interface ProjectTask {
  id: string;
  project: string;
  title: string;
  assignee: string;
  due: string;
  done: Signal<boolean>;
}

interface ProjectEvent {
  id: string;
  actor: string;
  title: string;
  description: string;
  time: string;
  tone: "success" | "info" | "neutral" | "warning";
  icon: string;
}

const TEAM = [
  { name: "Jasmine Brooks", role: "Design lead" },
  { name: "Marcus Chen", role: "Product designer" },
  { name: "Daniel Kim", role: "Staff engineer" },
  { name: "Chloe Nguyen", role: "Data analyst" },
  { name: "Hannah Walsh", role: "QA lead" },
];

/** Source project overview: Tidewater workspace (screens_projects.go). */
export function ProjectOverviewScreen(props: ProjectOverviewScreenProps = {}) {
  const { t } = useScreenKit();
  const toasts = useScreenToasts();
  const nav = signal("Checkout redesign");
  const collapsed = signal(false);
  const tab = signal(0);
  const shareOpen = signal(false);
  const newTaskTitle = signal("");
  const newUpdateText = signal("");
  const taskSeqRef = { value: 12 };

  const projects: Record<string, ProjectMeta> = {
    "Checkout redesign": {
      name: "Checkout redesign",
      summary: "One-page checkout with saved cards, Apple Pay, and postcode autocomplete targeting +4% conversion.",
      target: "Dec 12, 2026",
      days: "30 days",
      cycle: "Q4 Release",
      lead: "Jasmine Brooks",
      status: signal("On track"),
    },
    "Mobile app 3.0": {
      name: "Mobile app 3.0",
      summary: "Native passkey onboarding, offline cart sync, and Dynamic Island order progress.",
      target: "Jan 18, 2027",
      days: "44 days",
      cycle: "Q1 Launch",
      lead: "Marcus Chen",
      status: signal("At risk"),
    },
    "Partner API": {
      name: "Partner API",
      summary: "Idempotent webhook delivery v2, OAuth client credentials, and per-tenant rate quotas.",
      target: "Dec 28, 2026",
      days: "19 days",
      cycle: "Q4 Release",
      lead: "Daniel Kim",
      status: signal("On track"),
    },
    "Brand refresh": {
      name: "Brand refresh",
      summary: "Unified Oklab design tokens, five-color MyGo UI mark, and marketing docs redesign.",
      target: "Nov 30, 2026",
      days: "8 days",
      cycle: "Q4 Sprint",
      lead: "Chloe Nguyen",
      status: signal("On track"),
    },
  };
  const metaFor = (cur: string): ProjectMeta => projects[cur] || projects["Checkout redesign"];
  const activeMeta = (): ProjectMeta => metaFor(nav.get());

  const tasks = signal<ProjectTask[]>([
    { id: "t-1", project: "Checkout redesign", title: "Ship Apple Pay express checkout sheet", assignee: "Jasmine Brooks", due: "Nov 18", done: signal(true) },
    { id: "t-2", project: "Checkout redesign", title: "Verify idempotency keys across retry queue", assignee: "Daniel Kim", due: "Nov 22", done: signal(true) },
    { id: "t-3", project: "Checkout redesign", title: "Add Shop Pay & Link saved wallet autofill", assignee: "Marcus Chen", due: "Nov 28", done: signal(false) },
    { id: "t-4", project: "Checkout redesign", title: "Roll out postcode validation in UK & DE", assignee: "Chloe Nguyen", due: "Dec 03", done: signal(false) },
    { id: "t-5", project: "Checkout redesign", title: "Run final load test at 3x Black Friday RPS", assignee: "Hannah Walsh", due: "Dec 09", done: signal(false) },
    { id: "t-6", project: "Mobile app 3.0", title: "Adopt WebAuthn passkey prompt on iOS 19", assignee: "Marcus Chen", due: "Dec 14", done: signal(true) },
    { id: "t-7", project: "Mobile app 3.0", title: "Measure cold launch shader cache warm time", assignee: "Daniel Kim", due: "Dec 20", done: signal(false) },
    { id: "t-8", project: "Partner API", title: "Publish OpenAPI 3.1 webhook schema", assignee: "Daniel Kim", due: "Dec 11", done: signal(true) },
    { id: "t-9", project: "Partner API", title: "Add per-tenant token bucket limiter", assignee: "Jasmine Brooks", due: "Dec 15", done: signal(false) },
    { id: "t-10", project: "Brand refresh", title: "Ship light & dark hero collage assets", assignee: "Chloe Nguyen", due: "Nov 26", done: signal(true) },
    { id: "t-11", project: "Brand refresh", title: "Audit WCAG contrast across 8 accent palettes", assignee: "Jasmine Brooks", due: "Nov 29", done: signal(false) },
  ]);

  const events = signal<ProjectEvent[]>([
    { id: "ev-1", actor: "Jasmine Brooks", title: "Updated launch readiness checklist", description: "Confirmed Stripe Radar webhook latency < 45ms", time: "18m ago", tone: "success", icon: "CheckCircle2" },
    { id: "ev-2", actor: "Daniel Kim", title: "Merged idempotency-v3 PR #418", description: "Added collision guard on payment_intent retries", time: "2h ago", tone: "info", icon: "GitMerge" },
    { id: "ev-3", actor: "Marcus Chen", title: "Attached Shop Pay wallet QA trace", description: "Verified 1-click return flow on iOS Safari", time: "5h ago", tone: "neutral", icon: "Paperclip" },
    { id: "ev-4", actor: "Chloe Nguyen", title: "Flagged UK postcode edge case", description: "Added fallback parser for BFPO postal codes", time: "Yesterday", tone: "warning", icon: "AlertTriangle" },
  ]);

  const visibleTasks = (): ProjectTask[] => {
    const cur = nav.get();
    const all = tasks.get();
    if (cur === "Home" || cur === "Inbox") return all;
    if (cur === "My tasks") return all.filter((task) => task.assignee === "Jasmine Brooks");
    return all.filter((task) => task.project === cur);
  };
  const doneCount = (): number => visibleTasks().filter((task) => task.done.get()).length;
  const openCount = (): number => visibleTasks().length - doneCount();
  const completeRatio = (): number => {
    const vt = visibleTasks();
    if (vt.length === 0) return 0;
    return doneCount() / vt.length;
  };
  const completePct = (): number => Math.floor(completeRatio() * 100 + 0.5);
  const openTasksFor = (member: string): number =>
    visibleTasks().filter((task) => task.assignee === member && !task.done.get()).length;

  const pageTitle = () => {
    const cur = nav.get();
    if (cur === "Home" || cur === "My tasks" || cur === "Inbox") return cur;
    return activeMeta().name;
  };
  const pageSubtitle = () => {
    const cur = nav.get();
    if (cur === "Home") return "Portfolio pulse across all 4 active product initiatives.";
    if (cur === "My tasks") return "Tasks assigned directly to Jasmine Brooks across active milestones.";
    if (cur === "Inbox") return "Recent milestone reviews, merged PRs, and team status notes.";
    return activeMeta().summary;
  };
  const toneColor = (tone: ProjectEvent["tone"]) => {
    const tk = t();
    if (tone === "success") return tk.success;
    if (tone === "info") return tk.info;
    if (tone === "warning") return tk.warning;
    return tk.textSecondary;
  };

  return (
    <>
      <ScreenShell
        label={props.label}
        style={props.style}
        height={680}
        sidebarWidth={194}
        sidebarLimits={{ firstMin: 160, firstMax: 240, secondMin: 260 }}
        collapseSignal={collapsed}
        toggleLabel="Toggle project sidebar"
        brandIcon="Compass"
        brandName="Tidewater"
        scrollContent
        scrollLabel="Project overview workspace"
        contentPadding={0}
        contentGap={0}
        toasts={toasts}
        titleLeading={
          <Text style={() => ({ fg: t().foreground, fontSize: 13.5, fontWeight: 500, noWrap: true })}>
            {() => nav.get()}
          </Text>
        }
        trailing={<TitleButton text="Share" leading="Share2" onClick={() => shareOpen.set(true)} />}
        sidebar={
          <>
            <SidebarItem label="Home" icon="Home" active={() => nav.get() === "Home"} onClick={() => nav.set("Home")} />
            <SidebarItem label="My tasks" icon="CheckSquare" badge="3" active={() => nav.get() === "My tasks"} onClick={() => nav.set("My tasks")} />
            <SidebarItem
              label="Inbox"
              icon="Inbox"
              active={() => nav.get() === "Inbox"}
              onClick={() => nav.set("Inbox")}
              trailing={<HeaderBadge label={() => String(events.get().length)} />}
            />
            <SidebarHeading text="Projects" />
            <SidebarItem label="Checkout redesign" icon="Sparkles" active={() => nav.get() === "Checkout redesign"} onClick={() => nav.set("Checkout redesign")} />
            <SidebarItem label="Mobile app 3.0" icon="Smartphone" active={() => nav.get() === "Mobile app 3.0"} onClick={() => nav.set("Mobile app 3.0")} />
            <SidebarItem label="Partner API" icon="Plug" active={() => nav.get() === "Partner API"} onClick={() => nav.set("Partner API")} />
            <SidebarItem label="Brand refresh" icon="Layers" active={() => nav.get() === "Brand refresh"} onClick={() => nav.set("Brand refresh")} />
          </>
        }
        content={
          <SplitLayout
            padding={16}
            gap={14}
            mainBasis={430}
            inspectorBasis={210}
            main={
              <>
                <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 10 }}>
                  <SegmentedControl label="Project sections" items={["Overview", "Tasks", "Activity"]} value={tab} />
                  <For each={() => [nav.get()]} key={(cur: string) => cur}>
                    {(cur: string) => (
                      <ScreenSelect
                        label="Project health"
                        options={["On track", "At risk", "Off track"]}
                        value={metaFor(cur).status}
                        style={{ w: 118, maxW: 118 }}
                        triggerStyle={{ h: 28, minH: 28, w: 118, px: 9, radius: 8 }}
                      />
                    )}
                  </For>
                </Row>

                <Column style={{ gap: 4 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 20, fontWeight: 500, letterSpacing: -0.4, noWrap: false })}>
                    {() => pageTitle()}
                  </Text>
                  <Text style={() => ({ fg: t().textSecondary, fontSize: 13, lineHeight: 1.45, noWrap: false })}>
                    {() => pageSubtitle()}
                  </Text>
                </Column>

                <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, gap: 10 }}>
                  <ScreenSurface padding={12} gap={6} radius={11} style={{ grow: 130, minW: 130 }}>
                    <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, noWrap: true })}>Complete</Text>
                    <Text style={() => ({ fg: t().foreground, fontSize: 22, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                      {() => `${completePct()}%`}
                    </Text>
                    <ProgressBar value={completeRatio} />
                  </ScreenSurface>
                  <StatCard label="Open tasks" value={() => String(openCount())} caption="in current milestone" basis={130} padding={12} />
                  <For each={() => [nav.get()]} key={(cur: string) => cur}>
                    {(cur: string) => (
                      <StatCard
                        label="Until launch"
                        value={() => metaFor(cur).days}
                        caption={() => "Target " + metaFor(cur).target}
                        basis={130}
                        padding={12}
                      />
                    )}
                  </For>
                </Row>

                <Show when={() => tab.get() === 0 || tab.get() === 1}>
                  <ScreenSurface padding={14} gap={10} radius={12}>
                    <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween" }}>
                      <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
                        Milestone tasks
                      </Text>
                      <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, fontFeatures: "tnum", noWrap: true })}>
                        {() => `${doneCount()} / ${visibleTasks().length} completed`}
                      </Text>
                    </Row>
                    <Column style={{ w: "fill", minW: 0, gap: 8 }}>
                      <For each={visibleTasks} key={(task: ProjectTask) => task.id}>
                        {(task: ProjectTask) => (
                          <Row
                            style={() => ({
                              w: "fill",
                              minW: 0,
                              direction: "horizontal",
                              align: "center",
                              justify: "spaceBetween",
                              p: 6,
                              px: 8,
                              radius: 8,
                              gap: 8,
                              bg: t().surfaceMuted,
                            })}
                          >
                            <CheckboxRow label={task.title} checked={task.done} style={{ grow: 1, minW: 0 }} />
                            <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontFeatures: "tnum", noWrap: true, shrink: 0 })}>
                              {task.due}
                            </Text>
                          </Row>
                        )}
                      </For>
                    </Column>
                    <Row style={{ w: "fill", direction: "horizontal", gap: 8 }}>
                      <Box style={{ grow: 1, minW: 0 }}>
                        <ScreenField label="Add task" value={newTaskTitle} placeholder="Add milestone task..." />
                      </Box>
                      <UIArcButton
                        text="Add task"
                        variant="secondary"
                        size="small"
                        onClick={() => {
                          const title = newTaskTitle.get().trim();
                          if (title === "") return;
                          taskSeqRef.value += 1;
                          const proj = activeMeta().name;
                          tasks.set([
                            ...tasks.get(),
                            {
                              id: `t-${taskSeqRef.value}`,
                              project: proj,
                              title,
                              assignee: "Jasmine Brooks",
                              due: "Dec 14",
                              done: signal(false),
                            },
                          ]);
                          newTaskTitle.set("");
                        }}
                        style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
                      />
                    </Row>
                  </ScreenSurface>
                </Show>

                <Show when={() => tab.get() === 0 || tab.get() === 2}>
                  <ScreenSurface padding={14} gap={10} radius={12}>
                    <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
                      Activity
                    </Text>
                    <Row style={{ w: "fill", direction: "horizontal", gap: 8 }}>
                      <Box style={{ grow: 1, minW: 0 }}>
                        <ScreenField label="Post status update" value={newUpdateText} placeholder="Share a milestone update..." />
                      </Box>
                      <UIArcButton
                        text="Post update"
                        variant="secondary"
                        size="small"
                        onClick={() => {
                          const msg = newUpdateText.get().trim();
                          if (msg === "") return;
                          taskSeqRef.value += 1;
                          events.set([
                            {
                              id: `ev-${taskSeqRef.value}`,
                              actor: "Jasmine Brooks",
                              title: msg,
                              description: "Posted to " + activeMeta().name,
                              time: "Just now",
                              tone: "info",
                              icon: "MessageSquare",
                            },
                            ...events.get(),
                          ]);
                          newUpdateText.set("");
                        }}
                        style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
                      />
                    </Row>
                    <Column label="Project activity" role="list" style={{ w: "fill", minW: 0, gap: 12 }}>
                      <For each={() => events.get()} key={(ev: ProjectEvent) => ev.id}>
                        {(ev: ProjectEvent) => (
                          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", gap: 10 }}>
                            <Box
                              style={() => ({
                                w: 28,
                                h: 28,
                                minW: 28,
                                minH: 28,
                                radius: 8,
                                align: "center",
                                justify: "center",
                                shrink: 0,
                                borderWidth: 1,
                                borderColor: t().border,
                                bg: t().surfaceMuted,
                              })}
                            >
                              <ScreenIcon name={ev.icon} size={13} style={() => ({ fg: toneColor(ev.tone) })} />
                            </Box>
                            <Column style={{ minW: 0, grow: 1, gap: 2 }}>
                              <Row style={{ direction: "horizontal", align: "center", gap: 6, wrap: true }}>
                                <Text style={() => ({ fg: t().foreground, fontSize: 11.5, fontWeight: 500, noWrap: true })}>
                                  {ev.actor}
                                </Text>
                                <Text style={() => ({ fg: t().textMuted, fontSize: 10.5, noWrap: true })}>
                                  {ev.time}
                                </Text>
                              </Row>
                              <Text style={() => ({ fg: t().foreground, fontSize: 12.5, fontWeight: 500, noWrap: false })}>
                                {ev.title}
                              </Text>
                              <Text style={() => ({ fg: t().textSecondary, fontSize: 11.5, noWrap: false })}>
                                {ev.description}
                              </Text>
                            </Column>
                          </Row>
                        )}
                      </For>
                    </Column>
                  </ScreenSurface>
                </Show>
              </>
            }
            inspector={
              <>
                <ScreenSurface padding={14} gap={10} radius={12}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 13.5, fontWeight: 500, noWrap: true })}>
                    Team
                  </Text>
                  <Column style={{ w: "fill", minW: 0, gap: 10 }}>
                    <For each={() => TEAM} key={(m: { name: string; role: string }) => m.name}>
                      {(member: { name: string; role: string }) => (
                        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
                          <Row style={{ direction: "horizontal", align: "center", gap: 8, grow: 1, minW: 0 }}>
                            <ScreenAvatar name={member.name} size="sm" />
                            <Column style={{ minW: 0, grow: 1 }}>
                              <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
                                {member.name}
                              </Text>
                              <Text style={() => ({ fg: t().textMuted, fontSize: 10.5, noWrap: true })}>
                                {member.role}
                              </Text>
                            </Column>
                          </Row>
                          <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, fontFeatures: "tnum", noWrap: true, shrink: 0 })}>
                            {() => String(openTasksFor(member.name))}
                          </Text>
                        </Row>
                      )}
                    </For>
                  </Column>
                </ScreenSurface>

                <PropertyList padding={12} gap={8} radius={12}>
                  <KeyValue label="Status" value={() => activeMeta().status.get()} />
                  <Separator />
                  <KeyValue label="Target" value={() => activeMeta().target} />
                  <Separator />
                  <KeyValue label="Cycle" value={() => activeMeta().cycle} />
                  <Separator />
                  <KeyValue label="Lead" value={() => activeMeta().lead} />
                </PropertyList>
              </>
            }
          />
        }
      />

      <ScreenDialog
        open={shareOpen}
        title="Share project brief"
        label="Share project dialog"
        width={380}
        footer={
          <>
            <DialogButton text="Close" onClick={() => shareOpen.set(false)} />
            <DialogButton
              text="Copy project link"
              variant="primary"
              onClick={() => {
                const name = activeMeta().name;
                const url = "https://app.tidewater.dev/projects/" + pageSlug(name);
                try {
                  const navAny = navigator as any;
                  if (navAny && navAny.clipboard && navAny.clipboard.writeText) navAny.clipboard.writeText(url);
                } catch (_) {
                  // Clipboard is optional in headless previews.
                }
                shareOpen.set(false);
                toasts.push({ title: `Copied ${name} brief link`, tone: "success" });
              }}
            />
          </>
        }
      >
        <PropertyList>
          <KeyValue label="Project" value={() => activeMeta().name} />
          <Separator />
          <KeyValue label="Lead" value={() => activeMeta().lead} />
          <Separator />
          <KeyValue label="Permissions" value="Workspace read & comment" />
        </PropertyList>
      </ScreenDialog>
    </>
  );
}

function HeaderBadge(props: { label: () => string }) {
  const { t } = useScreenKit();
  return (
    <Box
      style={() => ({
        h: 18,
        minH: 18,
        minW: 18,
        px: 6,
        radius: 999,
        align: "center",
        justify: "center",
        shrink: 0,
        borderWidth: 1,
        borderColor: t().borderSubtle,
        bg: t().surfaceMuted,
      })}
    >
      <Text style={() => ({ fg: t().textSecondary, fontSize: 10.5, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
        {() => props.label()}
      </Text>
    </Box>
  );
}
