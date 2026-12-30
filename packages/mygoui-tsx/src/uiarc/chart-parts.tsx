// Internal presentational parts shared by the UIArc chart components:
// heading, legend and empty-state placeholder. Not re-exported from the
// public barrel.

import { Box, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { TypeScale } from "../theme";
import { uiarcTheme } from "./styles";

export interface ChartLegendItem {
  label: string;
  color: string;
  value?: string;
}

export function ChartHeading(props: {
  key?: string | number;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
}): unknown {
  if (props.title === undefined && props.subtitle === undefined) return null;
  const { t } = uiarcTheme();
  const hasTitle = () => strOf(props.title) !== "";
  const hasSubtitle = () => strOf(props.subtitle) !== "";
  return (
    <Show when={() => hasTitle() || hasSubtitle()}>
      <Column style={{ w: "fill", minW: 0, gap: 2 }}>
        <Show when={hasTitle}>
          <Text
            style={(): StyleSpec => ({
              fg: t().foreground,
              fontSize: TypeScale.sm,
              fontWeight: 600,
              letterSpacing: -0.1,
              noWrap: false,
            })}
          >
            {() => strOf(props.title)}
          </Text>
        </Show>
        <Show when={hasSubtitle}>
          <Text
            style={(): StyleSpec => ({
              fg: t().textMuted,
              fontSize: TypeScale.xs,
              lineHeight: 1.35,
              noWrap: false,
            })}
          >
            {() => strOf(props.subtitle)}
          </Text>
        </Show>
      </Column>
    </Show>
  );
}

export function ChartLegend(props: {
  key?: string | number;
  items: () => ChartLegendItem[];
  show?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
}): unknown {
  const { t } = uiarcTheme();
  const items = () => props.items();
  const visible = () => props.show !== false && items().length > 0;
  return (
    <Show when={visible}>
      <Row
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          direction: "horizontal",
          align: "center",
          gap: 12,
          wrap: true,
          ...(props.style ? (typeof props.style === "function" ? props.style() : props.style) : {}),
        })}
      >
        <For each={items} key={(item: ChartLegendItem, index: number) => item.label + "-" + index + "-" + item.color}>
          {(item: ChartLegendItem) => (
            <Row style={{ direction: "horizontal", align: "center", gap: 5, w: "fit", shrink: 0 }}>
              <Box
                style={(): StyleSpec => ({
                  w: 8,
                  h: 8,
                  minW: 8,
                  minH: 8,
                  radius: 2,
                  bg: item.color,
                  shrink: 0,
                })}
              />
              <Text
                style={(): StyleSpec => ({
                  fg: t().textSecondary,
                  fontSize: 11,
                  fontWeight: 500,
                  noWrap: true,
                })}
              >
                {item.label}
              </Text>
              {item.value === undefined ? null : (
                <Text
                  style={(): StyleSpec => ({
                    fg: t().foreground,
                    fontSize: 11,
                    fontWeight: 500,
                    fontFeatures: "tnum",
                    noWrap: true,
                    ...(props.valueStyle
                      ? typeof props.valueStyle === "function"
                        ? props.valueStyle()
                        : props.valueStyle
                      : {}),
                  })}
                >
                  {item.value}
                </Text>
              )}
            </Row>
          )}
        </For>
      </Row>
    </Show>
  );
}

export function ChartEmptyState(props: {
  key?: string | number;
  text: () => string;
  minHeight?: number;
  width?: number;
}): unknown {
  const { t } = uiarcTheme();
  return (
    <Column
      style={(): StyleSpec => ({
        w: "fill",
        minW: 0,
        minH: props.minHeight === undefined ? 96 : props.minHeight,
        px: 12,
        py: 16,
        radius: 12,
        borderWidth: 1,
        borderColor: t().border,
        bg: t().surfaceMuted,
        align: "center",
        justify: "center",
        gap: 4,
      })}
    >
      <Text
        style={(): StyleSpec => ({
          fg: t().textMuted,
          fontSize: TypeScale.xs,
          noWrap: false,
        })}
      >
        {() => props.text()}
      </Text>
    </Column>
  );
}
