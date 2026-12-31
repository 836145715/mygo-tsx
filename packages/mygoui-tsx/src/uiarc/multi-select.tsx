import { ButtonBase, Column, For, Overlay, Row, Show, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useValueControl } from "../headless/hooks";
import type {
  HeadlessMultiSelectProps,
  MultiSelectOptionRenderState,
  MultiSelectTriggerState,
} from "../headless/pickers/index";
import { consumeKey } from "../headless/commands/keyboard";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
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

/** UIArc multi-select: chip trigger, clear action and measured Overlay listbox. */
export function UIArcMultiSelect(props: UIArcMultiSelectProps): unknown {
  const { t, reduce } = uiarcTheme();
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
  const optionRefs = new Map<number, NodeHandle>();
  let activeIndex = -1;

  const options = (): string[] => asOptions(readReactive<string[]>(props.options, []));
  const displayName = (value: string): string => (props.name ? props.name(value) : value);
  const values = () => valueCtrl.read();
  const placeholder = () => strOf(props.placeholder || "Select options");
  const label = () => strOf(props.label);
  const isOpen = () => openCtrl.read();
  const summary = () => (values().length > 0 ? values().map(displayName).join(", ") : "");
  const toggleValue = (opt: string) => {
    const cur = values();
    const next = cur.includes(opt) ? cur.filter((v) => v !== opt) : cur.concat([opt]);
    valueCtrl.sync(next);
  };
  const removeValue = (opt: string) => {
    valueCtrl.sync(values().filter((v) => v !== opt));
  };
  const clearAll = () => valueCtrl.sync([]);

  const focusOption = (index: number) => {
    const list = options();
    if (list.length === 0) return;
    const idx = ((index % list.length) + list.length) % list.length;
    activeIndex = idx;
    Promise.resolve().then(() => optionRefs.get(idx)?.focus({ preventScroll: true, focusVisible: true }));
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
        openCtrl.sync(true);
        focusOption(key === "down" ? 0 : options().length - 1);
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
      const list = options();
      const start = activeIndex >= 0 ? activeIndex + 1 : 0;
      for (let i = 0; i < list.length; i++) {
        const idx = (start + i) % list.length;
        if (displayName(list[idx]).toLowerCase().startsWith(key) || list[idx].toLowerCase().startsWith(key)) {
          consumeKey(event);
          focusOption(idx);
          return true;
        }
      }
    }
    return false;
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => ({ w: "fit", minW: 0, gap: 0, align: "start" }),
    props.style
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => arcMultiTriggerFace(t(), isOpen(), reduce()),
    props.triggerStyle
  );
  const panelStyle = mergeStyle((): StyleSpec => arcPickerPanelFace(t()), props.listStyle);
  const optionStyle = mergeStyle((): StyleSpec => arcOptionFace(t()), props.optionStyle);
  const chipStyle = mergeStyle((): StyleSpec => arcChipFace(t(), isOpen()), undefined);
  const moreChipStyle = mergeStyle(
    (): StyleSpec =>
      arcChipFace(t(), isOpen(), {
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
  const trigger = (
    <ButtonBase
      ref={(handle: NodeHandle | null) => {
        triggerRef.current = handle;
      }}
      label={() => label() || summary() || placeholder()}
      valueText={summary}
      role="combobox"
      accessExpanded={isOpen}
      disabled={props.disabled}
      style={triggerStyle}
      onKeyDown={onTriggerKeyDown}
      onClick={() => {
        if (boolOf(props.disabled)) return;
        openCtrl.sync(!isOpen());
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
          <ButtonBase label="Clear selection" style={clearStyle} onClick={clearAll}>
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
                    const list = options();
                    const start = activeIndex >= 0 ? activeIndex + 1 : 0;
                    for (let i = 0; i < list.length; i++) {
                      const idx = (start + i) % list.length;
                      if (displayName(list[idx]).toLowerCase().startsWith(key) || list[idx].toLowerCase().startsWith(key)) {
                        consumeKey(e);
                        focusOption(idx);
                        return true;
                      }
                    }
                  }
                  return false;
                }}
                onClick={() => toggleValue(opt)}
              >
                {props.renderOption ? (
                  props.renderOption(opt, renderState)
                ) : (
                  <Row style={{ direction: "horizontal", align: "center", gap: 12, w: "fill", minW: 0 }}>
                    <Text style={{ noWrap: true, grow: 1, minW: 0, fontSize: TypeScale.sm }}>{displayName(opt)}</Text>
                    <Show when={selected}>
                      <ArcCheckGlyph reduce={reduce()} />
                    </Show>
                  </Row>
                )}
              </ButtonBase>
            );
          }}
        </For>
      </Overlay>
    </Column>
  );
}
