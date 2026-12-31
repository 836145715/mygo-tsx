import { Box, ButtonBase, Column, For, Row, ScrollView, Show, Text, createRef, effect, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle } from "@mygo-tsx/core";
import { UIArcButton } from "../uiarc/button";
import { Badge } from "../components/badge";
import { mixOklab } from "../theme";
import { ScreenIcon } from "./icons";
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
  Separator,
  SidebarHeading,
  SidebarItem,
  TitleButton,
  pageSlug,
  useScreenKit,
  useScreenToasts,
  type CompositionBaseProps,
} from "./shared";

export interface KanbanBoardScreenProps extends CompositionBaseProps {}

interface KanbanIssue {
  id: string;
  project: string;
  title: string;
  column: number;
  priority: string;
  tag: string;
  assignee: string;
  notes: string;
  subtasks: string[];
  comments: string[];
}

const COL_NAMES = ["Backlog", "Todo", "In progress", "In review"];
const COL_ICONS = ["CircleDashed", "Circle", "Timer", "Eye"];
const ASSIGNEES = ["Maya Lin", "Alex Rivera", "Sam Chen", "Chloe Nguyen", "Daniel Kim"];

function sampleIssues(): KanbanIssue[] {
  return [
    { id: "CHK-221", project: "Checkout v3", title: "Save cards for later with network tokens", column: 0, priority: "High", tag: "Backend", assignee: "Maya Lin", notes: "Integrate Visa/MC network token provisioning with vault rotation.", subtasks: ["Tokenize PAN on submit", "Verify fallback on expired cryptogram"], comments: [] },
    { id: "CHK-222", project: "Checkout v3", title: "Address autocomplete for UK postcodes", column: 0, priority: "Medium", tag: "Frontend", assignee: "Alex Rivera", notes: "Support BFPO and Royal Mail PAF edge formats.", subtasks: [], comments: [] },
    { id: "CHK-210", project: "Checkout v3", title: "Apple Pay sheet on product pages", column: 1, priority: "Urgent", tag: "Frontend", assignee: "Sam Chen", notes: "Bypass cart screen for single-SKU express buy.", subtasks: [], comments: [] },
    { id: "CHK-214", project: "Checkout v3", title: "Retry 3DS challenge when bank times out", column: 1, priority: "High", tag: "Security", assignee: "Chloe Nguyen", notes: "Surface crisp recovery modal if ACS iframe exceeds 15s.", subtasks: [], comments: [] },
    { id: "CHK-208", project: "Checkout v3", title: "Split billing and shipping into separate steps", column: 2, priority: "High", tag: "Frontend", assignee: "Maya Lin", notes: "Keep single-page feel while reducing cognitive load.", subtasks: [], comments: [] },
    { id: "CHK-211", project: "Checkout v3", title: "Idempotency keys for payment intents", column: 2, priority: "Urgent", tag: "Backend", assignee: "Daniel Kim", notes: "Deduplicate client retries within 24h window.", subtasks: [], comments: [] },
    { id: "CHK-201", project: "Checkout v3", title: "Express checkout with Shop Pay and Link", column: 3, priority: "Medium", tag: "Payments", assignee: "Sam Chen", notes: "Ready for release flag rollout at 25% traffic.", subtasks: [], comments: [] },
    { id: "CHK-204", project: "Checkout v3", title: "Fraud score webhook from Stripe Radar", column: 3, priority: "High", tag: "Security", assignee: "Daniel Kim", notes: "Persist risk evaluation before capture.", subtasks: [], comments: [] },
    { id: "IOS-104", project: "iOS 4.2", title: "Dynamic Island live order tracker", column: 0, priority: "High", tag: "Frontend", assignee: "Maya Lin", notes: "", subtasks: [], comments: [] },
    { id: "IOS-108", project: "iOS 4.2", title: "Passkey biometric sign-in sheet", column: 1, priority: "Urgent", tag: "Security", assignee: "Sam Chen", notes: "", subtasks: [], comments: [] },
    { id: "IOS-112", project: "iOS 4.2", title: "Reduce cold launch Metal shader compile", column: 2, priority: "Medium", tag: "Backend", assignee: "Daniel Kim", notes: "", subtasks: [], comments: [] },
    { id: "PAY-301", project: "Payments API", title: "SEPA instant webhook signature v2", column: 1, priority: "Urgent", tag: "Payments", assignee: "Maya Lin", notes: "", subtasks: [], comments: [] },
    { id: "PAY-309", project: "Payments API", title: "Rate limit burst tokens for sandbox", column: 2, priority: "Medium", tag: "Backend", assignee: "Chloe Nguyen", notes: "", subtasks: [], comments: [] },
    { id: "DS-402", project: "Design system", title: "Oklab contrast tokens for data tables", column: 1, priority: "High", tag: "Frontend", assignee: "Alex Rivera", notes: "", subtasks: [], comments: [] },
    { id: "DS-407", project: "Design system", title: "Spring collapse motion for Scaffold", column: 3, priority: "Medium", tag: "Frontend", assignee: "Maya Lin", notes: "", subtasks: [], comments: [] },
  ];
}

const PRIORITY_TONE: Record<string, "danger" | "warning" | "info" | "neutral"> = {
  Urgent: "danger",
  High: "warning",
  Medium: "info",
  Low: "neutral",
};

/** Source kanban board: Larkspur issue tracker (screens_projects.go). */
export function KanbanBoardScreen(props: KanbanBoardScreenProps = {}) {
  const { t } = useScreenKit();
  const toasts = useScreenToasts();
  const nav = signal("Checkout v3");
  const collapsed = signal(false);
  const query = signal("");
  const priorityFilter = signal("All");
  const dialogOpen = signal(false);
  const shareOpen = signal(false);
  const detailOpen = signal(false);
  const selectedCardID = signal("");
  const draftTitle = signal("");
  const draftPriority = signal("High");
  const draftColumn = signal("Todo");
  const draftTag = signal("Backend");
  const draftAssignee = signal("Maya Lin");
  const draftErr = signal("");
  const issues = signal<KanbanIssue[]>(sampleIssues());
  let issueSeq = 224;
  const laneRefs = COL_NAMES.map(() => createRef<NodeHandle>());
  const dragCard = signal("");
  const dragFromLane = signal(-1);
  const dropLane = signal(-1);
  const dragging = signal(false);
  let dragStartX = 0;
  let dragStartY = 0;
  let suppressClick = false;
  effect(() => {
    for (const ref of laneRefs) {
      if (ref.current) ref.current.bounds();
    }
  });
  const pointerPoint = (ev: EventPayload): [number, number] => {
    const wx = Number(ev.windowX);
    const wy = Number(ev.windowY);
    if (Number.isFinite(wx) && Number.isFinite(wy)) return [wx, wy];
    return [Number(ev.x) || 0, Number(ev.y) || 0];
  };
  const laneAtPoint = (x: number, y: number): number => {
    let best = -1;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < laneRefs.length; i++) {
      const ref = laneRefs[i];
      const b = ref.current ? ref.current.bounds() : null;
      if (!b) continue;
      const inside = x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height;
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      const dist = inside ? 0 : Math.hypot(x - cx, y - cy);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    return best;
  };
  const resetDrag = () => {
    dragCard.set("");
    dragFromLane.set(-1);
    dropLane.set(-1);
    dragging.set(false);
  };
  const cardPointer = (card: KanbanIssue, ci: number) => (ev: EventPayload) => {
    const kind = String(ev.kind || "");
    if (kind === "press") {
      if (ev.button !== undefined && Number(ev.button) !== 0) return;
      for (const ref of laneRefs) {
        if (ref.current) ref.current.bounds();
      }
      suppressClick = false;
      const [px, py] = pointerPoint(ev);
      dragStartX = px;
      dragStartY = py;
      dragCard.set(card.id);
      dragFromLane.set(ci);
      dropLane.set(ci);
      dragging.set(false);
      return;
    }
    if (dragCard.get() !== card.id) return;
    if (kind === "move") {
      const [px, py] = pointerPoint(ev);
      if (!dragging.get()) {
        if (Math.hypot(px - dragStartX, py - dragStartY) < 4) return;
        dragging.set(true);
      }
      const target = laneAtPoint(px, py);
      if (target >= 0) {
        dropLane.set(target);
      } else {
        const from = dragFromLane.get();
        const laneStep = 284 + 12;
        const fallback = Math.max(0, Math.min(COL_NAMES.length - 1, from + Math.round((px - dragStartX) / laneStep)));
        dropLane.set(fallback);
      }
      return;
    }
    if (kind === "release") {
      if (dragging.get()) {
        const target = dropLane.get();
        const id = dragCard.get();
        const from = dragFromLane.get();
        resetDrag();
        suppressClick = true;
        if (target >= 0 && id !== "" && target !== from) {
          moveIssueToColumn(id, target);
          toasts.push({ title: `Moved ${id} to ${COL_NAMES[target]}`, tone: "success" });
        }
        return;
      }
      resetDrag();
      return;
    }
    if (kind === "cancel") resetDrag();
  };

  const matchesView = (it: KanbanIssue, activeNav: string): boolean => {
    if (activeNav === "My issues") return it.assignee === "Maya Lin";
    if (activeNav === "Current cycle") return it.project === "Checkout v3" || it.priority === "Urgent";
    if (activeNav === "All issues") return true;
    return it.project === activeNav;
  };
  const matchesIssue = (it: KanbanIssue, activeNav: string, q: string, prio: string): boolean => {
    if (!matchesView(it, activeNav)) return false;
    if (prio !== "All" && it.priority !== prio) return false;
    const trimmed = q.trim().toLowerCase();
    if (trimmed === "") return true;
    const hay = `${it.id} ${it.title} ${it.tag} ${it.assignee}`.toLowerCase();
    return hay.includes(trimmed);
  };
  const visibleColumnIssues = (ci: number): KanbanIssue[] =>
    issues.get().filter((it) => it.column === ci && matchesIssue(it, nav.get(), query.get(), priorityFilter.get()));
  const totalVisibleCount = (): number =>
    issues.get().filter((it) => matchesIssue(it, nav.get(), query.get(), priorityFilter.get())).length;
  const currentIssue = (id: string): KanbanIssue | undefined => issues.get().find((it) => it.id === id);

  const updateIssue = (id: string, fn: (it: KanbanIssue) => void) => {
    const cur = issues.get().map((it) => {
      if (it.id !== id) return it;
      const copy = { ...it, subtasks: it.subtasks.slice(), comments: it.comments.slice() };
      fn(copy);
      return copy;
    });
    issues.set(cur);
  };
  const moveIssueToColumn = (id: string, targetCol: number) => {
    if (targetCol < 0 || targetCol >= COL_NAMES.length) return;
    updateIssue(id, (it) => {
      it.column = targetCol;
    });
  };
  const reorderIssueWithinColumn = (id: string, delta: number) => {
    const cur = issues.get().slice();
    const idx = cur.findIndex((it) => it.id === id);
    if (idx < 0) return;
    const col = cur[idx].column;
    let swapIdx = -1;
    if (delta < 0) {
      for (let i = idx - 1; i >= 0; i--) if (cur[i].column === col) { swapIdx = i; break; }
    } else {
      for (let i = idx + 1; i < cur.length; i++) if (cur[i].column === col) { swapIdx = i; break; }
    }
    if (swapIdx >= 0) {
      const tmp = cur[idx];
      cur[idx] = cur[swapIdx];
      cur[swapIdx] = tmp;
      issues.set(cur);
    }
  };
  const submitNewIssue = () => {
    const title = draftTitle.get().trim();
    if (title === "") {
      draftErr.set("Enter an issue title.");
      return;
    }
    const colIdx = Math.max(0, COL_NAMES.indexOf(draftColumn.get()));
    issueSeq += 1;
    let proj = nav.get();
    let prefix = "CHK";
    if (proj === "iOS 4.2") prefix = "IOS";
    else if (proj === "Payments API") prefix = "PAY";
    else if (proj === "Design system") prefix = "DS";
    else proj = "Checkout v3";
    const newCard: KanbanIssue = {
      id: `${prefix}-${issueSeq}`,
      project: proj,
      title,
      column: colIdx,
      priority: draftPriority.get(),
      tag: draftTag.get(),
      assignee: draftAssignee.get(),
      notes: "",
      subtasks: [],
      comments: [],
    };
    issues.set([newCard, ...issues.get()]);
    draftTitle.set("");
    draftErr.set("");
    dialogOpen.set(false);
    toasts.push({ title: `Created ${newCard.id} in ${COL_NAMES[colIdx]}`, tone: "success" });
  };

  const openNewIssue = (column?: string) => {
    if (column) draftColumn.set(column);
    draftErr.set("");
    dialogOpen.set(true);
  };

  return (
    <>
      <ScreenShell
        label={props.label}
        style={props.style}
        height={680}
        sidebarWidth={174}
        sidebarLimits={{ firstMin: 145, firstMax: 220, secondMin: 260 }}
        collapseSignal={collapsed}
        toggleLabel="Toggle kanban sidebar"
        brandIcon="Kanban"
        brandName="Larkspur"
        scrollContent={false}
        contentPadding={0}
        contentGap={0}
        toasts={toasts}
        titleLeading={
          <Row style={{ direction: "horizontal", align: "center", gap: 8 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13.5, fontWeight: 500, noWrap: true })}>
              {() => nav.get()}
            </Text>
            <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, fontFeatures: "tnum", noWrap: true })}>
              {() => `${totalVisibleCount()} issues`}
            </Text>
          </Row>
        }
        trailing={
          <>
            <TitleButton text="Share" leading="Share2" onClick={() => shareOpen.set(true)} />
            <TitleButton text="New issue" leading="Plus" variant="primary" onClick={() => openNewIssue()} />
          </>
        }
        sidebar={
          <>
            <SidebarItem label="My issues" icon="UserCheck" badge="4" active={() => nav.get() === "My issues"} onClick={() => nav.set("My issues")} />
            <SidebarItem label="Current cycle" icon="RefreshCw" active={() => nav.get() === "Current cycle"} onClick={() => nav.set("Current cycle")} />
            <SidebarItem label="All issues" icon="Layers" active={() => nav.get() === "All issues"} onClick={() => nav.set("All issues")} />
            <SidebarHeading text="Projects" />
            <SidebarItem label="Checkout v3" icon="CreditCard" active={() => nav.get() === "Checkout v3"} onClick={() => nav.set("Checkout v3")} />
            <SidebarItem label="iOS 4.2" icon="Smartphone" active={() => nav.get() === "iOS 4.2"} onClick={() => nav.set("iOS 4.2")} />
            <SidebarItem label="Payments API" icon="Webhook" active={() => nav.get() === "Payments API"} onClick={() => nav.set("Payments API")} />
            <SidebarItem label="Design system" icon="Palette" active={() => nav.get() === "Design system"} onClick={() => nav.set("Design system")} />
          </>
        }
        content={
          <Column style={{ w: "fill", minW: 0, grow: 1, minH: 0, p: 10, px: 12, gap: 10 }}>
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 8, shrink: 0 }}>
              <SearchInput
                label="Filter issues"
                placeholder="Filter issues..."
                value={query}
                height={32}
                style={{ w: 210, minW: 160 }}
              />
              <Row style={{ direction: "horizontal", align: "center", gap: 6, wrap: true }}>
                <For each={() => ["All", "Urgent", "High", "Medium"]} key={(p: string) => p}>
                  {(p: string) => (
                    <PillOption
                      label={p}
                      ariaLabel={"Priority " + p}
                      active={() => priorityFilter.get() === p}
                      onClick={() => priorityFilter.set(p)}
                    />
                  )}
                </For>
              </Row>
            </Row>

            <ScrollView
              label="Kanban columns"
              keepScrollbars={false}
              style={() => ({ w: "fill", minW: 0, grow: 1, minH: 0, overflow: "scrollX" })}
            >
              <Row style={{ direction: "horizontal", align: "stretch", gap: 12, w: "fit", h: "fill", p: 4, px: 2, pb: 12, pt: 2 }}>
                <For each={() => COL_NAMES} key={(title: string) => title}>
                  {(title: string, ci: number) => (
                    <Column
                      ref={laneRefs[ci]}
                      label={"Kanban column " + title}
                      style={() => {
                        const isDrop = () => dragging.get() && dropLane.get() === ci;
                        return {
                          w: 284,
                          minW: 284,
                          shrink: 0,
                          h: "fill",
                          minH: 0,
                          p: 10,
                          radius: 12,
                          borderWidth: 1.5,
                          gap: 8,
                          bg: isDrop() ? mixOklab(t().surfaceMuted, t().foreground, 0.06) : t().surfaceMuted,
                          borderColor: isDrop() ? t().foreground : t().borderSubtle,
                        };
                      }}
                    >
                      <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween", px: 2, shrink: 0 }}>
                        <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
                          <ScreenColIcon name={COL_ICONS[ci]} />
                          <Text style={() => ({ fg: t().foreground, fontSize: 12.5, fontWeight: 500, noWrap: true })}>
                            {title}
                          </Text>
                          <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontFeatures: "tnum", noWrap: true })}>
                            {() => String(visibleColumnIssues(ci).length)}
                          </Text>
                        </Row>
                        <UIArcButton
                          text=""
                          label={"Add to " + title}
                          leading={<ScreenPlus />}
                          variant="ghost"
                          size="small"
                          onClick={() => openNewIssue(title)}
                          style={{ w: 24, h: 24, minH: 24, minW: 24, p: 0, radius: 6 }}
                        />
                      </Row>
                      <ScrollView
                        label={title + " cards"}
                        keepScrollbars={false}
                        style={() => ({ w: "fill", minW: 0, grow: 1, minH: 0, overflow: "scroll" })}
                      >
                        <Column style={{ w: "fill", minW: 0, minH: 140, gap: 8, p: 2, pb: 10 }}>
                          <Show when={() => visibleColumnIssues(ci).length === 0}>
                            <Box
                              style={() => ({
                                w: "fill",
                                minH: 104,
                                radius: 10,
                                borderWidth: 1,
                                borderColor: t().borderSubtle,
                                align: "center",
                                justify: "center",
                                p: 12,
                              })}
                            >
                              <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, noWrap: true })}>
                                Drop issues here
                              </Text>
                            </Box>
                          </Show>
                          <For each={() => visibleColumnIssues(ci)} key={(it: KanbanIssue) => it.id}>
                            {(initial: KanbanIssue) => {
                              const live = () => currentIssue(initial.id) || initial;
                              return (
                                <ButtonBase
                                  role="button"
                                  label={`${initial.id} ${initial.title}`}
                                  onPointer={cardPointer(initial, ci)}
                                  onClick={() => {
                                    if (suppressClick) {
                                      suppressClick = false;
                                      return;
                                    }
                                    selectedCardID.set(initial.id);
                                    detailOpen.set(true);
                                  }}
                                  style={() => ({
                                    direction: "vertical",
                                    align: "start",
                                    w: "fill",
                                    minW: 0,
                                    p: 10,
                                    radius: 10,
                                    borderWidth: 1,
                                    gap: 8,
                                    cursor: "pointer",
                                    bg: t().surface,
                                    opacity: dragging.get() && dragCard.get() === initial.id ? 0.35 : 1,
                                    borderColor:
                                      selectedCardID.get() === initial.id && detailOpen.get()
                                        ? t().foreground
                                        : dragging.get() && dropLane.get() === ci && dragCard.get() === initial.id
                                        ? t().borderStrong
                                        : t().border,
                                    hover: { borderColor: t().borderStrong },
                                  })}
                                >
                                  <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween", gap: 4 }}>
                                    <Text style={() => ({ fg: t().textMuted, fontSize: 10.5, fontFamily: "monospace", fontFeatures: "tnum", noWrap: true })}>
                                      {initial.id}
                                    </Text>
                                    <Badge tone={PRIORITY_TONE[live().priority] || "neutral"} size="small" pill>
                                      {() => live().priority}
                                    </Badge>
                                  </Row>
                                  <Text style={() => ({ fg: t().foreground, fontSize: 12.5, fontWeight: 500, lineHeight: 1.35, noWrap: false, w: "fill" })}>
                                    {() => live().title}
                                  </Text>
                                  <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween", gap: 4, minW: 0 }}>
                                    <Row style={{ direction: "horizontal", align: "center", gap: 6, minW: 0, grow: 1 }}>
                                      <ScreenAvatar name={live().assignee} size="sm" />
                                      <Badge tone="neutral" size="small">{() => live().tag}</Badge>
                                    </Row>
                                    <ScreenIconLocal name="GripVertical" size={13} />
                                  </Row>
                                </ButtonBase>
                              );
                            }}
                          </For>
                        </Column>
                      </ScrollView>
                    </Column>
                  )}
                </For>
              </Row>
            </ScrollView>
          </Column>
        }
      />

      <ScreenDrawer open={detailOpen} title="Issue details" label="Kanban issue drawer" width={400}>
        <Show when={() => selectedCardID.get() !== ""}>
          <For each={() => [selectedCardID.get()]} key={(id: string) => id}>
            {(id: string) => (
              <IssueDetailBody
                id={id}
                card={currentIssue(id)}
                onUpdate={(fn) => updateIssue(id, fn)}
                onMoveTo={(col) => moveIssueToColumn(id, col)}
                onMoveUp={() => reorderIssueWithinColumn(id, -1)}
                onMoveDown={() => reorderIssueWithinColumn(id, 1)}
                onDelete={() => {
                  const deleted = currentIssue(id);
                  if (!deleted) return;
                  issues.set(issues.get().filter((it) => it.id !== id));
                  detailOpen.set(false);
                  toasts.push({
                    title: "Deleted " + deleted.id,
                    action: "Undo",
                    onAction: () => issues.set([deleted, ...issues.get()]),
                  });
                }}
                onToast={(title) => toasts.push({ title, tone: "success" })}
              />
            )}
          </For>
        </Show>
      </ScreenDrawer>

      <ScreenDialog
        open={shareOpen}
        title="Share board"
        description="Invite teammates or copy a direct link to this project board."
        label="Share kanban dialog"
        width={380}
        footer={
          <>
            <DialogButton text="Close" onClick={() => shareOpen.set(false)} />
            <DialogButton
              text="Copy board link"
              variant="primary"
              onClick={() => {
                const url = "https://app.larkspur.dev/boards/" + pageSlug(nav.get());
                try {
                  const navAny = navigator as any;
                  if (navAny && navAny.clipboard && navAny.clipboard.writeText) navAny.clipboard.writeText(url);
                } catch (_) {
                  // Clipboard is optional in headless previews.
                }
                shareOpen.set(false);
                toasts.push({ title: "Copied board link", tone: "success" });
              }}
            />
          </>
        }
      >
        <PropertyList>
          <KeyValue label="Project" value={() => nav.get()} />
          <Separator />
          <KeyValue label="Access" value="Workspace members · Can edit" />
        </PropertyList>
      </ScreenDialog>

      <ScreenDialog
        open={dialogOpen}
        title="Create issue"
        description="Add a new issue directly into the active project."
        label="New issue dialog"
        width={420}
        footer={
          <>
            <DialogButton text="Cancel" onClick={() => dialogOpen.set(false)} />
            <DialogButton text="Create issue" variant="primary" onClick={submitNewIssue} />
          </>
        }
      >
        <Column style={{ w: "fill", minW: 0, gap: 12 }}>
          <ScreenField label="Issue title" value={draftTitle} placeholder="e.g. Support SEPA direct debit fallback" />
          <FieldError error={draftErr} />
          <Row style={{ w: "fill", direction: "horizontal", gap: 10, wrap: true }}>
            <ScreenSelectField label="Status column" options={COL_NAMES} value={draftColumn} style={{ grow: 1, minW: 130 }} />
            <ScreenSelectField label="Priority" options={["Urgent", "High", "Medium", "Low"]} value={draftPriority} style={{ grow: 1, minW: 120 }} />
          </Row>
          <Row style={{ w: "fill", direction: "horizontal", gap: 10, wrap: true }}>
            <ScreenSelectField label="Tag" options={["Backend", "Frontend", "Security", "Payments"]} value={draftTag} style={{ grow: 1, minW: 130 }} />
            <ScreenSelectField label="Assignee" options={ASSIGNEES} value={draftAssignee} style={{ grow: 1, minW: 130 }} />
          </Row>
        </Column>
      </ScreenDialog>
    </>
  );
}

function ScreenColIcon(props: { name: string }) {
  return <ScreenIcon name={props.name} size={13} />;
}

function ScreenIconLocal(props: { name: string; size: number }) {
  return <ScreenIcon name={props.name} size={props.size} />;
}

function ScreenPlus() {
  return <ScreenIcon name="Plus" size={13} />;
}

function IssueDetailBody(props: {
  id: string;
  card: KanbanIssue | undefined;
  onUpdate: (fn: (it: KanbanIssue) => void) => void;
  onMoveTo: (col: number) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  onToast: (title: string) => void;
}) {
  const { t } = useScreenKit();
  const card = props.card;
  if (!card) return null;
  const titleSig = signal(card.title);
  const colSig = signal(COL_NAMES[card.column] || "Backlog");
  const prioSig = signal(card.priority);
  const assgSig = signal(card.assignee);
  const notesSig = signal(card.notes);
  const newComment = signal("");
  const comments = signal(card.comments.slice());

  return (
    <Column style={{ w: "fill", minW: 0, gap: 14 }}>
      <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween" }}>
        <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontWeight: 500, fontFamily: "monospace", noWrap: true })}>
          {props.id}
        </Text>
        <Row style={{ direction: "horizontal", gap: 4 }}>
          <UIArcButton text="Move up" variant="ghost" size="small" onClick={props.onMoveUp} style={{ minH: 26, h: 26, px: 8, radius: 8, fontSize: 11.5 }} />
          <UIArcButton text="Move down" variant="ghost" size="small" onClick={props.onMoveDown} style={{ minH: 26, h: 26, px: 8, radius: 8, fontSize: 11.5 }} />
        </Row>
      </Row>

      <ScreenField
        label="Title"
        value={titleSig}
        onSubmit={() => {
          const v = titleSig.get().trim();
          if (v !== "") props.onUpdate((it) => { it.title = v; });
        }}
      />

      <Row style={{ w: "fill", direction: "horizontal", gap: 10, wrap: true }}>
        <ScreenSelectField
          label="Issue status"
          options={COL_NAMES}
          value={colSig}
          style={{ grow: 1, minW: 130 }}
          onChange={(next: string) => {
            const idx = COL_NAMES.indexOf(next);
            if (idx >= 0) props.onMoveTo(idx);
          }}
        />
        <ScreenSelectField
          label="Issue priority"
          options={["Urgent", "High", "Medium", "Low"]}
          value={prioSig}
          style={{ grow: 1, minW: 120 }}
          onChange={(next: string) => props.onUpdate((it) => { it.priority = next; })}
        />
      </Row>

      <ScreenSelectField
        label="Assignee"
        options={ASSIGNEES}
        value={assgSig}
        onChange={(next: string) => props.onUpdate((it) => { it.assignee = next; })}
      />

      <ScreenField label="Description" value={notesSig} multiline rows={3} />

      <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween" }}>
        <UIArcButton
          text="Apply title & notes"
          variant="secondary"
          size="small"
          onClick={() => {
            props.onUpdate((it) => {
              const v = titleSig.get().trim();
              if (v !== "") it.title = v;
              it.notes = notesSig.get();
            });
            props.onToast("Updated " + props.id);
          }}
          style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
        />
        <UIArcButton
          text="Delete issue"
          variant="danger"
          size="small"
          onClick={props.onDelete}
          style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
        />
      </Row>

      <Separator />
      <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontWeight: 500, noWrap: true })}>
        Activity &amp; comments
      </Text>
      <For each={() => comments.get()} key={(cm: string, i: number) => i + ":" + cm}>
        {(cm: string) => (
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, p: 6, px: 8, radius: 8, bg: t().surfaceMuted, noWrap: false })}>
            {cm}
          </Text>
        )}
      </For>
      <Row style={{ w: "fill", direction: "horizontal", gap: 6 }}>
        <Box style={{ grow: 1, minW: 0 }}>
          <ScreenField label="Add comment" value={newComment} placeholder="Leave a comment..." />
        </Box>
        <UIArcButton
          text="Post"
          variant="secondary"
          size="small"
          onClick={() => {
            const c = newComment.get().trim();
            if (c === "") return;
            const next = [...comments.get(), "Maya Lin: " + c];
            comments.set(next);
            props.onUpdate((it) => { it.comments = next.slice(); });
            newComment.set("");
          }}
          style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
        />
      </Row>
    </Column>
  );
}
