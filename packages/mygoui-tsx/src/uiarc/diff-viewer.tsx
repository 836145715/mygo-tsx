import { Box, ButtonBase, Column, For, RichText, Row, ScrollView, Show, Text, effect, memo, signal } from "@mygo-tsx/core";
import type { Reactive, RichTextRun, Signal, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, strOf } from "../shared/reactive";
import { createVirtualScroll } from "../shared/scroll-window";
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

type FoldMarker = {
  kind: "fold";
  key: string;
  foldKey: string;
  count: number;
};

type VisibleOp = { kind: "op"; op: DiffOp; index: number } | FoldMarker;

type DiffDisplayRow =
  | { kind: "unified"; key: string; op: DiffOp; index: number }
  | { kind: "split"; key: string; left: DiffOp | null; right: DiffOp | null }
  | FoldMarker;

const DIFF_ROW_HEIGHT = 20;

function foldLabel(count: number): string {
  return count === 1 ? "Show 1 unchanged line" : "Show " + String(count) + " unchanged lines";
}

/** Unified or side-by-side diff viewer with stats, layout toggle, folding, syntax and copy. */
export function UIArcDiffViewer(props: UIArcDiffViewerProps = {}): unknown {
  const { t } = uiarcTheme();
  const filename = () => strOf(props.filename);
  const language = () => strOf(props.language);
  const wrap = Boolean(props.wrap);
  const hideHeader = Boolean(props.hideHeader);
  const hideLayoutToggle = Boolean(props.hideLayoutToggle);
  const maxHeight = props.maxHeight === undefined ? 340 : props.maxHeight;
  const contextLines = Math.max(0, Math.floor(Number(props.contextLines ?? 3) || 0));
  const expandedFolds = signal<Set<string>>(new Set<string>());
  const scroll = createVirtualScroll({});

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

  const visibleOps = memo<VisibleOp[]>(() => {
    const ops = model().ops;
    const folds = expandedFolds.get();
    const out: VisibleOp[] = [];
    let i = 0;
    while (i < ops.length) {
      const op = ops[i];
      if (op.type !== "equal" || props.expandUnchanged) {
        out.push({ kind: "op", op, index: i });
        i++;
        continue;
      }
      let end = i;
      while (end < ops.length && ops[end].type === "equal") end++;
      const runLength = end - i;
      const hidden = runLength - contextLines * 2;
      if (hidden > 1) {
        const foldKey = "fold:" + String(i) + ":" + String(runLength);
        for (let k = 0; k < contextLines && i + k < end; k++) {
          out.push({ kind: "op", op: ops[i + k], index: i + k });
        }
        if (!folds.has(foldKey)) {
          out.push({ kind: "fold", key: foldKey, foldKey, count: hidden });
        } else {
          for (let k = contextLines; k < runLength - contextLines; k++) {
            out.push({ kind: "op", op: ops[i + k], index: i + k });
          }
        }
        for (let k = Math.max(contextLines, runLength - contextLines); k < runLength; k++) {
          out.push({ kind: "op", op: ops[i + k], index: i + k });
        }
        i = end;
        continue;
      }
      for (let k = 0; k < runLength; k++) out.push({ kind: "op", op: ops[i + k], index: i + k });
      i = end;
    }
    return out;
  });

  const unifiedRows = memo<DiffDisplayRow[]>(() => {
    return visibleOps().map((entry) => {
      if (entry.kind === "fold") return entry;
      return {
        kind: "unified",
        key: String(entry.index) + ":" + entry.op.type + ":" + entry.op.text,
        op: entry.op,
        index: entry.index,
      } as DiffDisplayRow;
    });
  });

  const splitRows = memo<DiffDisplayRow[]>(() => {
    const out: DiffDisplayRow[] = [];
    const entries = visibleOps();
    let i = 0;
    while (i < entries.length) {
      const entry = entries[i];
      if (entry.kind === "fold") {
        out.push(entry);
        i++;
        continue;
      }
      if (entry.op.type === "equal") {
        out.push({ kind: "split", key: "e:" + String(entry.index), left: entry.op, right: entry.op });
        i++;
        continue;
      }
      const chunk: DiffOp[] = [];
      let baseIndex = entry.index;
      while (i < entries.length && entries[i].kind === "op" && (entries[i] as any).op.type !== "equal") {
        chunk.push((entries[i] as any).op);
        i++;
      }
      const paired = buildSplitRows(chunk);
      for (let r = 0; r < paired.length; r++) {
        out.push({
          kind: "split",
          key: "c:" + String(baseIndex) + ":" + String(r),
          left: paired[r].left,
          right: paired[r].right,
        });
      }
    }
    return out;
  });

  const activeRows = (): DiffDisplayRow[] =>
    layoutSig.get() === "unified" ? unifiedRows() : splitRows();
  const virtualize = (): boolean => !wrap && activeRows().length > 80;
  const measuredViewport = () => Math.max(1, maxHeight > 0 ? maxHeight : 340);
  const maxOffset = (): number =>
    Math.max(0, activeRows().length * DIFF_ROW_HEIGHT - measuredViewport());
  const effectiveOffset = (): number =>
    Math.min(Math.max(0, scroll.offset()), maxOffset());
  const windowRows = (): DiffDisplayRow[] => {
    const rows = activeRows();
    if (!virtualize()) return rows;
    const offset = effectiveOffset();
    const vh = measuredViewport();
    let start = Math.floor(offset / DIFF_ROW_HEIGHT);
    let end = Math.floor((offset + vh - 1) / DIFF_ROW_HEIGHT) + 1;
    start = Math.max(0, start - 4);
    end = Math.min(rows.length, end + 4);
    return rows.slice(start, end);
  };
  const topSpacer = (): number => {
    if (!virtualize()) return 0;
    const offset = effectiveOffset();
    const start = Math.max(0, Math.floor(offset / DIFF_ROW_HEIGHT) - 4);
    return start * DIFF_ROW_HEIGHT;
  };
  const bottomSpacer = (): number => {
    if (!virtualize()) return 0;
    const rows = activeRows();
    const offset = effectiveOffset();
    const vh = measuredViewport();
    const end = Math.min(rows.length, Math.floor((offset + vh - 1) / DIFF_ROW_HEIGHT) + 1 + 4);
    return Math.max(0, (rows.length - end) * DIFF_ROW_HEIGHT);
  };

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
    const runs = (): RichTextRun[] => {
      const tk = t();
      if (tokens.length === 0) {
        return [{ key: "empty", text: " ", color: tk.foreground, fontFamily: "monospace", fontSize: 13, lineHeight: 1.55 }];
      }
      return tokens.map((tok, idx) => {
        const color = syntaxTokenColor(tok.kind, tk);
        const run: RichTextRun = {
          key: String(idx),
          text: tok.text,
          color: color.fg,
          fontFamily: "monospace",
          fontSize: 13,
          lineHeight: 1.55,
        };
        if (color.bold) run.fontWeight = 600;
        if (color.italic) run.italic = true;
        return run;
      });
    };
    return (
      <RichText
        runs={runs}
        style={(): StyleSpec => ({
          w: wrap ? "fill" : "fit",
          minW: wrap ? 0 : "fill",
          grow: wrap ? 1 : 0,
          shrink: 0,
          fg: t().foreground,
          fontFamily: "monospace",
          fontSize: 13,
          lineHeight: 1.55,
          noWrap: !wrap,
          wrap,
        })}
      />
    );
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

  const foldRow = (marker: FoldMarker) => (
    <Row
      key={marker.key}
      style={(): StyleSpec => ({
        direction: "horizontal",
        align: "center",
        w: "fill",
        minW: 0,
        minH: DIFF_ROW_HEIGHT,
        h: wrap ? undefined : DIFF_ROW_HEIGHT,
        px: 10,
        gap: 8,
        shrink: 0,
        bg: t().surfaceMuted,
        borderWidth: 0,
      })}
    >
      <ButtonBase
        label={foldLabel(marker.count)}
        style={(): StyleSpec => ({
          direction: "horizontal",
          align: "center",
          gap: 6,
          h: 18,
          minH: 18,
          px: 8,
          py: 0,
          radius: 6,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textMuted,
          fontSize: 12,
          cursor: "pointer",
          hover: { bg: t().surface, fg: t().foreground },
        })}
        onClick={() => {
          const next = new Set(expandedFolds.get());
          next.add(marker.foldKey);
          expandedFolds.set(next);
        }}
      >
        <UIArcIcon name="ChevronDown" size={12} tone="muted" />
        <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
          {foldLabel(marker.count)}
        </Text>
      </ButtonBase>
    </Row>
  );

  const unifiedRow = (row: { op: DiffOp; index: number }) => {
    const op = row.op;
    const active = op.type !== "equal";
    return (
      <Row
        key={row.index + ":" + op.type + ":" + op.text}
        style={(): StyleSpec => ({
          direction: "horizontal",
          align: "start",
          w: "fill",
          minW: 0,
          minH: DIFF_ROW_HEIGHT,
          h: wrap ? undefined : DIFF_ROW_HEIGHT,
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
          minH: DIFF_ROW_HEIGHT,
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

  const splitRow = (row: { left: DiffOp | null; right: DiffOp | null; key: string }) => (
    <Row
      key={row.key}
      style={(): StyleSpec => ({
        direction: "horizontal",
        align: "stretch",
        w: "fill",
        minW: 0,
        minH: DIFF_ROW_HEIGHT,
        h: wrap ? undefined : DIFF_ROW_HEIGHT,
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
  );

  const renderRow = (row: DiffDisplayRow): unknown => {
    if (row.kind === "fold") return foldRow(row);
    if (row.kind === "unified") return unifiedRow(row);
    return splitRow(row);
  };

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
        {...scroll.scrollProps()}
        label="Diff content"
        keepScrollbars
        scrollbar={() => ({ thumbWidth: 5, trackWidth: 9, minLength: 24 })}
        fadeEdges={{ edges: "vertical", size: 18 }}
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          h: maxHeight > 0 ? maxHeight : undefined,
          gap: 0,
          bg: t().surface,
          overflow: "scroll",
        })}
      >
        <Column style={{ w: "fill", minW: 0, gap: 0 }}>
          <Box style={() => ({ w: "fill", h: topSpacer(), shrink: 0 })} />
          <For each={windowRows} key={(row: DiffDisplayRow) => row.key}>
            {(row: DiffDisplayRow) => renderRow(row)}
          </For>
          <Box style={() => ({ w: "fill", h: bottomSpacer(), shrink: 0 })} />
        </Column>
      </ScrollView>
    </Column>
  );
}
