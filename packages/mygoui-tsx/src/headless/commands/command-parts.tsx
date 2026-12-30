import { ButtonBase, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../../shared/reactive";
import {
  resolveCommandItemStyle,
  type CommandGroupView,
  type CommandItem,
  type CommandItemStyle,
} from "./model";

export interface CommandGroupsViewProps {
  groups: () => CommandGroupView[];
  activeIndex: () => number;
  onPick: (item: CommandItem) => void;
  onKeyDown?: (event: EventPayload) => boolean | void;
  role?: string;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  groupStyle?: StyleSpec | (() => StyleSpec);
  groupLabelStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: CommandItemStyle;
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  shortcutStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  emptyText?: Reactive<string>;
  key?: string | number;
}

function groupKey(group: CommandGroupView): string {
  return (group.recent ? "recent:" : "group:") + group.title;
}

/**
 * Shared headless grouped command list: role=listbox with option rows,
 * group headings, active selection highlight, disabled/danger item metadata
 * and optional shortcut/description hints. Keyboard handling stays in the
 * palette/menu owner so it can coordinate an input ref and open state.
 */
export function CommandGroupsView(props: CommandGroupsViewProps): unknown {
  const groups = () => props.groups();
  const isActive = (view: CommandGroupView["items"][number]) =>
    view.activeIndex >= 0 && view.activeIndex === props.activeIndex();
  const empty = () => {
    let count = 0;
    for (const group of groups()) count += group.items.length;
    return count === 0;
  };
  return (
    <Column
      role={props.role || "listbox"}
      label={props.label}
      style={props.style}
      key={props.key}
    >
      <Show when={() => !empty()}>
        <For each={groups} key={groupKey}>
          {(group: CommandGroupView) => (
            <Column style={{ w: "fill", minW: 0, gap: 2, shrink: 0 }}>
              <Text
                label={"command-group-" + group.title}
                style={props.groupStyle}
              >
                {group.title}
              </Text>
              <For each={() => group.items} key={(view) => view.key}>
                {(view) => (
                  <ButtonBase
                    label={view.item.label}
                    role="option"
                    checked={() => isActive(view)}
                    accessSelected={() => isActive(view)}
                    disabled={view.item.disabled}
                    style={resolveCommandItemStyle(props.itemStyle, view.item)}
                    onKeyDown={props.onKeyDown}
                    onClick={() => props.onPick(view.item)}
                  >
                    <Row
                      style={{
                        direction: "horizontal",
                        align: "center",
                        gap: 8,
                        w: "fill",
                        minW: 0,
                      }}
                    >
                      <Text style={props.labelStyle}>{view.item.label}</Text>
                      <Show when={() => Boolean(view.item.description)}>
                        <Text style={props.descriptionStyle}>
                          {view.item.description || ""}
                        </Text>
                      </Show>
                      <Show when={() => Boolean(view.item.shortcut)}>
                        <Text style={props.shortcutStyle}>
                          {view.item.shortcut || ""}
                        </Text>
                      </Show>
                    </Row>
                  </ButtonBase>
                )}
              </For>
            </Column>
          )}
        </For>
      </Show>
      <Show when={empty}>
        <Text style={props.emptyStyle}>
          {() => (props.emptyText === undefined ? "No commands" : strOf(props.emptyText))}
        </Text>
      </Show>
    </Column>
  );
}
