import { Column, onCleanup } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { asCommandItems, type CommandItem, type CommandScope } from "./model";
import { readReactive } from "../../shared/reactive";

export interface HeadlessCommandScopeProps {
  scope: CommandScope;
  id: string;
  parent?: string;
  label?: Reactive<string>;
  commands: Reactive<CommandItem[]>;
  disabled?: Reactive<boolean>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}

/**
 * Registers a nested group of commands into an explicit CommandScope while
 * mounted (unregistering on unmount). Scopes can nest through `parent`; the
 * palette/menu flattens them and uses the nested path as the group label.
 */
export function HeadlessCommandScope(props: HeadlessCommandScopeProps): unknown {
  const unregister = props.scope.register({
    id: props.id,
    parent: props.parent,
    label: () => {
      if (props.label === undefined) return props.id;
      const raw = props.label;
      if (typeof raw === "function") return String(raw() ?? "");
      if (raw && typeof raw === "object" && typeof (raw as any).get === "function") {
        return String((raw as any).get() ?? "");
      }
      return String(raw ?? "");
    },
    commands: () => asCommandItems(readReactive<CommandItem[]>(props.commands, [])),
  });
  onCleanup(() => unregister());
  return (
    <Column
      style={props.style}
      hidden={props.hidden}
      disabled={props.disabled}
      key={props.key}
    >
      {props.children}
    </Column>
  );
}
