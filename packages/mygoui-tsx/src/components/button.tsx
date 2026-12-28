import { ButtonBase, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { activeAppearance, tokenStyle } from "../appearance";
import { Palette, Radii, TypeScale, mix, mixOklab, type Tokens } from "../theme";
import type { ComponentBaseProps, LooseSize } from "../types";
import { labelProp, mergeStyle, normalizeSize, propText, type TextSource } from "../utils";
import { Spinner } from "./spinner";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface ButtonProps extends ComponentBaseProps {
  text?: string | number | (() => string | number);
  children?: TextSource;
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

/** Button with primary/secondary/ghost/danger variants, sizes and loading. */
export function Button(props: ButtonProps = {}): unknown {
  const app = activeAppearance;
  const variant: ButtonVariant = props.variant || "primary";
  const size = normalizeSize(props.size);
  const text = propText(props, "");
  const loading = (): boolean => {
    const v = props.loading;
    if (typeof v === "function") return Boolean(v());
    return Boolean(v);
  };
  const isDisabled = (): boolean => {
    if (loading()) return true;
    const d = props.disabled;
    if (typeof d === "function") return Boolean(d());
    return Boolean(d);
  };
  const baseStyle = (): StyleSpec => {
    const t = Palette(app.dark.get(), app.accent.get());
    const reduce = app.reduceMotion.get();
    const face = buttonFace(variant, t);
    const pressedScale = reduce ? 1 : 0.97;
    return {
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: "fit",
      shrink: 0,
      gap: 8,
      minH: buttonHeight[size],
      px: buttonPadX[size],
      py: 0,
      radius: Radii.control,
      borderWidth: 1,
      fontWeight: TypeScale.labelWeight,
      animate: {
        spring: "snappy",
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
    };
  };
  const style = mergeStyle(baseStyle, props.style);
  const spinnerStyle = tokenStyle((t) => ({
    fg: buttonFace(variant, t).fg as string,
    w: 14,
    h: 14,
  }));
  return (
    <ButtonBase
      style={style}
      label={labelProp(props, text)}
      disabled={() => isDisabled()}
      hidden={props.hidden}
      onClick={props.onClick}
      key={props.key}
    >
      <Show when={() => loading()}>
        <Spinner size="small" label={() => text() || "Loading"} style={spinnerStyle} />
      </Show>
      <Text style={{ shrink: 0, noWrap: true }}>{() => text()}</Text>
    </ButtonBase>
  );
}
