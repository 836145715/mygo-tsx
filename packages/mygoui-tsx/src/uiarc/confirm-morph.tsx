import { Row, Show } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessConfirmMorph,
  type HeadlessConfirmMorphProps,
  type HeadlessConfirmMorphState,
} from "../headless/controls/index";
import { UIArcButton } from "./button";

export interface UIArcConfirmMorphProps extends HeadlessConfirmMorphProps {}

/** UIArc confirm morph: destructive action expanding into confirm/cancel buttons. */
export function UIArcConfirmMorph(props: UIArcConfirmMorphProps = {}): unknown {
  const render = (state: HeadlessConfirmMorphState) => (
    <Row
      style={(() => ({ direction: "horizontal", align: "center", gap: 8 })) as StyleSpec}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={state.armed}>
        <UIArcButton
          label={state.confirmLabel}
          text={state.confirmLabel}
          variant="danger"
          disabled={props.disabled}
          onClick={state.confirm}
        />
        <UIArcButton
          label={state.cancelLabel}
          text={state.cancelLabel}
          variant="secondary"
          disabled={props.disabled}
          onClick={state.cancel}
        />
      </Show>
      <Show when={() => !state.armed()}>
        <UIArcButton
          label={state.label}
          text={state.label}
          variant="danger"
          disabled={props.disabled}
          onClick={state.arm}
        />
      </Show>
    </Row>
  );
  return (
    <HeadlessConfirmMorph
      {...props}
      style={props.style}
      render={props.render || render}
    />
  );
}
