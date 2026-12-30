import { ButtonBase, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { propText } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { mixOklab, Radii, TypeScale, type BadgeTone } from "../theme";
import { badgeColors, badgeToneColor, FEEDBACK_DISPLAY_ICONS } from "./feedback-display";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcTagProps {
  text?: string | number | (() => string | number);
  children?: unknown;
  tone?: BadgeTone;
  /** Optional capsule corners; default is the 6px badge radius. */
  pill?: boolean;
  removable?: boolean;
  removeLabel?: Reactive<string>;
  onClick?: () => void;
  onRemove?: () => void;
  onClose?: () => void;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** 24px bordered tag (r6 default, pill opt-in) with optional inline close. */
export function UIArcTag(props: UIArcTagProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const tone: BadgeTone = props.tone || "neutral";
  const text = propText(props, "");
  const hasClose = Boolean(props.removable) || props.onRemove !== undefined || props.onClose !== undefined;
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const radius = props.pill ? Radii.pill : Radii.badge;
      const neutral = tone === "neutral";
      const bg = neutral ? tk.surfaceMuted : badgeColors(tk, tone, true).bg;
      const fg = neutral ? tk.foreground : badgeColors(tk, tone, true).fg;
      const border = neutral
        ? tk.borderSubtle
        : mixOklab(tk.borderSubtle, badgeToneColor(tk, tone), 0.22);
      return {
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: "fit",
        h: "fit",
        minH: 24,
        pl: 8,
        pr: hasClose ? 4 : 8,
        gap: 4,
        radius,
        borderWidth: 1,
        borderColor: border,
        bg,
        fg,
        fontSize: TypeScale.xs,
        fontWeight: TypeScale.labelWeight,
        fontFeatures: "tnum",
        noWrap: true,
        shrink: 0,
        cursor: props.onClick ? "pointer" : "default",
        hover: props.onClick ? { borderColor: tk.borderStrong } : undefined,
      };
    },
    props.style
  );
  const closeStyle = mergeStyle(
    (): StyleSpec => ({
      w: 16,
      h: 16,
      minW: 16,
      minH: 16,
      px: 0,
      py: 0,
      radius: 9999,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textMuted,
      cursor: "pointer",
      hover: { bg: t().surfaceMuted, fg: t().foreground },
      pressed: { bg: t().surfaceMuted, fg: t().foreground, scale: reduce() ? 1 : 0.92 },
      animate: { spring: "snappy", colors: true, pose: true },
    }),
    props.closeStyle
  );
  const remove = () => {
    if (props.onRemove) props.onRemove();
    else if (props.onClose) props.onClose();
  };
  const content = (
    <>
      {props.children !== undefined ? (
        props.children
      ) : (
        <Text style={{ noWrap: true }}>{() => text()}</Text>
      )}
      <Show when={hasClose}>
        <ButtonBase
          label={props.removeLabel || (() => "Remove")}
          disabled={props.disabled}
          style={closeStyle}
          onClick={remove}
        >
          <UIArcIcon svg={FEEDBACK_DISPLAY_ICONS.X} size={11} accessHidden />
        </ButtonBase>
      </Show>
    </>
  );
  if (props.onClick) {
    return (
      <ButtonBase
        label={props.label || (() => text())}
        disabled={props.disabled}
        hidden={props.hidden}
        key={props.key}
        style={style}
        onClick={props.onClick}
      >
        {content}
      </ButtonBase>
    );
  }
  return (
    <Row
      label={props.label || (() => text())}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      style={style}
    >
      {content}
    </Row>
  );
}
