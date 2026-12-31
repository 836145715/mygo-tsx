import { Box, ButtonBase, Column, For, Input, Overlay, Row, Show, Text, createRef, effect, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useStringControl } from "../headless/hooks";
import {
  collectCommands,
  commandKey,
  commandValue,
  groupCommands,
  selectableCommands,
  type CommandItem,
} from "../headless/commands/model";
import type { HeadlessCommandPaletteProps } from "../headless/commands/command-palette";
import { consumeKey, isNavKey, nextNavIndex } from "../headless/commands/keyboard";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { UIArcButton } from "./button";
import { UIArcIcon } from "./icons";
import { arcModalMotion, arcOverlaySurface, arcScrimColor } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcCommandPaletteProps
  extends Omit<HeadlessCommandPaletteProps, "triggerStyle"> {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}

function readRecent(value: Reactive<string[]> | undefined): string[] {
  if (value === undefined) return [];
  const raw = typeof value === "function" ? (value as () => string[])() : (value as any).get ? (value as any).get() : value;
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}

/** UIArc command palette: reference r20 modal palette built on the Overlay modal layer. */
export function UIArcCommandPalette(props: UIArcCommandPaletteProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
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
  const triggerRef = createRef<NodeHandle>();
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
    Promise.resolve().then(() => inputRef.current?.focus({ preventScroll: true, focusVisible: true }));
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
    const key = String(event.key || "").toLowerCase();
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
    (): StyleSpec =>
      arcOverlaySurface(t(), {
        p: 0,
        gap: 0,
        minW: 320,
        maxW: 480,
        maxH: "fill",
        radius: 20,
        overflow: "clip",
      }),
    props.style
  );
  const backdropStyle = mergeStyle(
    (): StyleSpec => ({
      align: "center",
      justify: "start",
      pt: 64,
      px: 16,
      bg: arcScrimColor(t()),
    }),
    props.backdropStyle
  );
  const inputStyle = mergeStyle(
    (): StyleSpec => ({
      grow: 1,
      minW: 0,
      p: 0,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      placeholderColor: t().textMuted,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.bodyWeight,
      cursor: "text",
    }),
    props.inputStyle
  );
  const groupStyle = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    minH: 30,
    pt: 8,
    pb: 4,
    px: 10,
    bg: t().surfaceRaised,
  });
  const itemStyle = (item: CommandItem, selected: boolean): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    w: "fill",
    minW: 0,
    minH: 38,
    px: 10,
    py: 0,
    gap: 10,
    radius: 8,
    borderWidth: 0,
    bg: selected ? t().surfaceMuted : "#00000000",
    fg: item.danger ? t().danger : t().foreground,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.bodyWeight,
    cursor: "default",
    hover: { bg: t().surfaceMuted },
    focused: { bg: t().surfaceMuted },
    checked: { bg: t().surfaceMuted },
    disabled: { opacity: 0.45, cursor: "default" },
    animate: reduce()
      ? { duration: -1, colors: true }
      : { spring: { ...MotionTokens.spring.snappy }, colors: true },
  });
  const labelStyle = (): StyleSpec => ({
    fg: t().foreground,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.bodyWeight,
    noWrap: true,
  });
  const descriptionStyle = (): StyleSpec => ({
    fg: t().textSecondary,
    fontSize: TypeScale.xs,
    noWrap: true,
    grow: 1,
    minW: 0,
  });
  const kbdStyle = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    justify: "center",
    minW: 20,
    h: 20,
    minH: 20,
    px: 5,
    py: 0,
    radius: 5,
    borderWidth: 1,
    borderColor: t().border,
    bg: t().surface,
    fg: t().textMuted,
    shrink: 0,
  });
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({ minH: 36, px: 12, radius: 18 }),
    props.triggerStyle
  );
  const titleLabel = (): string => {
    if (props.label !== undefined) return strOf(props.label);
    if (props.title !== undefined) return strOf(props.title);
    return "Command palette";
  };
  const queryText = () => queryCtrl.read();
  const list = () => groups();

  const body = (
    <Column style={{ w: "fill", minW: 0, gap: 0 }}>
      <Row
        style={() => ({
          direction: "horizontal",
          align: "center",
          w: "fill",
          minH: 54,
          pt: 8,
          pb: 8,
          pl: 14,
          pr: 14,
          gap: 10,
          borderBottomWidth: 1,
          borderColor: t().borderSubtle,
          bg: t().surfaceRaised,
          shrink: 0,
        })}
      >
        <UIArcIcon
          name="Search"
          size={18}
          tone="muted"
          accessHidden
          style={() => ({ fg: queryText() !== "" ? t().foreground : t().textMuted })}
        />
        <Input
          ref={(handle: NodeHandle | null) => {
            inputRef.current = handle;
            if (handle && ctrl.read()) handle.focus({ preventScroll: true });
          }}
          label={props.inputLabel !== undefined ? props.inputLabel : "Search commands"}
          placeholder={props.placeholder !== undefined ? props.placeholder : "Type a command..."}
          value={queryCtrl.read}
          style={inputStyle}
          onChange={(e: EventPayload) => {
            queryCtrl.sync(e.value === undefined ? "" : String(e.value));
            activeIndex.set(0);
          }}
          onKeyDown={onKeyDown}
        />
        <Show when={() => queryText() !== ""}>
          <ButtonBase
            label="Clear search"
            style={(): StyleSpec => ({
              direction: "horizontal",
              align: "center",
              justify: "center",
              w: 24,
              h: 24,
              minW: 24,
              minH: 24,
              p: 0,
              radius: 7,
              borderWidth: 0,
              bg: "#00000000",
              fg: t().textMuted,
              cursor: "pointer",
              hover: { bg: t().surfaceMuted, fg: t().foreground },
            })}
            onClick={() => {
              queryCtrl.sync("");
              activeIndex.set(0);
              inputRef.current?.focus({ preventScroll: true });
            }}
          >
            <UIArcIcon name="X" size={14} tone="muted" accessHidden />
          </ButtonBase>
        </Show>
        <ButtonBase
          label="Close"
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            justify: "center",
            minW: 28,
            h: 24,
            minH: 24,
            px: 7,
            py: 0,
            radius: 7,
            borderWidth: 1,
            borderColor: t().borderSubtle,
            bg: "#00000000",
            fg: t().textMuted,
            fontSize: TypeScale.xs,
            fontWeight: TypeScale.labelWeight,
            cursor: "pointer",
            hover: { bg: t().surfaceMuted, fg: t().foreground },
          })}
          onClick={() => ctrl.sync(false)}
        >
          <Text style={{ fontSize: TypeScale.xs, fontWeight: TypeScale.labelWeight, noWrap: true }}>ESC</Text>
        </ButtonBase>
      </Row>
      <Show when={() => list().length > 0}>
        <Column role="listbox" label={props.label !== undefined ? props.label : "Commands"} style={{ w: "fill", minW: 0, pt: 0, pb: 6, pl: 8, pr: 8, gap: 2 }}>
          <For each={groups} key={(g) => (g.recent ? "recent:" : "group:") + g.title}>
            {(group) => (
              <Column style={{ w: "fill", minW: 0, gap: 2, shrink: 0 }}>
                <Row style={groupStyle}>
                  <Text role="heading" style={(): StyleSpec => ({ fg: t().textMuted, fontSize: TypeScale.xs, fontWeight: TypeScale.labelWeight, noWrap: true })}>
                    {group.title}
                  </Text>
                </Row>
                <For each={() => group.items} key={(view) => view.key}>
                  {(view) => {
                    const item = view.item;
                    const selected = () => active() === view.activeIndex;
                    return (
                      <ButtonBase
                        label={item.label}
                        role="option"
                        checked={selected}
                        accessSelected={selected}
                        disabled={item.disabled}
                        style={() => itemStyle(item, selected())}
                        onKeyDown={onKeyDown}
                        onClick={() => pick(item)}
                      >
                        <UIArcIcon
                          name="Command"
                          size={15}
                          tone="muted"
                          accessHidden
                          style={() => ({ fg: selected() ? t().foreground : t().textMuted })}
                        />
                        <Row style={{ direction: "horizontal", align: "center", gap: 8, grow: 1, minW: 0 }}>
                          <Text style={labelStyle}>{item.label}</Text>
                          <Show when={() => Boolean(item.description)}>
                            <Text style={descriptionStyle}>{item.description || ""}</Text>
                          </Show>
                        </Row>
                        <Show when={() => Boolean(item.shortcut)}>
                          <Row style={kbdStyle}>
                            <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11, fontWeight: TypeScale.labelWeight, noWrap: true })}>
                              {item.shortcut || ""}
                            </Text>
                          </Row>
                        </Show>
                      </ButtonBase>
                    );
                  }}
                </For>
              </Column>
            )}
          </For>
        </Column>
      </Show>
      <Show when={() => list().length === 0}>
        <Column role="status" style={{ w: "fill", minW: 0, pt: 28, pb: 28, pl: 16, pr: 16, align: "center", justify: "center", gap: 6 }}>
          <UIArcIcon name="Search" size={20} tone="muted" accessHidden />
          <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight, noWrap: true })}>
            {() => (props.emptyText === undefined ? "No commands" : strOf(props.emptyText))}
          </Text>
          <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: TypeScale.xs, noWrap: true })}>
            Try a different search or clear the query.
          </Text>
        </Column>
      </Show>
      {props.children}
    </Column>
  );

  const trigger =
    props.triggerLabel !== undefined ? (
      <UIArcButton
        label={props.triggerLabel}
        text={() => strOf(props.triggerLabel)}
        variant="secondary"
        size="small"
        style={triggerStyle}
        onClick={() => ctrl.sync(true)}
      />
    ) : undefined;

  return (
    <Column style={{ w: "fit", minW: 0, gap: 0, align: "start" }} hidden={props.hidden} key={props.key}>
      {trigger !== undefined ? (
        <Box
          ref={(handle: NodeHandle | null) => {
            triggerRef.current = handle;
          }}
          style={{ w: "fit", h: "fit", shrink: 0 }}
        >
          {trigger}
        </Box>
      ) : null}
      <Overlay
        open={ctrl.read}
        onChange={(e: EventPayload) => ctrl.sync(Boolean(e.value))}
        triggerMode="manual"
        anchor={trigger !== undefined ? triggerRef : undefined}
        modal
        role={props.role || "dialog"}
        label={titleLabel}
        disabled={props.disabled}
        backdropStyle={backdropStyle}
        motion={arcModalMotion(reduce(), { scale: 0.97, y: 6, exitScale: 0.98, exitY: 4 })}
        style={panelStyle}
      >
        {body}
      </Overlay>
    </Column>
  );
}
