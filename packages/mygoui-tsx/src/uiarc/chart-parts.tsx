// Internal presentational parts shared by the UIArc chart components: card
// shell, heading, interactive toggle legend pills, floating tooltip surface
// and empty-state frame. Not re-exported from the public barrel.

import { Box, ButtonBase, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { alpha, MotionTokens } from "../theme";
import { strOf } from "../shared/reactive";
import { TypeScale } from "../theme";
import { uiarcTheme } from "./styles";

export interface ChartLegendPill {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
  suffix?: string;
}

export interface ChartHeadingProps {
  key?: string | number;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
}

/** Chart heading: title 16/500 foreground, subtitle 12 TextSecondary. */
export function ChartHeading(props: ChartHeadingProps): unknown {
  if (props.title === undefined && props.subtitle === undefined) return null;
  const { t } = uiarcTheme();
  const hasTitle = () => strOf(props.title) !== "";
  const hasSubtitle = () => strOf(props.subtitle) !== "";
  return (
    <Show when={() => hasTitle() || hasSubtitle()}>
      <Column style={{ w: "fill", minW: 0, gap: 2, grow: 1 }}>
        <Show when={hasTitle}>
          <Text
            style={(): StyleSpec => ({
              fg: t().foreground,
              fontSize: TypeScale.base,
              fontWeight: TypeScale.headingWeight,
              noWrap: false,
            })}
          >
            {() => strOf(props.title)}
          </Text>
        </Show>
        <Show when={hasSubtitle}>
          <Text
            style={(): StyleSpec => ({
              fg: t().textSecondary,
              fontSize: TypeScale.xs,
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

/**
 * Reference chartShell: Surface card radius Panel (26), border 1, surface
 * background, padding 18/20, gap 14, optional heading row with trailing slot
 * and role=group named by label.
 */
export function ChartShell(props: {
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  label: () => string;
  trailing?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}): unknown {
  const { t } = uiarcTheme();
  const hasTitle = () => strOf(props.title) !== "";
  const hasSubtitle = () => strOf(props.subtitle) !== "";
  const hasHeading = () => hasTitle() || hasSubtitle() || props.trailing !== undefined;
  const baseStyle: StyleSpec | (() => StyleSpec) = props.style
    ? (): StyleSpec => {
        const tk = t();
        const extra = typeof props.style === "function" ? props.style() : props.style || {};
        return {
          w: "fill",
          minW: 0,
          p: 18,
          px: 20,
          gap: 14,
          radius: 26,
          borderWidth: 1,
          borderColor: tk.border,
          bg: tk.surface,
          shrink: 0,
          direction: "vertical",
          align: "start",
          ...extra,
        };
      }
    : (): StyleSpec => {
        const tk = t();
        return {
          w: "fill",
          minW: 0,
          p: 18,
          px: 20,
          gap: 14,
          radius: 26,
          borderWidth: 1,
          borderColor: tk.border,
          bg: tk.surface,
          shrink: 0,
          direction: "vertical",
          align: "start",
        };
      };
  return (
    <Column
      role="group"
      label={props.label}
      style={baseStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={hasHeading}>
        <Row
          style={{
            w: "fill",
            minW: 0,
            direction: "horizontal",
            align: "start",
            justify: "spaceBetween",
            gap: 12,
            wrap: true,
          }}
        >
          <Show when={() => hasTitle() || hasSubtitle()}>
            <Column style={{ gap: 2, grow: 1, minW: 0 }}>
              <Show when={hasTitle}>
                <Text
                  style={(): StyleSpec => ({
                    fg: t().foreground,
                    fontSize: TypeScale.base,
                    fontWeight: TypeScale.headingWeight,
                    noWrap: false,
                  })}
                >
                  {() => strOf(props.title)}
                </Text>
              </Show>
              <Show when={hasSubtitle}>
                <Text
                  style={(): StyleSpec => ({
                    fg: t().textSecondary,
                    fontSize: TypeScale.xs,
                    noWrap: false,
                  })}
                >
                  {() => strOf(props.subtitle)}
                </Text>
              </Show>
            </Column>
          </Show>
          {props.trailing !== undefined ? props.trailing : null}
        </Row>
      </Show>
      {props.children}
    </Column>
  );
}

/**
 * Interactive chart legend pills: button role, checked/aria-pressed state,
 * 26px pill height, swatch dot or dashed dash, hidden opacity .55.
 */
export function ChartLegendPills(props: {
  items: () => ChartLegendPill[];
  isHidden: (key: string) => boolean;
  onToggle: (key: string) => void;
}): unknown {
  const { t } = uiarcTheme();
  return (
    <Row
      role="group"
      label="Chart legend"
      style={{
        direction: "horizontal",
        align: "center",
        wrap: true,
        gap: 8,
        w: "fill",
        minW: 0,
      }}
    >
      <For each={props.items} key={(item: ChartLegendPill) => item.key}>
        {(item: ChartLegendPill) => (
          <ButtonBase
            role="button"
            label={"Toggle " + item.label}
            checked={() => !props.isHidden(item.key)}
            style={(): StyleSpec => {
              const tk = t();
              if (props.isHidden(item.key)) {
                return {
                  direction: "horizontal",
                  align: "center",
                  gap: 6,
                  w: "fit",
                  h: 26,
                  minH: 26,
                  px: 10,
                  py: 0,
                  radius: 9999,
                  borderWidth: 1,
                  borderColor: tk.borderSubtle,
                  bg: "#00000000",
                  fg: tk.textMuted,
                  fontSize: TypeScale.xs,
                  fontWeight: TypeScale.labelWeight,
                  cursor: "pointer",
                  opacity: 0.55,
                  shrink: 0,
                  animate: {
                    duration: MotionTokens.duration.fast,
                    easing: MotionTokens.ease.standard,
                    colors: true,
                  },
                };
              }
              return {
                direction: "horizontal",
                align: "center",
                gap: 6,
                w: "fit",
                h: 26,
                minH: 26,
                px: 10,
                py: 0,
                radius: 9999,
                borderWidth: 1,
                borderColor: tk.border,
                bg: tk.surfaceMuted,
                fg: tk.foreground,
                fontSize: TypeScale.xs,
                fontWeight: TypeScale.labelWeight,
                cursor: "pointer",
                shrink: 0,
                hover: { borderColor: tk.borderStrong },
                animate: {
                  duration: MotionTokens.duration.fast,
                  easing: MotionTokens.ease.standard,
                  colors: true,
                },
              };
            }}
            onClick={() => props.onToggle(item.key)}
          >
            <Box
              style={(): StyleSpec => ({
                w: item.dashed ? 12 : 8,
                h: item.dashed ? 2.5 : 8,
                minW: item.dashed ? 12 : 8,
                minH: item.dashed ? 2.5 : 8,
                radius: item.dashed ? 1 : 4,
                bg: item.color,
                shrink: 0,
              })}
            />
            <Text style={{ fontSize: TypeScale.xs, fontWeight: TypeScale.labelWeight, noWrap: true }}>
              {item.label}
            </Text>
            {item.suffix ? (
              <Text
                style={(): StyleSpec => ({
                  fg: t().textMuted,
                  fontSize: 11,
                  fontFeatures: "tnum",
                  noWrap: true,
                })}
              >
                {item.suffix}
              </Text>
            ) : null}
          </ButtonBase>
        )}
      </For>
    </Row>
  );
}

/** Reference chartEmptyFrame: radius Control, borderSubtle, muted alpha .45. */
export function ChartEmptyFrame(props: {
  key?: string | number;
  message: () => string;
  height: () => number;
}): unknown {
  const { t } = uiarcTheme();
  return (
    <Box
      style={(): StyleSpec => ({
        w: "fill",
        minW: 0,
        h: props.height(),
        minH: props.height(),
        align: "center",
        justify: "center",
        radius: 18,
        borderWidth: 1,
        borderColor: t().borderSubtle,
        bg: alpha(t().surfaceMuted, 0.45),
        shrink: 0,
      })}
    >
      <Text
        style={(): StyleSpec => ({
          fg: t().textMuted,
          fontSize: TypeScale.sm,
          noWrap: false,
        })}
      >
        {() => props.message()}
      </Text>
    </Box>
  );
}

/** Floating tooltip panel: SurfaceRaised, border, radius Control, floating shadow. */
export function ChartTooltipBox(props: {
  visible: () => boolean;
  x: () => number;
  y: () => number;
  maxWidth?: number;
  children?: unknown;
}): unknown {
  const { t } = uiarcTheme();
  return (
    <Show when={props.visible}>
      <Box
        role="tooltip"
        label="Chart tooltip"
        style={(): StyleSpec => ({
          position: "absolute",
          left: props.x(),
          top: props.y(),
          zIndex: 10,
          p: 8,
          px: 12,
          gap: 4,
          radius: 18,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceRaised,
          fg: t().foreground,
          maxW: props.maxWidth === undefined ? 280 : props.maxWidth,
          shadow: t().shadows.floating,
        })}
      >
        {props.children}
      </Box>
    </Show>
  );
}

/** Default tooltip column: minWidth 110, gap 4. */
export function ChartTooltipColumn(props: { children?: unknown }): unknown {
  return <Column style={{ gap: 4, minW: 110 }}>{props.children}</Column>;
}
