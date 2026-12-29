import { ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { strOf } from "../../shared/reactive";

export interface HeadlessCollapsibleProps {
  label: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  indicatorStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
  renderIndicator?: (open: () => boolean) => unknown;
}

/** Disclosure trigger and conditionally mounted panel; the trigger announces aria-expanded. */
export function HeadlessCollapsible(props: HeadlessCollapsibleProps): unknown {
  const openCtrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  return (
    <Column style={props.style} hidden={props.hidden} key={props.key}>
      <ButtonBase
        label={() => strOf(props.label)}
        role="button"
        accessExpanded={openCtrl.read}
        disabled={props.disabled}
        style={props.triggerStyle}
        onClick={() => openCtrl.sync(!openCtrl.read())}
      >
        <Row style={{ w: "fill", direction: "horizontal", align: "center", gap: 8 }}>
          <Text style={props.titleStyle}>{() => strOf(props.label)}</Text>
          {props.renderIndicator ? props.renderIndicator(openCtrl.read) : <Text style={props.indicatorStyle}>{() => (openCtrl.read() ? "-" : "+")}</Text>}
        </Row>
      </ButtonBase>
      <Show when={openCtrl.read}>
        <Column role="region" label={props.label} style={props.panelStyle}>
          {props.children}
        </Column>
      </Show>
    </Column>
  );
}
