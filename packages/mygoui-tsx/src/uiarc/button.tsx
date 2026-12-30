import { ButtonBase, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { tokenStyle } from "../appearance";
import { boolOf, propText } from "../shared/reactive";
import { mergeStyle, normalizeSize } from "../shared/style";
import { Radii, TypeScale, mix, mixOklab, type Tokens } from "../theme";
import type { ComponentBaseProps, LooseSize } from "../types";
import { Spinner } from "../components/spinner";
import { uiarcSpring, uiarcTheme } from "./styles";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface UIArcButtonProps extends ComponentBaseProps {
  text?: string | number | (() => string | number);
  /** Rich children or plain text. Pass `label` for icon-only/rich children. */
  children?: unknown;
  /** Leading icon/slot rendered before the label. */
  leading?: unknown;
  /** Trailing icon/slot rendered after the label. */
  trailing?: unknown;
  variant?: ButtonVariant;
  size?: LooseSize;
  loading?: Reactive<boolean>;
  onClick?: (event: EventPayload) => void;
}

function buttonFace(variant: ButtonVariant, t: Tokens): StyleSpec {
  switch (variant) {
    case "secondary":
      return {
        bg: t.surface,
        fg: t.foreground,
        borderColor: t.border,
        hover: {
          bg: t.surfaceMuted,
          borderColor: t.borderStrong,
          shadow: t.shadows.resting,
        },
        pressed: {
          bg: t.surfaceMuted,
          borderColor: t.borderStrong,
        },
        disabled: {
          opacity: 1,
          bg: t.surfaceMuted,
          fg: t.textMuted,
          borderColor: t.border,
        },
      };
    case "ghost":
      return {
        bg: "#00000000",
        fg: t.textSecondary,
        borderColor: "#00000000",
        hover: {
          bg: t.surfaceMuted,
          fg: t.foreground,
        },
        pressed: {
          bg: t.surfaceMuted,
          fg: t.foreground,
        },
        disabled: {
          opacity: 1,
          fg: t.textMuted,
        },
      };
    case "danger":
      return {
        bg: t.surface,
        fg: t.danger,
        borderColor: t.border,
        hover: {
          bg: t.surfaceMuted,
          borderColor: t.danger,
          fg: t.danger,
        },
        pressed: {
          bg: t.surfaceMuted,
          borderColor: t.danger,
          fg: t.danger,
        },
        disabled: {
          opacity: 1,
          bg: t.surfaceMuted,
          fg: mixOklab(t.danger, t.textMuted, 0.28),
          borderColor: t.border,
        },
      };
    default:
      return {
        bg: t.foreground,
        fg: t.background,
        borderColor: t.foreground,
        hover: {
          bg: mix(t.foreground, t.background, 0.09),
          shadow: t.shadows.resting,
        },
        pressed: {
          bg: mix(t.foreground, t.background, 0.16),
        },
        disabled: {
          opacity: 0.52,
        },
      };
  }
}

const buttonHeight = { small: 36, medium: 44, large: 50 };
const buttonPadX = { small: 12, medium: 16, large: 20 };

function isTextLikeChild(v: unknown): boolean {
  return (
    typeof v === "string" ||
    typeof v === "number" ||
    (typeof v === "function" && (v as any).length === 0) ||
    (!!v && typeof v === "object" && typeof (v as any).get === "function")
  );
}

/**
 * UIArc Button: monochrome primary, bordered secondary, subtle ghost and safe
 * danger variants in three sizes, with leading/trailing slots, loading
 * spinner, native keyboard/focus behavior and pressed scale.
 */
export function UIArcButton(props: UIArcButtonProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const variant: ButtonVariant = props.variant || "primary";
  const size = normalizeSize(props.size);
  const hasExplicitText = props.text !== undefined;
  const richChildren =
    props.children !== undefined && !isTextLikeChild(props.children);
  const text = hasExplicitText || !richChildren ? propText(props, "") : () => "";
  const loading = (): boolean => boolOf(props.loading);
  const isDisabled = (): boolean => loading() || boolOf(props.disabled);
  const baseStyle = (): StyleSpec => {
    const tk = t();
    const face = buttonFace(variant, tk);
    const pressedScale = reduce() ? 1 : 0.97;
    return {
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: "fit",
      minH: buttonHeight[size],
      px: buttonPadX[size],
      py: 0,
      shrink: 0,
      gap: 8,
      radius: Radii.control,
      borderWidth: 1,
      fontWeight: TypeScale.labelWeight,
      fontSize: TypeScale.sm,
      cursor: "pointer",
      animate: reduce()
        ? { duration: -1, colors: true, pose: true, shadow: true, width: true }
        : {
            spring: uiarcSpring("snappy"),
            colors: true,
            pose: true,
            shadow: true,
            width: true,
          },
      ...face,
      pressed: {
        ...(face.pressed || {}),
        scale: pressedScale,
      },
      disabled: {
        ...(face.disabled || {}),
        cursor: "default",
      },
    };
  };
  const style = mergeStyle(baseStyle, props.style);
  const spinnerStyle = tokenStyle((tk) => ({
    fg: buttonFace(variant, tk).fg as string,
    w: 14,
    h: 14,
  }));
  const label =
    props.label !== undefined
      ? props.label
      : richChildren
      ? () => ""
      : () => text();

  const textNode =
    hasExplicitText || !richChildren
      ? (
        <Text style={{ shrink: 0, noWrap: true }}>{() => text()}</Text>
      )
      : props.children;

  return (
    <ButtonBase
      style={style}
      label={label}
      disabled={() => isDisabled()}
      hidden={props.hidden}
      onClick={props.onClick}
      key={props.key}
    >
      {props.leading !== undefined ? props.leading : null}
      <Show when={() => loading()}>
        <Spinner
          size="small"
          label={() => text() || "Loading"}
          style={spinnerStyle}
        />
      </Show>
      {textNode}
      {props.trailing !== undefined ? props.trailing : null}
    </ButtonBase>
  );
}
