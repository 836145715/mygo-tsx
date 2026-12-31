import { Column, For, Row, Text } from "@mygo-tsx/core";
import { themedTokens, UIArcIcon, type Appearance } from "mygoui-tsx";
import { useViewport } from "../responsive";

export interface InspectorProps {
  app: Appearance;
  /** Static entry list or reactive getter driven by the current page metadata. */
  entries: string[] | (() => string[]);
}

/** Right-hand "On this page" table of contents (reference chrome inspector). */
export function Inspector(props: InspectorProps) {
  const { app } = props;
  const t = () => themedTokens(app);
  useViewport();
  const entriesOf = () => (typeof props.entries === "function" ? props.entries() : props.entries);
  return (
    <Column
      label="gallery-inspector"
      style={() => ({
        w: 188,
        minW: 188,
        maxW: 188,
        h: "fill",
        minH: 0,
        shrink: 0,
        pt: 28,
        pr: 18,
        pb: 24,
        pl: 8,
        gap: 14,
        bg: t().background,
      })}
    >
      <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
        On this page
      </Text>
      <Column
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 0,
          borderWidth: 0,
          borderColor: t().border,
        })}
      >
        <For
          each={() =>
            entriesOf().map((entry, i) => ({ key: entry + ":" + i, entry, i }))
          }
          key={(item: { key: string; entry: string; i: number }) => item.key}
        >
          {(item: { key: string; entry: string; i: number }) => (
            <Row
              label={"inspector-" + item.entry}
              style={() => ({
                w: "fill",
                minW: 0,
                direction: "horizontal",
                align: "center",
                gap: 10,
                pl: 0,
                pr: 8,
                py: 5,
                shrink: 0,
                borderWidth: 0,
              })}
            >
              <Row
                style={() => ({
                  w: 2,
                  minW: 2,
                  h: 18,
                  radius: 1,
                  shrink: 0,
                  bg: item.i === 0 ? t().foreground : t().borderSubtle,
                })}
              />
              <Text
                style={() => ({
                  fg: item.i === 0 ? t().foreground : t().textMuted,
                  fontSize: 13,
                  fontWeight: item.i === 0 ? 500 : 400,
                  noWrap: true,
                })}
              >
                {item.entry}
              </Text>
            </Row>
          )}
        </For>
      </Column>
      <Row style={() => ({ w: "fill", h: 1, shrink: 0, bg: t().borderSubtle })} />
      <Row
        label="inspector-back-to-top"
        style={() => ({
          direction: "horizontal",
          align: "center",
          gap: 6,
          px: 2,
          py: 4,
          shrink: 0,
        })}
      >
        <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
          Back to top
        </Text>
        <UIArcIcon name="ChevronUp" size={13} tone="muted" />
      </Row>
    </Column>
  );
}
