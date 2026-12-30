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
  title: string;
  description?: string;
  time?: string;
  tone?: FeedbackTone;
  icon?: UIArcIconName;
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
              <Column style={{ w: 18, minW: 18, align: "center", gap: 0, alignSelf: "stretch" }}>
                <Row
                  style={(): StyleSpec => ({
                    w: 14,
                    h: 14,
                    minW: 14,
                    minH: 14,
                    radius: 9999,
                    align: "center",
                    justify: "center",
                    bg: toneColors(t(), tone).bg,
                    borderWidth: 2,
                    borderColor: toneColors(t(), tone).mark,
                    shrink: 0,
                  })}
                >
                  {item.icon ? <UIArcIcon name={item.icon} size={8} style={() => ({ fg: toneColors(t(), tone).mark })} /> : null}
                </Row>
                <Show when={() => !last()}>
                  <Box style={(): StyleSpec => ({ w: 1, h: 12, minH: 12, bg: t().border, shrink: 0, grow: 1 })} />
                </Show>
              </Column>
              <Column style={{ w: "fill", minW: 0, gap: 2, pb: 14 }}>
                <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween" }}>
                  <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: TypeScale.sm, fontWeight: 600, noWrap: false })}>
                    {item.title}
                  </Text>
                </Row>
                <Show when={() => Boolean(item.time)}>
                  <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11.5, noWrap: true })}>
                    {item.time || ""}
                  </Text>
                </Show>
                <Show when={() => Boolean(item.description)}>
                  <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: 13, lineHeight: 1.45, noWrap: false })}>
                    {item.description || ""}
                  </Text>
                </Show>
              </Column>
            </Row>
          );
        }}
      </For>
    </Column>
  );
}
