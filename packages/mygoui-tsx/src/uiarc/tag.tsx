import { ButtonBase, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { propText } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { toneColors, type FeedbackTone } from "./feedback-parts";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcTagProps {
  text?: string | number | (() => string | number);
  children?: unknown;
  tone?: FeedbackTone;
  size?: "small" | "medium";
  selected?: Reactive<boolean>;
  removable?: boolean;
  removeLabel?: Reactive<string>;
  onClick?: () => void;
  onRemove?: () => void;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** UIArc tag: compact tone-tinted chip with optional selection and remove control. */
export function UIArcTag(props: UIArcTagProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const tone: FeedbackTone = props.tone || "neutral";
  const small = props.size === "small";
  const text = propText(props, "");
  const style = mergeStyle(
    (): StyleSpec => {
      const c = toneColors(t(), tone);
      return {
        direction: "horizontal",
        align: "center",
        gap: small ? 4 : 5,
        w: "fit",
        h: small ? 24 : 28,
        minH: small ? 24 : 28,
        pl: small ? 8 : 10,
        pr: props.removable ? 5 : small ? 8 : 10,
        radius: 9999,
        borderWidth: 1,
        borderColor: c.border,
        bg: c.bg,
        fg: c.fg,
        fontSize: small ? 11 : TypeScale.xs,
        fontWeight: TypeScale.labelWeight,
        noWrap: true,
        cursor: props.onClick ? "pointer" : "default",
        hover: props.onClick ? { borderColor: c.mark } : undefined,
        animate: uiarcMotion(reduce()),
      };
    },
    props.style
  );
  const closeStyle = mergeStyle(
    (): StyleSpec => ({
      w: 18,
      h: 18,
      minW: 18,
      minH: 18,
      px: 0,
      py: 0,
      radius: 9999,
      borderWidth: 0,
      bg: "#00000000",
      fg: toneColors(t(), tone).fg,
      cursor: "pointer",
      hover: { bg: t().surfaceHover },
      animate: uiarcMotion(reduce()),
    }),
    props.closeStyle
  );
  const content = (
    <>
      {props.children !== undefined ? (
        props.children
      ) : (
        <Text style={{ noWrap: true }}>{() => text()}</Text>
      )}
      <Show when={() => Boolean(props.removable)}>
        <ButtonBase
          label={props.removeLabel || (() => "Remove " + text())}
          disabled={props.disabled}
          style={closeStyle}
          onClick={() => (props.onRemove ? props.onRemove() : undefined)}
        >
          <UIArcIcon name="X" size={11} tone="inherit" />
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
