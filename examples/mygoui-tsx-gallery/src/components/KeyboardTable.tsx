import { Column, Row, Text } from "@mygo-tsx/core";
import { Kbd, Palette } from "mygoui-tsx";
import type { KeyRow } from "../pages/controls/types";

export function KeyboardTable(props: { rows: KeyRow[]; t: () => ReturnType<typeof Palette> }) {
  const { rows, t } = props;
  return (
    <Column style={() => ({ w: "fill", gap: 6 })}>
      {rows.map((row, i) => (
        <Row key={i} style={() => ({ w: "fill", gap: 10, align: "center" })}>
          <Kbd label={"key-row-" + i} style={() => ({ minW: 96 })}>
            {row.keys}
          </Kbd>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 13, w: "fill", noWrap: false })}>
            {row.description}
          </Text>
        </Row>
      ))}
    </Column>
  );
}
