import { ButtonBase, Column, For, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, RefObject, StyleSpec } from "@mygo-tsx/core";
import { createRef } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive } from "../../shared/reactive";

export interface AccordionItem {
  value: string;
  title: string;
  content?: string;
  description?: string;
}

export interface HeadlessAccordionProps {
  items: Reactive<AccordionItem[]>;
  open?: Reactive<string[]>;
  defaultOpen?: string[];
  label?: Reactive<string>;
  multiple?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  indicatorStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (open: string[]) => void;
  renderPanel?: (item: AccordionItem, open: () => boolean) => unknown;
  renderIndicator?: (open: () => boolean) => unknown;
}

function asItems(raw: unknown): AccordionItem[] {
  return Array.isArray(raw) ? (raw as AccordionItem[]) : [];
}

/**
 * Expand/collapse related sections. Each trigger is a disclosure reporting
 * aria-expanded and Enter/Space/Arrow/Home/End move focus and toggle between
 * items (skipping disabled headers), matching the mygoui reference accordion.
 */
export function HeadlessAccordion(props: HeadlessAccordionProps): unknown {
  const openCtrl = useValueControl<string[]>({
    value: props.open,
    defaultValue: props.defaultOpen ?? [],
    onChange: props.onChange,
  });
  const items = () => asItems(readReactive<AccordionItem[]>(props.items, []));
  const openKeys = () => (Array.isArray(openCtrl.read()) ? openCtrl.read() : []);
  const isOpen = (key: string) => openKeys().includes(key);
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const triggerRefs = new Map<string, RefObject<NodeHandle>>();
  const refFor = (key: string): RefObject<NodeHandle> => {
    let ref = triggerRefs.get(key);
    if (!ref) {
      ref = createRef<NodeHandle>();
      triggerRefs.set(key, ref);
    }
    return ref;
  };
  const toggle = (key: string) => {
    if (disabled()) return;
    const cur = openKeys();
    if (isOpen(key)) {
      openCtrl.sync(cur.filter((x) => x !== key));
      return;
    }
    if (props.multiple) {
      openCtrl.sync([...cur, key]);
    } else {
      openCtrl.sync([key]);
    }
  };
  const focusItem = (value: string) => {
    triggerRefs.get(value)?.current?.focus({ preventScroll: true });
  };
  const onHeaderKeyDown = (event: EventPayload, value: string): boolean | void => {
    const mods = event.mods;
    if (mods && ((Array.isArray(mods) && mods.length > 0) || (typeof mods === "string" && mods !== ""))) {
      return false;
    }
    const key = String(event.key || "").toLowerCase();
    if (key !== "down" && key !== "up" && key !== "home" && key !== "end") return false;
    const list = items();
    if (list.length === 0) return false;
    const start = list.findIndex((it) => it.value === value);
    if (start < 0) return false;
    let at = start;
    if (key === "home") at = 0;
    else if (key === "end") at = list.length - 1;
    else if (key === "down") at = start + 1;
    else at = start - 1;
    if (at >= 0 && at < list.length) focusItem(list[at].value);
    return true;
  };
  return (
    <Column
      label={props.label}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={items} key={(item: AccordionItem) => item.value}>
        {(item: AccordionItem) => (
          <Column style={props.itemStyle}>
            <ButtonBase
              ref={(handle: NodeHandle | null) => {
                refFor(item.value).current = handle;
              }}
              label={item.title}
              role="disclosure"
              accessExpanded={() => isOpen(item.value)}
              disabled={props.disabled}
              style={props.headerStyle}
              onClick={() => toggle(item.value)}
              onKeyDown={(event: EventPayload) => onHeaderKeyDown(event, item.value)}
            >
              <Text style={props.titleStyle}>{item.title}</Text>
              {props.renderIndicator ? (
                props.renderIndicator(() => isOpen(item.value))
              ) : (
                <Text style={props.indicatorStyle}>{() => (isOpen(item.value) ? "-" : "+")}</Text>
              )}
            </ButtonBase>
            <Show when={() => isOpen(item.value)}>
              <Column style={props.panelStyle}>
                {item.description ? (
                  <Text style={props.descriptionStyle}>{item.description}</Text>
                ) : null}
                {props.renderPanel ? (
                  props.renderPanel(item, () => isOpen(item.value))
                ) : item.content !== undefined && item.content !== "" ? (
                  <Text style={props.contentStyle}>{item.content}</Text>
                ) : null}
              </Column>
            </Show>
          </Column>
        )}
      </For>
    </Column>
  );
}
