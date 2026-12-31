import { Column, For, Row, Show, Text } from "@mygo-tsx/core";
import { themedTokens, UIArcIcon, type Appearance } from "mygoui-tsx";

export interface DocWhenToUseProps {
  app: Appearance;
  whenToUse: () => string[];
  whenNotToUse: () => string[];
}

/** Reference "When to use" cards: Recommended (success check) / Avoid when. */
export function DocWhenToUse(props: DocWhenToUseProps) {
  const { app, whenToUse, whenNotToUse } = props;
  const t = () => themedTokens(app);

  const card = (heading: string, items: () => string[], positive: boolean) => (
    <Column
      style={() => ({
        grow: 1,
        basis: 280,
        minW: 0,
        p: 18,
        radius: 16,
        borderWidth: 1,
        borderColor: t().border,
        bg: t().surface,
        gap: 10,
      })}
    >
      <Row
        style={{
          direction: "horizontal",
          align: "center",
          gap: 8,
          w: "fill",
          minW: 0,
        }}
      >
        <UIArcIcon
          name={positive ? "CircleCheck" : "CircleMinus"}
          size={15}
          tone={positive ? "success" : "muted"}
        />
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: 14,
            fontWeight: 500,
            noWrap: true,
          })}
        >
          {heading}
        </Text>
      </Row>
      <For
        each={() => items().map((text, i) => ({ key: i + ":" + text, text }))}
        key={(item: { key: string; text: string }) => item.key}
      >
        {(item: { key: string; text: string }) => (
          <Row
            style={{
              w: "fill",
              minW: 0,
              direction: "horizontal",
              align: "start",
              gap: 8,
            }}
          >
            <Text
              style={() => ({
                fg: t().textMuted,
                fontSize: 14,
                lineHeight: 1.45,
                noWrap: true,
                shrink: 0,
              })}
            >
              •
            </Text>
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
              {item.text}
            </Text>
          </Row>
        )}
      </For>
    </Column>
  );

  return (
    <Row
      style={{
        w: "fill",
        minW: 0,
        direction: "horizontal",
        gap: 14,
        wrap: true,
        align: "stretch",
      }}
    >
      <Show when={() => whenToUse().length > 0}>
        {card("Recommended", whenToUse, true)}
      </Show>
      <Show when={() => whenNotToUse().length > 0}>
        {card("Avoid when", whenNotToUse, false)}
      </Show>
    </Row>
  );
}
