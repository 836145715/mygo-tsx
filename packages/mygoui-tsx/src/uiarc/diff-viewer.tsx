import { Box, Column, For, Row, ScrollView, Show, Text, effect, memo, signal } from "@mygo-tsx/core";
import type { Reactive, Signal, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { mixOklab } from "../theme";
import { UIArcBadge } from "./badge";
import {
  buildSplitRows,
  diffLines,
  diffStats,
  parseUnifiedDiff,
  type DiffOp,
} from "./diff-parse";
import { UIArcIcon } from "./icons";
import { syntaxTokenColor, tokenizeCodeLines } from "./syntax-highlight";
import { uiarcTheme } from "./styles";
import {
  VIEWER_ICONS,
  ViewerCopyButton,
  ViewerSegmented,
  viewerFileIconName,
  viewerPanelStyle,
} from "./viewers-parts";

export interface UIArcDiffViewerProps {
  oldText?: Reactive<string>;
  newText?: Reactive<string>;
  /** Legacy unified diff input (used when oldText/newText are absent). */
  diff?: Reactive<string>;
  filename?: Reactive<string>;
  language?: Reactive<string>;
  layout?: "split" | "unified";
  layoutSignal?: Reactive<"split" | "unified">;
  hideHeader?: boolean;
  hideLayoutToggle?: boolean;
  wrap?: boolean;
  expandUnchanged?: boolean;
  contextLines?: number;
  maxHeight?: number;
  label?: Reactive<string>;
  onCopy?: (text: string) => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface DiffModel {
  ops: DiffOp[];
  added: number;
  deleted: number;
  updatedText: string;
}

/** Unified or side-by-side diff viewer with stats, layout toggle, syntax and copy. */
export function UIArcDiffViewer(props: UIArcDiffViewerProps = {}): unknown {
  const { t } = uiarcTheme();
  const filename = () => strOf(props.filename);
  const language = () => strOf(props.language);
  const wrap = Boolean(props.wrap);
  const hideHeader = Boolean(props.hideHeader);
  const hideLayoutToggle = Boolean(props.hideLayoutToggle);
  const maxHeight = props.maxHeight === undefined ? 340 : props.maxHeight;

  const hasOldNew = () => props.oldText !== undefined || props.newText !== undefined;
  const model = memo<DiffModel>(() => {
    if (hasOldNew()) {
      const oldText = strOf(props.oldText);
      const newText = strOf(props.newText);
      const ops = diffLines(oldText, newText);
      const stats = diffStats(ops);
      return { ops, added: stats.added, deleted: stats.deleted, updatedText: newText };
    }
    const parsed = parseUnifiedDiff(strOf(props.diff));
    return {
      ops: parsed.ops,
      added: parsed.added,
      deleted: parsed.deleted,
      updatedText: parsed.newText,
    };
  });

  let layoutSig: Signal<"split" | "unified">;
  if (props.layoutSignal !== undefined && isSignalLike<"split" | "unified">(props.layoutSignal)) {
    layoutSig = props.layoutSignal;
  } else if (typeof props.layoutSignal === "function") {
    const external = props.layoutSignal as () => "split" | "unified";
    layoutSig = signal(strOf(external as any) === "unified" ? "unified" : "split");
    effect(() => {
      layoutSig.set(strOf(external as any) === "unified" ? "unified" : "split");
    });
  } else {
    layoutSig = signal(props.layout === "unified" ? "unified" : "split");
  }

  const rootStyle = mergeStyle(
    (): StyleSpec => viewerPanelStyle(t()),
    props.style
  );

  const addedBg = (): string => {
    const tk = t();
    return mixOklab(tk.surface, tk.success, tk.dark ? 0.2 : 0.12);
  };
  const deletedBg = (): string => {
    const tk = t();
    return mixOklab(tk.surface, tk.danger, tk.dark ? 0.2 : 0.12);
  };
  const opBg = (op: DiffOp | null): string => {
    if (!op) return "#00000000";
    if (op.type === "insert") return addedBg();
    if (op.type === "delete") return deletedBg();
    return "#00000000";
  };

  const codeLine = (text: string) => {
    const tokens = tokenizeCodeLines(text, language(), filename())[0]?.tokens || [];
    if (tokens.length === 0) {
      return (
        <Text
          style={(): StyleSpec => ({
            fg: t().foreground,
            fontFamily: "monospace",
            fontSize: 13,
            lineHeight: 1.55,
            noWrap: !wrap,
            wrap,
            grow: 1,
            minW: 0,
          })}
        >
          {" "}
        </Text>
      );
    }
    return tokens.map((tok, idx) => (
      <Text
        key={idx}
        style={(): StyleSpec => {
          const tk = t();
          const color = syntaxTokenColor(tok.kind, tk);
          return {
            fg: color.fg,
            fontFamily: "monospace",
            fontSize: 13,
            lineHeight: 1.55,
            fontWeight: color.bold ? 600 : undefined,
            italic: color.italic || undefined,
            noWrap: !wrap,
            wrap,
            shrink: 0,
          };
        }}
      >
        {tok.text}
      </Text>
    ));
  };

  const gutterStyle = (): StyleSpec => ({
    w: 40,
    minW: 40,
    shrink: 0,
    direction: "horizontal",
    justify: "end",
    pr: 6,
  });

  const lineNo = (no: number | null, active: boolean) => (
    <Row style={gutterStyle}>
      <Text
        style={(): StyleSpec => ({
          fg: active ? t().foreground : t().textMuted,
          fontFamily: "monospace",
          fontSize: 12,
          lineHeight: 1.55,
          fontFeatures: "tnum",
          noWrap: true,
        })}
      >
        {no === null ? "" : String(no)}
      </Text>
    </Row>
  );

  const signFor = (op: DiffOp | null) => {
    if (!op) return " ";
    if (op.type === "insert") return "+";
    if (op.type === "delete") return "-";
    return " ";
  };

  const signColor = (op: DiffOp | null): string => {
    const tk = t();
    if (op && op.type === "insert") return tk.success;
    if (op && op.type === "delete") return tk.danger;
    return tk.textMuted;
  };

  const unifiedRow = (op: DiffOp, idx: number) => {
    const active = op.type !== "equal";
    return (
      <Row
        key={idx + ":" + op.type + ":" + op.text}
        style={(): StyleSpec => ({
          direction: "horizontal",
          align: "start",
          w: "fill",
          minW: 0,
          minH: 20,
          px: 0,
          py: 0,
          gap: 0,
          shrink: 0,
          bg: opBg(op),
          fontFamily: "monospace",
          fontSize: 13,
          lineHeight: 1.55,
        })}
      >
        {lineNo(op.oldNo, active)}
        {lineNo(op.newNo, active)}
        <Row style={{ w: 18, minW: 18, shrink: 0, direction: "horizontal", justify: "center" }}>
          <Text
            style={(): StyleSpec => ({
              fg: signColor(op),
              fontFamily: "monospace",
              fontSize: 13,
              lineHeight: 1.55,
              noWrap: true,
              fontWeight: 500,
            })}
          >
            {signFor(op)}
          </Text>
        </Row>
        <Row
          style={{
            direction: "horizontal",
            align: "center",
            wrap,
            gap: 0,
            grow: 1,
            minW: 0,
            overflow: "clip",
          }}
        >
          {codeLine(op.text)}
        </Row>
      </Row>
    );
  };

  const splitSide = (op: DiffOp | null, side: "left" | "right") => {
    const active = Boolean(op && op.type !== "equal");
    const no = op ? (side === "left" ? op.oldNo : op.newNo) : null;
    return (
      <Box
        style={(): StyleSpec => ({
          direction: "horizontal",
          align: "start",
          grow: 1,
          minW: 0,
          minH: 20,
          gap: 0,
          bg: opBg(op),
          overflow: "clip",
        })}
      >
        {op ? (
          <>
            {lineNo(no, active)}
            <Row style={{ w: 16, minW: 16, shrink: 0, direction: "horizontal", justify: "center" }}>
              <Text
                style={(): StyleSpec => ({
                  fg: signColor(op),
                  fontFamily: "monospace",
                  fontSize: 13,
                  lineHeight: 1.55,
                  noWrap: true,
                  fontWeight: 500,
                })}
              >
                {signFor(op)}
              </Text>
            </Row>
            <Row
              style={{
                direction: "horizontal",
                align: "center",
                wrap,
                gap: 0,
                grow: 1,
                minW: 0,
                overflow: "clip",
              }}
            >
              {codeLine(op.text)}
            </Row>
          </>
        ) : null}
      </Box>
    );
  };

  const unifiedView = (
    <Column style={{ w: "fill", minW: 0, gap: 0 }}>
      <For
        each={() => model().ops}
        key={(op: DiffOp, idx: number) => idx + ":" + op.type + ":" + op.text}
      >
        {(op: DiffOp, idx: number) => unifiedRow(op, idx)}
      </For>
    </Column>
  );

  const splitView = (
    <Column style={{ w: "fill", minW: 0, gap: 0 }}>
      <For
        each={() => buildSplitRows(model().ops)}
        key={(row: { left: DiffOp | null; right: DiffOp | null }, idx: number) =>
          idx + ":" + (row.left ? row.left.text : "") + ":" + (row.right ? row.right.text : "")
        }
      >
        {(row: { left: DiffOp | null; right: DiffOp | null }, idx: number) => (
          <Row
            key={idx}
            style={(): StyleSpec => ({
              direction: "horizontal",
              align: "stretch",
              w: "fill",
              minW: 0,
              minH: 20,
              gap: 0,
              shrink: 0,
              fontFamily: "monospace",
              fontSize: 13,
              lineHeight: 1.55,
            })}
          >
            {splitSide(row.left, "left")}
            <Box style={(): StyleSpec => ({ w: 1, minW: 1, bg: t().borderSubtle, shrink: 0 })} />
            {splitSide(row.right, "right")}
          </Row>
        )}
      </For>
    </Column>
  );

  const title = () => filename() || "Changes";
  const label = () => {
    if (props.label !== undefined) return strOf(props.label);
    if (filename() !== "") return filename() + " diff";
    return "Diff viewer";
  };

  return (
    <Column
      role="group"
      label={label}
      style={rootStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={!hideHeader}>
        <Row
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            w: "fill",
            minW: 0,
            minH: 46,
            pl: 14,
            pr: 10,
            py: 6,
            gap: 8,
            shrink: 0,
            bg: t().surface,
          })}
        >
          <UIArcIcon
            svg={VIEWER_ICONS[viewerFileIconName(title())]}
            size={15}
            style={() => ({ fg: t().textMuted, shrink: 0 })}
          />
          <Text
            style={(): StyleSpec => ({
              fg: t().foreground,
              fontFamily: "monospace",
              fontSize: 13,
              fontWeight: 500,
              noWrap: true,
              minW: 0,
              shrink: 1,
            })}
          >
            {() => title()}
          </Text>
          <UIArcBadge tone="success" size="small" style={{ fontFeatures: "tnum" }}>
            {() => "+" + String(model().added)}
          </UIArcBadge>
          <UIArcBadge tone="danger" size="small" style={{ fontFeatures: "tnum" }}>
            {() => "-" + String(model().deleted)}
          </UIArcBadge>
          <Box style={{ grow: 1 }} />
          <Show when={!hideLayoutToggle}>
            <ViewerSegmented
              items={[
                { value: "split", label: "Split" },
                { value: "unified", label: "Unified" },
              ]}
              value={layoutSig}
              label="Diff layout"
            />
          </Show>
          <ViewerCopyButton
            text={() => model().updatedText}
            label="Copy updated text"
            variant="icon"
            size={30}
            radius={10}
            iconSize={16}
            onCopy={props.onCopy}
            style={() => ({ alignSelf: "center" })}
          />
        </Row>
      </Show>
      <Show when={!hideHeader}>
        <Box style={(): StyleSpec => ({ w: "fill", h: 1, minH: 1, bg: t().borderSubtle, shrink: 0 })} />
      </Show>
      <ScrollView
        label="Diff content"
        keepScrollbars
        scrollbar={() => ({ thumbWidth: 5, trackWidth: 9, minLength: 24 })}
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          h: maxHeight > 0 ? maxHeight : undefined,
          gap: 0,
          bg: t().surface,
          overflow: "scroll",
        })}
      >
        <Show when={() => layoutSig.get() === "unified"} fallback={splitView}>
          {unifiedView}
        </Show>
      </ScrollView>
    </Column>
  );
}
