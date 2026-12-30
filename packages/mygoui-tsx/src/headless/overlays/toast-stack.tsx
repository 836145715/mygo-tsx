import { ButtonBase, Column, For, Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { strOf } from "../../shared/reactive";

export interface ToastStackItem {
  id: string;
  title?: string;
  description?: string;
  tone?: "info" | "success" | "warning" | "danger" | "neutral" | string;
}

export interface HeadlessToastStackProps {
  items?: Reactive<ToastStackItem[]>;
  defaultItems?: ToastStackItem[];
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  dismissStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (items: ToastStackItem[]) => void;
  onDismiss?: (id: string) => void;
  renderItem?: (item: ToastStackItem, dismiss: () => void) => unknown;
}

function asItems(raw: unknown): ToastStackItem[] {
  return Array.isArray(raw) ? (raw as ToastStackItem[]) : [];
}

/**
 * In-layout toast stack behavior: controlled/uncontrolled list state with
 * per-item dismissal (and an optional renderItem slot for skinning). Unlike
 * HeadlessToast (native window toast), this stack lives in the component tree
 * so queues, cards and actions remain testable and themeable.
 */
export function HeadlessToastStack(props: HeadlessToastStackProps = {}): unknown {
  const ctrl = useValueControl<ToastStackItem[]>({
    value: props.items,
    defaultValue: props.defaultItems ?? [],
    onChange: props.onChange,
    normalize: (raw) => asItems(raw),
  });
  const items = () => asItems(ctrl.read());
  const dismiss = (id: string) => {
    ctrl.sync(items().filter((item) => item.id !== id));
    if (props.onDismiss) props.onDismiss(id);
  };
  const label = () => strOf(props.label);
  return (
    <Column
      role="region"
      label={label()}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Column style={props.listStyle}>
        <For each={items} key={(item: ToastStackItem) => item.id}>
          {(item: ToastStackItem) =>
            props.renderItem ? (
              props.renderItem(item, () => dismiss(item.id))
            ) : (
              <Row style={props.itemStyle}>
                <Column style={{ w: "fill", minW: 0, gap: 2 }}>
                  <Text style={props.titleStyle}>{item.title || ""}</Text>
                  <Text style={props.descriptionStyle}>{item.description || ""}</Text>
                </Column>
                <ButtonBase
                  label={"Dismiss " + (item.title || item.id)}
                  style={props.dismissStyle}
                  onClick={() => dismiss(item.id)}
                >
                  <Text style={{ noWrap: true }}>×</Text>
                </ButtonBase>
              </Row>
            )
          }
        </For>
      </Column>
    </Column>
  );
}
