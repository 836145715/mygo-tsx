import { Box, ButtonBase, Column, Draw, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { DrawLayer, Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale, mixOklab, type Tokens } from "../theme";
import { UIArcIcon, type UIArcIconName } from "./icons";
import { UIArcSpinner } from "./spinner";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface TimelineEntry {
  id?: string;
  actor?: string;
  title: string;
  description?: string;
  time?: string;
  tone?: "neutral" | "info" | "success" | "warning" | "danger" | "accent";
  icon?: UIArcIconName;
  content?: unknown;
  expandable?: boolean;
  defaultExpanded?: boolean;
  onClick?: () => void;
}

export interface UIArcTimelineProps {
  items: Reactive<TimelineEntry[]>;
  label?: Reactive<string>;
  pending?: Reactive<boolean>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asTimeline(raw: unknown): TimelineEntry[] {
  return Array.isArray(raw) ? (raw as TimelineEntry[]) : [];
}

function timelineToneColor(t: Tokens, tone: TimelineEntry["tone"]): string {
  switch (tone) {
    case "info":
      return t.info;
    case "success":
      return t.success;
    case "warning":
      return t.warning;
    case "danger":
      return t.danger;
    case "accent":
      return t.accent;
    default:
      return t.textSecondary;
  }
}

function TimelineMarker(props: {
  item: TimelineEntry;
  pending: boolean;
  t: Tokens;
}): unknown {
  const { item, pending, t } = props;
  if (pending) {
    return (
      <Box style={{ w: 28, h: 28, align: "center", justify: "center", shrink: 0 }}>
        <UIArcSpinner size="small" label="Pending" />
      </Box>
    );
  }
  if (item.icon) {
    return (
      <Box style={{ w: 28, align: "center", justify: "center", shrink: 0 }}>
        <Box
          style={() => {
            const col = timelineToneColor(t, item.tone);
            const neutral = !item.tone || item.tone === "neutral";
            return {
              w: 28,
              h: 28,
              minW: 28,
              minH: 28,
              align: "center",
              justify: "center",
              radius: 9999,
              borderWidth: 1,
              borderColor: t.border,
              bg: neutral ? t.surface : mixOklab(t.surface, col, 0.12),
              fg: col,
              shrink: 0,
            };
          }}
        >
          <UIArcIcon
            name={item.icon}
            size={14}
            accessHidden
            style={() => ({ fg: timelineToneColor(t, item.tone), shrink: 0 })}
          />
        </Box>
      </Box>
    );
  }
  return (
    <Box style={{ w: 28, h: 28, align: "center", justify: "center", shrink: 0 }}>
      <Box
        style={() => {
          const col = timelineToneColor(t, item.tone);
          const neutral = !item.tone || item.tone === "neutral";
          return {
            w: 20,
            h: 20,
            minW: 20,
            minH: 20,
            align: "center",
            justify: "center",
            radius: 9999,
            borderWidth: 1,
            borderColor: t.border,
            bg: neutral ? t.surfaceMuted : mixOklab(t.surface, col, 0.15),
            shrink: 0,
          };
        }}
      >
        <Box
          accessHidden
          style={() => ({
            w: 8,
            h: 8,
            minW: 8,
            minH: 8,
            radius: 9999,
            shrink: 0,
            bg:
              !item.tone || item.tone === "neutral"
                ? t.textMuted
                : timelineToneColor(t, item.tone),
          })}
        />
      </Box>
    </Box>
  );
}

function TimelineConnector(props: { dashed: boolean; t: Tokens }): unknown {
  if (!props.dashed) {
    return (
      <Box
        accessHidden
        style={() => ({
          w: 1,
          minW: 1,
          minH: 16,
          grow: 1,
          mt: 4,
          mb: 4,
          shrink: 0,
          bg: props.t.border,
        })}
      />
    );
  }
  return (
    <Draw
      accessHidden
      style={() => ({
        w: 1,
        minW: 1,
        minH: 16,
        grow: 1,
        mt: 4,
        mb: 4,
        shrink: 0,
      })}
      layers={(): DrawLayer[] => [
        {
          shape: "line",
          x1: 0.5,
          y1: 0,
          x2: 0.5,
          y2: 1,
          stroke: props.t.borderStrong,
          strokeWidth: 1,
          lineCap: "butt",
          dash: [3, 3],
        },
      ]}
    />
  );
}

/** Vertical activity timeline with tone markers, connectors, pending spinner, and expandable entries. */
export function UIArcTimeline(props: UIArcTimelineProps): unknown {
  const { t, reduce } = uiarcTheme();
  const items = () => asTimeline(readReactive<TimelineEntry[]>(props.items, []));
  const pending = () => Boolean(readReactive(props.pending, false));
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
    }),
    props.style
  );
  const rotateIconStyle = (open: () => boolean): StyleSpec => ({
    fg: t().textMuted,
    shrink: 0,
    rotate: open() ? 180 : 0,
    animate: reduce()
      ? { duration: -1, pose: true, colors: true }
      : { spring: uiarcSpring("snappy"), pose: true, colors: true },
  });
  return (
    <Column
      role="list"
      label={props.label}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={items} key={(item: TimelineEntry) => item.id || item.title}>
        {(item: TimelineEntry) => {
          const list = items();
          const index = list.indexOf(item);
          const last = index >= list.length - 1;
          const isPending = pending() && last;
          const dashed = pending() && index === list.length - 2;
          const hasExpandableContent = () => Boolean(item.expandable && item.content !== undefined);
          const expanded = signal(!item.expandable || Boolean(item.defaultExpanded));
          const headerContent = (
            <Row
              style={{
                direction: "horizontal",
                align: "center",
                gap: 8,
                w: "fill",
                minW: 0,
              }}
            >
              <Row
                style={{
                  direction: "horizontal",
                  align: "baseline",
                  gap: 5,
                  grow: 1,
                  minW: 0,
                  wrap: true,
                }}
              >
                {item.actor ? (
                  <Text
                    style={(): StyleSpec => ({
                      fg: t().foreground,
                      fontSize: TypeScale.sm,
                      fontWeight: TypeScale.labelWeight,
                    })}
                  >
                    {item.actor}
                  </Text>
                ) : null}
                <Text
                  style={(): StyleSpec => ({
                    fg: item.actor ? t().textSecondary : t().foreground,
                    fontSize: TypeScale.sm,
                    fontWeight: item.actor ? TypeScale.bodyWeight : TypeScale.labelWeight,
                  })}
                >
                  {item.title}
                </Text>
              </Row>
              {item.time ? (
                <Text
                  style={(): StyleSpec => ({
                    fg: t().textMuted,
                    fontFamily: "monospace",
                    fontSize: TypeScale.xs,
                    fontFeatures: "tnum",
                    noWrap: true,
                    shrink: 0,
                  })}
                >
                  {item.time}
                </Text>
              ) : null}
              {hasExpandableContent() ? (
                <UIArcIcon
                  name="ChevronDown"
                  size={14}
                  accessHidden
                  style={() => rotateIconStyle(() => expanded.get())}
                />
              ) : null}
            </Row>
          );
          const detail = () => (
            <Column
              style={(): StyleSpec => {
                const base: StyleSpec = {
                  align: "start",
                  pt: 4,
                  w: "fill",
                  minW: 0,
                };
                if (item.expandable) {
                  return {
                    ...base,
                    animate: reduce()
                      ? { duration: -1, opacity: true, height: true }
                      : { spring: uiarcSpring("smooth"), opacity: true, height: true },
                    enter: { collapse: true, opacity: 0 },
                    exit: { collapse: true, opacity: 0 },
                  };
                }
                return base;
              }}
            >
              {item.content}
            </Column>
          );
          return (
            <Row
              role="listitem"
              style={{
                direction: "horizontal",
                align: "stretch",
                gap: 12,
                minW: 0,
                w: "fill",
              }}
            >
              <Column style={{ w: 28, minW: 28, align: "center", shrink: 0 }}>
                <TimelineMarker item={item} pending={isPending} t={t()} />
                <Show when={() => !last}>
                  <TimelineConnector dashed={dashed} t={t()} />
                </Show>
              </Column>
              <Column
                style={(): StyleSpec => ({
                  grow: 1,
                  minW: 0,
                  pt: 4,
                  pb: last ? 2 : 20,
                  px: 0,
                  gap: 4,
                })}
              >
                {item.expandable && item.content !== undefined || item.onClick !== undefined ? (
                  <ButtonBase
                    label={item.title}
                    role="button"
                    accessExpanded={hasExpandableContent() ? () => expanded.get() : undefined}
                    style={(): StyleSpec => {
                      const tk = t();
                      const red = reduce();
                      return {
                        w: "fill",
                        py: 4,
                        px: 6,
                        mt: -4,
                        mb: -4,
                        ml: -6,
                        mr: -6,
                        radius: 6,
                        cursor: "pointer",
                        bg: "#00000000",
                        fg: tk.foreground,
                        hover: { bg: tk.surfaceMuted },
                        animate: red
                          ? { duration: -1, colors: true }
                          : {
                              duration: MotionTokens.duration.fast,
                              easing: MotionTokens.ease.standard,
                              colors: true,
                            },
                      };
                    }}
                    onClick={() => {
                      if (hasExpandableContent()) {
                        expanded.set(!expanded.get());
                      }
                      if (item.onClick) item.onClick();
                    }}
                  >
                    {headerContent}
                  </ButtonBase>
                ) : (
                  headerContent
                )}
                {item.description ? (
                  <Text
                    style={(): StyleSpec => ({
                      fg: t().textMuted,
                      fontSize: TypeScale.xs,
                      lineHeight: 1.45,
                    })}
                  >
                    {item.description}
                  </Text>
                ) : null}
                {item.content !== undefined ? (
                  <Show when={() => expanded.get() || !item.expandable}>{detail()}</Show>
                ) : null}
              </Column>
            </Row>
          );
        }}
      </For>
    </Column>
  );
}
