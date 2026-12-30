import { Box, ButtonBase, Column, For, RichText, Row, ScrollView, Show, Text, memo, signal } from "@mygo-tsx/core";
import type { Reactive, RichTextRun, ScrollEdges, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import {
  resolveCodeLanguage,
  syntaxTokenColor,
  tokenizeCodeLines,
  type CodeLine,
  type SyntaxToken,
} from "./syntax-highlight";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";
import {
  VIEWER_ICONS,
  ViewerCopyButton,
  highlightSegments,
  matchHighlightColor,
  viewerInputMotion,
  viewerSnappyMotion,
} from "./viewers-parts";

export interface UIArcCodeBlockProps {
  code?: Reactive<string>;
  language?: Reactive<string>;
  filename?: Reactive<string>;
  label?: Reactive<string>;
  hideHeader?: boolean;
  lineNumbers?: boolean;
  /** Legacy alias for `lineNumbers`. */
  showLineNumbers?: boolean;
  lineNumbersToggle?: boolean;
  highlightLines?: number[];
  wrap?: boolean;
  maxLines?: number;
  matchQuery?: Reactive<string>;
  noCopy?: boolean;
  notifyToast?: boolean;
  onCopy?: (text: string) => void;
  /** Legacy caption rendered above the framed block. */
  caption?: Reactive<string>;
  /** Optional viewport cap for the code body (legacy prop). */
  maxHeight?: number;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

const CODE_FONT_SIZE = 13;
const CODE_ROW_HEIGHT = 22;

function tokenRun(
  tk: ReturnType<ReturnType<typeof uiarcTheme>["t"]>,
  text: string,
  token: SyntaxToken,
  key: string,
  matchBg?: string
): RichTextRun {
  const color = syntaxTokenColor(token.kind, tk);
  const run: RichTextRun = {
    key,
    text,
    color: color.fg,
    fontFamily: "monospace",
    fontSize: CODE_FONT_SIZE,
    lineHeight: CODE_ROW_HEIGHT / CODE_FONT_SIZE,
    fontWeight: color.bold ? 600 : undefined,
  };
  if (color.italic) run.italic = true;
  if (matchBg) {
    run.bg = matchBg;
    run.radius = 3;
  }
  return run;
}

/** Syntax-highlighted code block with header, line toggle, copy and collapse. */
export function UIArcCodeBlock(props: UIArcCodeBlockProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const code = () => strOf(props.code);
  const language = () => strOf(props.language);
  const filename = () => strOf(props.filename);
  const caption = () => strOf(props.caption);
  const matchQuery = () => strOf(props.matchQuery);
  const resolved = () => resolveCodeLanguage(language(), filename());
  const allLines = memo(() => tokenizeCodeLines(code(), language(), filename()));
  const showLineNums = signal(Boolean(props.lineNumbers ?? props.showLineNumbers ?? false));
  const expanded = signal(false);
  const wrap = Boolean(props.wrap);
  const noCopy = Boolean(props.noCopy);
  const hideHeader = Boolean(props.hideHeader);
  const lineNumbersToggle = Boolean(props.lineNumbersToggle);
  const maxLines = props.maxLines && props.maxLines > 0 ? props.maxLines : 0;
  const highlightedSet = new Set<number>(props.highlightLines || []);
  const scrollOffset = signal({ x: 0, y: 0 });
  const viewportSize = signal({ width: 0, height: 0 });
  const contentSize = signal({ width: 0, height: 0 });
  const scrollEdges = signal<ScrollEdges>({
    top: false,
    bottom: false,
    left: false,
    right: false,
    atStart: true,
    atEnd: true,
  });
  const hasMaxHeight = () => Boolean(props.maxHeight && props.maxHeight > 0);
  const fadeEdges = (): any => {
    if (wrap && !hasMaxHeight()) return false;
    return {
      size: 20,
      mode: "reachable",
      edges: wrap ? "vertical" : hasMaxHeight() ? "all" : "horizontal",
    };
  };

  const displayLang = () => resolved().display;
  const showHeader = () =>
    !hideHeader && (filename() !== "" || displayLang() !== "" || lineNumbersToggle || !noCopy);

  const label = () => {
    if (props.label !== undefined) return strOf(props.label);
    if (filename() !== "") return filename() + " source code";
    if (displayLang() !== "") return displayLang() + " source code";
    return "Source code";
  };

  const visibleLines = () => {
    const all = allLines();
    if (maxLines > 0 && all.length > maxLines && !expanded.get()) {
      return all.slice(0, maxLines);
    }
    return all;
  };

  const gutterWidth = () => {
    const count = allLines().length;
    const digits = String(Math.max(1, count)).length;
    return Math.max(28, digits * 9 + 14);
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        w: "fill",
        minW: 0,
        direction: "vertical",
        gap: 0,
        radius: 18,
        borderWidth: 1,
        borderColor: tk.border,
        bg: tk.surface,
        fg: tk.foreground,
        overflow: "clip",
        shrink: 0,
        position: "relative",
        shadow: tk.shadows.resting,
      };
    },
    props.style
  );

  const headerStyle = (): StyleSpec => {
    const tk = t();
    return {
      direction: "horizontal",
      align: "center",
      justify: "spaceBetween",
      w: "fill",
      minW: 0,
      minH: 46,
      px: 10,
      py: 6,
      pl: 16,
      gap: 10,
      shrink: 0,
      bg: tk.surfaceRaised,
    };
  };

  const renderRow = (line: CodeLine) => {
    const highlighted = highlightedSet.has(line.number);
    const rowStyle = (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "start",
        w: "fill",
        minW: 0,
        minH: CODE_ROW_HEIGHT,
        pl: highlighted ? 0 : 16,
        pr: 16,
        py: 0,
        gap: 0,
        shrink: 0,
        bg: highlighted ? tk.accentSubtle : "#00000000",
        fontFamily: "monospace",
        fontSize: CODE_FONT_SIZE,
        lineHeight: CODE_ROW_HEIGHT / CODE_FONT_SIZE,
      };
    };
    const innerStyle = (): StyleSpec => ({
      direction: "horizontal",
      align: "start",
      gap: 12,
      grow: 1,
      minW: 0,
      pl: highlighted ? 14 : 0,
      py: 0,
      pr: 0,
    });
    const lineRuns = (): RichTextRun[] => {
      const tk = t();
      const query = matchQuery();
      const runs: RichTextRun[] = [];
      if (line.tokens.length === 0) {
        runs.push(tokenRun(tk, " ", { text: " ", kind: "plain" }, "empty"));
        return runs;
      }
      for (let idx = 0; idx < line.tokens.length; idx++) {
        const token = line.tokens[idx];
        if (!query.trim()) {
          runs.push(tokenRun(tk, token.text, token, String(idx)));
          continue;
        }
        const segments = highlightSegments(token.text, query);
        for (let si = 0; si < segments.length; si++) {
          const seg = segments[si];
          runs.push(
            tokenRun(
              tk,
              seg.text,
              token,
              String(idx) + "-" + String(si),
              seg.match ? matchHighlightColor(tk) : undefined
            )
          );
        }
      }
      return runs;
    };
    return (
      <Row key={line.number} style={rowStyle}>
        <Show when={() => highlighted}>
          <Box style={(): StyleSpec => ({ w: 2, minW: 2, h: CODE_ROW_HEIGHT, bg: t().accent, shrink: 0 })} />
        </Show>
        <Row style={innerStyle}>
          <Show when={showLineNums}>
            <Row
              style={(): StyleSpec => ({
                w: gutterWidth(),
                minW: gutterWidth(),
                shrink: 0,
                direction: "horizontal",
                justify: "end",
              })}
            >
              <Text
                style={(): StyleSpec => ({
                  fg: t().textMuted,
                  fontFamily: "monospace",
                  fontSize: CODE_FONT_SIZE,
                  lineHeight: CODE_ROW_HEIGHT / CODE_FONT_SIZE,
                  fontFeatures: "tnum",
                  noWrap: true,
                })}
              >
                {String(line.number)}
              </Text>
            </Row>
          </Show>
          <RichText
            runs={lineRuns}
            style={(): StyleSpec => ({
              w: wrap ? "fill" : "fit",
              minW: wrap ? 0 : "fill",
              grow: wrap ? 1 : 0,
              shrink: 0,
              fg: t().foreground,
              fontFamily: "monospace",
              fontSize: CODE_FONT_SIZE,
              lineHeight: CODE_ROW_HEIGHT / CODE_FONT_SIZE,
              noWrap: !wrap,
              wrap,
            })}
          />
        </Row>
      </Row>
    );
  };

  const renderLines = () => (
    <Column
      style={(): StyleSpec => ({
        py: 14,
        px: 0,
        w: wrap ? "fill" : "fit",
        minW: wrap ? 0 : "fill",
        shrink: 0,
        gap: 0,
      })}
    >
      <For each={visibleLines} key={(line: CodeLine) => line.number}>
        {(line: CodeLine) => renderRow(line)}
      </For>
    </Column>
  );

  const bodyStyle = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    direction: "horizontal",
    overflow: "clip",
    shrink: 0,
  });

  const expandLabel = () => {
    const total = allLines().length;
    return expanded.get() ? "Show fewer lines" : "Show all " + total + " lines";
  };

  const collapsible = () => maxLines > 0 && allLines().length > maxLines;

  const compactCopyStyle = (): StyleSpec => {
    const tk = t();
    return {
      w: 30,
      h: 30,
      minW: 30,
      minH: 30,
      radius: 12,
      borderWidth: 1,
      borderColor: tk.border,
      bg: tk.surface,
      fg: tk.foreground,
      hover: { bg: tk.surfaceMuted, borderColor: tk.borderStrong, fg: tk.foreground, shadow: tk.shadows.resting },
      pressed: { bg: tk.surfaceMuted, borderColor: tk.borderStrong, fg: tk.foreground },
    };
  };

  const block = (
    <Column
      role="group"
      label={label}
      style={rootStyle}
    >
      <Show when={showHeader}>
        <Row style={headerStyle}>
          <Row style={{ direction: "horizontal", align: "center", gap: 8, minW: 0, grow: 1 }}>
            <UIArcIcon svg={VIEWER_ICONS.FileCode2} size={16} style={() => ({ fg: t().textMuted, shrink: 0 })} />
            <Show when={() => filename() !== ""}>
              <Text
                style={(): StyleSpec => ({
                  fg: t().foreground,
                  fontSize: TypeScale.sm,
                  fontWeight: TypeScale.labelWeight,
                  noWrap: true,
                  shrink: 1,
                  minW: 0,
                })}
              >
                {() => filename()}
              </Text>
            </Show>
            <Show when={() => filename() !== "" && displayLang() !== ""}>
              <Text style={(): StyleSpec => ({ fg: t().borderStrong, fontSize: TypeScale.xs, noWrap: true, shrink: 0 })}>
                {"·"}
              </Text>
            </Show>
            <Show when={() => displayLang() !== ""}>
              <Text
                style={(): StyleSpec => ({
                  fg: t().textMuted,
                  fontFamily: "monospace",
                  fontSize: TypeScale.xs,
                  noWrap: true,
                  shrink: 0,
                })}
              >
                {() => displayLang()}
              </Text>
            </Show>
          </Row>
          <Row style={{ direction: "horizontal", align: "center", gap: 6, shrink: 0 }}>
            <Show when={lineNumbersToggle}>
              <ButtonBase
                label="Toggle line numbers"
                checked={showLineNums}
                style={(): StyleSpec => {
                  const tk = t();
                  const red = reduce();
                  return {
                    w: 32,
                    h: 32,
                    minW: 32,
                    minH: 32,
                    p: 0,
                    px: 0,
                    py: 0,
                    radius: 10,
                    borderWidth: 0,
                    bg: "#00000000",
                    fg: tk.textSecondary,
                    cursor: "pointer",
                    alignSelf: "center",
                    shrink: 0,
                    hover: { bg: tk.surfaceMuted, fg: tk.foreground },
                    pressed: { bg: tk.surfaceMuted, fg: tk.foreground },
                    animate: viewerSnappyMotion(red),
                  };
                }}
                onClick={() => showLineNums.set(!showLineNums.get())}
              >
                <UIArcIcon
                  svg={VIEWER_ICONS.Hash}
                  size={15}
                  style={(): StyleSpec => ({
                    fg: showLineNums.get() ? t().foreground : t().textMuted,
                    shrink: 0,
                  })}
                />
              </ButtonBase>
            </Show>
            <Show when={!noCopy}>
              <ViewerCopyButton
                text={code}
                label="Copy code"
                variant="secondary"
                iconSize={16}
                onCopy={props.onCopy}
                notifyToast={props.notifyToast}
                style={() => ({ alignSelf: "center" })}
              />
            </Show>
          </Row>
        </Row>
      </Show>
      <Show when={showHeader}>
        <Box style={(): StyleSpec => ({ w: "fill", h: 1, minH: 1, bg: t().borderSubtle, shrink: 0 })} />
      </Show>
      <Box style={bodyStyle}>
        {wrap && !hasMaxHeight() ? (
          renderLines()
        ) : (
          <ScrollView
            label="Code"
            keepScrollbars
            scrollbar={() => ({ thumbWidth: 5, trackWidth: 9, minLength: 24 })}
            fadeEdges={fadeEdges}
            scrollOffset={scrollOffset}
            viewportSize={viewportSize}
            contentSize={contentSize}
            edges={scrollEdges}
            style={(): StyleSpec => ({
              w: "fill",
              minW: 0,
              overflow: wrap ? "scroll" : hasMaxHeight() ? "scrollBoth" : "scrollX",
              maxH: hasMaxHeight() ? props.maxHeight : undefined,
              gap: 0,
            })}
          >
            {renderLines()}
          </ScrollView>
        )}
      </Box>
      <Show when={() => collapsible()}>
        <Box style={(): StyleSpec => ({ w: "fill", h: 1, minH: 1, bg: t().borderSubtle, shrink: 0 })} />
        <ButtonBase
          label={expandLabel}
          accessExpanded={expanded}
          style={(): StyleSpec => {
            const tk = t();
            const red = reduce();
            return {
              direction: "horizontal",
              align: "center",
              justify: "center",
              w: "fill",
              minH: 40,
              px: 14,
              py: 0,
              gap: 8,
              borderWidth: 0,
              bg: tk.surfaceRaised,
              fg: tk.textSecondary,
              fontSize: TypeScale.sm,
              fontWeight: TypeScale.labelWeight,
              cursor: "pointer",
              shrink: 0,
              hover: { bg: tk.surfaceMuted, fg: tk.foreground },
              animate: viewerInputMotion(red),
            };
          }}
          onClick={() => expanded.set(!expanded.get())}
        >
          <Text style={() => ({ noWrap: true, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight })}>
            {() => expandLabel()}
          </Text>
          <UIArcIcon
            svg={VIEWER_ICONS.ChevronDown}
            size={15}
            style={(): StyleSpec => ({
              fg: t().textMuted,
              shrink: 0,
              rotate: expanded.get() ? 180 : 0,
              animate: viewerSnappyMotion(reduce()),
            })}
          />
        </ButtonBase>
      </Show>
      <Show when={() => !showHeader() && !noCopy}>
        <Box style={{ position: "absolute", top: 10, right: 10, zIndex: 1 }}>
          <ViewerCopyButton
            text={code}
            label="Copy code"
            variant="icon"
            size={30}
            radius={12}
            iconSize={16}
            iconTone="foreground"
            onCopy={props.onCopy}
            notifyToast={props.notifyToast}
            style={compactCopyStyle}
          />
        </Box>
      </Show>
    </Column>
  );

  return (
    <Column style={{ w: "fill", minW: 0, gap: 6 }} hidden={props.hidden}>
      <Show when={() => caption() !== ""}>
        <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: TypeScale.xs, fontWeight: 500, noWrap: true })}>
          {() => caption()}
        </Text>
      </Show>
      {block}
    </Column>
  );
}
