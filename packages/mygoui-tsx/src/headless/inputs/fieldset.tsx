import { Column, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../../shared/reactive";

export interface HeadlessFieldsetProps {
  legend: Reactive<string>;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  legendStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Named group of related fields carrying a visible legend and group label. */
export function HeadlessFieldset(props: HeadlessFieldsetProps): unknown {
  return (
    <Column
      role="group"
      label={() => strOf(props.legend)}
      disabled={props.disabled}
      hidden={props.hidden}
      style={props.style}
      key={props.key}
    >
      <Text style={props.legendStyle}>{() => strOf(props.legend)}</Text>
      {props.children}
    </Column>
  );
}
