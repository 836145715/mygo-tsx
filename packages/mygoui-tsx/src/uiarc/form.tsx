import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessForm, type HeadlessFormProps } from "../headless/inputs/index";
import { mergeStyle } from "../shared/style";
import { formFaceStyle } from "./inputs-helpers";
import { UIArcButton } from "./button";
import { uiarcTheme } from "./styles";

export interface UIArcFormProps extends HeadlessFormProps {}

/** UIArc form region: gap16 layout (reference formFace), optional submit/status. */
export function UIArcForm(props: UIArcFormProps): unknown {
  const { t } = uiarcTheme();
  const style = mergeStyle(
    () => formFaceStyle(),
    props.style
  );
  const submitStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fit",
    }),
    props.submitStyle
  );
  const statusStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: 14,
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
      size="small"
      style={submitStyle}
      disabled={props.disabled}
      onClick={fire}
    />
  );
  const hasSubmit =
    props.submit !== undefined ||
    props.submitLabel !== undefined ||
    props.onSubmit !== undefined;
  return (
    <HeadlessForm
      {...props}
      style={style}
      submitStyle={submitStyle}
      statusStyle={statusStyle}
      submit={props.submit || (hasSubmit ? submit : undefined)}
    />
  );
}
