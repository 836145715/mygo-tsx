import { Box, Column, Row, Text } from "@mygo-tsx/core";
import { Palette } from "mygoui-tsx";
import type { ApiRow } from "../pages/controls/types";

export function ApiTable(props: { rows: ApiRow[]; t: () => ReturnType<typeof Palette> }) {
  const { rows, t } = props;

  const monoPill = (text: string, muted = false) => (
    <Box
      style={() => ({
        w: "fit",
        maxW: "fill",
        px: 7,
        py: 2,
        radius: 6,
        borderWidth: 1,
        bg: t().surfaceMuted,
        borderColor: t().borderSubtle,
      })}
    >
      <Text
        style={() => ({
          fg: muted ? t().textMuted : t().textSecondary,
          fontSize: 12,
          fontWeight: 500,
          fontFamily: "monospace",
          lineHeight: 1.35,
          noWrap: false,
        })}
      >
        {text}
      </Text>
    </Box>
  );

  return (
    <Column
      style={() => ({
        w: "fill",
        borderWidth: 1,
        borderColor: t().border,
        radius: 16,
        overflow: "clip",
        bg: t().surface,
        gap: 0,
      })}
    >
      <Row
        style={() => ({
          w: "fill",
          direction: "horizontal",
          p: 11,
          px: 14,
          gap: 10,
          align: "center",
          bg: t().surfaceMuted,
          shrink: 0,
        })}
      >
        <Text style={() => ({ w: 112, fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>
          Prop
        </Text>
        <Text style={() => ({ w: 136, fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>
          Type
        </Text>
        <Text style={() => ({ w: 108, fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>
          Default
        </Text>
        <Text style={() => ({ grow: 1, fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>
          Description
        </Text>
      </Row>
      {rows.map((row, i) => (
        <>
          <Box key={"sep-" + i} style={() => ({ w: "fill", h: 1, shrink: 0, bg: t().borderSubtle })} />
          <Row
            key={"row-" + i}
            style={() => ({
              w: "fill",
              direction: "horizontal",
              p: 12,
              px: 14,
              gap: 10,
              align: "start",
              bg: t().surface,
            })}
          >
            <Text
              style={() => ({
                w: 112,
                shrink: 0,
                fg: t().foreground,
                fontSize: 12.5,
                fontWeight: 500,
                fontFamily: "monospace",
                lineHeight: 1.4,
                noWrap: false,
              })}
            >
              {row.name}
            </Text>
            <Box style={{ w: 136, shrink: 0, align: "start", direction: "vertical" }}>
              {monoPill(row.type)}
            </Box>
            <Box style={{ w: 108, shrink: 0, align: "start", direction: "vertical" }}>
              {monoPill(row.defaultValue, true)}
            </Box>
            <Text
              style={() => ({
                grow: 1,
                fg: t().textSecondary,
                fontSize: 14,
                lineHeight: 1.48,
                noWrap: false,
              })}
            >
              {row.description}
            </Text>
          </Row>
        </>
      ))}
    </Column>
  );
}
