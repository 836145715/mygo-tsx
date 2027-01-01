import { Box, ButtonBase, Column, For, Overlay, Row, Show, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, OverlayMotionSpec, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useValueControl } from "../headless/hooks";
import type {
  HeadlessMultiSelectProps,
  MultiSelectOptionRenderState,
  MultiSelectTriggerState,
} from "../headless/pickers/index";
import { consumeKey } from "../headless/commands/keyboard";
import { useFieldContext } from "../shared/field-context";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { ArcCheckGlyph, ArcChevron } from "./overlay-parts";
import {
  arcChipFace,
  arcMultiTriggerFace,
  arcOptionFace,
  arcPickerMotion,
  arcPickerPanelFace,
  arcShellIconFace,
} from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcMultiSelectProps extends HeadlessMultiSelectProps {
  placement?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  /** Optional display/type-ahead formatter for stored values (reference SelectOptions.Name). */
  name?: (value: string) => string;
}

function asOptions(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}

function asValues(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}

function pickerMotion(reduce: boolean): OverlayMotionSpec {
  if (reduce) return arcPickerMotion(true);
  // Reference pickers mount through headless PopupMotion: 160ms EaseOut,
  // exit 110ms, entering from opacity 0 / y -5 / scale .98 and leaving to
  // opacity 0 / y -3 / scale .99 (flip aware).
  return {
    duration: 160,
    easing: "easeOut",
    exitDuration: 110,
    exitEasing: "easeOut",
    scale: 0.98,
    y: -5,
    opacity: 0,
    exitScale: 0.99,
    exitY: -3,
    exitOpacity: 0,
    flip: true,
  };
}

/** UIArc multi-select: chip popup-button trigger, clear action and measured Overlay listbox. */
export function UIArcMultiSelect(props: UIArcMultiSelectProps): unknown {
  const { t, reduce } = uiarcTheme();
  const field = useFieldContext();
  const valueCtrl = useValueControl<string[]>({
    value: props.value,
    defaultValue: props.defaultValue ? props.defaultValue.slice() : [],
    onChange: props.onChange,
    normalize: asValues,
  });
  const openCtrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const triggerRef = createRef<NodeHandle>();
  const listRef = createRef<NodeHandle>();
  const optionRefs = new Map<number, NodeHandle>();
  let activeIndex = -1;
  let suppressNextClick = false;

  const options = (): string[] => asOptions(readReactive<string[]>(props.options, []));
  const displayName = (value: string): string => (props.name ? props.name(value) : value);
  const values = () => valueCtrl.read();
  const placeholder = () => strOf(props.placeholder || "Select options");
  const label = () => strOf(props.label);
  const isOpen = () => openCtrl.read();
  const summary = () =>
    values().length > 0 ? values().map(displayName).join(", ") : placeholder();
  const fieldError = field.error;
  const errorText = (): string => {
    if (props.error !== undefined) return strOf(props.error);
    return fieldError ? fieldError() : "";
  };
  const hasError = props.error !== undefined || fieldError !== undefined;
  const invalid = (): boolean => {
    if (props.invalid !== undefined) return boolOf(props.invalid);
    if (props.error !== undefined && strOf(props.error) !== "") return true;
    return field.invalid();
  };
  // Reference SelectBaseMultiple.toggle keeps chosen values in option order,
  // with any values not among the options after them.
  const toggleValue = (opt: string) => {
    const cur = values();
    const on = !cur.includes(opt);
    const inSet = new Set(cur);
    if (on) inSet.add(opt);
    else inSet.delete(opt);
    const next: string[] = [];
    for (const item of options()) {
      if (inSet.has(item)) {
        next.push(item);
        inSet.delete(item);
      }
    }
    for (const item of cur) {
      if (inSet.has(item)) {
        next.push(item);
        inSet.delete(item);
      }
    }
    valueCtrl.sync(next);
  };
  const removeValue = (opt: string) => {
    valueCtrl.sync(values().filter((v) => v !== opt));
  };
  const clearAll = () => valueCtrl.sync([]);

  const firstChosenIndex = (): number => {
    const list = options();
    const chosen = values();
    for (let i = 0; i < list.length; i++) {
      if (chosen.includes(list[i])) return i;
    }
    return -1;
  };
  const focusOption = (index: number, focusVisible = true) => {
    const list = options();
    if (list.length === 0) {
      Promise.resolve().then(() =>
        listRef.current?.focus({ preventScroll: true, focusVisible })
      );
      return;
    }
    const idx = ((index % list.length) + list.length) % list.length;
    activeIndex = idx;
    Promise.resolve().then(() => {
      const handle = optionRefs.get(idx);
      if (handle) handle.focus({ preventScroll: true, focusVisible });
      else listRef.current?.focus({ preventScroll: true, focusVisible });
    });
  };
  const openPanel = (pointer: boolean, direction?: "up" | "down") => {
    const list = options();
    let idx = firstChosenIndex();
    if (idx < 0 && !pointer) {
      idx = direction === "up" ? list.length - 1 : 0;
    }
    openCtrl.sync(true);
    if (idx >= 0 && list.length > 0) {
      focusOption(idx, !pointer);
    } else {
      activeIndex = -1;
      Promise.resolve().then(() =>
        listRef.current?.focus({ preventScroll: true, focusVisible: !pointer })
      );
    }
  };
  const closePanel = (focusTrigger: boolean) => {
    openCtrl.sync(false);
    activeIndex = -1;
    if (focusTrigger) triggerRef.current?.focus({ preventScroll: true });
  };
  const moveFocus = (key: string) => {
    const list = options();
    if (list.length === 0) return;
    let idx = activeIndex;
    if (key === "home") idx = 0;
    else if (key === "end") idx = list.length - 1;
    else if (key === "down") idx = activeIndex < 0 ? 0 : activeIndex + 1;
    else idx = activeIndex < 0 ? list.length - 1 : activeIndex - 1;
    focusOption(idx);
  };
  const typeahead = (key: string): boolean => {
    const list = options();
    const start = activeIndex >= 0 ? activeIndex + 1 : 0;
    for (let i = 0; i < list.length; i++) {
      const idx = (start + i) % list.length;
      if (displayName(list[idx]).toLowerCase().startsWith(key) || list[idx].toLowerCase().startsWith(key)) {
        focusOption(idx);
        return true;
      }
    }
    return false;
  };
  const onTriggerKeyDown = (event: EventPayload): boolean | void => {
    if (boolOf(props.disabled)) return false;
    const key = String(event.key || "").toLowerCase();
    if (key === "escape" && isOpen()) {
      consumeKey(event);
      closePanel(true);
      return true;
    }
    if (!isOpen()) {
      if (key === "down" || key === "up" || key === " " || key === "enter") {
        consumeKey(event);
        openPanel(false, key === "up" ? "up" : "down");
        return true;
      }
      return false;
    }
    if (key === "down" || key === "up" || key === "home" || key === "end") {
      consumeKey(event);
      moveFocus(key);
      return true;
    }
    if (key.length === 1 && key !== " ") {
      if (typeahead(key)) {
        consumeKey(event);
        return true;
      }
    }
    return false;
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => ({ w: "fit", minW: 0, gap: 0, align: "start" }),
    props.style
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const base = arcMultiTriggerFace(tk, isOpen(), reduce());
      if (!invalid()) return base;
      return {
        ...base,
        borderColor: tk.danger,
        invalid: { borderColor: tk.danger },
        focused: { borderColor: tk.danger },
      };
    },
    props.triggerStyle
  );
  const panelHeight = (): number => {
    const count = options().length;
    if (count <= 0) return 14;
    return Math.min(300, 12 + 38 * count);
  };
  const ghostStyle = mergeStyle(
    (): StyleSpec =>
      arcPickerPanelFace(t(), {
        w: "fill",
        minW: 0,
        h: panelHeight(),
        overflow: "clip",
      }),
    undefined
  );
  const panelStyle = mergeStyle(
    (): StyleSpec =>
      arcPickerPanelFace(t(), {
        w: "fill",
        minW: 0,
        mt: -panelHeight(),
        shadow: [],
        // Reference child content is gone as the panel surface animates out.
        exit: { opacity: 0 },
        animate: {
          duration: 1,
          easing: "linear",
          exitDuration: 1,
        },
      }),
    props.listStyle
  );
  const optionStyle = mergeStyle(
    (): StyleSpec =>
      arcOptionFace(t(), {
        checked: {},
        focusRing: false,
      }),
    props.optionStyle
  );
  const chipMotionStyle = (): StyleSpec => ({
    enter: { opacity: 0, scale: 0.88 },
    exit: { opacity: 0, scale: 0.88 },
    animate: reduce()
      ? { duration: -1, pose: true, opacity: true, position: true, colors: true }
      : {
          spring: { ...MotionTokens.spring.snappy },
          pose: true,
          opacity: true,
          position: true,
          colors: true,
          exitDuration: MotionTokens.duration.instant,
        },
  });
  const chipStyle = mergeStyle((): StyleSpec => arcChipFace(t(), isOpen(), chipMotionStyle()), undefined);
  const moreChipStyle = mergeStyle(
    (): StyleSpec =>
      arcChipFace(t(), isOpen(), {
        ...chipMotionStyle(),
        px: 8,
        pl: 8,
        pr: 8,
        justify: "center",
        fg: t().textSecondary,
        fontFeatures: "tnum",
      }),
    undefined
  );
  const removeStyle = mergeStyle(
    () => arcShellIconFace(t(), reduce(), 16, { radius: 9999, pressed: { scale: reduce() ? 1 : 0.92 } }),
    undefined
  );
  const clearStyle = mergeStyle(() => arcShellIconFace(t(), reduce(), 22), undefined);
  const state: MultiSelectTriggerState = {
    values,
    summary,
    open: isOpen,
    placeholder,
  };
  const visibleChips = () => {
    const list = values();
    return list.length > 2 ? list.slice(0, 2) : list;
  };
  const triggerAria: Record<string, unknown> = { invalid };
  if (hasError) triggerAria.error = errorText;
  const trigger = (
    <ButtonBase
      ref={(handle: NodeHandle | null) => {
        triggerRef.current = handle;
      }}
      label={() => label() || summary()}
      valueText={summary}
      role="popupbutton"
      accessExpanded={isOpen}
      disabled={props.disabled}
      style={triggerStyle}
      {...triggerAria}
      onKeyDown={onTriggerKeyDown}
      onPointer={(event: EventPayload) => {
        if (boolOf(props.disabled)) return;
        if (String(event.kind || "") !== "press") return;
        if (event.button !== undefined && Number(event.button) !== 0) return;
        suppressNextClick = true;
        if (!isOpen()) openPanel(true);
        else {
          openCtrl.sync(false);
          activeIndex = -1;
        }
      }}
      onClick={() => {
        if (boolOf(props.disabled)) return;
        if (suppressNextClick) {
          suppressNextClick = false;
          return;
        }
        if (!isOpen()) openPanel(false);
        else closePanel(true);
      }}
    >
      {props.renderTrigger ? (
        props.renderTrigger(state)
      ) : (
        <Row style={{ direction: "horizontal", align: "center", gap: 5, grow: 1, minW: 0 }}>
          <Show when={() => values().length === 0}>
            <Text
              style={() => ({
                fg: t().textMuted,
                fontSize: TypeScale.sm,
                noWrap: true,
                grow: 1,
                minW: 0,
              })}
            >
              {() => placeholder()}
            </Text>
          </Show>
          <For each={visibleChips} key={(v: string) => v}>
            {(value: string) => (
              <Row style={chipStyle}>
                <Text style={{ noWrap: true, maxW: 110, fontSize: TypeScale.xs }}>{displayName(value)}</Text>
                <ButtonBase
                  label={"Remove " + displayName(value)}
                  keepFocus
                  style={removeStyle}
                  onClick={() => removeValue(value)}
                >
                  <UIArcIcon name="X" size={11} tone="muted" accessHidden />
                </ButtonBase>
              </Row>
            )}
          </For>
          <Show when={() => values().length > 2}>
            <Row style={moreChipStyle}>
              <Text style={{ fontSize: TypeScale.xs, fontFeatures: "tnum", noWrap: true }}>
                {() => "+" + String(values().length - 2)}
              </Text>
            </Row>
          </Show>
        </Row>
      )}
      <Row style={{ direction: "horizontal", align: "center", gap: 4, shrink: 0 }}>
        <Show when={() => values().length > 0}>
          <ButtonBase label="Clear selection" keepFocus style={clearStyle} onClick={clearAll}>
            <UIArcIcon name="X" size={13} tone="muted" accessHidden />
          </ButtonBase>
        </Show>
        <ArcChevron open={isOpen} reduce={reduce()} />
      </Row>
    </ButtonBase>
  );
  return (
    <Column style={rootStyle} hidden={props.hidden} key={props.key}>
      {trigger}
      <Overlay
        open={isOpen}
        onChange={(e: EventPayload) => {
          const next = Boolean(e.value);
          openCtrl.sync(next);
          if (!next) activeIndex = -1;
        }}
        triggerMode="manual"
        anchor={triggerRef}
        placement={props.placement || "bottom"}
        align={props.align || "start"}
        offset={props.offset === undefined ? 6 : props.offset}
        matchWidth
        role="none"
        disabled={props.disabled}
        motion={pickerMotion(reduce())}
        style={{ p: 0, borderWidth: 0, bg: "#00000000", shadow: [] }}
      >
        <Box style={ghostStyle} />
        <Column
          ref={(handle: NodeHandle | null) => {
            listRef.current = handle;
          }}
          role="listbox"
          focusable
          style={panelStyle}
        >
          <For each={options} key={(opt: string) => opt}>
            {(opt: string, index: number) => {
              const selected = () => values().includes(opt);
              const renderState: MultiSelectOptionRenderState = { selected };
              return (
                <ButtonBase
                  ref={(handle: NodeHandle | null) => {
                    if (handle) optionRefs.set(index, handle);
                    else optionRefs.delete(index);
                  }}
                  label={displayName(opt)}
                  role="option"
                  checked={selected}
                  accessSelected={selected}
                  style={optionStyle}
                  onFocusChange={(e: EventPayload) => {
                    if (e.value) activeIndex = index;
                    else if (activeIndex === index) activeIndex = -1;
                  }}
                  onKeyDown={(e: EventPayload) => {
                    const key = String(e.key || "").toLowerCase();
                    if (key === "escape") {
                      consumeKey(e);
                      closePanel(true);
                      return true;
                    }
                    if (key === "down" || key === "up" || key === "home" || key === "end") {
                      consumeKey(e);
                      moveFocus(key);
                      return true;
                    }
                    if (key.length === 1 && key !== " ") {
                      if (typeahead(key)) {
                        consumeKey(e);
                        return true;
                      }
                    }
                    return false;
                  }}
                  onClick={() => toggleValue(opt)}
                >
                  {props.renderOption ? (
                    props.renderOption(opt, renderState)
                  ) : (
                    <>
                      <Text style={{ noWrap: true, grow: 1, minW: 0, fontSize: TypeScale.sm }}>{displayName(opt)}</Text>
                      <Row style={{ direction: "horizontal", align: "center", gap: 8, shrink: 0 }}>
                        <Show when={selected}>
                          <ArcCheckGlyph reduce={reduce()} />
                        </Show>
                      </Row>
                    </>
                  )}
                </ButtonBase>
              );
            }}
          </For>
        </Column>
      </Overlay>
    </Column>
  );
}
