import { ButtonBase, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, Ref, StyleSpec } from "@mygo-tsx/core";
import { tokenStyle } from "../appearance";
import { ariaProps } from "../shared/aria";
import { boolOf, propText } from "../shared/reactive";
import { mergeStyle, normalizeSize } from "../shared/style";
import { Radii, TypeScale } from "../theme";
import type { ComponentBaseProps, LooseSize } from "../types";
import { Spinner } from "../components/spinner";
import { uiarcTheme } from "./styles";
import {
  BUTTON_HEIGHTS,
  BUTTON_PAD_X,
  buttonFace,
  uiarcControlMotion,
  uiarcReduce,
  type ButtonVariant,
} from "./controls-helpers";

export type { ButtonVariant } from "./controls-helpers";

export interface UIArcButtonProps extends ComponentBaseProps {
  /** Forwarded to the native ButtonBase host (used as overlay anchor). */
  ref?: Ref;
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
  /** Busy state (e.g. async action in flight): keeps the button enabled/focusable while announcing busy. */
  busy?: Reactive<boolean>;
  onClick?: (event: EventPayload) => void;
  // Wave 1 generic ARIA props forwarded to the native button base.
  role?: any;
  accessExpanded?: Reactive<boolean>;
  accessHidden?: Reactive<boolean>;
  labelledBy?: any;
  describedBy?: any;
  description?: Reactive<string>;
  onKeyDown?: (event: EventPayload) => boolean | void;
}

function isTextLikeChild(v: unknown): boolean {
  return (
    typeof v === "string" ||
    typeof v === "number" ||
    (typeof v === "function" && (v as any).length === 0) ||
    (!!v && typeof v === "object" && typeof (v as any).get === "function")
  );
}

function isReactiveText(v: unknown): boolean {
  return (
    typeof v === "function" ||
    (!!v && typeof v === "object" && typeof (v as any).get === "function")
  );
}

/**
 * UIArc Button: monochrome primary, bordered secondary, subtle ghost and safe
 * danger variants in three sizes, with leading/trailing slots, loading
 * spinner, native keyboard/focus behavior and pressed scale (.95 icon-only).
 */
export function UIArcButton(props: UIArcButtonProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const variant: ButtonVariant = props.variant || "primary";
  const size = normalizeSize(props.size);
  const hasExplicitText = props.text !== undefined;
  const richChildren =
    props.children !== undefined &&
    props.children !== null &&
    !isTextLikeChild(props.children);
  const text = hasExplicitText || !richChildren ? propText(props, "") : () => "";
  const loading = (): boolean => boolOf(props.loading);
  const busy = (): boolean => boolOf(props.busy);
  const isDisabled = (): boolean => (loading() && !busy()) || boolOf(props.disabled);
  const iconOnly = (): boolean => {
    if (richChildren) return true;
    if (hasExplicitText) return isStaticEmpty(props.text);
    if (props.children === null || props.children === undefined) return true;
    return isStaticEmpty(props.children);
  };
  const reactiveLabel = hasExplicitText
    ? isReactiveText(props.text)
    : isReactiveText(props.children ?? props.label);
  const baseStyle = (): StyleSpec => {
    const tk = t();
    const face = buttonFace(variant, tk);
    const red = uiarcReduce(reduce);
    const pressedScale = red ? 1 : iconOnly() ? 0.95 : 0.97;
    return {
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: "fit",
      minH: BUTTON_HEIGHTS[size],
      px: BUTTON_PAD_X[size],
      py: 0,
      shrink: 0,
      gap: 8,
      radius: Radii.control,
      borderWidth: 1,
      fontWeight: TypeScale.labelWeight,
      fontSize: TypeScale.sm,
      cursor: "pointer",
      animate: uiarcControlMotion(red, reactiveLabel),
      ...face,
      pressed: {
        ...(face.pressed || {}),
        scale: pressedScale,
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
    hasExplicitText || !richChildren ? (
      <Text style={{ shrink: 0, noWrap: true }}>{() => text()}</Text>
    ) : (
      props.children
    );

  return (
    <ButtonBase
      ref={props.ref}
      {...ariaProps(props as Record<string, unknown>)}
      style={style}
      label={label}
      busy={busy}
      disabled={() => isDisabled()}
      hidden={props.hidden}
      onClick={props.onClick}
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

function isStaticEmpty(v: unknown): boolean {
  if (v === "" || v === null) return true;
  if (typeof v === "string") return v === "";
  return false;
}
