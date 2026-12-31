import { Box, Column, For, Row, Text } from "@mygo-tsx/core";
import { themedTokens, type Appearance } from "mygoui-tsx";

export interface DocBulletListProps {
  app: Appearance;
  items: () => string[];
}

/** Reference gallery bullet list used by Accessibility/Motion/Responsive/etc. */
export function DocBulletList(props: DocBulletListProps) {
  const { app, items } = props;
  const t = () => themedTokens(app);
  return (
    <Column style={{ w: "fill", minW: 0, gap: 10 }}>
      <For
        each={() =>
          items().map((text, i) => ({ key: i + ":" + text, text }))
        }
        key={(item: { key: string; text: string }) => item.key}
      >
        {(item: { key: string; text: string }) => (
          <Row
            style={{
              w: "fill",
              minW: 0,
              direction: "horizontal",
              align: "start",
              gap: 10,
            }}
          >
            <Box
              style={() => ({
                w: 4,
                minW: 4,
                h: 4,
                minH: 4,
                radius: 2,
                mt: 8,
                shrink: 0,
                bg: t().textMuted,
              })}
            />
            <Text
              style={() => ({
                grow: 1,
                minW: 0,
                fg: t().textSecondary,
                fontSize: 14,
                lineHeight: 1.55,
                noWrap: false,
              })}
            >
              {item.text}
            </Text>
          </Row>
        )}
      </For>
    </Column>
  );
}
