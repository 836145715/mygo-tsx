import { Box, ButtonBase, Column, DialogBase, For, Row, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { resolveCommandItemStyle, type CommandItemStyle } from "../commands/model";

export interface ActionSheetItem {
  label: string;
  value?: string;
  description?: string;
  danger?: boolean;
  disabled?: boolean;
  separator?: boolean;
}

export interface HeadlessActionSheetProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  title?: Reactive<string>;
  message?: Reactive<string>;
  actions: Reactive<ActionSheetItem[]>;
  cancelLabel?: Reactive<string>;
  showCancel?: boolean;
  onSelect?: (value: string, item: ActionSheetItem) => void;
  onCancel?: () => void;
  onOpenChange?: (open: boolean) => void;
  style?: StyleSpec | (() => StyleSpec);
  backdropStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  messageStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: CommandItemStyle;
  itemLabelStyle?: StyleSpec | (() => StyleSpec);
  itemDescriptionStyle?: StyleSpec | (() => StyleSpec);
  cancelStyle?: StyleSpec | (() => StyleSpec);
  separatorStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asActions(raw: unknown): ActionSheetItem[] {
  return Array.isArray(raw) ? (raw as ActionSheetItem[]) : [];
}

/**
 * Modal bottom action sheet: DialogBase supplies the backdrop, role=dialog
 * panel, Escape/outside dismissal and focus containment. Actions render as
 * named buttons (danger/disabled metadata preserved); selecting an action or
 * Cancel closes the sheet.
 */
export function HeadlessActionSheet(props: HeadlessActionSheetProps): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const actions = () => asActions(readReactive<ActionSheetItem[]>(props.actions, []));
  const panelStyle = (): StyleSpec => {
    const raw = typeof props.style === "function" ? props.style() : props.style || {};
    return {
      position: "relative",
      w: "fill",
      maxW: "fill",
      h: "fit",
      maxH: "fill",
      p: 16,
      gap: 10,
      align: "stretch",
      alignSelf: "center",
      ...(raw as any),
    };
  };
  const backdropStyle = (): StyleSpec => {
    const raw =
      typeof props.backdropStyle === "function" ? props.backdropStyle() : props.backdropStyle || {};
    return {
      position: "relative",
      align: "stretch",
      justify: "end",
      p: 0,
      ...(raw as any),
    };
  };
  const label = () => {
    if (props.label !== undefined) return strOf(props.label);
    if (props.title !== undefined) return strOf(props.title);
    return "Actions";
  };
  const cancelLabel = () => {
    const s = strOf(props.cancelLabel || "");
    return s === "" ? "Cancel" : s;
  };
  const cancel = () => {
    if (props.onCancel) props.onCancel();
    ctrl.sync(false);
  };
  const pick = (item: ActionSheetItem) => {
    if (item.disabled || item.separator) return;
    const value = item.value === undefined ? item.label : item.value;
    if (props.onSelect) props.onSelect(value, item);
    ctrl.sync(false);
  };
  return (
    <DialogBase
      open={ctrl.read}
      role="dialog"
      label={label}
      style={panelStyle}
      backdropStyle={backdropStyle}
      hidden={props.hidden}
      key={props.key}
      onChange={(e: EventPayload) => ctrl.sync(Boolean(e.value))}
    >
      {props.title !== undefined ? (
        <Row style={{ w: "fill", direction: "horizontal", align: "center", gap: 8 }}>
          <Text style={props.titleStyle}>{() => strOf(props.title)}</Text>
        </Row>
      ) : null}
      {props.message !== undefined ? (
        <Text style={props.messageStyle}>{() => strOf(props.message)}</Text>
      ) : null}
      <Column role="group" label="Actions" style={props.listStyle}>
        <For
          each={actions}
          key={(item: ActionSheetItem, index: number) =>
            item.separator ? "sep-" + index : "action-" + (item.value ?? item.label) + "-" + index
          }
        >
          {(item: ActionSheetItem) =>
            item.separator ? (
              <Box
                role="separator"
                orientation="horizontal"
                style={props.separatorStyle || { w: "fill", h: 1, shrink: 0 }}
              />
            ) : (
              <ButtonBase
                label={item.label}
                role="button"
                disabled={item.disabled}
                style={resolveCommandItemStyle(props.itemStyle, item as any)}
                onClick={() => pick(item)}
              >
                <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 }}>
                  <Column style={{ w: "fill", minW: 0, gap: 2, grow: 1 }}>
                    <Text style={props.itemLabelStyle}>{item.label}</Text>
                    {item.description ? (
                      <Text style={props.itemDescriptionStyle}>{item.description}</Text>
                    ) : null}
                  </Column>
                </Row>
              </ButtonBase>
            )
          }
        </For>
      </Column>
      {props.showCancel === false ? null : (
        <ButtonBase
          label={cancelLabel}
          role="button"
          style={props.cancelStyle}
          onClick={cancel}
        >
          <Text style={{ noWrap: true }}>{cancelLabel}</Text>
        </ButtonBase>
      )}
    </DialogBase>
  );
}
