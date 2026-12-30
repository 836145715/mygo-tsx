// Shared frame for composed Screens: a compact application window with a
// title bar and padded content region. Internal module (not re-exported).

import { Box, Column, Row, Text } from "@mygo-tsx/core";
import type { Reactive } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { strOf } from "../shared/reactive";
import { Surface, type CompositionBaseProps, useCompositionView } from "../blocks/shared";

export interface ScreenFrameProps extends CompositionBaseProps {
  title: string;
  subtitle?: Reactive<string>;
  badge?: string;
  trailing?: unknown;
  padding?: number;
  children?: unknown;
}

export function ScreenFrame(props: ScreenFrameProps) {
  const { t, compact } = useCompositionView();
  return (
    <Surface label={props.label} style={props.style} padding={0} gap={0}>
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 10,
          align: "center",
          wrap: true,
          px: compact() ? 10 : 14,
          py: compact() ? 9 : 11,
          bg: t().surfaceMuted,
          radius: 16,
        })}
      >
        <Box
          style={() => ({
            w: 24,
            h: 24,
            radius: 7,
            shrink: 0,
            align: "center",
            justify: "center",
            bg: t().accent,
          })}
        >
          <Text style={() => ({ fg: t().accentForeground, fontSize: 12, fontWeight: 700, noWrap: true })}>
            {props.title.slice(0, 1)}
          </Text>
        </Box>
        <Column style={{ minW: 0, gap: 1, grow: 1 }}>
          <Row style={{ gap: 6, align: "center", wrap: true }}>
            <Text
              style={() => ({
                fg: t().foreground,
                fontSize: compact() ? 13 : 15,
                fontWeight: 600,
                letterSpacing: -0.2,
                noWrap: true,
              })}
            >
              {props.title}
            </Text>
            {props.badge ? (
              <Badge tone="neutral" size="small">{props.badge}</Badge>
            ) : null}
          </Row>
          {props.subtitle ? (
            <Text style={() => ({ fg: t().textMuted, fontSize: compact() ? 10 : 11, noWrap: false })}>
              {() => strOf(props.subtitle)}
            </Text>
          ) : null}
        </Column>
        {props.trailing !== undefined ? props.trailing : null}
      </Row>
      <Box style={() => ({ w: "fill", h: 1, shrink: 0, bg: t().borderSubtle })} />
      <Column
        style={() => ({
          w: "fill",
          minW: 0,
          p: props.padding === undefined ? (compact() ? 10 : 14) : props.padding,
          gap: 12,
        })}
      >
        {props.children}
      </Column>
    </Surface>
  );
}

/** Title/subtitle/readout used inside screen panes. */
export function PaneHeader(props: {
  key?: string | number;
  title: Reactive<string>;
  subtitle?: Reactive<string>;
  trailing?: unknown;
}) {
  const { t } = useCompositionView();
  return (
    <Row
      style={{
        w: "fill",
        minW: 0,
        gap: 8,
        align: "center",
        justify: "spaceBetween",
        wrap: true,
      }}
    >
      <Column style={{ minW: 0, gap: 1, grow: 1 }}>
        <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
          {() => strOf(props.title)}
        </Text>
        {props.subtitle ? (
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.35, noWrap: false })}>
            {() => strOf(props.subtitle)}
          </Text>
        ) : null}
      </Column>
      {props.trailing !== undefined ? props.trailing : null}
    </Row>
  );
}
