import { Box, Column, For, Row, Text } from "@mygo-tsx/core";
import { Kbd } from "mygoui-tsx";
import type { Tokens } from "mygoui-tsx";
import type { KeyRow } from "../pages/controls/types";
import { useViewport } from "../responsive";

function keyTokens(keys: string): Array<{ chip: boolean; text: string }> {
  const out: Array<{ chip: boolean; text: string }> = [];
  for (const part of (keys || "").split(/\s+/)) {
    if (!part) continue;
    if (part === "/" || part.toLowerCase() === "or") {
      out.push({ chip: false, text: "or" });
    } else if (part === "+") {
      out.push({ chip: false, text: "+" });
    } else {
      out.push({ chip: true, text: part });
    }
  }
  return out;
}

/** Reference Keyboard interactions panel: inset separators, Kbd chips, 220px key column. */
export function KeyboardTable(props: { rows: () => KeyRow[]; t: () => Tokens }) {
  const { rows, t } = props;
  const vp = useViewport();
  return (
    <Column
      label="keyboard-table"
      style={() => ({
        w: "fill",
        minW: 0,
        radius: 16,
        borderWidth: 1,
        borderColor: t().border,
        bg: t().surface,
        gap: vp.isPhone() ? 8 : 12,
        py: vp.isPhone() ? 12 : 16,
        px: vp.isPhone() ? 12 : 20,
        overflow: "clip",
      })}
    >
      <For
        each={() => rows().map((row, i) => ({ key: i, keys: row.keys, description: row.description }))}
        key={(row: { key: number; keys: string; description: string }) => row.key}
      >
        {(row: { key: number; keys: string; description: string }, i: number) => (
          <>
            {i > 0 ? (
              <Box style={() => ({ w: "fill", h: 1, shrink: 0, bg: t().borderSubtle })} />
            ) : null}
            <Row
              label={"key-row-" + i}
              style={() => ({
                w: "fill",
                minW: 0,
                direction: vp.isPhone() ? "vertical" : "horizontal",
                align: vp.isPhone() ? "start" : "center",
                gap: vp.isPhone() ? 8 : 16,
                wrap: true,
              })}
            >
              <Row
                style={() => ({
                  direction: "horizontal",
                  align: "center",
                  gap: 6,
                  w: vp.isPhone() ? "fill" : 220,
                  shrink: vp.isPhone() ? 1 : 0,
                  minW: 0,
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
                  minW: 0,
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
        )}
      </For>
    </Column>
  );
}
