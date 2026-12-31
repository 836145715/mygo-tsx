import { ButtonBase, Column, For, Overlay, Row, Show, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useStringControl } from "../headless/hooks";
import type { HeadlessSelectProps, SelectTriggerState } from "../headless/pickers/index";
import { consumeKey } from "../headless/commands/keyboard";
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

/** UIArc select: reference trigger shell + measured Overlay listbox. */
export function UIArcSelect(props: UIArcSelectProps): unknown {
  const { t, reduce } = uiarcTheme();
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
  const optionRefs = new Map<number, NodeHandle>();
  let activeIndex = -1;

  const options = (): string[] => asOptions(readReactive<string[]>(props.options, []));
  const displayName = (value: string): string => (props.name ? props.name(value) : value);
  const current = () => valueCtrl.read();
  const placeholder = () => strOf(props.placeholder || "Select an option");
  const label = () => strOf(props.label);
  const isOpen = () => openCtrl.read();
  const choose = (opt: string) => {
    valueCtrl.sync(opt);
    openCtrl.sync(false);
    triggerRef.current?.focus({ preventScroll: true });
  };
  const focusOption = (index: number) => {
    const list = options();
    if (list.length === 0) return;
    const idx = ((index % list.length) + list.length) % list.length;
    activeIndex = idx;
    Promise.resolve().then(() => {
      optionRefs.get(idx)?.focus({ preventScroll: true, focusVisible: true });
    });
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
      openCtrl.sync(false);
      triggerRef.current?.focus({ preventScroll: true });
      return true;
    }
    if (key === "down" || key === "up") {
      consumeKey(event);
      if (!isOpen()) {
        const list = options();
        const selected = list.indexOf(current());
        activeIndex = selected;
        openCtrl.sync(true);
        if (selected >= 0) focusOption(selected);
        else if (list.length > 0) focusOption(key === "down" ? 0 : list.length - 1);
      } else {
        moveFocus(key === "down" ? "down" : "up");
      }
      return true;
    }
    if (isOpen() && (key === "home" || key === "end")) {
      consumeKey(event);
      moveFocus(key);
      return true;
    }
    if (isOpen() && key.length === 1 && key !== " ") {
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
    (): StyleSpec =>
      arcSelectTriggerFace(t(), isOpen(), reduce(), {
        w: "fit",
      }),
    props.triggerStyle
  );
  const panelStyle = mergeStyle(
    (): StyleSpec => arcPickerPanelFace(t()),
    props.listStyle
  );
  const optionStyle = mergeStyle(
    (): StyleSpec => arcOptionFace(t()),
    props.optionStyle
  );
  const state: SelectTriggerState = {
    value: current,
    open: isOpen,
    placeholder,
  };
  const trigger = (
    <ButtonBase
      ref={(handle: NodeHandle | null) => {
        triggerRef.current = handle;
      }}
      label={() => label() || (current() ? displayName(current()) : "") || placeholder()}
      role="combobox"
      accessExpanded={isOpen}
      disabled={props.disabled}
      style={triggerStyle}
      onKeyDown={onTriggerKeyDown}
      onClick={() => {
        if (boolOf(props.disabled)) return;
        if (!isOpen()) activeIndex = options().indexOf(current());
        openCtrl.sync(!isOpen());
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
        onChange={(e: EventPayload) => openCtrl.sync(Boolean(e.value))}
        triggerMode="manual"
        anchor={triggerRef}
        placement={props.placement || "bottom"}
        align={props.align || "start"}
        offset={props.offset === undefined ? 6 : props.offset}
        matchWidth
        label={label}
        role="listbox"
        disabled={props.disabled}
        motion={arcPickerMotion(reduce())}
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
              accessSelected={() => current() === opt}
              style={optionStyle}
              onFocusChange={(e: EventPayload) => {
                if (e.value) activeIndex = index;
              }}
              onKeyDown={(e: EventPayload) => {
                const key = String(e.key || "").toLowerCase();
                if (key === "escape") {
                  consumeKey(e);
                  openCtrl.sync(false);
                  triggerRef.current?.focus({ preventScroll: true });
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
              <Show when={() => current() === opt}>
                <ArcCheckGlyph reduce={reduce()} />
              </Show>
            </ButtonBase>
          )}
        </For>
      </Overlay>
    </Column>
  );
}
