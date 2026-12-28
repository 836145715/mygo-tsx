import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessForm, type HeadlessFormProps } from "../headless/inputs/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { UIArcButton } from "./button";

export interface UIArcFormProps extends HeadlessFormProps {}

/** UIArc form region with a primary submit button and status line. */
export function UIArcForm(props: UIArcFormProps): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 360, gap: 12 }),
    props.style
  );
  const submitStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fit",
      h: 38,
      minH: 38,
      px: 16,
      radius: 10,
      fontSize: TypeScale.sm,
    }),
    props.submitStyle
  );
  const statusStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      lineHeight: 1.45,
      noWrap: false,
    }),
    props.statusStyle
  );
  const submit = (fire: () => void, label: () => string) => (
    <UIArcButton
      label={label}
      text={label}
      variant="primary"
      style={submitStyle}
      onClick={fire}
    />
  );
  return (
    <HeadlessForm
      {...props}
      style={style}
      submitStyle={submitStyle}
      statusStyle={statusStyle}
      submit={props.submit || submit}
    />
  );
}
