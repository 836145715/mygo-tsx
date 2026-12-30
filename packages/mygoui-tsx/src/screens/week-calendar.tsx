import { For, Grid, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton } from "../uiarc/button";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  DynamicBadge,
  Inset,
  LabelValue,
  SectionHeader,
  SelectableRow,
  useCompositionView,
} from "../blocks/shared";
import { ScreenFrame } from "./shared";

export interface WeekCalendarScreenProps extends CompositionBaseProps {}

const DAYS = [
  { id: "Mon", label: "Monday", date: "16" },
  { id: "Tue", label: "Tuesday", date: "17" },
  { id: "Wed", label: "Wednesday", date: "18" },
  { id: "Thu", label: "Thursday", date: "19" },
  { id: "Fri", label: "Friday", date: "20" },
];

interface CalendarEvent {
  id: string;
  day: string;
  time: string;
  title: string;
  detail: string;
  tone: "info" | "success" | "warning" | "violet";
}

const EVENTS: CalendarEvent[] = [
  { id: "e1", day: "Mon", time: "09:30", title: "Design standup", detail: "Weekly critique for the gallery shell and components.", tone: "info" },
  { id: "e2", day: "Mon", time: "14:00", title: "Customer interview", detail: "Review onboarding funnel with Northwind.", tone: "violet" },
  { id: "e3", day: "Tue", time: "11:00", title: "API review", detail: "Walk through webhook retry semantics.", tone: "info" },
  { id: "e4", day: "Wed", time: "10:00", title: "Sprint planning", detail: "Scope Northstar sprint 12 milestones.", tone: "success" },
  { id: "e5", day: "Wed", time: "15:30", title: "Release readiness", detail: "Go / no-go checklist for v2.8.", tone: "warning" },
  { id: "e6", day: "Thu", time: "13:00", title: "Pairing session", detail: "Pair on kanban drag interactions.", tone: "violet" },
  { id: "e7", day: "Fri", time: "16:00", title: "Weekly demo", detail: "Share polished blocks and screens.", tone: "success" },
];

function weekRangeLabel(offset: number): string {
  const startDay = 16 + offset * 7;
  const start = new Date(Date.UTC(2026, 2, startDay));
  const end = new Date(Date.UTC(2026, 2, startDay + 4));
  const month = start.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  return `${month} ${start.getUTCDate()} – ${end.getUTCDate()}, 2026`;
}

export function WeekCalendarScreen(props: WeekCalendarScreenProps = {}) {
  const { t, compact } = useCompositionView();
  const weekOffset = signal(0);
  const selectedDay = signal("Wed");
  const selectedEventId = signal("e4");
  const active = () => EVENTS.find((ev) => ev.id === selectedEventId.get()) || EVENTS[0];
  const eventsFor = (day: string) => EVENTS.filter((ev) => ev.day === day);

  return (
    <ScreenFrame
      label={props.label}
      style={props.style}
      title="Week calendar"
      subtitle={() => weekRangeLabel(weekOffset.get())}
      badge="Work week"
      trailing={
        <Row style={{ gap: 6, align: "center", wrap: true }}>
          <UIArcButton
            label="Previous week"
            text="Prev"
            variant="ghost"
            size="small"
            onClick={() => weekOffset.set(weekOffset.get() - 1)}
          />
          <UIArcButton
            label="Today week"
            text="Today"
            variant="secondary"
            size="small"
            onClick={() => weekOffset.set(0)}
          />
          <UIArcButton
            label="Next week"
            text="Next"
            variant="ghost"
            size="small"
            onClick={() => weekOffset.set(weekOffset.get() + 1)}
          />
        </Row>
      }
    >
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        <UIArcToggleGroup
          label="Day selector"
          items={DAYS.map((d) => ({ value: d.id, label: d.id }))}
          value={selectedDay}
          style={{ w: "fit" }}
        />
        <DynamicBadge tone={() => (weekOffset.get() === 0 ? "success" : "neutral")} size="small">
          {() => (weekOffset.get() === 0 ? "This week" : `${weekOffset.get() > 0 ? "+" : ""}${weekOffset.get()} week`)}
        </DynamicBadge>
      </Row>
      <Grid columns={() => (compact() ? 1 : 5)} style={{ w: "fill", minW: 0, gap: 6 }}>
        <For each={() => DAYS} key={(day: { id: string; label: string; date: string }) => day.id}>
          {(day: { id: string; label: string; date: string }) => (
            <Inset style={() => ({ gap: 6, p: 7 })}>
              <Row style={{ w: "fill", minW: 0, gap: 4, align: "center", justify: "spaceBetween" }}>
                <Text style={() => ({ fg: selectedDay.get() === day.id ? t().accent : t().foreground, fontSize: 12, fontWeight: 600, noWrap: true })}>
                  {day.id}
                </Text>
                <Text style={() => ({ fg: t().textMuted, fontSize: 10, fontFeatures: "tnum", noWrap: true })}>
                  {day.date}
                </Text>
              </Row>
              <For each={() => eventsFor(day.id)} key={(ev: CalendarEvent) => ev.id}>
                {(ev: CalendarEvent) => (
                  <SelectableRow
                    label={`calendar-${ev.title}`}
                    active={() => selectedEventId.get() === ev.id}
                    onClick={() => {
                      selectedEventId.set(ev.id);
                      selectedDay.set(ev.day);
                    }}
                    padding={6}
                  >
                    <Text style={() => ({ fg: t().textMuted, fontSize: 10, fontFeatures: "tnum", noWrap: true })}>
                      {ev.time}
                    </Text>
                    <Text style={() => ({ fg: t().foreground, fontSize: 11, fontWeight: 500, lineHeight: 1.35, noWrap: false })}>
                      {ev.title}
                    </Text>
                  </SelectableRow>
                )}
              </For>
              <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: true })}>
                {() => `${eventsFor(day.id).length} events`}
              </Text>
            </Inset>
          )}
        </For>
      </Grid>
      <Inset style={() => ({ gap: 8 })}>
        <SectionHeader
          title={() => active()?.title || "Event"}
          subtitle={() => `${active()?.day || "Mon"} · ${active()?.time || ""}`}
          trailing={<DynamicBadge tone={() => active()?.tone || "info"} size="small">Scheduled</DynamicBadge>}
        />
        <Text style={() => ({ fg: t().textSecondary, fontSize: 12, lineHeight: 1.45, noWrap: false })}>
          {() => active()?.detail || ""}
        </Text>
        <Row style={{ w: "fill", minW: 0, gap: 10, wrap: true }}>
          <LabelValue label="Day" value={() => active()?.day || ""} />
          <LabelValue label="Time" value={() => active()?.time || ""} />
          <LabelValue label="Week" value={() => weekRangeLabel(weekOffset.get())} />
        </Row>
      </Inset>
    </ScreenFrame>
  );
}
