import { Box, Column, Row, ScrollView, Show, Text } from "@mygo-tsx/core";
import { Badge, Palette, UIArcIcon, type Appearance } from "mygoui-tsx";
import { useViewport } from "../responsive";

export interface CodeBlockProps {
  app: Appearance;
  code: string;
  filename?: string;
  language?: string;
  caption?: string;
}

export function CodeBlock(props: CodeBlockProps) {
  const { app, code, filename, language, caption } = props;
  const t = () => Palette(app.dark.get(), app.accent.get());
  const vp = useViewport();
  const phone = () => vp.isPhone();
  const compact = () => vp.isCompact();
  const lines = (code || "").split("\n");
  return (
    <Column label="code-block" style={{ w: "fill", minW: 0, gap: 8 }}>
      {caption ? (
        <Text
          style={() => ({
            fg: t().textMuted,
            fontSize: 12,
            fontWeight: 500,
            noWrap: true,
          })}
        >
          {caption}
        </Text>
      ) : null}
      <Column
        style={() => ({
          w: "fill",
          radius: 16,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          overflow: "clip",
          gap: 0,
        })}
      >
        <Row
          style={() => ({
            w: "fill",
            minW: 0,
            direction: "horizontal",
            align: "center",
            gap: phone() ? 6 : 8,
            px: phone() ? 10 : 14,
            py: phone() ? 8 : 10,
            bg: t().surfaceMuted,
            shrink: 0,
          })}
        >
          <UIArcIcon name="Code" size={phone() ? 13 : 15} tone="secondary" />
          <Text
            style={() => ({
              fg: t().foreground,
              fontSize: phone() ? 11 : 12,
              fontWeight: 500,
              fontFamily: "monospace",
              noWrap: true,
              grow: 0,
            })}
          >
            {filename || "example.tsx"}
          </Text>
          <Text
            style={() => ({
              fg: t().textMuted,
              fontSize: phone() ? 11 : 12,
              fontWeight: 400,
              noWrap: true,
              grow: 1,
              minW: 0,
            })}
          >
            {language || "tsx"}
          </Text>
          <Show when={() => !phone()}>
            <Badge tone="neutral" size="small">
              UIArc
            </Badge>
          </Show>
        </Row>
        <Box style={() => ({ w: "fill", h: 1, bg: t().borderSubtle, shrink: 0 })} />
        <ScrollView
          label="code-scroll"
          keepScrollbars
          scrollbar={() => ({ thumbWidth: 5, trackWidth: 9, minLength: 24 })}
          style={() => ({
            w: "fill",
            minW: 0,
            maxH: phone() ? 220 : 320,
            px: compact() ? 10 : 14,
            py: phone() ? 8 : 12,
            gap: 0,
            bg: t().surface,
          })}
        >
          <Column style={{ w: "fill", minW: 0, gap: 0 }}>
            {lines.map((line, i) => (
            <Row
              key={i}
              style={() => ({
                w: "fill",
                minW: 0,
                direction: "horizontal",
                align: "start",
                gap: phone() ? 8 : 12,
              })}
            >
              <Text
                style={() => ({
                  w: phone() ? 18 : 22,
                  shrink: 0,
                  fg: t().textMuted,
                  fontSize: phone() ? 10.5 : 11.5,
                  fontFamily: "monospace",
                  lineHeight: 1.55,
                  noWrap: true,
                })}
              >
                {String(i + 1)}
              </Text>
              <Text
                style={() => ({
                  grow: 1,
                  minW: 0,
                  fg: t().textSecondary,
                  fontSize: phone() ? 11 : 12.5,
                  fontFamily: "monospace",
                  lineHeight: 1.55,
                  noWrap: false,
                })}
              >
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
