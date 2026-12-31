import { Box, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Tokens } from "mygoui-tsx";
import type { ApiRow } from "../pages/controls/types";
import { pageLayout, useViewport } from "../responsive";

export function ApiTable(props: { rows: () => ApiRow[]; t: () => Tokens }) {
  const { rows, t } = props;
  const vp = useViewport();
  const stacked = () => pageLayout(vp.width()).tableStacked;
  const cols = () => ({ prop: 148, type: 186, def: 112 });
  const rowAt = (i: number) => rows()[i];
  const rowCount = () => rows().length;
  const defText = (i: number) => rowAt(i)?.defaultValue || "";
  const hasDefault = (i: number) => {
    const v = defText(i).trim();
    return v !== "" && v !== "—" && v !== "-";
  };

  const monoPill = (value: () => string, muted = false) => (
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
        {() => value() || ""}
      </Text>
    </Box>
  );

  return (
    <Column
      label="api-table"
      style={() => ({
        w: "fill",
        minW: 0,
        borderWidth: 1,
        borderColor: t().border,
        radius: 16,
        overflow: "clip",
        bg: t().surface,
        gap: 0,
      })}
    >
      <Show when={() => !stacked()}>
        <Row
          label="api-header"
          style={() => ({
            w: "fill",
            minW: 0,
            direction: "horizontal",
            py: 11,
            px: 16,
            gap: 12,
            align: "center",
            bg: t().surfaceMuted,
            shrink: 0,
          })}
        >
          <Text style={() => ({ w: cols().prop, fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>
            Prop
          </Text>
          <Text style={() => ({ w: cols().type, fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>
            Type
          </Text>
          <Text style={() => ({ w: cols().def, fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>
            Default
          </Text>
          <Text style={() => ({ grow: 1, minW: 0, fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>
            Description
          </Text>
        </Row>
      </Show>
      <For each={() => Array.from({ length: rowCount() }, (_, i) => i)} key={(i: number) => i}>
        {(i: number) => (
          <>
            <Box style={() => ({ w: "fill", h: 1, shrink: 0, bg: t().borderSubtle })} />
            <Show when={() => stacked()}>
              <Column style={() => ({ w: "fill", minW: 0, p: 12, gap: 6 })}>
                <Row style={() => ({ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 6, wrap: true })}>
                  <Text
                    style={() => ({
                      fg: t().foreground,
                      fontSize: 12.5,
                      fontWeight: 500,
                      fontFamily: "monospace",
                      lineHeight: 1.4,
                      noWrap: false,
                    })}
                  >
                    {() => rowAt(i)?.name || ""}
                  </Text>
                  {monoPill(() => rowAt(i)?.type || "")}
                  <Show when={() => hasDefault(i)}>
                    <Text
                      style={() => ({
                        fg: t().textMuted,
                        fontSize: 12,
                        fontWeight: 400,
                        noWrap: true,
                      })}
                    >
                      {() => "Default: " + defText(i)}
                    </Text>
                  </Show>
                </Row>
                <Text
                  style={() => ({
                    fg: t().textSecondary,
                    fontSize: 14,
                    lineHeight: 1.48,
                    noWrap: false,
                  })}
                >
                  {() => rowAt(i)?.description || ""}
                </Text>
              </Column>
            </Show>
            <Show when={() => !stacked()}>
              <Row
                style={() => ({
                  w: "fill",
                  minW: 0,
                  direction: "horizontal",
                  py: 14,
                  px: 16,
                  gap: 12,
                  align: "start",
                  bg: t().surface,
                })}
              >
                <Text
                  style={() => ({
                    w: cols().prop,
                    shrink: 0,
                    fg: t().foreground,
                    fontSize: 12.5,
                    fontWeight: 500,
                    fontFamily: "monospace",
                    lineHeight: 1.4,
                    noWrap: false,
                  })}
                >
                  {() => rowAt(i)?.name || ""}
                </Text>
                <Box style={() => ({ w: cols().type, shrink: 0, align: "start", direction: "vertical" })}>
                  {monoPill(() => rowAt(i)?.type || "")}
                </Box>
                <Box style={() => ({ w: cols().def, shrink: 0, align: "start", direction: "vertical" })}>
                  <Show
                    when={() => hasDefault(i)}
                    fallback={
                      <Text
                        style={() => ({
                          fg: t().textMuted,
                          fontSize: 12.5,
                          lineHeight: 1.4,
                          noWrap: true,
                        })}
                      >
                        —
                      </Text>
                    }
                  >
                    {monoPill(() => defText(i), true)}
                  </Show>
                </Box>
                <Text
                  style={() => ({
                    grow: 1,
                    minW: 0,
                    fg: t().textSecondary,
                    fontSize: 14,
                    lineHeight: 1.48,
                    noWrap: false,
                  })}
                >
                  {() => rowAt(i)?.description || ""}
                </Text>
              </Row>
            </Show>
          </>
        )}
      </For>
    </Column>
  );
}
