import { Column, For, Row, ScrollView, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { monoLineStyle } from "./feedback-parts";
import { tokenizeJsonLine, type JsonSegment } from "./json-parse";
import { uiarcTheme } from "./styles";

interface JsonLine {
  key: string;
  indent: number;
  segments: JsonSegment[];
}

export interface UIArcJsonViewerProps {
  data?: Reactive<unknown>;
  json?: Reactive<string>;
  label?: Reactive<string>;
  maxHeight?: number;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Read-only JSON tree view with indentation and token colors. */
export function UIArcJsonViewer(props: UIArcJsonViewerProps = {}): unknown {
  const { t } = uiarcTheme();
  const source = (): string => {
    const json = props.json !== undefined ? strOf(props.json) : "";
    if (json.trim() !== "") return json;
    const data = readReactive<unknown>(props.data, null);
    try {
      return JSON.stringify(data, null, 2) ?? "null";
    } catch (_) {
      return String(data);
    }
  };
  const lines = (): JsonLine[] => {
    const raw = source().replace(/\r\n/g, "\n").split("\n");
    return raw.map((line, idx) => {
      const match = /^(\s*)(.*)$/.exec(line) || ["", "", line];
      const spaces = match[1].length;
      const body = match[2];
      return {
        key: idx + ":" + line,
        indent: Math.floor(spaces / 2),
        segments: tokenizeJsonLine(body),
      };
    });
  };
  const colorFor = (kind: JsonSegment["kind"]): string => {
    const tk = t();
    switch (kind) {
      case "key":
        return tk.accent;
      case "string":
        return tk.success;
      case "number":
        return tk.warning;
      case "literal":
        return tk.danger;
      case "punct":
        return tk.textMuted;
      default:
        return tk.foreground;
    }
  };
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
  return (
    <Column label={props.label || (() => "JSON viewer")} style={style} hidden={props.hidden} key={props.key}>
      <ScrollView
        label="json-viewer-scroll"
        keepScrollbars
        scrollbar={() => ({ thumbWidth: 5, trackWidth: 9, minLength: 24 })}
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          maxH: props.maxHeight || 240,
          px: 12,
          py: 10,
          gap: 0,
          bg: t().surface,
        })}
      >
        <Column style={{ w: "fill", minW: 0, gap: 0 }}>
          <For each={lines} key={(line: JsonLine) => line.key}>
            {(line: JsonLine) => (
              <Row
                style={(): StyleSpec => ({
                  w: "fill",
                  minW: 0,
                  direction: "horizontal",
                  align: "start",
                  gap: 0,
                  pl: line.indent * 14,
                })}
              >
                {line.segments.map((seg, i) => (
                  <Text
                    key={i}
                    style={mergeStyle(() => monoLineStyle(t(), { fg: colorFor(seg.kind), noWrap: true }))}
                  >
                    {seg.text}
                  </Text>
                ))}
              </Row>
            )}
          </For>
        </Column>
      </ScrollView>
    </Column>
  );
}
