import { Column, For, Row, ScrollView, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { mixOklab } from "../theme";
import { monoLineStyle } from "./feedback-parts";
import { uiarcTheme } from "./styles";

interface DiffLine {
  key: string;
  text: string;
  kind: "add" | "del" | "hunk" | "meta" | "context";
  oldNo: string;
  newNo: string;
}

export interface UIArcDiffViewerProps {
  diff?: Reactive<string>;
  filename?: Reactive<string>;
  label?: Reactive<string>;
  maxHeight?: number;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function buildDiffLines(diff: string): DiffLine[] {
  let oldNo = 0;
  let newNo = 0;
  return diff.replace(/\r\n/g, "\n").split("\n").map((text, idx) => {
    let kind: DiffLine["kind"] = "context";
    if (text.startsWith("@@")) {
      const m = /@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)/.exec(text);
      if (m) {
        oldNo = Number(m[1]);
        newNo = Number(m[2]);
      }
      kind = "hunk";
    } else if (text.startsWith("+++") || text.startsWith("---") || text.startsWith("diff ") || text.startsWith("index ")) {
      kind = "meta";
    } else if (text.startsWith("+")) {
      kind = "add";
    } else if (text.startsWith("-")) {
      kind = "del";
    }
    let oldLabel = "";
    let newLabel = "";
    if (kind === "add") {
      newLabel = String(newNo++);
    } else if (kind === "del") {
      oldLabel = String(oldNo++);
    } else if (kind === "context" && text !== "") {
      oldLabel = String(oldNo++);
      newLabel = String(newNo++);
    }
    return { key: idx + ":" + text, text, kind, oldNo: oldLabel, newNo: newLabel };
  });
}

/** Unified diff viewer with added/removed line tint and dual line numbers. */
export function UIArcDiffViewer(props: UIArcDiffViewerProps = {}): unknown {
  const { t } = uiarcTheme();
  const lines = () => buildDiffLines(strOf(props.diff));
  const rowBg = (kind: DiffLine["kind"]): string => {
    const tk = t();
    if (kind === "add") return mixOklab(tk.surface, tk.success, tk.dark ? 0.22 : 0.13);
    if (kind === "del") return mixOklab(tk.surface, tk.danger, tk.dark ? 0.22 : 0.12);
    if (kind === "hunk") return tk.surfaceMuted;
    return "#00000000";
  };
  const fgFor = (kind: DiffLine["kind"]): string => {
    const tk = t();
    if (kind === "add") return mixOklab(tk.foreground, tk.success, 0.6);
    if (kind === "del") return mixOklab(tk.foreground, tk.danger, 0.6);
    if (kind === "hunk") return tk.accent;
    if (kind === "meta") return tk.textMuted;
    return tk.textSecondary;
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
    <Column label={props.label || props.filename || (() => "Diff viewer")} style={style} hidden={props.hidden} key={props.key}>
      <ScrollView
        label="diff-viewer-scroll"
        keepScrollbars
        scrollbar={() => ({ thumbWidth: 5, trackWidth: 9, minLength: 24 })}
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          maxH: props.maxHeight || 260,
          px: 6,
          py: 8,
          gap: 0,
          bg: t().surface,
        })}
      >
        <Column style={{ w: "fill", minW: 0, gap: 0 }}>
          <For each={lines} key={(line: DiffLine) => line.key}>
            {(line: DiffLine) => (
              <Row
                style={(): StyleSpec => ({
                  w: "fill",
                  minW: 0,
                  direction: "horizontal",
                  align: "start",
                  gap: 8,
                  px: 6,
                  py: 1,
                  radius: 4,
                  bg: rowBg(line.kind),
                })}
              >
                <Text style={(): StyleSpec => ({ w: 26, shrink: 0, fg: t().textMuted, fontSize: 11, fontFamily: "monospace", noWrap: true })}>
                  {line.oldNo}
                </Text>
                <Text style={(): StyleSpec => ({ w: 26, shrink: 0, fg: t().textMuted, fontSize: 11, fontFamily: "monospace", noWrap: true })}>
                  {line.newNo}
                </Text>
                <Text style={mergeStyle(() => monoLineStyle(t(), { fg: fgFor(line.kind), grow: 1, minW: 0 }))}>
                  {line.text.length ? line.text : " "}
                </Text>
              </Row>
            )}
          </For>
        </Column>
      </ScrollView>
    </Column>
  );
}
