import { Column, Row, Text } from "@mygo-tsx/core";
import { Palette } from "mygoui-tsx";
import type { ApiRow } from "../pages/controls/types";

export function ApiTable(props: { rows: ApiRow[]; t: () => ReturnType<typeof Palette> }) {
  const { rows, t } = props;
  const cell = (text: string, width: number | "fill", muted = false) => (
    <Text
      style={() => ({
        w: width as any,
        fg: muted ? t().textMuted : t().textSecondary,
        fontSize: 12,
        noWrap: false,
      })}
    >
      {text}
    </Text>
  );
  return (
    <Column
      style={() => ({
        w: "fill",
        borderWidth: 1,
        borderColor: t().border,
        radius: 10,
        overflow: "clip",
        bg: t().surface,
        gap: 0,
      })}
    >
      <Row
        style={() => ({
          w: "fill",
          p: 8,
          gap: 10,
          align: "start",
          bg: t().surfaceMuted,
        })}
      >
        {cell("Prop", 120, true)}
        {cell("Type", 160, true)}
        {cell("Default", 76, true)}
        {cell("Description", "fill", true)}
      </Row>
      {rows.map((row, i) => (
        <Row
          key={i}
          style={() => ({
            w: "fill",
            p: 8,
            gap: 10,
            align: "start",
            bg: i % 2 === 1 ? t().surfaceMuted : t().surface,
          })}
        >
          {cell(row.name, 120)}
          {cell(row.type, 160)}
          {cell(row.defaultValue, 76, true)}
          {cell(row.description, "fill")}
        </Row>
      ))}
    </Column>
  );
}
