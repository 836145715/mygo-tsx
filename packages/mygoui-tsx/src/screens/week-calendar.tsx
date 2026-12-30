import { ButtonBase, Column, For, Row, ScrollView, Show, Text, signal } from "@mygo-tsx/core";
import { UIArcButton } from "../uiarc/button";
import { UIArcCalendar } from "../uiarc/calendar";
import { Badge } from "../components/badge";
import { alpha } from "../theme";
import {
  CheckboxRow,
  DialogButton,
  FieldError,
  KeyValue,
  PropertyList,
  ScreenDialog,
  ScreenDrawer,
  ScreenField,
  ScreenSelectField,
  ScreenShell,
  ScreenSurface,
  SegmentedControl,
  Separator,
  TitleButton,
  useScreenKit,
  useScreenToasts,
  type CompositionBaseProps,
} from "./shared";

export interface WeekCalendarScreenProps extends CompositionBaseProps {}

interface CalEvent {
  id: string;
  title: string;
  day: string;
  hour: string;
  duration: string;
  calendar: string;
  rsvp: string;
  location: string;
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const HOURS = ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00"];

const INITIAL_EVENTS: CalEvent[] = [
  { id: "ev-1", title: "Architecture sync", day: "Mon", hour: "10:00", duration: "60m", calendar: "Engineering", rsvp: "Accepted", location: "Room 4B / Meet" },
  { id: "ev-2", title: "Deep work: WASM budget", day: "Tue", hour: "09:00", duration: "120m", calendar: "Focus", rsvp: "Accepted", location: "No meetings" },
  { id: "ev-3", title: "Design crit: Screens", day: "Wed", hour: "11:00", duration: "45m", calendar: "Product", rsvp: "Tentative", location: "Figma Live" },
  { id: "ev-4", title: "Incident retro", day: "Thu", hour: "14:00", duration: "60m", calendar: "Engineering", rsvp: "Accepted", location: "Huddle #ops" },
  { id: "ev-5", title: "Q4 roadmap lock", day: "Fri", hour: "10:00", duration: "60m", calendar: "Product", rsvp: "Accepted", location: "Main stage" },
];

function monthShort(monthIndex: number): string {
  return ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][monthIndex] || "Jan";
}

/** Source week calendar: Calendar scheduling workspace (screens_operations.go). */
export function WeekCalendarScreen(props: WeekCalendarScreenProps = {}) {
  const { t } = useScreenKit();
  const toasts = useScreenToasts();
  const selectedDate = signal("2026-10-14");
  const collapsed = signal(false);
  const viewMode = signal(0);
  const weekOffset = signal(0);
  const showEng = signal(true);
  const showProd = signal(true);
  const showFocus = signal(true);
  const detailOpen = signal(false);
  const createOpen = signal(false);
  const activeEventID = signal("ev-1");
  const draftTitle = signal("");
  const draftDay = signal("Wed");
  const draftHour = signal("14:00");
  const draftCal = signal("Engineering");
  const draftErr = signal("");
  const events = signal<CalEvent[]>(INITIAL_EVENTS);
  let nextEvSeq = 6;

  const visibleEvents = (): CalEvent[] =>
    events.get().filter(
      (ev) =>
        (ev.calendar === "Engineering" && showEng.get()) ||
        (ev.calendar === "Product" && showProd.get()) ||
        (ev.calendar === "Focus" && showFocus.get())
    );
  const findEvent = (id: string): CalEvent | undefined => events.get().find((ev) => ev.id === id);
  const updateEvent = (id: string, fn: (ev: CalEvent) => void) => {
    events.set(
      events.get().map((ev) => {
        if (ev.id !== id) return ev;
        const copy = { ...ev };
        fn(copy);
        return copy;
      })
    );
  };
  const calColor = (cal: string): string => {
    if (cal === "Product") return t().accent;
    if (cal === "Focus") return t().success;
    return t().info;
  };
  const weekRange = (): string => {
    const startMs = Date.UTC(2026, 9, 12) + weekOffset.get() * 7 * 86400000;
    const start = new Date(startMs);
    const end = new Date(startMs + 4 * 86400000);
    return `${monthShort(start.getUTCMonth())} ${start.getUTCDate()}–${end.getUTCDate()}`;
  };
  const slotEvents = (day: string, hour: string): CalEvent[] =>
    visibleEvents().filter((ev) => ev.day === day && ev.hour === hour);

  const openCreate = (day?: string, hour?: string) => {
    if (day) draftDay.set(day);
    if (hour) draftHour.set(hour);
    draftTitle.set("");
    draftErr.set("");
    createOpen.set(true);
  };

  return (
    <>
      <ScreenShell
        label={props.label}
        style={props.style}
        height={660}
        sidebarWidth={320}
        sidebarLimits={{ firstMin: 248, firstMax: 360, secondMin: 260 }}
        collapseSignal={collapsed}
        toggleLabel="Toggle roadmap sidebar"
        brandIcon="CalendarDays"
        brandName="Calendar"
        scrollContent
        scrollLabel="Calendar schedule"
        contentPadding={0}
        contentGap={0}
        toasts={toasts}
        titleLeading={
          <>
            <UIArcButton
              text="Today"
              variant="secondary"
              size="small"
              onClick={() => weekOffset.set(0)}
              style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
            />
            <UIArcButton
              text=""
              label="Prev week"
              leading={<ScreenChevron dir="left" />}
              variant="ghost"
              size="small"
              onClick={() => weekOffset.set(weekOffset.get() - 1)}
              style={{ minH: 30, h: 30, px: 8, radius: 9 }}
            />
            <UIArcButton
              text=""
              label="Next week"
              leading={<ScreenChevron dir="right" />}
              variant="ghost"
              size="small"
              onClick={() => weekOffset.set(weekOffset.get() + 1)}
              style={{ minH: 30, h: 30, px: 8, radius: 9 }}
            />
            <Text style={() => ({ fg: t().foreground, fontSize: 13.5, fontWeight: 500, noWrap: true })}>
              {() => weekRange()}
            </Text>
          </>
        }
        trailing={
          <>
            <SegmentedControl label="Calendar view" items={["Week", "Agenda"]} value={viewMode} />
            <TitleButton text="New event" variant="primary" onClick={() => openCreate()} />
          </>
        }
        sidebar={
          <Column style={{ w: "fill", minW: 0, gap: 12 }}>
            <UIArcCalendar label="Mini month calendar" value={selectedDate} style={{ maxW: "fill" }} />
            <Separator />
            <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
              Calendars
            </Text>
            <CheckboxRow label="Engineering" checked={showEng} />
            <CheckboxRow label="Product" checked={showProd} />
            <CheckboxRow label="Focus time" checked={showFocus} />
          </Column>
        }
        content={
          <Column style={{ w: "fill", minW: 0, p: 14, px: 16, gap: 12 }}>
            <Show when={() => viewMode.get() === 1}>
              <Column style={{ w: "fill", minW: 0, gap: 8 }}>
                <For each={() => visibleEvents()} key={(ev: CalEvent) => ev.id}>
                  {(ev: CalEvent) => (
                    <ScreenSurface muted padding={10} gap={0} radius={10} style={{ px: 12 }}>
                      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
                        <Column style={{ gap: 2, grow: 1, minW: 0 }}>
                          <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                            {ev.title}
                          </Text>
                          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: false })}>
                            {`${ev.day} · ${ev.hour} (${ev.duration}) · ${ev.location}`}
                          </Text>
                        </Column>
                        <Badge tone="neutral" size="small" pill>{ev.rsvp}</Badge>
                        <UIArcButton
                          text="Inspect"
                          variant="secondary"
                          size="small"
                          onClick={() => {
                            activeEventID.set(ev.id);
                            detailOpen.set(true);
                          }}
                          style={{ minH: 28, h: 28, px: 9, radius: 8, fontSize: 12 }}
                        />
                      </Row>
                    </ScreenSurface>
                  )}
                </For>
              </Column>
            </Show>

            <Show when={() => viewMode.get() === 0}>
              <ScrollView
                label="Week calendar grid"
                keepScrollbars={false}
                style={() => ({ w: "fill", minW: 0, overflow: "scrollX" })}
              >
                <Column
                  style={() => ({
                    minW: 660,
                    w: "fill",
                    radius: 12,
                    borderWidth: 1,
                    borderColor: t().border,
                    bg: t().surface,
                    overflow: "clip",
                    gap: 0,
                  })}
                >
                  <Row
                    style={() => ({
                      w: "fill",
                      minW: 0,
                      direction: "horizontal",
                      align: "center",
                      p: 8,
                      px: 10,
                      gap: 6,
                      bg: t().surfaceMuted,
                    })}
                  >
                    <Text style={() => ({ fg: t().textMuted, fontSize: 12, w: 52, shrink: 0, noWrap: true })}>Time</Text>
                    <For each={() => DAYS} key={(d: string) => d}>
                      {(d: string) => (
                        <Row style={{ direction: "horizontal", justify: "center", grow: 1, minW: 0 }}>
                          <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
                            {d}
                          </Text>
                        </Row>
                      )}
                    </For>
                  </Row>
                  <Separator />
                  <For each={() => HOURS} key={(h: string) => h}>
                    {(hour: string) => (
                      <Column style={{ w: "fill", minW: 0, gap: 0 }}>
                        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "stretch", minH: 68, gap: 6, p: 4, px: 10 }}>
                          <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontFeatures: "tnum", w: 52, shrink: 0, noWrap: true })}>
                            {hour}
                          </Text>
                          <For each={() => DAYS} key={(d: string) => d}>
                            {(day: string) => (
                              <Column style={{ grow: 1, minW: 0, gap: 4 }}>
                                <Show when={() => slotEvents(day, hour).length === 0}>
                                  <ButtonBase
                                    role="button"
                                    label={`Schedule at ${day} ${hour}`}
                                    onClick={() => openCreate(day, hour)}
                                    style={() => ({
                                      w: "fill",
                                      h: 58,
                                      minH: 58,
                                      radius: 6,
                                      borderWidth: 0,
                                      bg: "#00000000",
                                      cursor: "pointer",
                                      hover: { bg: t().surfaceMuted },
                                    })}
                                  />
                                </Show>
                                <For each={() => slotEvents(day, hour)} key={(ev: CalEvent) => ev.id}>
                                  {(ev: CalEvent) => (
                                    <ButtonBase
                                      role="button"
                                      label={ev.title}
                                      onClick={() => {
                                        activeEventID.set(ev.id);
                                        detailOpen.set(true);
                                      }}
                                      style={() => {
                                        const c = calColor(ev.calendar);
                                        return {
                                          direction: "vertical",
                                          align: "start",
                                          w: "fill",
                                          minW: 0,
                                          p: 6,
                                          px: 8,
                                          radius: 7,
                                          borderWidth: 1,
                                          borderColor: alpha(c, 0.55),
                                          bg: alpha(c, 0.16),
                                          gap: 2,
                                          cursor: "pointer",
                                        };
                                      }}
                                    >
                                      <Text style={() => ({ fg: t().foreground, fontSize: 11.5, fontWeight: 500, noWrap: true, w: "fill" })}>
                                        {ev.title}
                                      </Text>
                                      <Text style={() => ({ fg: t().textSecondary, fontSize: 10, noWrap: true })}>
                                        {`${ev.duration} · ${ev.rsvp}`}
                                      </Text>
                                    </ButtonBase>
                                  )}
                                </For>
                              </Column>
                            )}
                          </For>
                        </Row>
                        <Separator />
                      </Column>
                    )}
                  </For>
                </Column>
              </ScrollView>
            </Show>
          </Column>
        }
      />

      <ScreenDrawer open={detailOpen} title="Event details" label="Calendar event details" width={360}>
        <For
          each={() => {
            const ev = findEvent(activeEventID.get());
            return [ev ? ev.id + ":" + ev.rsvp : ""];
          }}
          key={(k: string) => k}
        >
          {(_k: string) => {
            const ev = findEvent(activeEventID.get());
            if (!ev) return null;
            return (
              <Column style={{ w: "fill", minW: 0, gap: 12 }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 16, fontWeight: 500, noWrap: false })}>
                  {ev.title}
                </Text>
                <PropertyList>
                  <KeyValue label="When" value={`${ev.day} · ${ev.hour} (${ev.duration})`} />
                  <Separator />
                  <KeyValue label="Calendar" value={ev.calendar} />
                  <Separator />
                  <KeyValue label="Location" value={ev.location} />
                  <Separator />
                  <KeyValue label="Your RSVP" value={ev.rsvp} />
                </PropertyList>
                <Row style={{ w: "fill", direction: "horizontal", wrap: true, gap: 8 }}>
                  <For each={() => ["Accepted", "Tentative", "Declined"]} key={(r: string) => r}>
                    {(r: string) => (
                      <UIArcButton
                        text={r}
                        variant="secondary"
                        size="small"
                        onClick={() => updateEvent(ev.id, (it) => { it.rsvp = r; })}
                        style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
                      />
                    )}
                  </For>
                </Row>
                <UIArcButton
                  text="Delete event"
                  variant="danger"
                  size="small"
                  onClick={() => {
                    const prev = events.get().slice();
                    events.set(events.get().filter((it) => it.id !== ev.id));
                    detailOpen.set(false);
                    toasts.push({
                      title: "Removed " + ev.title,
                      action: "Undo",
                      onAction: () => events.set(prev),
                    });
                  }}
                  style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
                />
              </Column>
            );
          }}
        </For>
      </ScreenDrawer>

      <ScreenDialog
        open={createOpen}
        title="New calendar event"
        label="New calendar event dialog"
        width={400}
        footer={
          <>
            <DialogButton text="Cancel" variant="ghost" onClick={() => createOpen.set(false)} />
            <DialogButton
              text="Create event"
              variant="primary"
              onClick={() => {
                const title = draftTitle.get().trim();
                if (title === "") {
                  draftErr.set("Enter an event title.");
                  return;
                }
                nextEvSeq += 1;
                events.set([
                  ...events.get(),
                  {
                    id: `ev-${nextEvSeq}`,
                    title,
                    day: draftDay.get(),
                    hour: draftHour.get(),
                    duration: "45m",
                    calendar: draftCal.get(),
                    rsvp: "Accepted",
                    location: "Meet link",
                  },
                ]);
                createOpen.set(false);
              }}
            />
          </>
        }
      >
        <Column style={{ w: "fill", minW: 0, gap: 10 }}>
          <ScreenField label="Title" value={draftTitle} placeholder="API design review" />
          <Row style={{ w: "fill", direction: "horizontal", gap: 8 }}>
            <ScreenSelectField label="Day" options={DAYS} value={draftDay} style={{ grow: 1, minW: 0 }} />
            <ScreenSelectField label="Time" options={HOURS} value={draftHour} style={{ grow: 1, minW: 0 }} />
          </Row>
          <ScreenSelectField label="Calendar" options={["Engineering", "Product", "Focus"]} value={draftCal} />
          <FieldError error={draftErr} />
        </Column>
      </ScreenDialog>
    </>
  );
}

function ScreenChevron(props: { dir: "left" | "right" }) {
  return <CalendarChevron dir={props.dir} />;
}

import { ScreenIcon } from "./icons";

function CalendarChevron(props: { dir: "left" | "right" }) {
  return <ScreenIcon name={props.dir === "left" ? "ChevronLeft" : "ChevronRight"} size={14} />;
}
