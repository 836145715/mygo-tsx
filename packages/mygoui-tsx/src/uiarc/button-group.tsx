import { Box, ButtonBase, Column, Draw, Row, Text, signal } from "@mygo-tsx/core";
import type { DrawLayer, StyleSpec } from "@mygo-tsx/core";
import { ariaProps } from "../shared/aria";
import { readReactive } from "../shared/reactive";
import { mergeStyle, normalizeSize } from "../shared/style";
import { mixOklab, Radii, TypeScale, type Tokens } from "../theme";
import type { ComponentBaseProps, LooseSize } from "../types";
import { uiarcTheme } from "./styles";
import { BUTTON_HEIGHTS, BUTTON_PAD_X, uiarcControlMotion, uiarcReduce } from "./controls-helpers";
import { UIArcIcon, type UIArcIconName } from "./icons";

export type ButtonGroupOrientation = "horizontal" | "vertical";
export type ButtonGroupVariant = "outline" | "solid";

export interface UIArcButtonGroupItem {
  id?: string;
  label?: string;
  text?: string;
  icon?: UIArcIconName | unknown;
  iconOnly?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  leading?: unknown;
  trailing?: unknown;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
}

export interface UIArcButtonGroupProps extends ComponentBaseProps {
  orientation?: ButtonGroupOrientation;
  variant?: ButtonGroupVariant;
  size?: LooseSize;
  items?: UIArcButtonGroupItem[];
  /** Legacy child API: related buttons rendered in a spaced group. */
  wrap?: boolean;
  gap?: number;
  children?: unknown;
}

type CornerRadii = [number, number, number, number];

/** Reference grid corner radii [tl, tr, br, bl] for a group segment. */
function groupCornerRadii(
  index: number,
  total: number,
  vertical: boolean
): CornerRadii {
  const r = Radii.control;
  if (total <= 1) return [r, r, r, r];
  const first = index === 0;
  const last = index === total - 1;
  if (vertical) {
    if (first) return [r, r, 0, 0];
    if (last) return [0, 0, r, r];
    return [0, 0, 0, 0];
  }
  if (first) return [r, 0, 0, r];
  if (last) return [0, r, r, 0];
  return [0, 0, 0, 0];
}

/** Reference groupSegmentFace colors resolved for hover/pressed/focus/disabled. */
function segmentColors(
  variant: ButtonGroupVariant,
  t: Tokens,
  state: { hover: boolean; pressed: boolean; focus: boolean; disabled: boolean }
): { bg: string; border: string; fg: string; opacity: number } {
  if (variant === "solid") {
    const divider = mixOklab(t.background, t.foreground, 0.22);
    const hover = mixOklab(t.foreground, t.background, 0.1);
    const press = mixOklab(t.foreground, t.background, 0.18);
    if (state.disabled) {
      return { bg: t.foreground, border: divider, fg: t.background, opacity: 0.52 };
    }
    return {
      bg: state.pressed ? press : state.hover ? hover : t.foreground,
      border: state.focus ? t.focus : divider,
      fg: t.background,
      opacity: 1,
    };
  }
  if (state.disabled) {
    return {
      bg: t.surfaceMuted,
      border: t.border,
      fg: t.textMuted,
      opacity: 1,
    };
  }
  return {
    bg: state.hover || state.pressed ? t.surfaceMuted : t.surface,
    border: state.focus ? t.foreground : state.hover || state.pressed ? t.borderStrong : t.border,
    fg: t.foreground,
    opacity: 1,
  };
}

/** UIArc ButtonGroup: joined segments with per-corner radii painted via Draw. */
export function UIArcButtonGroup(props: UIArcButtonGroupProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "horizontal";
  const vertical = orientation === "vertical";
  const size = normalizeSize(props.size);
  const h = BUTTON_HEIGHTS[size];
  const items = props.items;
  const legacy = items === undefined && props.children !== undefined;
  if (legacy) {
    const gap = props.gap === undefined ? 8 : props.gap;
    const style = mergeStyle(
      (): StyleSpec => ({
        direction: vertical ? "vertical" : "horizontal",
        align: vertical ? "start" : "center",
        gap,
        w: "fit",
        alignSelf: "start",
        wrap: props.wrap === undefined ? !vertical : props.wrap,
        animate: uiarcControlMotion(uiarcReduce(reduce)),
      }),
      props.style
    );
    const common = {
      role: "group",
      label: props.label,
      disabled: props.disabled,
      hidden: props.hidden,
      key: props.key,
      style,
    };
    return vertical ? (
      <Column {...common}>{props.children}</Column>
    ) : (
      <Row {...common}>{props.children}</Row>
    );
  }
  const list = items || [];
  const total = list.length;
  const variant: ButtonGroupVariant = props.variant || "outline";
  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: vertical ? "vertical" : "horizontal",
      align: "stretch",
      shrink: 0,
      w: "fit",
      alignSelf: "start",
    }),
    props.style
  );
  return (
    <Box
      {...ariaProps(props as Record<string, unknown>)}
      role="group"
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      style={rootStyle}
    >
      {list.map((item, index) => {
        const iconOnly = Boolean(item.iconOnly);
        const disabled = (): boolean =>
          Boolean(readReactive(props.disabled, false)) || Boolean(item.disabled);
        const hovered = signal(false);
        const pressed = signal(false);
        const focused = signal(false);
        const radii = groupCornerRadii(index, total, vertical);
        const state = () => {
          const dis = disabled();
          return {
            hover: !dis && hovered.get(),
            pressed: !dis && pressed.get(),
            focus: !dis && focused.get(),
            disabled: dis,
          };
        };
        const label = (): string =>
          item.label !== undefined ? item.label : (item.text ?? "");
        const style = mergeStyle(
          (): StyleSpec => {
            const tk = t();
            const st = state();
            const colors = segmentColors(variant, tk, st);
            const z = st.disabled ? undefined : st.focus ? 2 : st.hover || st.pressed ? 1 : undefined;
            return {
              direction: "horizontal",
              align: "center",
              justify: vertical && !iconOnly ? "start" : "center",
              position: "relative",
              shrink: 0,
              w: iconOnly ? h : vertical ? "fill" : "fit",
              h: "fit",
              minH: h,
              minW: iconOnly ? h : undefined,
              px: iconOnly ? 0 : BUTTON_PAD_X[size],
              py: 0,
              gap: 8,
              radius: 0,
              borderWidth: 0,
              bg: "#00000000",
              fg: colors.fg,
              opacity: colors.opacity,
              zIndex: z,
              fontWeight: TypeScale.labelWeight,
              fontSize: TypeScale.sm,
              cursor: st.disabled ? "default" : "pointer",
              ml: !vertical && index > 0 ? -1 : undefined,
              mt: vertical && index > 0 ? -1 : undefined,
              animate: uiarcControlMotion(uiarcReduce(reduce)),
            };
          },
          item.style
        );
        const leading =
          item.leading !== undefined
            ? item.leading
            : item.icon !== undefined && !iconOnly
            ? typeof item.icon === "string"
              ? <UIArcIcon name={item.icon as UIArcIconName} size={15} accessHidden />
              : item.icon
            : null;
        const content = iconOnly ? (
          item.icon !== undefined ? (
            typeof item.icon === "string" ? (
              <UIArcIcon name={item.icon as UIArcIconName} size={16} accessHidden />
            ) : (
              item.icon
            )
          ) : (
            item.children
          )
        ) : (
          <>
            {leading}
            <Text style={{ shrink: 0, noWrap: true, zIndex: 1 }}>{label}</Text>
            {item.trailing !== undefined ? item.trailing : null}
          </>
        );
        return (
          <ButtonBase
            key={item.id ?? index}
            label={item.label ?? item.text ?? ""}
            disabled={disabled}
            style={style}
            onClick={item.onClick}
            onPointerEnter={() => hovered.set(true)}
            onPointerLeave={() => {
              hovered.set(false);
              pressed.set(false);
            }}
            onFocusChange={(e: any) => focused.set(Boolean(e.value))}
            onPointer={(e: any) => {
              const kind = String(e.kind || "");
              if (kind === "press") pressed.set(true);
              else if (kind === "release" || kind === "cancel") pressed.set(false);
            }}
          >
            <Draw
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                zIndex: 0,
              }}
              motion={uiarcControlMotion(uiarcReduce(reduce))}
              layers={(): DrawLayer[] => {
                const tk = t();
                const st = state();
                const colors = segmentColors(variant, tk, st);
                return [
                  {
                    shape: "rect",
                    x: 0,
                    y: 0,
                    w: 1,
                    h: 1,
                    radii,
                    fill: colors.bg,
                    stroke: colors.border,
                    strokeWidth: 1,
                  },
                ];
              }}
            />
            {content}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
