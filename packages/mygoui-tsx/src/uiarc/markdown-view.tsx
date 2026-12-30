import { Column, For, Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { parseMarkdownBlocks, parseMarkdownInline, type MarkdownBlock } from "./markdown-parse";
import { uiarcTheme } from "./styles";

export interface UIArcMarkdownViewProps {
  source?: Reactive<string>;
  children?: string | (() => string);
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Lightweight markdown renderer for headings, lists, code, quotes and inline emphasis. */
export function UIArcMarkdownView(props: UIArcMarkdownViewProps = {}): unknown {
  const { t } = uiarcTheme();
  const source = () => (props.source !== undefined ? strOf(props.source) : strOf(props.children as any));
  const blocks = () => parseMarkdownBlocks(source());
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 10 }),
    props.style
  );
  const inline = (text: string, color: string, size: number, lineHeight: number) => (
    <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, align: "start", gap: 0 }}>
      {parseMarkdownInline(text).map((seg, i) => (
        <Text
          key={i}
          style={(): StyleSpec => ({
            fg: color,
            fontSize: seg.code ? size - 0.5 : size,
            lineHeight,
            fontWeight: seg.bold ? 600 : 400,
            fontFamily: seg.code ? "monospace" : undefined,
            bg: seg.code ? t().surfaceMuted : undefined,
            noWrap: false,
            wrap: true,
          })}
        >
          {seg.text}
        </Text>
      ))}
    </Row>
  );
  return (
    <Column label={props.label || (() => "Markdown view")} style={style} hidden={props.hidden} key={props.key}>
      <For each={blocks} key={(block: MarkdownBlock) => block.key}>
        {(block: MarkdownBlock) => {
          if (block.kind === "heading") {
            const fs = block.level === 1 ? TypeScale.xl : block.level === 2 ? TypeScale.lg : TypeScale.base;
            return (
              <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: fs, fontWeight: 600, lineHeight: 1.3, noWrap: false })}>
                {block.text}
              </Text>
            );
          }
          if (block.kind === "hr") {
            return <Row style={(): StyleSpec => ({ w: "fill", h: 1, minH: 1, bg: t().borderSubtle })} />;
          }
          if (block.kind === "code") {
            return (
              <Column
                style={(): StyleSpec => ({
                  w: "fill",
                  minW: 0,
                  p: 10,
                  radius: 10,
                  borderWidth: 1,
                  borderColor: t().border,
                  bg: t().surface,
                  gap: 2,
                })}
              >
                {block.text.split("\n").map((line, i) => (
                  <Text
                    key={i}
                    style={(): StyleSpec => ({
                      fg: t().textSecondary,
                      fontSize: 12.5,
                      fontFamily: "monospace",
                      lineHeight: 1.5,
                      noWrap: false,
                    })}
                  >
                    {line || " "}
                  </Text>
                ))}
              </Column>
            );
          }
          if (block.kind === "quote") {
            return (
              <Row
                style={(): StyleSpec => ({
                  w: "fill",
                  minW: 0,
                  direction: "horizontal",
                  align: "start",
                  gap: 10,
                  pl: 2,
                })}
              >
                <Row style={(): StyleSpec => ({ w: 3, minW: 3, h: "fill", minH: 18, radius: 2, bg: t().accent })} />
                <Column style={{ w: "fill", minW: 0 }}>
                  {inline(block.text, t().textSecondary, TypeScale.sm, 1.5)}
                </Column>
              </Row>
            );
          }
          if (block.kind === "list") {
            return (
              <Column style={{ w: "fill", minW: 0, gap: 4 }}>
                {block.items.map((item, i) => (
                  <Row
                    key={i}
                    style={(): StyleSpec => ({
                      w: "fill",
                      minW: 0,
                      direction: "horizontal",
                      align: "start",
                      gap: 8,
                      pl: 4,
                    })}
                  >
                    <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: TypeScale.sm, noWrap: true, shrink: 0 })}>
                      {block.ordered ? String(i + 1) + "." : "•"}
                    </Text>
                    <Column style={{ w: "fill", minW: 0 }}>
                      {inline(item, t().textSecondary, TypeScale.sm, 1.5)}
                    </Column>
                  </Row>
                ))}
              </Column>
            );
          }
          return <Column style={{ w: "fill", minW: 0 }}>{inline(block.text, t().textSecondary, TypeScale.sm, 1.55)}</Column>;
        }}
      </For>
    </Column>
  );
}
