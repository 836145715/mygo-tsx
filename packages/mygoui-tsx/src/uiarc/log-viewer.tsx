import { Column, For, Row, ScrollView, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { toneColors, type FeedbackTone } from "./feedback-parts";
import { uiarcTheme } from "./styles";

interface LogEntry {
  time?: string;
  level?: "debug" | "info" | "success" | "warning" | "error" | string;
  message: string;
}

export interface UIArcLogViewerProps {
  lines: Reactive<LogEntry[]>;
  title?: Reactive<string>;
  label?: Reactive<string>;
  maxHeight?: number;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asLogs(raw: unknown): LogEntry[] {
  return Array.isArray(raw) ? (raw as LogEntry[]) : [];
}

function levelTone(level?: string): FeedbackTone {
  switch ((level || "info").toLowerCase()) {
    case "error":
      return "danger";
    case "warn":
    case "warning":
      return "warning";
    case "success":
      return "success";
    case "debug":
      return "neutral";
    default:
      return "info";
  }
}

/** Scrollable log console with level chips, timestamps and monospace messages. */
export function UIArcLogViewer(props: UIArcLogViewerProps): unknown {
  const { t } = uiarcTheme();
  const lines = () => asLogs(readReactive<LogEntry[]>(props.lines, []));
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      radius: 12,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      overflow: "clip",
      gap: 0,
    }),
    props.style
  );
  const title = () => strOf(props.title) || "Logs";
  return (
    <Column label={props.label || props.title || (() => "Log viewer")} style={style} hidden={props.hidden} key={props.key}>
      <Row
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          direction: "horizontal",
          align: "center",
          gap: 8,
          px: 12,
          py: 8,
          bg: t().surfaceMuted,
          shrink: 0,
        })}
      >
        <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 12, fontWeight: 600, noWrap: true })}>
          {() => title()}
        </Text>
        <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11.5, noWrap: true, grow: 1, minW: 0 })}>
          {() => lines().length + " entries"}
        </Text>
      </Row>
      <ScrollView
        label="log-viewer-scroll"
        keepScrollbars
        scrollbar={() => ({ thumbWidth: 5, trackWidth: 9, minLength: 24 })}
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          maxH: props.maxHeight || 220,
          px: 10,
          py: 8,
          gap: 0,
          bg: t().surface,
        })}
      >
        <Column role="log" label={props.label || props.title || (() => "Logs")} style={{ w: "fill", minW: 0, gap: 4 }}>
          <For each={lines} key={(entry: LogEntry) => (entry.time || "") + ":" + (entry.level || "") + ":" + entry.message}>
            {(entry: LogEntry) => {
              const tone = levelTone(entry.level);
              return (
                <Row
                  style={(): StyleSpec => ({
                    w: "fill",
                    minW: 0,
                    direction: "horizontal",
                    align: "start",
                    gap: 8,
                  })}
                >
                  {entry.time ? (
                    <Text style={(): StyleSpec => ({ w: 62, shrink: 0, fg: t().textMuted, fontSize: 11.5, fontFamily: "monospace", noWrap: true })}>
                      {entry.time}
                    </Text>
                  ) : null}
                  <Row
                    style={(): StyleSpec => ({
                      px: 5,
                      py: 1,
                      radius: 5,
                      shrink: 0,
                      bg: toneColors(t(), tone).bg,
                    })}
                  >
                    <Text style={(): StyleSpec => ({ fg: toneColors(t(), tone).fg, fontSize: 10.5, fontWeight: 600, noWrap: true })}>
                      {(entry.level || "info").toUpperCase()}
                    </Text>
                  </Row>
                  <Text
                    style={(): StyleSpec => ({
                      grow: 1,
                      minW: 0,
                      fg: t().textSecondary,
                      fontSize: 12.5,
                      fontFamily: "monospace",
                      lineHeight: 1.45,
                      noWrap: false,
                    })}
                  >
                    {entry.message}
                  </Text>
                </Row>
              );
            }}
          </For>
        </Column>
      </ScrollView>
    </Column>
  );
}
