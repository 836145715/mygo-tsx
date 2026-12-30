import { ButtonBase, Column, DialogBase, Input, Text, createRef, effect, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useStringControl } from "../hooks";
import { mergeStyle } from "../../shared/style";
import { strOf } from "../../shared/reactive";
import { consumeKey, isNavKey, nextNavIndex } from "./keyboard";
import { CommandGroupsView } from "./command-parts";
import {
  collectCommands,
  commandKey,
  commandValue,
  groupCommands,
  selectableCommands,
  type CommandItem,
  type CommandItemStyle,
  type CommandScope,
} from "./model";

export interface HeadlessCommandPaletteProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  commands?: Reactive<CommandItem[]>;
  scope?: CommandScope;
  label?: Reactive<string>;
  title?: Reactive<string>;
  description?: Reactive<string>;
  inputLabel?: Reactive<string>;
  placeholder?: Reactive<string>;
  query?: Reactive<string>;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  recentIds?: Reactive<string[]>;
  onRecentChange?: (ids: string[]) => void;
  maxRecent?: number;
  onSelect?: (value: string, item: CommandItem) => void;
  emptyText?: Reactive<string>;
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
  role?: string;
  style?: StyleSpec | (() => StyleSpec);
  backdropStyle?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  groupStyle?: StyleSpec | (() => StyleSpec);
  groupLabelStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: CommandItemStyle;
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  shortcutStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionTextStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}

function readRecent(value: Reactive<string[]> | undefined): string[] {
  if (value === undefined) return [];
  const raw = typeof value === "function" ? (value as () => string[])() : (value as any).get ? (value as any).get() : value;
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}

/**
 * Modal-ish searchable command palette. DialogBase supplies the backdrop,
 * outside-press dismissal and focus containment; the search Input receives
 * focus through a G25 ref and consumes Arrow/Home/End/Enter/Escape keys so
 * navigation never fights the native editor.
 */
export function HeadlessCommandPalette(props: HeadlessCommandPaletteProps = {}): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const initialQuery = props.defaultQuery ?? "";
  const queryCtrl = useStringControl({
    value: props.query,
    defaultValue: initialQuery,
    onChange: props.onQueryChange,
  });
  const recentSignal = signal<string[]>(readRecent(props.recentIds));
  const activeIndex = signal(0);
  const maxRecent = props.maxRecent ?? 4;
  const inputRef = createRef<NodeHandle>();
  let wasOpen = false;

  const items = (): CommandItem[] => collectCommands(props.commands, props.scope);
  const groups = () =>
    groupCommands({
      items: items(),
      query: queryCtrl.read(),
      recentIds: recentSignal.get(),
    });
  const selectable = () => selectableCommands(groups());
  const active = () => {
    const list = selectable();
    if (list.length === 0) return -1;
    const cur = activeIndex.get();
    return cur < 0 ? 0 : cur >= list.length ? list.length - 1 : cur;
  };
  const focusInput = () => {
    const handle = inputRef.current;
    if (handle) handle.focus({ preventScroll: true, focusVisible: true });
  };
  effect(() => {
    const open = ctrl.read();
    if (open && !wasOpen) {
      wasOpen = true;
      activeIndex.set(0);
      if (props.query === undefined) queryCtrl.sync(initialQuery);
      focusInput();
    } else if (!open) {
      wasOpen = false;
    }
  });
  const pick = (item: CommandItem) => {
    if (item.disabled) return;
    const value = commandValue(item);
    if (props.onSelect) props.onSelect(value, item);
    if (props.recentIds === undefined || props.onRecentChange !== undefined) {
      const key = commandKey(item);
      const next = [key, ...recentSignal.get().filter((id) => id !== key)].slice(0, maxRecent);
      recentSignal.set(next);
      if (props.onRecentChange) props.onRecentChange(next);
    }
    ctrl.sync(false);
  };
  const onKeyDown = (event: EventPayload): boolean | void => {
    const key = String(event.key || "");
    if (key === "escape") {
      consumeKey(event);
      if (ctrl.read()) ctrl.sync(false);
      return true;
    }
    if (isNavKey(key)) {
      const list = selectable();
      if (list.length > 0) activeIndex.set(nextNavIndex(key, active(), list.length));
      return consumeKey(event);
    }
    if (key === "enter") {
      const list = selectable();
      const cur = active();
      if (cur >= 0 && list[cur]) {
        consumeKey(event);
        pick(list[cur]);
        return true;
      }
    }
    return false;
  };
  const panelStyle = mergeStyle(
    (): StyleSpec => ({
      p: 10,
      gap: 8,
      minW: 280,
      maxW: 460,
      radius: 14,
    }),
    props.style
  );
  const palette = (
    <DialogBase
      open={ctrl.read}
      role={props.role || "dialog"}
      label={() => {
        if (props.label !== undefined) return strOf(props.label);
        if (props.title !== undefined) return strOf(props.title);
        return "Command palette";
      }}
      style={panelStyle}
      backdropStyle={props.backdropStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      onChange={(e: EventPayload) => ctrl.sync(Boolean(e.value))}
    >
      {props.title !== undefined ? (
        <Text style={props.titleStyle}>{() => strOf(props.title)}</Text>
      ) : null}
      {props.description !== undefined ? (
        <Text style={props.descriptionTextStyle}>{() => strOf(props.description)}</Text>
      ) : null}
      <Input
        ref={(handle: NodeHandle | null) => {
          inputRef.current = handle;
          if (handle && ctrl.read()) handle.focus({ preventScroll: true });
        }}
        label={props.inputLabel !== undefined ? props.inputLabel : "Search commands"}
        placeholder={props.placeholder !== undefined ? props.placeholder : "Type a command..."}
        value={queryCtrl.read}
        style={props.inputStyle}
        onChange={(e: EventPayload) => {
          queryCtrl.sync(e.value === undefined ? "" : String(e.value));
          activeIndex.set(0);
        }}
        onKeyDown={onKeyDown}
      />
      <CommandGroupsView
        groups={groups}
        activeIndex={active}
        onPick={pick}
        onKeyDown={onKeyDown}
        role="listbox"
        label={props.label !== undefined ? props.label : "Commands"}
        style={props.listStyle}
        groupStyle={props.groupStyle}
        groupLabelStyle={props.groupLabelStyle}
        itemStyle={props.itemStyle}
        labelStyle={props.labelStyle}
        descriptionStyle={props.descriptionStyle}
        shortcutStyle={props.shortcutStyle}
        emptyStyle={props.emptyStyle}
        emptyText={props.emptyText}
      />
      {props.children}
    </DialogBase>
  );
  if (props.triggerLabel === undefined) return palette;
  return (
    <Column style={{ w: "fill", minW: 0, gap: 8, align: "start" }}>
      <ButtonBase
        label={props.triggerLabel}
        role="button"
        disabled={props.disabled}
        style={props.triggerStyle}
        onClick={() => ctrl.sync(true)}
      >
        <Text style={{ noWrap: true }}>{() => strOf(props.triggerLabel)}</Text>
      </ButtonBase>
      {palette}
    </Column>
  );
}
