import { ButtonBase, Column, For, Overlay, Row, Show, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, OverlayMotionSpec, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useStringControl } from "../headless/hooks";
import type { HeadlessSelectProps, SelectTriggerState } from "../headless/pickers/index";
import { consumeKey } from "../headless/commands/keyboard";
import { useFieldContext } from "../shared/field-context";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { ArcCheckGlyph, ArcChevron } from "./overlay-parts";
import { arcOptionFace, arcPickerMotion, arcPickerPanelFace, arcSelectTriggerFace } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcSelectProps extends HeadlessSelectProps {
  placement?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  /** Optional display/type-ahead formatter for stored values (reference SelectOptions.Name). */
  name?: (value: string) => string;
}

function asOptions(raw: unknown): string[] {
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

/** UIArc select: reference popup-button trigger + measured Overlay listbox. */
export function UIArcSelect(props: UIArcSelectProps): unknown {
  const { t, reduce } = uiarcTheme();
  const field = useFieldContext();
  const valueCtrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  const openCtrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const triggerRef = createRef<NodeHandle>();
  const listRef = createRef<NodeHandle>();
  const optionRefs = new Map<number, NodeHandle>();
  const activeIndex = signal(-1);
  let suppressNextClick = false;

  const options = (): string[] => asOptions(readReactive<string[]>(props.options, []));
  const displayName = (value: string): string => (props.name ? props.name(value) : value);
  const current = () => valueCtrl.read();
  const placeholder = () => strOf(props.placeholder || "Select an option");
  const label = () => strOf(props.label) || field.label();
  const isOpen = () => openCtrl.read();
  const summary = () => (current() !== "" ? displayName(current()) : placeholder());
  const errorText = (): string => {
    if (props.error !== undefined) return strOf(props.error);
    return field.error();
  };
  const invalid = (): boolean => {
    if (props.invalid !== undefined) return boolOf(props.invalid);
    if (props.error !== undefined && strOf(props.error) !== "") return true;
    return field.invalid();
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
    activeIndex.set(idx);
    Promise.resolve().then(() => {
      const handle = optionRefs.get(idx);
      if (handle) handle.focus({ preventScroll: true, focusVisible });
      else listRef.current?.focus({ preventScroll: true, focusVisible });
    });
  };
  const openPanel = (pointer: boolean, direction?: "up" | "down") => {
    const list = options();
    let idx = list.indexOf(current());
    if (idx < 0 && !pointer) {
      idx = direction === "up" ? list.length - 1 : 0;
    }
    openCtrl.sync(true);
    if (idx >= 0 && list.length > 0) {
      focusOption(idx, !pointer);
    } else {
      activeIndex.set(-1);
      Promise.resolve().then(() =>
        listRef.current?.focus({ preventScroll: true, focusVisible: !pointer })
      );
    }
  };
  const closePanel = (focusTrigger: boolean) => {
    openCtrl.sync(false);
    activeIndex.set(-1);
    if (focusTrigger) triggerRef.current?.focus({ preventScroll: true });
  };
  const choose = (opt: string) => {
    valueCtrl.sync(opt);
    closePanel(true);
  };
  const moveFocus = (key: string) => {
    const list = options();
    if (list.length === 0) return;
    const currentIdx = activeIndex.get();
    let idx = currentIdx;
    if (key === "home") idx = 0;
    else if (key === "end") idx = list.length - 1;
    else if (key === "down") idx = currentIdx < 0 ? 0 : currentIdx + 1;
    else idx = currentIdx < 0 ? list.length - 1 : currentIdx - 1;
    focusOption(idx);
  };
  const typeahead = (key: string): boolean => {
    const list = options();
    const currentIdx = activeIndex.get();
    const start = currentIdx >= 0 ? currentIdx + 1 : 0;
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
      const base = arcSelectTriggerFace(tk, isOpen(), reduce(), { w: "fit" });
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
  // The panel surface lives on the Overlay panel shell so it stays visible
  // while the shell runs its exit motion; only the listbox content retires
  // immediately.
  const shellStyle = mergeStyle(
    (): StyleSpec =>
      arcPickerPanelFace(t(), {
        minW: 0,
        h: panelHeight(),
        p: 0,
        gap: 0,
        borderWidth: 0,
        overflow: "clip",
      }),
    undefined
  );
  const panelStyle = mergeStyle(
    (): StyleSpec =>
      arcPickerPanelFace(t(), {
        w: "fill",
        minW: 0,
        h: panelHeight(),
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
  const state: SelectTriggerState = {
    value: current,
    open: isOpen,
    placeholder,
  };
  const triggerAria: Record<string, unknown> = {
    invalid,
    error: errorText,
    description: field.description,
  };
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
          activeIndex.set(-1);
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
        <Row style={{ direction: "horizontal", align: "center", gap: 10, w: "fill", minW: 0 }}>
          <Text
            style={() => ({
              fg: current() ? t().foreground : t().textMuted,
              fontSize: TypeScale.sm,
              noWrap: true,
              grow: 1,
              minW: 0,
            })}
          >
            {() => (current() ? displayName(current()) : placeholder())}
          </Text>
          <ArcChevron open={isOpen} reduce={reduce()} />
        </Row>
      )}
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
          if (!next) activeIndex.set(-1);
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
        style={shellStyle}
      >
        <Column
          ref={(handle: NodeHandle | null) => {
            listRef.current = handle;
          }}
          role="listbox"
          focusable
          style={panelStyle}
        >
          <For each={options} key={(opt: string) => opt}>
            {(opt: string, index: number) => (
              <ButtonBase
                ref={(handle: NodeHandle | null) => {
                  if (handle) optionRefs.set(index, handle);
                  else optionRefs.delete(index);
                }}
                label={displayName(opt)}
                role="option"
                checked={() => current() === opt}
                accessSelected={() => {
                  const focused = activeIndex.get();
                  return focused >= 0 ? focused === index : current() === opt;
                }}
                style={optionStyle}
                onFocusChange={(e: EventPayload) => {
                  if (e.value) activeIndex.set(index);
                  else if (activeIndex.get() === index) activeIndex.set(-1);
                }}
                onKeyDown={(e: EventPayload) => {
                  const key = String(e.key || "").toLowerCase();
                  if (key === "enter" || key === " ") {
                    consumeKey(e);
                    choose(opt);
                    return true;
                  }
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
                onClick={() => choose(opt)}
              >
                <Text style={{ noWrap: true, grow: 1, minW: 0, fontSize: TypeScale.sm }}>{displayName(opt)}</Text>
                <Row style={{ direction: "horizontal", align: "center", gap: 8, shrink: 0 }}>
                  <Show when={() => current() === opt}>
                    <ArcCheckGlyph reduce={reduce()} />
                  </Show>
                </Row>
              </ButtonBase>
            )}
          </For>
        </Column>
      </Overlay>
    </Column>
  );
}
