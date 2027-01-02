import { Box, Canvas, Column, For, Row, ScrollView, Show, Text, afterNextFrame, memo, signal } from "@mygo-tsx/core";
import type { CanvasCommand, Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf, isSignalLike } from "../shared/reactive";
import { createVirtualScroll } from "../shared/scroll-window";
import { mergeStyle } from "../shared/style";
import { UIArcBadge } from "./badge";
import { parseUnifiedDiff } from "./diff-parse";
import {
  buildDiffModel,
  type DiffGap,
  type DiffLineSpec,
  type DiffModel,
  type SplitCell,
} from "./diff-viewer-model";
import {
  CODE_LINE_HEIGHT,
  codeCharWidth,
  codeTextX,
  diffColors,
  gutterWidthFor,
  hatchCanvasCommands,
  lineCanvasCommands,
} from "./diff-viewer-draw";
import { DiffSeparatorRow } from "./diff-viewer-parts";
import { UIArcIcon } from "./icons";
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

type AccessMode = "old" | "newSplit" | "unified";

interface ItemTotals {
  total: number;
  newTops: Map<number, number>;
}

/** Unified or side-by-side diff viewer with stats, layout toggle, folding, syntax and copy. */
export function UIArcDiffViewer(props: UIArcDiffViewerProps = {}): unknown {
  const { t } = uiarcTheme();
  const filename = () => strOf(props.filename);
  const language = () => strOf(props.language);
  const hideHeader = Boolean(props.hideHeader);
  const hideLayoutToggle = Boolean(props.hideLayoutToggle);
  let maxHeight = props.maxHeight === undefined ? 340 : Number(props.maxHeight);
  if (!Number.isFinite(maxHeight)) maxHeight = 340;
  if (maxHeight === 0) maxHeight = 340;
  const fitContent = maxHeight < 0;
  const viewportH = fitContent ? 340 : maxHeight;
  const rawContext = props.contextLines;
  const contextLines =
    rawContext === undefined || rawContext === 0
      ? 3
      : rawContext < 0
      ? 0
      : Math.max(0, Math.floor(Number(rawContext) || 0));
  const expandedFolds = signal<Set<string>>(new Set<string>());
  // Programmatic fold expansion scrolls to the end after the expanded rows
  // lay out. Guard the logical offset against stale native metrics events
  // from before the content grew (they report the old offset 0) so the
  // virtual access lines match the natively scrolled viewport.
  const diffOffset = signal(0);
  let foldScrollTarget: number | null = null;
  const scroll = createVirtualScroll({
    scrollOffset: diffOffset,
    onScrollOffsetChange: (value) => {
      // Ignore stale metrics reporting a smaller offset while a fold scroll
      // target is in flight; the target clears only when native metrics
      // confirm it.
      if (foldScrollTarget !== null && value < foldScrollTarget - 0.5) {
        return;
      }
      diffOffset.set(value);
    },
    onMetrics: (event) => {
      const y = Number(event.offset?.y ?? 0);
      if (foldScrollTarget !== null && Math.abs(y - foldScrollTarget) <= 0.5) {
        foldScrollTarget = null;
      }
    },
  });
  const hasOldNew = props.oldText !== undefined || props.newText !== undefined;
  const parsedLegacy = memo(() => parseUnifiedDiff(strOf(props.diff)));

  let layoutSig: ReturnType<typeof signal<"split" | "unified">>;
  if (props.layoutSignal !== undefined && isSignalLike<"split" | "unified">(props.layoutSignal)) {
    layoutSig = props.layoutSignal as ReturnType<typeof signal<"split" | "unified">>;
  } else if (typeof props.layoutSignal === "function") {
    const external = props.layoutSignal as () => "split" | "unified";
    const s = signal<"split" | "unified">(strOf(external as any) === "unified" ? "unified" : "split");
    layoutSig = s;
  } else {
    layoutSig = signal<"split" | "unified">(props.layout === "unified" ? "unified" : "split");
  }
  const isUnified = (): boolean => layoutSig.get() === "unified";

  const model = memo<DiffModel>(() => {
    let oldText = "";
    let newText = "";
    if (hasOldNew) {
      oldText = strOf(props.oldText);
      newText = strOf(props.newText);
    } else {
      const parsed = parsedLegacy();
      oldText = parsed.oldText;
      newText = parsed.newText;
    }
    return buildDiffModel(oldText, newText, {
      language: language(),
      filename: filename(),
      contextLines,
      expandUnchanged: Boolean(props.expandUnchanged),
      expanded: expandedFolds.get(),
    });
  });

  const viewportW = (): number => {
    const w = scroll.viewportWidth(370);
    return w > 0 ? w : 370;
  };
  const viewHeight = (): number => viewportH;
  const maxLines = (): number => {
    const m = model();
    return Math.max(m.oldLines.length, m.newLines.length, 1);
  };
  const gutterW = (): number => gutterWidthFor(maxLines());

  const splitTotals = (): ItemTotals => {
    const newTops = new Map<number, number>();
    let y = 0;
    for (const item of model().splitItems) {
      if (item.kind === "separator") {
        y += 32;
        continue;
      }
      if (item.right.kind === "line") newTops.set(item.right.line.num - 1, y);
      y += CODE_LINE_HEIGHT;
    }
    return { total: y, newTops };
  };
  const unifiedTotals = (): ItemTotals => {
    const newTops = new Map<number, number>();
    let y = 0;
    for (const item of model().unifiedItems) {
      if (item.kind === "separator") {
        y += 32;
        continue;
      }
      if (item.line.key.startsWith("n:")) {
        const idx = Number(item.line.key.slice(2));
        if (Number.isFinite(idx)) newTops.set(idx, y);
      }
      y += CODE_LINE_HEIGHT;
    }
    return { total: y, newTops };
  };
  const contentHeight = (): number => (isUnified() ? unifiedTotals().total : splitTotals().total);

  const fieldCommandsFor = (mode: AccessMode): CanvasCommand[] => {
    const m = model();
    const vw = viewportW();
    const G = gutterW();
    const offset = scroll.offset();
    const vh = viewHeight();
    const paneW = mode === "unified" ? vw : (vw - 1) / 2;
    const list: any[] = [];
    let seq = 1;
    const pushLine = (line: DiffLineSpec, top: number) => {
      if (top + CODE_LINE_HEIGHT <= offset || top >= offset + vh) return;
      list.push([
        line.role,
        line.raw,
        line.desc,
        G,
        top - offset,
        Math.max(0, paneW - G),
        CODE_LINE_HEIGHT,
        seq,
      ]);
      seq++;
    };
    const roleFor = (line: DiffLineSpec, sideOld: boolean, unified: boolean): string => {
      if (unified) return line.role;
      if (line.tint === "none") return "text";
      return sideOld ? "deletion" : "insertion";
    };
    if (mode === "unified") {
      let top = 0;
      for (const item of m.unifiedItems) {
        if (item.kind === "separator") {
          top += 32;
          continue;
        }
        const line = item.line;
        const copy: DiffLineSpec = {
          ...line,
          role: roleFor(line, false, true) as any,
        };
        pushLine(copy, top);
        top += CODE_LINE_HEIGHT;
      }
    } else {
      let top = 0;
      const sideOld = mode === "old";
      for (const item of m.splitItems) {
        if (item.kind === "separator") {
          top += 32;
          continue;
        }
        const cell = sideOld ? item.left : item.right;
        if (cell.kind === "line") {
          const line = cell.line;
          const copy: DiffLineSpec = {
            ...line,
            role: roleFor(line, sideOld, false) as any,
          };
          pushLine(copy, top);
        }
        top += CODE_LINE_HEIGHT;
      }
    }
    return [["access", list as any]] as CanvasCommand[];
  };

  const expandGap = (gap: DiffGap) => {
    const next = new Set(expandedFolds.get());
    next.add(gap.key);
    expandedFolds.set(next);
    afterNextFrame(() => {
      const maxOffset = Math.max(0, contentHeight() - viewHeight());
      if (maxOffset > 0) {
        foldScrollTarget = maxOffset;
        scroll.setOffset(maxOffset);
      }
    });
  };

  const cellRow = (cell: SplitCell, key: string): unknown => {
    const G = gutterW();
    const tk = t();
    const paneW = (viewportW() - 1) / 2;
    if (cell.kind === "filler") {
      return (
        <Row
          key={key}
          style={(): StyleSpec => ({
            direction: "horizontal",
            grow: 1,
            basis: 0,
            minW: 0,
            h: CODE_LINE_HEIGHT,
            minH: CODE_LINE_HEIGHT,
            gap: 0,
            position: "relative",
            overflow: "clip",
          })}
        >
          <Box
            style={(): StyleSpec => ({
              w: G,
              minW: G,
              shrink: 0,
              h: CODE_LINE_HEIGHT,
              bg: t().surface,
              borderRightWidth: 1,
              borderColor: t().borderSubtle,
            })}
          />
          <Box style={(): StyleSpec => ({ grow: 1, minW: 0, h: CODE_LINE_HEIGHT, bg: t().surface })} />
          <Canvas
            accessHidden
            passThrough
            commands={(): CanvasCommand[] => hatchCanvasCommands(cell.phase, G, paneW, tk)}
            style={(): StyleSpec => ({
              position: "absolute",
              left: G,
              top: 0,
              w: Math.max(0, paneW - G),
              h: CODE_LINE_HEIGHT,
            })}
          />
        </Row>
      );
    }
    const line = cell.line;
    return (
      <Row
        key={key}
        style={(): StyleSpec => ({
          direction: "horizontal",
          grow: 1,
          basis: 0,
          minW: 0,
          h: CODE_LINE_HEIGHT,
          minH: CODE_LINE_HEIGHT,
          gap: 0,
          position: "relative",
          overflow: "clip",
        })}
      >
        <Box
          style={(): StyleSpec => {
            const c = diffColors(t(), line.tint);
            return {
              w: G,
              minW: G,
              shrink: 0,
              h: CODE_LINE_HEIGHT,
              bg: c.gutter,
              borderRightWidth: 1,
              borderColor: t().borderSubtle,
            };
          }}
        />
        <Box
          style={(): StyleSpec => ({
            grow: 1,
            minW: 0,
            h: CODE_LINE_HEIGHT,
            bg: diffColors(t(), line.tint).line,
          })}
        />
        <Canvas
          accessHidden
          passThrough
          commands={(): CanvasCommand[] => lineCanvasCommands(line, t(), G)}
          style={{ position: "absolute", left: 0, top: 0, w: "fill", h: CODE_LINE_HEIGHT }}
        />
      </Row>
    );
  };

  const splitRow = (item: { key: string; left: SplitCell; right: SplitCell }): unknown => (
    <Row
      key={item.key}
      style={{
        direction: "horizontal",
        w: "fill",
        minW: 0,
        h: CODE_LINE_HEIGHT,
        minH: CODE_LINE_HEIGHT,
        gap: 0,
        shrink: 0,
      }}
    >
      {cellRow(item.left, item.key + ":l")}
      <Box style={{ w: 1, minW: 1, shrink: 0, h: CODE_LINE_HEIGHT, bg: "#00000000" }} />
      {cellRow(item.right, item.key + ":r")}
    </Row>
  );

  const unifiedRow = (item: { key: string; line: DiffLineSpec }): unknown => {
    const line = item.line;
    const G = gutterW();
    const tk = t();
    return (
      <Row
        key={item.key}
        style={(): StyleSpec => ({
          direction: "horizontal",
          w: "fill",
          minW: 0,
          h: CODE_LINE_HEIGHT,
          minH: CODE_LINE_HEIGHT,
          gap: 0,
          shrink: 0,
          position: "relative",
          overflow: "clip",
        })}
      >
        <Box
          style={(): StyleSpec => {
            const c = diffColors(t(), line.tint);
            return {
              w: G,
              minW: G,
              shrink: 0,
              h: CODE_LINE_HEIGHT,
              bg: c.gutter,
              borderRightWidth: 1,
              borderColor: t().borderSubtle,
            };
          }}
        />
        <Box
          style={(): StyleSpec => ({
            grow: 1,
            minW: 0,
            h: CODE_LINE_HEIGHT,
            bg: diffColors(t(), line.tint).line,
          })}
        />
        <Canvas
          accessHidden
          passThrough
          commands={(): CanvasCommand[] => lineCanvasCommands(line, tk, G, true)}
          style={{ position: "absolute", left: 0, top: 0, w: "fill", h: CODE_LINE_HEIGHT }}
        />
      </Row>
    );
  };

  const markerSpecs = (): Array<{ key: string; y: number; h: number; color: string }> => {
    const tk = t();
    if (isUnified()) {
      const totals = unifiedTotals();
      const maxOffset = Math.max(0, totals.total - viewHeight());
      if (maxOffset <= 0 || totals.total <= 0) return [];
      const out: Array<{ key: string; y: number; h: number; color: string }> = [];
      for (const h of model().hunks) {
        let color = tk.tones.sky;
        if (h.a0 === h.a1) color = tk.tones.green;
        else if (h.b0 === h.b1) color = tk.tones.rose;
        if (h.b0 === h.b1) continue;
        const top = totals.newTops.get(h.b0);
        if (top === undefined) continue;
        let bottom = h.b1 === model().newLines.length ? totals.total : totals.newTops.get(h.b1);
        if (bottom === undefined) bottom = top + Math.max(1, h.b1 - h.b0) * CODE_LINE_HEIGHT;
        out.push({
          key: "m:" + String(h.b0),
          y: (top / totals.total) * viewHeight(),
          h: Math.max(((bottom - top) / totals.total) * viewHeight(), 2),
          color,
        });
      }
      return out;
    }
    const totals = splitTotals();
    const maxOffset = Math.max(0, totals.total - viewHeight());
    if (maxOffset <= 0 || totals.total <= 0) return [];
    const out: Array<{ key: string; y: number; h: number; color: string }> = [];
    for (const h of model().hunks) {
      let color = tk.tones.sky;
      if (h.a0 === h.a1) color = tk.tones.green;
      else if (h.b0 === h.b1) color = tk.tones.rose;
      if (h.b0 === h.b1) continue;
      const top = totals.newTops.get(h.b0);
      if (top === undefined) continue;
      let bottom = h.b1 === model().newLines.length ? totals.total : totals.newTops.get(h.b1);
      if (bottom === undefined) bottom = top + Math.max(1, h.b1 - h.b0) * CODE_LINE_HEIGHT;
      out.push({
        key: "m:" + String(h.b0),
        y: (top / totals.total) * viewHeight(),
        h: Math.max(((bottom - top) / totals.total) * viewHeight(), 2),
        color,
      });
    }
    return out;
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => viewerPanelStyle(t()),
    props.style
  );

  const title = () => filename() || "Changes";
  const label = () => {
    if (props.label !== undefined) return strOf(props.label);
    if (filename() !== "") return filename() + " diff";
    return "Diff viewer";
  };

  const cw = codeCharWidth();
  const dividerMetrics = (): { min: number; max: number; now: number } => {
    const vw = viewportW();
    const G = gutterW();
    const room = Math.max(0, vw - 1);
    const textX = codeTextX(G);
    const minSide = textX + 12 * cw + 10 + 4;
    const now = room / 2;
    const fits = room >= 2 * minSide;
    const lo = fits ? minSide : now;
    const hi = fits ? Math.max(room - minSide, minSide) : now;
    return { min: lo, max: hi, now };
  };

  const splitField = (mode: "old" | "newSplit") => (
    <Canvas
      role="textfield"
      label={mode === "old" ? "Old text" : "New text"}
      valueText={() => (mode === "old" ? model().oldText : model().newText)}
      focusable
      passThrough
      commands={(): CanvasCommand[] => fieldCommandsFor(mode)}
      style={{ grow: 1, basis: 0, minW: 0, h: "fill", bg: "#00000000", cursor: "text" }}
    />
  );

  return (
    <Column role="group" label={() => label()} style={rootStyle} hidden={props.hidden} key={props.key}>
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
            borderBottomWidth: 1,
            borderColor: t().borderSubtle,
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
              onChange={(v) => layoutSig.set(v === "unified" ? "unified" : "split")}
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
      <Box
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          h: fitContent ? undefined : viewportH,
          position: "relative",
          overflow: "clip",
          bg: t().surface,
        })}
      >
        <ScrollView
          {...scroll.scrollProps()}
          role="none"
          scrollbar={() => ({
            track: "#00000000",
            thumb: "#00000000",
            hover: "#00000000",
            active: "#00000000",
          })}
          style={(): StyleSpec => ({
            w: "fill",
            minW: 0,
            h: fitContent ? undefined : viewportH,
            p: 0,
            gap: 0,
            bg: t().surface,
            overflow: "scroll",
          })}
        >
          <Column style={{ w: "fill", minW: 0, gap: 0 }}>
            <Show when={() => !isUnified()}>
              <For each={() => model().splitItems} key={(item: any) => item.key}>
                {(item: any) =>
                  item.kind === "separator" ? (
                    <DiffSeparatorRow
                      gap={item.gap}
                      width={Math.max(0, viewportW() - 10)}
                      onExpand={expandGap}
                    />
                  ) : (
                    splitRow(item)
                  )
                }
              </For>
            </Show>
            <Show when={() => isUnified()}>
              <For each={() => model().unifiedItems} key={(item: any) => item.key}>
                {(item: any) =>
                  item.kind === "separator" ? (
                    <DiffSeparatorRow
                      gap={item.gap}
                      width={Math.max(0, viewportW() - 10)}
                      onExpand={expandGap}
                    />
                  ) : (
                    unifiedRow(item)
                  )
                }
              </For>
            </Show>
          </Column>
        </ScrollView>
        <For each={() => markerSpecs()} key={(m: any) => m.key}>
          {(m: any) => (
            <Box
              accessHidden
              passThrough
              style={{
                position: "absolute",
                right: 7,
                top: m.y,
                w: 3,
                minW: 3,
                h: m.h,
                minH: m.h,
                bg: m.color,
              }}
            />
          )}
        </For>
        <Row
          passThrough
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            w: "fill",
            h: "fill",
            gap: 0,
            minW: 0,
            minH: 0,
          }}
        >
          <Show when={() => !isUnified()}>
            {splitField("old")}
            <Box
              role="splitter"
              label="Divider"
              focusable
              passThrough
              step={10}
              range={() => dividerMetrics()}
              style={(): StyleSpec => ({
                w: 1,
                minW: 1,
                shrink: 0,
                h: "fill",
                bg: t().border,
                focusRing: false,
                cursor: "resizeEW",
                focusVisible: { bg: t().accent },
              })}
            />
            {splitField("newSplit")}
          </Show>
          <Show when={() => isUnified()}>
            <Canvas
              role="textfield"
              label="New text"
              valueText={() => model().newText}
              focusable
              passThrough
              commands={(): CanvasCommand[] => fieldCommandsFor("unified")}
              style={{ grow: 1, basis: 0, minW: 0, h: "fill", bg: "#00000000", cursor: "text" }}
            />
          </Show>
        </Row>
        <Show when={() => !isUnified()}>
          <Box
            role="group"
            passThrough
            onClick={() => {}}
            style={(): StyleSpec => ({
              position: "absolute",
              left: dividerMetrics().now - 2,
              top: 0,
              w: 6,
              minW: 6,
              h: "fill",
            })}
          />
        </Show>
      </Box>
    </Column>
  );
}
