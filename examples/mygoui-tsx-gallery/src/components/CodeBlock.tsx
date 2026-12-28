import { Box, Column, Row, Text } from "@mygo-tsx/core";
import { Badge, Palette, UIArcIcon, type Appearance } from "mygoui-tsx";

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
  const lines = (code || "").split("\n");
  return (
    <Column style={{ w: "fill", gap: 8 }}>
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
            direction: "horizontal",
            align: "center",
            gap: 8,
            px: 14,
            py: 10,
            bg: t().surfaceMuted,
            shrink: 0,
          })}
        >
          <UIArcIcon name="Code" size={15} tone="secondary" />
          <Text
            style={() => ({
              fg: t().foreground,
              fontSize: 12,
              fontWeight: 500,
              fontFamily: "monospace",
              noWrap: true,
            })}
          >
            {filename || "example.tsx"}
          </Text>
          <Text
            style={() => ({
              fg: t().textMuted,
              fontSize: 12,
              fontWeight: 400,
              noWrap: true,
              grow: 1,
            })}
          >
            {language || "tsx"}
          </Text>
          <Badge tone="neutral" size="small">
            UIArc
          </Badge>
        </Row>
        <Box style={() => ({ w: "fill", h: 1, bg: t().borderSubtle, shrink: 0 })} />
        <Column
          style={() => ({
            w: "fill",
            px: 14,
            py: 12,
            gap: 0,
            bg: t().surface,
          })}
        >
          {lines.map((line, i) => (
            <Row
              key={i}
              style={() => ({
                w: "fill",
                direction: "horizontal",
                align: "start",
                gap: 12,
              })}
            >
              <Text
                style={() => ({
                  w: 22,
                  shrink: 0,
                  fg: t().textMuted,
                  fontSize: 11.5,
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
                  fg: t().textSecondary,
                  fontSize: 12.5,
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
      </Column>
    </Column>
  );
}
