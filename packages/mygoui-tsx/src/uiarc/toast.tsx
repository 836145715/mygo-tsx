import { Column } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import { HeadlessToast, type HeadlessToastProps } from "../headless/overlays/index";
import { mergeStyle, strOf, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { UIArcButton } from "./button";

export interface UIArcToastProps extends HeadlessToastProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}

/**
 * UIArc toast trigger: opens the native MyGo toast with themed palette and
 * reports close/timeout back to open state. Card styling stays with the
 * native MyGo toast layer (documented limitation).
 */
export function UIArcToast(props: UIArcToastProps = {}): unknown {
  const { t } = tokensOf();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fit",
      h: 38,
      minH: 38,
      px: 14,
      radius: 10,
      fontSize: TypeScale.sm,
    }),
    props.triggerStyle
  );
  const trigger =
    props.triggerLabel !== undefined ? (
      <UIArcButton
        label={props.triggerLabel}
        text={() => strOf(props.triggerLabel)}
        variant="secondary"
        style={triggerStyle}
        onClick={() => ctrl.sync(true)}
      />
    ) : null;
  const toast = (
    <HeadlessToast
      {...props}
      open={ctrl.read}
      defaultOpen={undefined}
      onOpenChange={(open: boolean) => ctrl.sync(open)}
    />
  );
  if (props.triggerLabel === undefined) return toast;
  return (
    <Column style={{ w: "fill", minW: 0, gap: 8, align: "start" }}>
      {trigger}
      {toast}
    </Column>
  );
}
