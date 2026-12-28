import { Box, Column, Row, Text } from "@mygo-tsx/core";
import { Kbd, Palette } from "mygoui-tsx";
import type { KeyRow } from "../pages/controls/types";

function keyTokens(keys: string): Array<{ chip: boolean; text: string }> {
  const out: Array<{ chip: boolean; text: string }> = [];
  for (const part of (keys || "").split(/\s+/)) {
    if (!part) continue;
    if (part === "/" || part.toLowerCase() === "or" || part === "+") {
      out.push({ chip: false, text: part === "/" ? "/" : part });
    } else {
      out.push({ chip: true, text: part });
    }
  }
  return out;
}

export function KeyboardTable(props: { rows: KeyRow[]; t: () => ReturnType<typeof Palette> }) {
  const { rows, t } = props;
  return (
    <Column
      style={() => ({
        w: "fill",
        radius: 16,
        borderWidth: 1,
        borderColor: t().border,
        bg: t().surface,
        gap: 0,
        p: 0,
      })}
    >
      {rows.map((row, i) => (
        <>
          {i > 0 ? (
            <Box key={"ksep-" + i} style={() => ({ w: "fill", h: 1, shrink: 0, bg: t().borderSubtle })} />
          ) : null}
          <Row
            key={"krow-" + i}
            label={"key-row-" + i}
            style={() => ({
              w: "fill",
              direction: "horizontal",
              align: "center",
              gap: 16,
              px: 20,
              py: 16,
              wrap: true,
            })}
          >
            <Row
              style={() => ({
                direction: "horizontal",
                align: "center",
                gap: 6,
                w: 190,
                shrink: 0,
                wrap: true,
              })}
            >
              {keyTokens(row.keys).map((tok, j) =>
                tok.chip ? (
                  <Kbd key={j} style={() => ({ minW: 22 })}>
                    {tok.text}
                  </Kbd>
                ) : (
                  <Text
                    key={j}
                    style={() => ({
                      fg: t().textMuted,
                      fontSize: 12,
                      fontWeight: 400,
                      noWrap: true,
                    })}
                  >
                    {tok.text}
                  </Text>
                )
              )}
            </Row>
            <Text
              style={() => ({
                grow: 1,
                fg: t().textSecondary,
                fontSize: 14,
                lineHeight: 1.45,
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
