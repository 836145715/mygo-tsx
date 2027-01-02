import { Box, ButtonBase, Column, For, RichText, Row, Show, Text, host, measureText, memo, onCleanup, signal } from "@mygo-tsx/core";
import type { Reactive, RichTextRun, StyleSpec } from "@mygo-tsx/core";
import { boolOf, strOf } from "../shared/reactive";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { mergeStyle } from "../shared/style";
import { TypeScale, alpha, mixOklab, type Tokens } from "../theme";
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
import { syntaxTokenColor, tokenizeCodeLines } from "./syntax-highlight";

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

// GitHub Octicons alert glyphs (MIT) as in MyGo's markdown renderer.
const ALERT_PATHS = [
  "M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-6.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM6.5 7.75A.75.75 0 0 1 7.25 7h1a.75.75 0 0 1 .75.75v2.75h.25a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5h.25v-2h-.25a.75.75 0 0 1-.75-.75ZM8 6a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z",
  "M8 1.5c-2.363 0-4 1.69-4 3.75 0 .984.424 1.625.984 2.304l.214.253c.223.264.47.556.673.848.284.411.537.896.621 1.49a.75.75 0 0 1-1.484.211c-.04-.282-.163-.547-.37-.847a8.456 8.456 0 0 0-.542-.68c-.084-.1-.173-.205-.268-.32C3.201 7.75 2.5 6.766 2.5 5.25 2.5 2.31 4.863 0 8 0s5.5 2.31 5.5 5.25c0 1.516-.701 2.5-1.328 3.259-.095.115-.184.22-.268.319-.207.245-.383.453-.541.681-.208.3-.33.565-.37.847a.751.751 0 0 1-1.485-.212c.084-.593.337-1.078.621-1.489.203-.292.45-.584.673-.848.075-.088.147-.173.213-.253.561-.679.985-1.32.985-2.304 0-2.06-1.637-3.75-4-3.75ZM5.75 12h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5ZM6 15.25a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5a.75.75 0 0 1-.75-.75Z",
  "M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v9.5A1.75 1.75 0 0 1 14.25 13H8.06l-2.573 2.573A1.458 1.458 0 0 1 3 14.543V13H1.75A1.75 1.75 0 0 1 0 11.25Zm1.75-.25a.25.25 0 0 0-.25.25v9.5c0 .138.112.25.25.25h2a.75.75 0 0 1 .75.75v2.19l2.72-2.72a.749.749 0 0 1 .53-.22h6.5a.25.25 0 0 0 .25-.25v-9.5a.25.25 0 0 0-.25-.25Zm7 2.25v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z",
  "M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575Zm1.763.707a.25.25 0 0 0-.44 0L1.698 13.132a.25.25 0 0 0 .22.368h12.164a.25.25 0 0 0 .22-.368Zm.53 3.996v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z",
  "M4.47.22A.749.749 0 0 1 5 0h6c.199 0 .389.079.53.22l4.25 4.25c.141.14.22.331.22.53v6a.749.749 0 0 1-.22.53l-4.25 4.25A.749.749 0 0 1 11 16H5a.749.749 0 0 1-.53-.22L.22 11.53A.749.749 0 0 1 0 11V5c0-.199.079-.389.22-.53Zm.84 1.28L1.5 5.31v5.38l3.81 3.81h5.38l3.81-3.81V5.31L10.69 1.5ZM8 4a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 4Zm0 8a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z",
];
const ALERT_ICON_SVGS = ALERT_PATHS.map(
  (d) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor"><path d="${d}"/></svg>`
);

const MARKDOWN_COPY_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="5.5" y="5.5" width="8" height="8" rx="1.6"/><path d="M10.5 3.6V3.2A1.7 1.7 0 0 0 8.8 1.5H4.2A1.7 1.7 0 0 0 2.5 3.2v4.6a1.7 1.7 0 0 0 1.7 1.7h.4"/></svg>`;
const MARKDOWN_CHECK_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5l3 3 6-7"/></svg>`;
const TASK_CHECK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" fill="none" stroke="#ffffff" stroke-width="0.111" stroke-linecap="round" stroke-linejoin="round"><path d="M0.25 0.52 L0.43 0.70 L0.76 0.32"/></svg>`;

const em = (th: MarkdownThemeTokens, v: number): number => v * th.fontSize;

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

function inlineRunList(
  th: MarkdownThemeTokens,
  segments: InlineSegment[],
  opts: {
    baseColor?: string;
    baseSize?: number;
    baseWeight?: number;
    baseItalic?: boolean;
  } = {}
): RichTextRun[] {
  const baseSize = opts.baseSize || th.fontSize;
  const runs: RichTextRun[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const run: RichTextRun = {
      key: "s" + String(i),
      text: seg.text,
    };
    if (seg.bold) {
      run.fontWeight = th.strongWeight;
    } else if (opts.baseWeight !== undefined && opts.baseWeight !== 400) {
      run.fontWeight = opts.baseWeight;
    }
    if (seg.italic || opts.baseItalic) run.italic = true;
    if (seg.strike) run.strikethrough = true;
    if (seg.underline) run.underline = true;
    if (seg.code) {
      const size = baseSize * th.inlineCodeSize;
      run.code = true;
      run.fontFamily = th.codeFont;
      run.fontSize = size;
      run.bg = th.codeBackground;
      run.radius = Math.max(3, size / 4);
      run.px = 0;
      run.py = 0;
      run.color = th.code;
    }
    if (seg.mark) {
      run.bg = th.mark;
    }
    if (seg.link) {
      run.link = seg.link;
      if (seg.auto) {
        // Autolinks expose no destination description.
      } else {
        run.tooltip = seg.link;
      }
      if (!seg.code) run.color = th.link;
    } else if (seg.code) {
      run.color = th.code;
    } else if (opts.baseColor) {
      run.color = opts.baseColor;
    }
    runs.push(run);
  }
  if (runs.length === 0) runs.push({ key: "empty", text: "", ...(opts.baseColor ? { color: opts.baseColor } : {}) });
  return runs;
}

function MarkdownInline(props: {
  text: string;
  ctx: RenderContext;
  size?: number;
  weight?: number;
  color: (th: MarkdownThemeTokens) => string | undefined;
  lineHeight?: number;
  textAlign?: "start" | "center" | "end";
  role?: string;
  key?: string | number;
}): unknown {
  const segments = memo(() => parseMarkdownInline(props.text));
  const runs = () => {
    const th = props.ctx.theme();
    const baseColor = props.color(th);
    return inlineRunList(th, segments(), {
      baseColor,
      baseSize: props.size,
      baseWeight: props.weight,
    });
  };
  const style = (): StyleSpec => {
    const th = props.ctx.theme();
    const out: StyleSpec = {
      w: "fill",
      minW: 0,
      fg: props.color(th) || th.text,
      fontFamily: undefined,
      fontSize: props.size,
      fontWeight: props.weight,
      textAlign: props.textAlign,
      noWrap: false,
      wrap: true,
    };
    if (out.fontSize === undefined) delete out.fontSize;
    if (out.fontWeight === undefined) delete out.fontWeight;
    if (out.textAlign === undefined) delete out.textAlign;
    return out;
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
      style={style}
    />
  );
}

function MarkdownCodeCopyButton(props: { ctx: RenderContext; text: string }): unknown {
  const { t } = uiarcTheme();
  const copied = signal(false);
  let timer: TimerHandle = null;
  onCleanup(() => {
    cancelTimer(timer);
    timer = null;
  });
  const copy = () => {
    const payload = props.text;
    try {
      if (host.capabilities().clipboard) host.clipboard.writeText(payload);
    } catch (_) {
      // Clipboard capability is optional in host tests.
    }
    copied.set(true);
    cancelTimer(timer);
    timer = scheduleTimer(() => {
      timer = null;
      copied.set(false);
    }, 2000);
  };
  return (
    <ButtonBase
      label="Copy code"
      onClick={copy}
      style={(): StyleSpec => {
        const tk = t();
        const th = props.ctx.theme();
        const red = false;
        return {
          direction: "horizontal",
          align: "center",
          gap: em(th, 0.3),
          px: em(th, 0.45),
          py: em(th, 0.2),
          radius: 5,
          borderWidth: 0,
          bg: "#00000000",
          fg: tk.textMuted,
          fontSize: em(th, 0.8),
          cursor: "pointer",
          shrink: 0,
          hover: { bg: alpha(tk.foreground, 0.08) },
          animate: { duration: red ? 0 : 160, easing: [0.22, 1, 0.36, 1], colors: true },
        };
      }}
    >
      <UIArcIcon svg={copied.get() ? MARKDOWN_CHECK_ICON : MARKDOWN_COPY_ICON} size={0.95 * props.ctx.theme().fontSize} style={() => ({ shrink: 0, fg: t().textMuted })} />
      <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: em(props.ctx.theme(), 0.8), noWrap: true, shrink: 0 })}>
        {() => (copied.get() ? "Copied" : "Copy")}
      </Text>
    </ButtonBase>
  );
}

function MarkdownCodeBlock(props: { block: Extract<MarkdownBlock, { kind: "code" }>; ctx: RenderContext }): unknown {
  const th = props.ctx.theme();
  const lang = props.block.lang;
  const lines = tokenizeCodeLines(props.block.text, lang);
  const codeText = props.block.text;
  const copyText = codeText === "" ? "" : codeText + "\n";
  const runs = (): RichTextRun[] => {
    const palette = uiarcTheme().t();
    const runsOut: RichTextRun[] = [];
    if (lines.length === 0) {
      runsOut.push({ key: "empty", text: " " });
      return runsOut;
    }
    for (let li = 0; li < lines.length; li++) {
      if (li > 0) runsOut.push({ key: "nl" + String(li), text: "\n" });
      const tokens = lines[li].tokens;
      if (tokens.length === 0) {
        runsOut.push({ key: "l" + String(li), text: "" });
        continue;
      }
      for (let ti = 0; ti < tokens.length; ti++) {
        const tok = tokens[ti];
        const color = syntaxTokenColor(tok.kind, palette);
        const run: RichTextRun = {
          key: String(li) + ":" + String(ti),
          text: tok.text,
          color: color.fg,
        };
        if (color.bold) run.fontWeight = 600;
        if (color.italic) run.italic = true;
        runsOut.push(run);
      }
    }
    return runsOut;
  };
  return (
    <Column
      role="group"
      label={lang === "" ? "Code" : "Code, " + lang}
      style={(): StyleSpec => {
        const tk = props.ctx.theme();
        return {
          direction: "vertical",
          gap: 0,
          bg: tk.codeBlockBackground,
          borderWidth: 1,
          borderColor: tk.codeBlockBorder,
          radius: tk.codeBlockRadius,
          overflow: "clip",
          minW: 0,
        };
      }}
    >
      <Row
        style={(): StyleSpec => ({
          direction: "horizontal",
          align: "center",
          pt: em(th, 0.35),
          pr: em(th, 0.4),
          pb: 0,
          pl: em(th, th.codeBlockPadding),
          gap: 0,
          shrink: 0,
        })}
      >
        <Text
          style={(): StyleSpec => ({
            fg: props.ctx.theme().muted,
            fontSize: em(th, 0.8),
            noWrap: true,
            unselectable: true,
          })}
        >
          {lang}
        </Text>
        <Box style={{ grow: 1 }} />
        <MarkdownCodeCopyButton ctx={props.ctx} text={copyText} />
      </Row>
      <Column
        style={(): StyleSpec => {
          const tk = props.ctx.theme();
          return {
            direction: "vertical",
            gap: 0,
            fontFamily: tk.codeFont,
            fontSize: em(tk, tk.codeSize),
            lineHeight: tk.codeLineHeight,
            tabSize: 4,
            overflow: props.ctx.wrapCode ? undefined : "scrollX",
          };
        }}
      >
        <Column
          style={(): StyleSpec => ({
            direction: "vertical",
            gap: 0,
            pt: em(th, 0.25),
            pr: em(th, th.codeBlockPadding),
            pb: em(th, th.codeBlockPadding),
            pl: em(th, th.codeBlockPadding),
            shrink: props.ctx.wrapCode ? 0 : 1,
            align: props.ctx.wrapCode ? undefined : "start",
          })}
        >
          <RichText
            runs={runs}
            style={(): StyleSpec => {
              const tk = props.ctx.theme();
              return {
                fontFamily: tk.codeFont,
                fontSize: em(tk, tk.codeSize),
                lineHeight: tk.codeLineHeight,
                tabSize: 4,
                fg: tk.text,
                noWrap: !props.ctx.wrapCode,
                wrap: props.ctx.wrapCode,
              };
            }}
          />
        </Column>
      </Column>
    </Column>
  );
}

function taskLabel(item: MarkdownListItem): string {
  const segs = parseMarkdownInline(item.text || "");
  let out = "";
  for (const seg of segs) out += seg.text;
  return out;
}

function TaskCheckbox(props: { item: MarkdownListItem; ctx: RenderContext }): unknown {
  const th = props.ctx.theme();
  const checked = (): boolean => {
    if (!props.item.task) return false;
    const overrides = props.ctx.taskOverrides();
    return overrides.has(props.item.line)
      ? Boolean(overrides.get(props.item.line))
      : props.item.task.checked;
  };
  const toggle = () => {
    if (!props.item.task) return;
    const next = !checked();
    props.ctx.setTask(props.item.line, next);
    if (props.ctx.onTask) props.ctx.onTask(props.item.line, next);
  };
  const size = em(th, 0.95);
  const lineH = th.fontSize * th.lineHeight;
  const padTop = Math.max(0, (lineH - size) / 2 - 1);
  return (
    <Column style={{ direction: "vertical", gap: 0, pt: padTop, shrink: 0 }}>
      <Box
        role="checkbox"
        label={taskLabel(props.item)}
        checked={checked}
        focusable
        onClick={toggle}
        style={(): StyleSpec => {
          const tk = props.ctx.theme();
          return {
            w: size,
            h: size,
            minW: size,
            minH: size,
            radius: Math.max(3, size / 5),
            shrink: 0,
            position: "relative",
            borderWidth: checked() ? 0 : 1.5,
            borderColor: checked() ? undefined : tk.muted,
            bg: checked() ? tk.checkbox : "#00000000",
            cursor: "pointer",
            align: "center",
            justify: "center",
          };
        }}
      >
        <Show when={checked}>
          <Box style={{ position: "absolute", left: 0, top: 0, w: size, h: size }}>
            <UIArcIcon svg={TASK_CHECK_SVG} size={size} style={{ w: size, h: size }} />
          </Box>
        </Show>
      </Box>
    </Column>
  );
}

function listMarkerWidth(block: Extract<MarkdownBlock, { kind: "list" }>, th: MarkdownThemeTokens): number {
  const minWidth = em(th, th.listIndent);
  if (!block.ordered) return minWidth;
  const last = String(block.start + Math.max(0, block.items.length - 1));
  const marker = block.items.length > 0 ? "." : ".";
  const width = measureText(last + marker, { style: { fontSize: th.fontSize, noWrap: true } }).width;
  return Math.max(minWidth, width + em(th, 0.5));
}

function MarkdownList(props: { block: Extract<MarkdownBlock, { kind: "list" }>; ctx: RenderContext; color: (th: MarkdownThemeTokens) => string | undefined }): unknown {
  const th = props.ctx.theme();
  const width = listMarkerWidth(props.block, th);
  const tight = !props.block.loose;
  const gap = em(th, tight ? th.itemSpacing : th.blockSpacing);
  const bullets = ["\u2022", "\u25e6", "\u25aa"];
  const bullet = bullets[Math.max(0, Math.min(2, props.block.depth))];
  return (
    <Column role="list" style={{ direction: "vertical", gap: 0, minW: 0 }}>
      {props.block.items.map((item: MarkdownListItem, idx: number) => (
        <Row
          key={item.line + ":" + idx}
          role="listitem"
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "start",
            gap: 0,
            pt: idx === 0 ? 0 : gap,
            minW: 0,
          })}
        >
          <Row
            style={(): StyleSpec => ({
              direction: "horizontal",
              align: "start",
              w: width,
              minW: width,
              shrink: 0,
              gap: 0,
              unselectable: true,
            })}
          >
            {item.task ? (
              <TaskCheckbox item={item} ctx={props.ctx} />
            ) : props.block.ordered ? (
              <Text
                style={(): StyleSpec => {
                  const tk = props.ctx.theme();
                  return {
                    fg: tk.muted,
                    fontSize: tk.fontSize,
                    w: width - em(th, 0.4),
                    textAlign: "end",
                    noWrap: true,
                    shrink: 0,
                  };
                }}
              >
                {String(props.block.start + idx) + "."}
              </Text>
            ) : (
              <Text
                style={(): StyleSpec => {
                  const tk = props.ctx.theme();
                  return {
                    fg: tk.muted,
                    fontSize: tk.fontSize,
                    w: em(th, th.listIndent) - em(th, 0.5),
                    textAlign: "center",
                    noWrap: true,
                    shrink: 0,
                  };
                }}
              >
                {bullet}
              </Text>
            )}
          </Row>
          <Column style={{ direction: "vertical", gap: 0, grow: 1, minW: 0 }}>
            <Blocks
              ctx={props.ctx}
              tight={tight}
              color={props.color}
              blocks={
                item.children.length > 0
                  ? [
                      {
                        key: "p:" + String(item.line) + ":" + String(idx),
                        kind: "paragraph",
                        text: item.text,
                      } as MarkdownBlock,
                      ...item.children,
                    ]
                  : [
                      {
                        key: "p:" + String(item.line) + ":" + String(idx),
                        kind: "paragraph",
                        text: item.text,
                      } as MarkdownBlock,
                    ]
              }
            />
          </Column>
        </Row>
      ))}
    </Column>
  );
}

function plainSegmentText(text: string): string {
  let out = "";
  for (const seg of parseMarkdownInline(text)) out += seg.text;
  return out;
}

function measureInlineCell(text: string, header: boolean, th: MarkdownThemeTokens): number {
  const segs = parseMarkdownInline(text);
  let total = 0;
  for (const seg of segs) {
    const style: StyleSpec = { noWrap: true };
    if (seg.code) {
      style.fontFamily = th.codeFont;
      style.fontSize = th.fontSize * th.inlineCodeSize;
    } else {
      style.fontSize = th.fontSize;
      if (seg.bold || header) style.fontWeight = th.strongWeight;
      if (seg.italic) style.italic = true;
    }
    total += measureText(seg.text, { style }).width;
  }
  return total;
}

function MarkdownTable(props: { block: Extract<MarkdownBlock, { kind: "table" }>; ctx: RenderContext }): unknown {
  const th = props.ctx.theme();
  const cols = Math.max(1, props.block.align.length);
  const padX = em(th, th.tableCellPadding[0]);
  const padY = em(th, th.tableCellPadding[1]);
  const maxW = 24 * th.fontSize;
  const widths: number[] = new Array(cols).fill(0);
  const allRows: Array<{ cells: string[]; header: boolean }> = [
    { cells: props.block.header, header: true },
    ...props.block.rows.map((cells) => ({ cells, header: false })),
  ];
  for (const row of allRows) {
    for (let c = 0; c < cols; c++) {
      const w = Math.min(measureInlineCell(row.cells[c] || "", row.header, th), maxW) + 2 * padX + 1;
      widths[c] = Math.max(widths[c], w);
    }
  }
  const textAlignFor = (align: MarkdownTableAlign): "start" | "center" | "end" =>
    align === "center" ? "center" : align === "right" ? "end" : "start";
  return (
    <Column style={{ direction: "vertical", gap: 0, overflow: "scrollX", align: "start", minW: 0 }}>
      <Column
        role="table"
        style={(): StyleSpec => {
          const tk = props.ctx.theme();
          return {
            direction: "vertical",
            gap: 0,
            borderWidth: 1,
            borderColor: tk.tableBorder,
            radius: em(th, 0.3),
            overflow: "clip",
            noShrink: true,
            minW: 0,
          };
        }}
      >
        {allRows.map((row, r) => {
          const header = row.header;
          const label = row.cells.slice(0, cols).map((c) => plainSegmentText(c || "")).join(" ");
          const rowNumber = r;
          const stripe = !header && rowNumber % 2 === 1;
          return (
            <Row
              key={header ? "h" : "r" + String(r)}
              role="row"
              label={label}
              style={(): StyleSpec => {
                const tk = props.ctx.theme();
                return {
                  direction: "horizontal",
                  align: "stretch",
                  gap: 0,
                  position: "relative",
                  bg: header ? tk.tableHeader : stripe ? tk.tableStripe : "#00000000",
                };
              }}
            >
              {rowNumber > 0 ? (
                <Box
                  style={(): StyleSpec => ({
                    position: "absolute",
                    left: 0,
                    top: 0,
                    w: "fill",
                    h: 1,
                    bg: props.ctx.theme().tableBorder,
                  })}
                />
              ) : null}
              {Array.from({ length: cols }).map((_, c) => {
                const text = row.cells[c] || "";
                const align = props.block.align[c] || "left";
                const labelTxt = plainSegmentText(text);
                return (
                  <Column
                    key={c}
                    role={header ? "columnheader" : "cell"}
                    label={labelTxt}
                    style={(): StyleSpec => ({
                      direction: "vertical",
                      gap: 0,
                      pt: padY,
                      pb: padY,
                      pl: padX,
                      pr: padX,
                      w: widths[c],
                      minW: widths[c],
                      shrink: 0,
                      justify: "center",
                    })}
                  >
                    <MarkdownInline
                      text={text}
                      ctx={props.ctx}
                      color={(tk) => tk.text}
                      weight={header ? th.strongWeight : undefined}
                      textAlign={textAlignFor(align)}
                    />
                  </Column>
                );
              })}
            </Row>
          );
        })}
      </Column>
    </Column>
  );
}

function MarkdownAlert(props: {
  block: Extract<MarkdownBlock, { kind: "alert" }>;
  ctx: RenderContext;
  color: (th: MarkdownThemeTokens) => string | undefined;
}): unknown {
  const th = props.ctx.theme();
  const idx = { note: 0, tip: 1, important: 2, warning: 3, caution: 4 }[props.block.alert];
  const colorOf = () => props.ctx.theme().alerts[idx];
  return (
    <Row style={{ direction: "horizontal", align: "stretch", gap: 0, minW: 0 }}>
      <Box
        style={(): StyleSpec => ({
          w: th.quoteBarWidth,
          minW: th.quoteBarWidth,
          minH: 0,
          bg: colorOf(),
          shrink: 0,
        })}
      />
      <Column
        style={(): StyleSpec => ({
          direction: "vertical",
          gap: 0,
          grow: 1,
          minW: 0,
          pl: em(th, 0.85),
        })}
      >
        <Row
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            gap: em(th, 0.5),
            fg: colorOf(),
            pb: em(th, th.itemSpacing * 2),
            shrink: 0,
          })}
        >
          <UIArcIcon svg={ALERT_ICON_SVGS[idx]} size={14} style={(): StyleSpec => ({ fg: colorOf(), shrink: 0, alignSelf: "center" })} />
          <Text
            style={(): StyleSpec => ({
              fg: colorOf(),
              fontWeight: th.strongWeight,
              fontSize: th.fontSize,
              noWrap: false,
            })}
          >
            {props.block.title}
          </Text>
        </Row>
        <Blocks ctx={props.ctx} blocks={props.block.blocks} color={props.color} />
      </Column>
    </Row>
  );
}

function renderBlock(block: MarkdownBlock, ctx: RenderContext, color: (th: MarkdownThemeTokens) => string | undefined): unknown {
  const th = ctx.theme();
  switch (block.kind) {
    case "heading": {
      const headingIdx = Math.max(0, Math.min(5, block.level - 1));
      const hs = th.headings[headingIdx];
      const fontSize = hs.size * th.fontSize;
      const heading = (
        <MarkdownInline
          text={block.text}
          ctx={ctx}
          size={fontSize}
          weight={hs.weight}
          color={(tk) => tk.headings[headingIdx].color}
          role="heading"
        />
      );
      if (!hs.rule) return heading;
      return (
        <Column style={{ direction: "vertical", gap: em(th, 0.3), minW: 0 }}>
          {heading}
          <Box style={(): StyleSpec => ({ w: "fill", h: 1, minH: 1, bg: ctx.theme().rule })} />
        </Column>
      );
    }
    case "paragraph":
      return (
        <MarkdownInline
          text={paragraphText(block.text, ctx.preserveLineBreaks)}
          ctx={ctx}
          color={color}
        />
      );
    case "code":
      return <MarkdownCodeBlock block={block} ctx={ctx} />;
    case "quote":
      return (
        <Row style={{ direction: "horizontal", align: "stretch", gap: 0, minW: 0 }}>
          <Box
            style={(): StyleSpec => ({
              w: th.quoteBarWidth,
              minW: th.quoteBarWidth,
              bg: ctx.theme().quoteBar,
              shrink: 0,
            })}
          />
          <Column
            style={(): StyleSpec => ({
              direction: "vertical",
              gap: 0,
              grow: 1,
              minW: 0,
              pl: em(th, 0.85),
              fg: ctx.theme().quoteText,
            })}
          >
            <Blocks ctx={ctx} blocks={block.blocks} color={(tk) => tk.quoteText} />
          </Column>
        </Row>
      );
    case "alert":
      return <MarkdownAlert block={block} ctx={ctx} color={color} />;
    case "table":
      return <MarkdownTable block={block} ctx={ctx} />;
    case "list":
      return <MarkdownList block={block} ctx={ctx} color={color} />;
    case "hr":
      return (
        <Column style={{ direction: "vertical", gap: 0, pt: em(th, 0.25), pb: em(th, 0.25) }}>
          <Box style={(): StyleSpec => ({ w: "fill", h: 1, minH: 1, bg: ctx.theme().rule })} />
        </Column>
      );
    default:
      return null;
  }
}

interface BlockEntry {
  block: MarkdownBlock;
  top: number;
}

function computeBlockEntries(blocks: MarkdownBlock[], ctx: RenderContext, tight: boolean): BlockEntry[] {
  const th = ctx.theme();
  const out: BlockEntry[] = [];
  let first = true;
  let prevHeading = 0;
  for (const block of blocks) {
    let top = 0;
    if (!first) {
      top = em(th, th.blockSpacing);
      if (tight) top = em(th, th.itemSpacing);
      if (prevHeading > 0) {
        top = em(th, th.headings[prevHeading - 1].bottom);
      }
      if (block.kind === "heading") {
        top = Math.max(top, em(th, th.headings[block.level - 1].top));
      }
    }
    out.push({ block, top });
    first = false;
    prevHeading = block.kind === "heading" ? block.level : 0;
  }
  return out;
}

function Blocks(props: {
  blocks: MarkdownBlock[] | (() => MarkdownBlock[]);
  ctx: RenderContext;
  color: (th: MarkdownThemeTokens) => string | undefined;
  tight?: boolean;
}): unknown {
  const readBlocks = (): MarkdownBlock[] =>
    typeof props.blocks === "function" ? props.blocks() : props.blocks;
  const entries = () => computeBlockEntries(readBlocks(), props.ctx, Boolean(props.tight));
  return (
    <Column style={{ direction: "vertical", gap: 0, minW: 0 }}>
      <For each={entries} key={(entry: BlockEntry) => entry.block.key}>
        {(entry: BlockEntry) => (
          <Column
            style={(): StyleSpec => ({
              direction: "vertical",
              gap: 0,
              pt: entry.top,
              minW: 0,
            })}
          >
            {renderBlock(entry.block, props.ctx, props.color)}
          </Column>
        )}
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
  return <Blocks blocks={blocks} ctx={ctx} color={() => undefined} />;
}

/** Markdown renderer with headings, lists, tasks, tables, alerts, quotes and code blocks. */
export function UIArcMarkdownView(props: UIArcMarkdownViewProps = {}): unknown {
  const style = mergeStyle(
    (): StyleSpec => {
      const th = props.theme
        ? typeof props.theme === "function"
          ? props.theme()
          : props.theme
        : MarkdownTheme(uiarcTheme().t());
      return {
        direction: "vertical",
        gap: 0,
        minW: 0,
        fontSize: th.fontSize,
        fg: th.text,
        selectable: true,
      };
    },
    props.style
  );
  return (
    <Column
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
    (): StyleSpec => {
      const th = props.theme
        ? typeof props.theme === "function"
          ? props.theme()
          : props.theme
        : MarkdownTheme(t());
      return {
        direction: "vertical",
        gap: 4,
        minW: 0,
        fontSize: th.fontSize,
        fg: th.text,
        selectable: true,
      };
    },
    props.style
  );
  const done = () => (props.done === undefined ? true : boolOf(props.done));
  return (
    <Column style={style} hidden={props.hidden} key={props.key}>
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
          {"\u258d"}
        </Text>
      </Show>
    </Column>
  );
}
