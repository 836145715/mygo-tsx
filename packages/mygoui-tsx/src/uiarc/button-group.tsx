import { Box, ButtonBase, Column, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { ariaProps } from "../shared/aria";
import { readReactive } from "../shared/reactive";
import { mergeStyle, normalizeSize } from "../shared/style";
import { mixOklab, Radii, TypeScale, type Tokens } from "../theme";
import type { ComponentBaseProps, LooseSize } from "../types";
import { uiarcTheme } from "./styles";
import {
  BUTTON_HEIGHTS,
  BUTTON_PAD_X,
  uiarcControlMotion,
  uiarcReduce,
} from "./controls-helpers";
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
function segmentFace(
  variant: ButtonGroupVariant,
  t: Tokens
): StyleSpec {
  if (variant === "solid") {
    const divider = mixOklab(t.background, t.foreground, 0.22);
    const hover = mixOklab(t.foreground, t.background, 0.1);
    const press = mixOklab(t.foreground, t.background, 0.18);
    return {
      bg: t.foreground,
      fg: t.background,
      borderColor: divider,
      hover: { bg: hover, zIndex: 1 },
      pressed: { bg: press, zIndex: 1 },
      focused: { zIndex: 2, borderColor: t.focus },
      disabled: { opacity: 0.52 },
    };
  }
  return {
    bg: t.surface,
    fg: t.foreground,
    borderColor: t.border,
    hover: {
      bg: t.surfaceMuted,
      borderColor: t.borderStrong,
      zIndex: 1,
    },
    pressed: {
      bg: t.surfaceMuted,
      borderColor: t.borderStrong,
      zIndex: 1,
    },
    focused: { borderColor: t.foreground, zIndex: 2 },
    disabled: {
      opacity: 1,
      bg: t.surfaceMuted,
      fg: t.textMuted,
      borderColor: t.border,
    },
  };
}

/** UIArc ButtonGroup: joined segments with per-corner radii and shared 1px seams. */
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
        const radii = groupCornerRadii(index, total, vertical);
        const label = (): string =>
          item.label !== undefined ? item.label : (item.text ?? "");
        const style = mergeStyle(
          (): StyleSpec => {
            const tk = t();
            const face = segmentFace(variant, tk);
            const sizeProps: StyleSpec = iconOnly
              ? { w: h, minH: h, minW: h, px: 0, py: 0 }
              : vertical
              ? { w: "fill", minH: h, px: BUTTON_PAD_X[size], py: 0 }
              : { w: "fit", minH: h, px: BUTTON_PAD_X[size], py: 0 };
            return {
              direction: "horizontal",
              align: "center",
              justify: vertical && !iconOnly ? "start" : "center",
              shrink: 0,
              h: "fit",
              gap: 8,
              radius: radii,
              borderWidth: 1,
              fontWeight: TypeScale.labelWeight,
              fontSize: TypeScale.sm,
              cursor: "pointer",
              animate: uiarcControlMotion(uiarcReduce(reduce)),
              ...sizeProps,
              ...face,
              ml: !vertical && index > 0 ? -1 : undefined,
              mt: vertical && index > 0 ? -1 : undefined,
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
            <Text style={{ shrink: 0, noWrap: true }}>{label}</Text>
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
          >
            {content}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
