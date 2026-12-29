import { ButtonBase, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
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
 * Expand/collapse related sections. The root is a named group; each trigger
 * is a button reporting aria-expanded and sharing a vertical FocusGroup
 * (arrows move focus, Enter/Space toggles). One or several panels may stay
 * open depending on `multiple`.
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
  const toggle = (key: string) => {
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
  return (
    <Column
      role="group"
      label={props.label}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={items} key={(item: AccordionItem) => item.value}>
        {(item: AccordionItem) => (
          <Column style={{ w: "fill", gap: 0 }}>
            <ButtonBase
              label={item.title}
              role="button"
              accessExpanded={() => isOpen(item.value)}
              disabled={props.disabled}
              style={props.headerStyle}
              onClick={() => toggle(item.value)}
            >
              <Row style={{ w: "fill", direction: "horizontal", align: "center", gap: 8 }}>
                <Text style={props.titleStyle}>{item.title}</Text>
                {props.renderIndicator ? props.renderIndicator(() => isOpen(item.value)) : <Text style={props.indicatorStyle}>{() => (isOpen(item.value) ? "-" : "+")}</Text>}
              </Row>
            </ButtonBase>
            <Show when={() => isOpen(item.value)}>
              <Column role="region" label={item.title} style={props.panelStyle}>
                {item.description ? (
                  <Text style={props.descriptionStyle}>{item.description}</Text>
                ) : null}
                {props.renderPanel ? (
                  props.renderPanel(item, () => isOpen(item.value))
                ) : (
                  <Text style={props.contentStyle}>{item.content || ""}</Text>
                )}
              </Column>
            </Show>
          </Column>
        )}
      </For>
    </Column>
  );
}
