import { Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { propText, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcTheme } from "./styles";

export interface UIArcSlotTextProps {
  /** Leading slot (icon, avatar, badge…). */
  before?: unknown;
  /** Trailing slot (hint, action, kbd…). */
  after?: unknown;
  text?: string | number | (() => string | number);
  children?: unknown;
  hint?: Reactive<string>;
  size?: "small" | "medium" | "large";
  tone?: "primary" | "secondary" | "muted";
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  textStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Row text with leading/trailing slots and an optional secondary hint. */
export function UIArcSlotText(props: UIArcSlotTextProps = {}): unknown {
  const { t } = uiarcTheme();
  const text = propText(props, "");
  const hint = () => strOf(props.hint);
  const size = props.size === "small" ? 13 : props.size === "large" ? TypeScale.base : TypeScale.sm;
  const fg = () =>
    props.tone === "muted" ? t().textMuted : props.tone === "secondary" ? t().textSecondary : t().foreground;
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      direction: "horizontal",
      align: "center",
      gap: 8,
    }),
    props.style
  );
  const textStyle = mergeStyle(
    (): StyleSpec => ({
      fg: fg(),
      fontSize: size,
      fontWeight: 500,
      grow: 1,
      minW: 0,
      noWrap: false,
    }),
    props.textStyle
  );
  return (
    <Row
      label={props.label || (() => text())}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      {props.before !== undefined ? props.before : null}
      <Text style={textStyle}>
        {props.children !== undefined ? props.children : () => text()}
      </Text>
      {hint() !== "" ? (
        <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: TypeScale.xs, noWrap: true, shrink: 0 })}>
          {() => hint()}
        </Text>
      ) : null}
      {props.after !== undefined ? props.after : null}
    </Row>
  );
}
