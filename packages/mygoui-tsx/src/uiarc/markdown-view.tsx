import { Box, ButtonBase, Column, For, Grid, RichText, Row, Show, Text, memo, signal } from "@mygo-tsx/core";
import type { Reactive, RichTextRun, StyleSpec } from "@mygo-tsx/core";
import { boolOf, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale, alpha, mixOklab, type Tokens } from "../theme";
import { UIArcCodeBlock } from "./code-block";
import { UIArcIcon } from "./icons";
import {
  parseMarkdownBlocks,
  parseMarkdownInline,
  type InlineSegment,
  type MarkdownBlock,
  type MarkdownListItem,
  type MarkdownTableAlign,
} from "./markdown-parse";
import { uiarcTheme } from "./styles";

export interface MarkdownHeadingTheme {
  /** Font size multiplier relative to the base theme font size. */
  size: number;
  weight: number;
  color: string;
  top: number;
  bottom: number;
  rule: boolean;
}

export interface MarkdownThemeTokens {
  fontSize: number;
  codeFont: string;
  lineHeight: number;
  codeLineHeight: number;
  text: string;
  muted: string;
  link: string;
  strong: string;
  strongWeight: number;
  code: string;
  codeBackground: string;
  codeSize: number;
  inlineCodeSize: number;
  inlineCodeMargin: number;
  blockSpacing: number;
  itemSpacing: number;
  listIndent: number;
  quoteBar: string;
  quoteText: string;
  quoteBarWidth: number;
  rule: string;
  codeBlockBackground: string;
  codeBlockBorder: string;
  codeBlockRadius: number;
  codeBlockPadding: number;
  tableBorder: string;
  tableHeader: string;
  tableStripe: string;
  tableCellPadding: [number, number];
  mark: string;
  checkbox: string;
  alerts: [string, string, string, string, string];
  headings: MarkdownHeadingTheme[];
}

/** Markdown theme aligned with mygoui tokens, TypeScale, Radii and Oklab colors. */
export function MarkdownTheme(tokens?: Tokens): MarkdownThemeTokens {
  const t = tokens || uiarcTheme().t();
  const headingSizes = [1.55, 1.32, 1.16, 1.02, 0.95, 0.9];
  const headings: MarkdownHeadingTheme[] = headingSizes.map((size, i) => ({
    size,
    weight: TypeScale.headingWeight,
    color: i === 5 ? t.textMuted : t.foreground,
    top: 1.25,
    bottom: 0.45,
    rule: i === 0,
  }));
  return {
    fontSize: TypeScale.sm,
    codeFont: "monospace",
    lineHeight: 1.5,
    codeLineHeight: 1.45,
    text: t.foreground,
    muted: t.textMuted,
    link: t.tones.sky,
    strong: t.foreground,
    strongWeight: TypeScale.labelWeight,
    code: t.foreground,
    codeBackground: t.surfaceMuted,
    codeSize: 0.9,
    inlineCodeSize: 0.9,
    inlineCodeMargin: 0.125,
    blockSpacing: 0.8,
    itemSpacing: 0.3,
    listIndent: 1.6,
    quoteBar: t.borderStrong,
    quoteText: t.textSecondary,
    quoteBarWidth: 3,
    rule: t.border,
    codeBlockBackground: t.surfaceMuted,
    codeBlockBorder: t.border,
    codeBlockRadius: 18,
    codeBlockPadding: 0.85,
    tableBorder: t.border,
    tableHeader: t.surfaceMuted,
    tableStripe: t.dark ? mixOklab(t.surface, t.surfaceMuted, 0.35) : t.surface,
    tableCellPadding: [0.65, 0.45],
    mark: alpha(t.tones.amber, t.dark ? 0.22 : 0.24),
    checkbox: t.accent,
    alerts: [t.info, t.success, t.tones.violet, t.warning, t.danger],
    headings,
  };
}

export interface UIArcMarkdownViewProps {
  source?: Reactive<string>;
  children?: string | (() => string);
  wrapCode?: boolean;
  preserveLineBreaks?: boolean;
  onLink?: (url: string) => void;
  onTask?: (line: number, checked: boolean) => void;
  theme?: MarkdownThemeTokens | (() => MarkdownThemeTokens);
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

export interface UIArcMarkdownStreamProps extends UIArcMarkdownViewProps {
  done?: Reactive<boolean>;
}

interface RenderContext {
  theme: () => MarkdownThemeTokens;
  wrapCode: boolean;
  preserveLineBreaks: boolean;
  onLink?: (url: string) => void;
  onTask?: (line: number, checked: boolean) => void;
  taskOverrides: () => Map<number, boolean>;
  setTask: (line: number, checked: boolean) => void;
}

function inlineRuns(
  th: MarkdownThemeTokens,
  segments: InlineSegment[],
  baseColor: string,
  fontSize: number,
  lineHeight: number,
  weight: number
): RichTextRun[] {
  const runs: RichTextRun[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    let color = seg.link ? th.link : baseColor;
    if (seg.strike) color = th.muted;
    if (seg.code && !seg.link) color = th.code;
    const run: RichTextRun = {
      key: "s" + String(i),
      text: seg.text,
      color,
      fontSize: seg.code ? fontSize * th.inlineCodeSize : fontSize,
      lineHeight,
      fontWeight: seg.bold ? th.strongWeight : weight,
    };
    if (seg.italic) run.italic = true;
    if (seg.strike) run.strikethrough = true;
    if (seg.underline) run.underline = true;
    if (seg.code) {
      run.code = true;
      run.fontFamily = th.codeFont;
      run.bg = th.codeBackground;
      run.px = 3;
      run.py = 1;
      run.radius = 4;
    }
    if (seg.mark) {
      run.bg = th.mark;
      run.px = 2;
    }
    if (seg.link) run.link = seg.link;
    runs.push(run);
  }
  return runs;
}

function InlineLine(props: {
  text: string;
  ctx: RenderContext;
  color: (th: MarkdownThemeTokens) => string;
  fontSize: number;
  lineHeight: number;
  weight?: number;
  letterSpacing?: number;
  textAlign?: "start" | "center" | "end";
  role?: string;
  key?: string | number;
}): unknown {
  const weight = props.weight === undefined ? TypeScale.bodyWeight : props.weight;
  const segments = memo(() => parseMarkdownInline(props.text));
  const runs = () => {
    const tk = props.ctx.theme();
    return inlineRuns(tk, segments(), props.color(tk), props.fontSize, props.lineHeight, weight);
  };
  return (
    <RichText
      key={props.key}
      role={props.role}
      runs={runs}
      onLink={(ev) => {
        const url = ev.url || ev.link || "";
        if (props.ctx.onLink && url) props.ctx.onLink(url);
      }}
      style={() => {
        const tk = props.ctx.theme();
        return {
          w: "fill",
          minW: 0,
          fg: props.color(tk),
          fontSize: props.fontSize,
          lineHeight: props.lineHeight,
          fontWeight: weight,
          letterSpacing: props.letterSpacing,
          textAlign: props.textAlign,
          noWrap: false,
          wrap: true,
        };
      }}
    />
  );
}

function paragraphText(text: string, preserveLineBreaks: boolean): string {
  const lines = text.split("\n");
  if (lines.length === 1) return text;
  let out = "";
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    const hard = /(?: {2,}|\\)$/.test(line);
    if (hard) line = line.replace(/\\$/, "").replace(/ {2,}$/, "");
    out += line;
    if (i < lines.length - 1) out += hard ? "\n" : preserveLineBreaks ? "\n" : " ";
  }
  return out;
}

function ParagraphBlock(props: {
  text: string;
  ctx: RenderContext;
  color: (th: MarkdownThemeTokens) => string;
}): unknown {
  const th = props.ctx.theme();
  const text = paragraphText(props.text, props.ctx.preserveLineBreaks);
  return (
    <InlineLine
      text={text}
      ctx={props.ctx}
      color={props.color}
      fontSize={th.fontSize}
      lineHeight={th.lineHeight}
    />
  );
}

const LIST_BULLETS = ["•", "◦", "▪"];

function ListBlock(props: {
  block: Extract<MarkdownBlock, { kind: "list" }>;
  ctx: RenderContext;
  color: (th: MarkdownThemeTokens) => string;
}): unknown {
  const th = props.ctx.theme();
  const gap = Math.max(
    2,
    Math.round((props.block.loose ? th.blockSpacing : th.itemSpacing) * th.fontSize)
  );
  const markerWidth = Math.max(18, Math.round(th.listIndent * th.fontSize * 0.8));
  const bullet = LIST_BULLETS[Math.max(0, Math.min(LIST_BULLETS.length - 1, props.block.depth))];
  const markerIndent = Math.round(props.block.depth * 0.25 * th.fontSize);
  return (
    <Column style={{ w: "fill", minW: 0, gap, pl: markerIndent }}>
      {props.block.items.map((item: MarkdownListItem, idx: number) => {
        const marker = props.block.ordered
          ? String(props.block.start + idx) + "."
          : bullet;
        const taskChecked = (): boolean => {
          if (!item.task) return false;
          const overrides = props.ctx.taskOverrides();
          return overrides.has(item.line) ? Boolean(overrides.get(item.line)) : item.task.checked;
        };
        const toggleTask = () => {
          if (!item.task) return;
          const next = !taskChecked();
          props.ctx.setTask(item.line, next);
          if (props.ctx.onTask) props.ctx.onTask(item.line, next);
        };
        return (
          <Row
            key={item.line + ":" + idx}
            style={{ direction: "horizontal", align: "start", gap: 6, w: "fill", minW: 0 }}
          >
            {item.task ? (
              <ButtonBase
                role="checkbox"
                label="Toggle task"
                checked={taskChecked}
                style={(): StyleSpec => {
                  const tk = props.ctx.theme();
                  const on = taskChecked();
                  return {
                    w: 16,
                    h: 16,
                    minW: 16,
                    minH: 16,
                    p: 0,
                    px: 0,
                    py: 0,
                    radius: 4,
                    borderWidth: 1,
                    borderColor: on ? tk.checkbox : tk.quoteBar,
                    bg: on ? tk.checkbox : "#00000000",
                    fg: on ? tk.codeBackground : tk.text,
                    cursor: "pointer",
                    align: "center",
                    justify: "center",
                    shrink: 0,
                    alignSelf: "start",
                    mt: 2,
                  };
                }}
                onClick={toggleTask}
              >
                <Show when={taskChecked}>
                  <UIArcIcon name="Check" size={12} tone="inverse" />
                </Show>
              </ButtonBase>
            ) : (
              <Text
                style={(): StyleSpec => {
                  const tk = props.ctx.theme();
                  return {
                    w: markerWidth,
                    minW: markerWidth,
                    shrink: 0,
                    fg: tk.muted,
                    fontSize: tk.fontSize,
                    lineHeight: tk.lineHeight,
                    noWrap: true,
                  };
                }}
              >
                {marker}
              </Text>
            )}
            <Column style={{ w: "fill", minW: 0, grow: 1, gap: 4 }}>
              <InlineLine
                text={paragraphText(item.text, props.ctx.preserveLineBreaks)}
                ctx={props.ctx}
                color={props.color}
                fontSize={th.fontSize}
                lineHeight={th.lineHeight}
              />
              {item.children.length > 0
                ? renderBlocks(item.children, props.ctx, props.color)
                : null}
            </Column>
          </Row>
        );
      })}
    </Column>
  );
}

function TableBlock(props: { block: Extract<MarkdownBlock, { kind: "table" }>; ctx: RenderContext }): unknown {
  const th = props.ctx.theme();
  const cols = props.block.header.length;
  const px = Math.round(th.tableCellPadding[0] * th.fontSize);
  const py = Math.round(th.tableCellPadding[1] * th.fontSize);
  const justifyFor = (align: MarkdownTableAlign) =>
    align === "center" ? "center" : align === "right" ? "end" : "start";
  const textAlignFor = (align: MarkdownTableAlign): "start" | "center" | "end" =>
    align === "center" ? "center" : align === "right" ? "end" : "start";
  const cells: unknown[] = [];
  const addCell = (text: string, col: number, header: boolean, rowIdx: number) => {
    const align = props.block.align[col] || "left";
    cells.push(
      <Row
        key={(header ? "h" : "r" + rowIdx) + "-" + col}
        style={(): StyleSpec => {
          const tk = props.ctx.theme();
          return {
            direction: "horizontal",
            align: "center",
            justify: justifyFor(align),
            w: "fill",
            minW: 0,
            py,
            px,
            gap: 0,
            borderWidth: 1,
            borderColor: tk.tableBorder,
            bg: header ? tk.tableHeader : rowIdx % 2 === 1 ? tk.tableStripe : "#00000000",
          };
        }}
      >
        <InlineLine
          text={text}
          ctx={props.ctx}
          color={(tk) => tk.text}
          fontSize={th.fontSize}
          lineHeight={th.codeLineHeight}
          weight={header ? th.strongWeight : TypeScale.bodyWeight}
          textAlign={textAlignFor(align)}
        />
      </Row>
    );
  };
  for (let c = 0; c < cols; c++) addCell(props.block.header[c] || "", c, true, 0);
  for (let r = 0; r < props.block.rows.length; r++) {
    for (let c = 0; c < cols; c++) addCell(props.block.rows[r][c] || "", c, false, r);
  }
  return (
    <Column style={{ w: "fill", minW: 0, gap: 0 }}>
      <Grid
        columns={cols}
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          gap: 0,
          borderWidth: 1,
          borderColor: props.ctx.theme().tableBorder,
          overflow: "clip",
          radius: Math.round(0.3 * props.ctx.theme().fontSize),
          bg: props.ctx.theme().tableStripe,
        })}
      >
        {cells}
      </Grid>
    </Column>
  );
}

const ALERT_ICONS = {
  note: "Info",
  tip: "Lightbulb",
  important: "MessageSquareWarning",
  warning: "TriangleAlert",
  caution: "OctagonAlert",
} as const;

function renderBlock(block: MarkdownBlock, ctx: RenderContext, color: (th: MarkdownThemeTokens) => string): unknown {
  const th = ctx.theme();
  switch (block.kind) {
    case "heading": {
      const headingIdx = Math.max(0, Math.min(5, block.level - 1));
      const hs = th.headings[headingIdx];
      const fontSize = Math.round(hs.size * th.fontSize * 100) / 100;
      const top = Math.round(hs.top * th.fontSize);
      const bottom = Math.round(hs.bottom * th.fontSize);
      const tracking = Math.round(-0.03 * fontSize * 100) / 100;
      const ruleGap = Math.max(2, Math.round(0.3 * fontSize));
      return (
        <Column style={{ w: "fill", minW: 0, gap: ruleGap, pt: top, pb: bottom }}>
          <InlineLine
            text={block.text}
            ctx={ctx}
            color={(tk) => tk.headings[headingIdx].color}
            fontSize={fontSize}
            lineHeight={1.3}
            weight={hs.weight}
            letterSpacing={tracking}
            role="heading"
          />
          {hs.rule ? (
            <Box style={(): StyleSpec => ({ w: "fill", h: 1, minH: 1, bg: ctx.theme().rule })} />
          ) : null}
        </Column>
      );
    }
    case "paragraph":
      return <ParagraphBlock text={block.text} ctx={ctx} color={color} />;
    case "code":
      return (
        <UIArcCodeBlock
          code={block.text}
          language={block.lang}
          wrap={ctx.wrapCode}
          style={(): StyleSpec => {
            const tk = ctx.theme();
            return {
              bg: tk.codeBlockBackground,
              borderColor: tk.codeBlockBorder,
              radius: tk.codeBlockRadius,
            };
          }}
        />
      );
    case "quote":
      return (
        <Row style={{ direction: "horizontal", align: "stretch", gap: 10, w: "fill", minW: 0 }}>
          <Box
            style={(): StyleSpec => ({
              w: ctx.theme().quoteBarWidth,
              minW: ctx.theme().quoteBarWidth,
              minH: 16,
              bg: ctx.theme().quoteBar,
              radius: 1,
              shrink: 0,
            })}
          />
          <Column style={{ w: "fill", minW: 0, grow: 1, gap: Math.round(th.blockSpacing * th.fontSize * 0.75) }}>
            {renderBlocks(block.blocks, ctx, (tk) => tk.quoteText)}
          </Column>
        </Row>
      );
    case "alert": {
      const alertIndex = { note: 0, tip: 1, important: 2, warning: 3, caution: 4 }[block.alert];
      const alertColor = () => ctx.theme().alerts[alertIndex] || ctx.theme().text;
      const iconName = ALERT_ICONS[block.alert];
      return (
        <Row style={{ direction: "horizontal", align: "stretch", gap: 10, w: "fill", minW: 0 }}>
          <Box
            style={(): StyleSpec => ({
              w: ctx.theme().quoteBarWidth,
              minW: ctx.theme().quoteBarWidth,
              minH: 16,
              bg: alertColor(),
              radius: 1,
              shrink: 0,
            })}
          />
          <Column style={{ w: "fill", minW: 0, grow: 1, gap: Math.round(th.itemSpacing * th.fontSize) }}>
            <Row style={{ direction: "horizontal", align: "center", gap: 6, w: "fill", minW: 0 }}>
              <UIArcIcon name={iconName} size={14} style={(): StyleSpec => ({ fg: alertColor(), shrink: 0 })} />
              <Text
                style={(): StyleSpec => ({
                  fg: alertColor(),
                  fontSize: ctx.theme().fontSize,
                  fontWeight: ctx.theme().strongWeight,
                  lineHeight: ctx.theme().lineHeight,
                  noWrap: false,
                  grow: 1,
                  minW: 0,
                })}
              >
                {block.title}
              </Text>
            </Row>
            {renderBlocks(block.blocks, ctx, (tk) => tk.text)}
          </Column>
        </Row>
      );
    }
    case "table":
      return <TableBlock block={block} ctx={ctx} />;
    case "list":
      return <ListBlock block={block} ctx={ctx} color={color} />;
    case "hr":
      return (
        <Column style={(): StyleSpec => ({ w: "fill", minW: 0, py: Math.round(ctx.theme().fontSize * 0.25) })}>
          <Box style={(): StyleSpec => ({ w: "fill", h: 1, minH: 1, bg: ctx.theme().rule })} />
        </Column>
      );
    default:
      return null;
  }
}

function renderBlocks(
  blocks: MarkdownBlock[] | (() => MarkdownBlock[]),
  ctx: RenderContext,
  color: (th: MarkdownThemeTokens) => string
): unknown {
  const gap = () => Math.max(4, Math.round(ctx.theme().blockSpacing * ctx.theme().fontSize));
  return (
    <Column style={(): StyleSpec => ({ w: "fill", minW: 0, gap: gap() })}>
      <For each={blocks} key={(block: MarkdownBlock) => block.key}>
        {(block: MarkdownBlock) => renderBlock(block, ctx, color)}
      </For>
    </Column>
  );
}

function MarkdownContent(props: UIArcMarkdownViewProps): unknown {
  const { t } = uiarcTheme();
  const source = () =>
    props.source !== undefined ? strOf(props.source) : strOf(props.children as any);
  const blocks = memo(() => parseMarkdownBlocks(source()));
  const taskOverrides = signal<Map<number, boolean>>(new Map<number, boolean>());
  const theme = (): MarkdownThemeTokens => {
    if (props.theme) {
      return typeof props.theme === "function" ? props.theme() : props.theme;
    }
    return MarkdownTheme(t());
  };
  const ctx: RenderContext = {
    theme,
    wrapCode: Boolean(props.wrapCode),
    preserveLineBreaks: Boolean(props.preserveLineBreaks),
    onLink: props.onLink,
    onTask: props.onTask,
    taskOverrides: () => taskOverrides.get(),
    setTask: (line: number, checked: boolean) => {
      const next = new Map(taskOverrides.get());
      next.set(line, checked);
      taskOverrides.set(next);
    },
  };
  return renderBlocks(blocks, ctx, (tk) => tk.text);
}

/** Markdown renderer with headings, lists, tasks, tables, alerts, quotes and code blocks. */
export function UIArcMarkdownView(props: UIArcMarkdownViewProps = {}): unknown {
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, direction: "vertical", gap: 0 }),
    props.style
  );
  // Keep heading rendering reactive to theme changes through MarkdownContent.
  return (
    <Column
      role="group"
      label={props.label !== undefined ? props.label : "Markdown view"}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <MarkdownContent {...props} />
    </Column>
  );
}

/** Streaming Markdown view: renders arriving source and shows a caret until done. */
export function UIArcMarkdownStream(props: UIArcMarkdownStreamProps = {}): unknown {
  const { t } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, direction: "vertical", gap: 4 }),
    props.style
  );
  const done = () => (props.done === undefined ? true : boolOf(props.done));
  return (
    <Column
      role="group"
      label={props.label !== undefined ? props.label : "Markdown stream"}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <MarkdownContent {...props} />
      <Show when={() => !done()}>
        <Text
          style={(): StyleSpec => ({
            fg: t().textMuted,
            fontSize: TypeScale.sm,
            lineHeight: 1.2,
            noWrap: true,
          })}
        >
          {"▍"}
        </Text>
      </Show>
    </Column>
  );
}
