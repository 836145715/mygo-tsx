import { Box, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { toneColors, type FeedbackTone } from "./feedback-parts";
import { UIArcIcon, type UIArcIconName } from "./icons";
import { uiarcTheme } from "./styles";

interface TimelineEntry {
  id?: string;
  actor?: string;
  title: string;
  description?: string;
  time?: string;
  tone?: FeedbackTone;
  icon?: UIArcIconName;
  content?: unknown;
}

export interface UIArcTimelineProps {
  items: Reactive<TimelineEntry[]>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asTimeline(raw: unknown): TimelineEntry[] {
  return Array.isArray(raw) ? (raw as TimelineEntry[]) : [];
}

/** Vertical activity timeline with tone markers and connecting rails. */
export function UIArcTimeline(props: UIArcTimelineProps): unknown {
  const { t } = uiarcTheme();
  const items = () => asTimeline(readReactive<TimelineEntry[]>(props.items, []));
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 0,
    }),
    props.style
  );
  return (
    <Column
      role="list"
      label={props.label || (() => "Timeline")}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={items} key={(item: TimelineEntry) => item.id || item.title}>
        {(item: TimelineEntry) => {
          const tone: FeedbackTone = item.tone || "neutral";
          const last = () => items().indexOf(item) >= items().length - 1;
          return (
            <Row
              role="listitem"
              style={(): StyleSpec => ({
                w: "fill",
                minW: 0,
                direction: "horizontal",
                align: "start",
                gap: 10,
              })}
            >
              <Column style={{ w: 18, minW: 18, align: "center", gap: 4, alignSelf: "stretch" }}>
                <Row
                  style={(): StyleSpec => ({
                    w: 18,
                    h: 18,
                    minW: 18,
                    minH: 18,
                    radius: 9999,
                    align: "center",
                    justify: "center",
                    bg: toneColors(t(), tone).bg,
                    borderWidth: 1,
                    borderColor: toneColors(t(), tone).mark,
                    shrink: 0,
                  })}
                >
                  {item.icon ? (
                    <UIArcIcon name={item.icon} size={11} style={() => ({ fg: toneColors(t(), tone).mark })} />
                  ) : (
                    <Box style={(): StyleSpec => ({ w: 6, h: 6, radius: 9999, bg: toneColors(t(), tone).mark, shrink: 0 })} />
                  )}
                </Row>
                <Show when={() => !last()}>
                  <Box style={(): StyleSpec => ({ w: 1, minH: 12, bg: t().border, shrink: 0, grow: 1 })} />
                </Show>
              </Column>
              <Column style={{ w: "fill", minW: 0, gap: 3, pb: 20 }}>
                <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", justify: "spaceBetween", gap: 10 }}>
                  <Row style={{ direction: "horizontal", align: "center", gap: 5, grow: 1, minW: 0, wrap: true }}>
                    {item.actor ? (
                      <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: TypeScale.sm, fontWeight: 600, noWrap: false })}>
                        {item.actor}
                      </Text>
                    ) : null}
                    <Text style={(): StyleSpec => ({ fg: item.actor ? t().textSecondary : t().foreground, fontSize: TypeScale.sm, fontWeight: item.actor ? 400 : 600, noWrap: false })}>
                      {item.title}
                    </Text>
                  </Row>
                  <Show when={() => Boolean(item.time)}>
                    <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11.5, noWrap: true, shrink: 0, fontFeatures: "tnum", fontFamily: "monospace" })}>
                      {item.time || ""}
                    </Text>
                  </Show>
                </Row>
                <Show when={() => Boolean(item.description)}>
                  <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: 13, lineHeight: 1.45, noWrap: false })}>
                    {item.description || ""}
                  </Text>
                </Show>
                {item.content !== undefined ? <Box style={{ w: "fill", minW: 0, pt: 2 }}>{item.content}</Box> : null}
              </Column>
            </Row>
          );
        }}
      </For>
    </Column>
  );
}
