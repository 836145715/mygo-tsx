// Shared command model for CommandPalette, CommandMenu and CommandScope:
// command items, a small explicit scope registry, filtering/grouping and
// recent-command ordering. No theme/appearance dependency lives here.

import { signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive } from "../../shared/reactive";

export interface CommandItem {
  id?: string;
  value?: string;
  label: string;
  group?: string;
  description?: string;
  shortcut?: string;
  keywords?: string[];
  disabled?: boolean;
  danger?: boolean;
  recent?: boolean;
}

export type CommandItemStyle =
  | StyleSpec
  | (() => StyleSpec)
  | ((item: CommandItem) => StyleSpec | (() => StyleSpec));

export function resolveCommandItemStyle(
  style: CommandItemStyle | undefined,
  item: CommandItem
): StyleSpec | (() => StyleSpec) | undefined {
  if (style === undefined) return undefined;
  if (typeof style === "function") {
    if ((style as any).length >= 1) return (style as any)(item);
    return style as () => StyleSpec;
  }
  return style;
}

export interface CommandItemView {
  item: CommandItem;
  key: string;
  group: string;
  /** Position among enabled, selectable commands in the flattened view. */
  activeIndex: number;
}

export interface CommandGroupView {
  title: string;
  recent: boolean;
  items: CommandItemView[];
}

export interface CommandScopeEntry {
  id: string;
  parent?: string;
  label: string;
  commands: CommandItem[];
}

export interface CommandScopeRegistration {
  id: string;
  parent?: string;
  label: () => string;
  commands: () => CommandItem[];
}

export interface CommandScope {
  /** Bump signal so palettes/lists re-read registered scopes reactively. */
  version: ReturnType<typeof signal<number>>;
  register(entry: CommandScopeRegistration): () => void;
  entries(): CommandScopeEntry[];
  /** Human-readable nested path ("Workspace / Files"). */
  pathOf(id: string): string;
}

/**
 * Explicit command scope registry. Components register commands through
 * HeadlessCommandScope and pass the same registry to a palette/menu; nesting
 * comes from `parent` ids without relying on global state or Context.
 */
export function createCommandScope(): CommandScope {
  const registry = new Map<string, CommandScopeRegistration>();
  const version = signal(0);
  const labelOf = (id: string): string => {
    const entry = registry.get(id);
    if (!entry) return id;
    const s = entry.label();
    return s === "" ? id : s;
  };
  const pathOf = (id: string): string => {
    const parts: string[] = [];
    const seen = new Set<string>();
    let cur: string | undefined = id;
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      parts.unshift(labelOf(cur));
      cur = registry.get(cur)?.parent;
    }
    return parts.join(" / ");
  };
  const entries = (): CommandScopeEntry[] => {
    version.get();
    const out: CommandScopeEntry[] = [];
    registry.forEach((reg) => {
      const label = pathOf(reg.id);
      const raw = reg.commands();
      const commands = Array.isArray(raw) ? raw : [];
      out.push({
        id: reg.id,
        parent: reg.parent,
        label,
        commands: commands.map((item) => ({
          ...item,
          group: item.group !== undefined && item.group !== "" ? item.group : label,
        })),
      });
    });
    return out;
  };
  return {
    version,
    register(reg) {
      registry.set(reg.id, reg);
      version.update((n) => n + 1);
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        if (registry.get(reg.id) === reg) {
          registry.delete(reg.id);
          version.update((n) => n + 1);
        }
      };
    },
    entries,
    pathOf,
  };
}

export function asCommandItems(raw: unknown): CommandItem[] {
  return Array.isArray(raw) ? (raw as CommandItem[]) : [];
}

/** Stable identity used for active tracking and recent commands. */
export function commandKey(item: CommandItem): string {
  if (item.id !== undefined && item.id !== "") return item.id;
  if (item.value !== undefined && item.value !== "") return item.value;
  return item.label;
}

export function commandValue(item: CommandItem): string {
  if (item.value !== undefined) return item.value;
  return commandKey(item);
}

/** Merge direct commands and all registered scope commands in a stable order. */
export function collectCommands(
  direct: Reactive<CommandItem[]> | undefined,
  scope: CommandScope | undefined
): CommandItem[] {
  const out: CommandItem[] = [];
  if (direct !== undefined) {
    const raw = asCommandItems(readReactive<CommandItem[]>(direct, []));
    for (const item of raw) {
      out.push(item.group === undefined ? { ...item, group: "Commands" } : item);
    }
  }
  if (scope) {
    for (const entry of scope.entries()) {
      for (const item of entry.commands) out.push(item);
    }
  }
  return out;
}

export function commandMatches(item: CommandItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === "") return true;
  const hay = [
    item.label,
    item.description || "",
    item.group || "",
    item.shortcut || "",
    ...(item.keywords || []),
  ]
    .join(" ")
    .toLowerCase();
  // Multiple space-separated tokens must all match (e.g. "git push").
  return q.split(/\s+/).every((token) => hay.includes(token));
}

export interface CommandGroupingInput {
  items: CommandItem[];
  query: string;
  recentIds: string[];
}

/**
 * Build grouped command views. With an empty query, recent commands move into
 * a leading "Recent" group and are removed from their regular groups; with a
 * query, all matching commands are grouped by their declared group.
 */
export function groupCommands(input: CommandGroupingInput): CommandGroupView[] {
  const { items, query, recentIds } = input;
  const trimmed = query.trim();
  const byKey = new Map<string, CommandItem>();
  for (const item of items) {
    const key = commandKey(item);
    if (!byKey.has(key)) byKey.set(key, item);
  }
  const seen = new Set<string>();
  const groups: Array<{ title: string; recent: boolean; items: CommandItem[] }> = [];
  const pushGroup = (title: string, recent: boolean, list: CommandItem[]) => {
    if (list.length === 0) return;
    const existing = groups.find((g) => g.title === title && g.recent === recent);
    if (existing) {
      for (const item of list) existing.items.push(item);
      return;
    }
    groups.push({ title, recent, items: list });
  };

  if (trimmed === "") {
    const recentItems: CommandItem[] = [];
    const recentSet = new Set<string>();
    for (const id of recentIds) {
      if (seen.has(id) || recentSet.has(id)) continue;
      const found = byKey.get(id);
      if (!found) continue;
      recentSet.add(id);
      recentItems.push(found);
    }
    pushGroup("Recent", true, recentItems);
    for (const item of items) {
      const key = commandKey(item);
      if (seen.has(key) || recentSet.has(key)) continue;
      seen.add(key);
      pushGroup(item.group || "Commands", false, [item]);
    }
  } else {
    for (const item of items) {
      const key = commandKey(item);
      if (seen.has(key)) continue;
      if (!commandMatches(item, trimmed)) continue;
      seen.add(key);
      pushGroup(item.group || "Commands", false, [item]);
    }
  }

  let active = 0;
  return groups.map((group) => ({
    title: group.title,
    recent: group.recent,
    items: group.items.map((item) => {
      const view: CommandItemView = {
        item,
        key: commandKey(item),
        group: group.title,
        activeIndex: item.disabled ? -1 : active++,
      };
      return view;
    }),
  }));
}

/** Flatten grouped views into the enabled, selectable command order. */
export function selectableCommands(groups: CommandGroupView[]): CommandItem[] {
  const out: CommandItem[] = [];
  for (const group of groups) {
    for (const view of group.items) {
      if (!view.item.disabled) out.push(view.item);
    }
  }
  return out;
}
