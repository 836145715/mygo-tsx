import { Box, Column, Row, ScrollView, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { monoLineStyle } from "./feedback-parts";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcCodeBlockProps {
  code?: Reactive<string>;
  language?: Reactive<string>;
  filename?: Reactive<string>;
  showLineNumbers?: boolean;
  caption?: Reactive<string>;
  maxHeight?: number;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Framed monospace code block with filename header and line numbers. */
export function UIArcCodeBlock(props: UIArcCodeBlockProps = {}): unknown {
  const { t } = uiarcTheme();
  const code = () => strOf(props.code);
  const language = () => strOf(props.language) || "tsx";
  const filename = () => strOf(props.filename) || "example." + language();
  const caption = () => strOf(props.caption);
  const lines = () => code().replace(/\r\n/g, "\n").split("\n");
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 6,
    }),
    props.style
  );
  return (
    <Column label="code-block" style={style} hidden={props.hidden} key={props.key}>
      <Show when={() => caption() !== ""}>
        <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: TypeScale.xs, fontWeight: 500, noWrap: true })}>
          {() => caption()}
        </Text>
      </Show>
      <Column
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          overflow: "clip",
          gap: 0,
        })}
      >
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
          <UIArcIcon name="Code" size={14} tone="secondary" />
          <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, fontFamily: "monospace", noWrap: true })}>
            {() => filename()}
          </Text>
          <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 12, noWrap: true, grow: 1, minW: 0 })}>
            {() => language()}
          </Text>
        </Row>
        <Box style={(): StyleSpec => ({ w: "fill", h: 1, bg: t().borderSubtle, shrink: 0 })} />
        <ScrollView
          label="code-block-scroll"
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
            {lines().map((line: string, idx: number) => (
              <Row
                key={idx}
                style={(): StyleSpec => ({
                  w: "fill",
                  minW: 0,
                  direction: "horizontal",
                  align: "start",
                  gap: 12,
                })}
              >
                <Show when={() => props.showLineNumbers !== false}>
                  <Text style={(): StyleSpec => ({ w: 22, shrink: 0, fg: t().textMuted, fontSize: 11.5, fontFamily: "monospace", lineHeight: 1.55, noWrap: true })}>
                    {String(idx + 1)}
                  </Text>
                </Show>
                <Text style={mergeStyle(() => monoLineStyle(t(), { grow: 1, minW: 0 }))}>
                  {line.length ? line : " "}
                </Text>
              </Row>
            ))}
          </Column>
        </ScrollView>
      </Column>
    </Column>
  );
}
