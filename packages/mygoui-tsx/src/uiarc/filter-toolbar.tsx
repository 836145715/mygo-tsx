// UIArc filter toolbar: bordered card with search shell, active filter chips,
// Add-filter field/value popover, result count, trailing slot and clear all.

import { Box, ButtonBase, Column, For, Input, Overlay, Row, Show, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl, useValueControl } from "../headless/hooks";
import { consumeKey } from "../headless/commands/keyboard";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { UIArcIcon, type UIArcIconName } from "./icons";
import { arcOptionFace, arcPickerMotion, arcPickerPanelFace } from "./overlay-styles";
import { uiarcInputFace, uiarcMotion, uiarcTheme } from "./styles";

export interface FilterOption {
  value: string;
  label?: string;
  hint?: string;
  icon?: UIArcIconName;
}

export interface FilterField {
  id: string;
  label: string;
  icon?: UIArcIconName;
  options: FilterOption[];
}

export interface FilterChip {
  id: string;
  label: string;
  value: string;
}

export interface FilterSearchOptions {
  label?: string;
  placeholder?: string;
  style?: StyleSpec | (() => StyleSpec);
}

export interface UIArcFilterToolbarProps {
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  query?: Reactive<string>;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  search?: FilterSearchOptions;
  searchLabel?: Reactive<string>;
  placeholder?: Reactive<string>;
  searchStyle?: StyleSpec | (() => StyleSpec);
  fields?: Reactive<FilterField[]>;
  filters?: Reactive<FilterChip[]>;
  defaultFilters?: FilterChip[];
  onAdd?: (chip: FilterChip) => void;
  onRemove?: (id: string) => void;
  onClear?: () => void;
  addLabel?: Reactive<string>;
  emptyText?: Reactive<string>;
  resultCount?: Reactive<string> | (() => string);
  trailing?: unknown;
  borderless?: boolean;
  clearLabel?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asChipArray(raw: unknown): FilterChip[] {
  if (!Array.isArray(raw)) return [];
  const out: FilterChip[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = obj.id === undefined ? "" : String(obj.id);
    const label = obj.label === undefined ? id : String(obj.label);
    const value = obj.value === undefined ? "" : String(obj.value);
    if (!id) continue;
    out.push({ id, label, value });
  }
  return out;
}

/** Reference filter toolbar: search + chips + Add-filter popover + count. */
export function UIArcFilterToolbar(props: UIArcFilterToolbarProps): unknown {
  const { t, reduce } = uiarcTheme();
  const queryCtrl = useStringControl({
    value: props.query,
    defaultValue: props.defaultQuery ?? "",
    onChange: props.onQueryChange,
  });
  const filtersCtrl = useValueControl<FilterChip[]>({
    value: props.filters,
    defaultValue: props.defaultFilters ?? [],
    normalize: asChipArray,
  });
  const open = signal(false);
  const activeFieldId = signal("");
  const addTriggerRef = createRef<NodeHandle>();

  const fields = (): FilterField[] => {
    const raw = readReactive<FilterField[]>(props.fields, []);
    return Array.isArray(raw) ? (raw as FilterField[]) : [];
  };
  const chips = (): FilterChip[] => filtersCtrl.read();
  const hasQuerySearch = () => props.query !== undefined || props.defaultQuery !== undefined || props.onQueryChange !== undefined;
  const addLabel = () => (props.addLabel !== undefined ? strOf(props.addLabel) : "Add filter");
  const searchLabel = () =>
    props.search?.label !== undefined
      ? props.search.label
      : props.searchLabel !== undefined
        ? strOf(props.searchLabel)
        : "Search";
  const placeholder = () => {
    if (props.search?.placeholder !== undefined) return props.search.placeholder;
    if (props.placeholder !== undefined) return strOf(props.placeholder);
    return "Search…";
  };
  const currentVal = (fieldId: string): string => {
    for (const chip of chips()) {
      if (chip.id === fieldId) return chip.value;
    }
    return "";
  };
  const addChip = (chip: FilterChip) => {
    if (props.onAdd) {
      props.onAdd(chip);
      return;
    }
    const cur = chips().slice();
    const idx = cur.findIndex((existing) => existing.id === chip.id);
    if (idx >= 0) cur[idx] = chip;
    else cur.push(chip);
    filtersCtrl.sync(cur);
  };
  const removeChip = (id: string) => {
    if (props.onRemove) {
      props.onRemove(id);
      return;
    }
    filtersCtrl.sync(chips().filter((chip) => chip.id !== id));
  };
  const clearAll = () => {
    if (props.onClear) {
      props.onClear();
      return;
    }
    filtersCtrl.sync([]);
    if (hasQuerySearch() || props.query !== undefined) queryCtrl.sync("");
  };
  const closePopover = () => {
    open.set(false);
    activeFieldId.set("");
    addTriggerRef.current?.focus({ preventScroll: true });
  };
  const onPopoverKeyDown = (event: EventPayload): boolean | void => {
    const key = String(event.key || "").toLowerCase();
    if (key === "escape") {
      consumeKey(event);
      closePopover();
      return true;
    }
    return false;
  };
  const hasAnyActive = () => chips().length > 0 || queryCtrl.read() !== "";
  const emptyText = (): string => {
    if (props.emptyText !== undefined) return strOf(props.emptyText);
    if (props.query === undefined) return "No filters applied";
    return "";
  };
  const resultText = (): string => {
    const raw = props.resultCount;
    if (raw === undefined) return "";
    if (typeof raw === "function") return String((raw as () => string)() ?? "");
    if (raw && typeof raw === "object" && typeof (raw as any).get === "function") {
      return String((raw as any).get() ?? "");
    }
    return String(raw);
  };

  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      direction: "horizontal",
      wrap: true,
      align: "start",
      justify: "spaceBetween",
      gap: 10,
      p: 10,
      px: 14,
      radius: 26,
      borderWidth: props.borderless ? 0 : 1,
      borderColor: t().border,
      bg: t().surface,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const groupStyle = (): StyleSpec => ({
    direction: "horizontal",
    wrap: true,
    align: "center",
    grow: 1,
    minW: 0,
    gap: 8,
  });
  const actionsStyle = (): StyleSpec => ({
    direction: "horizontal",
    wrap: true,
    align: "center",
    shrink: 0,
    maxW: "fill",
    minW: 0,
    gap: 8,
  });
  const searchStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcInputFace(t(), reduce(), {
        w: 200,
        minW: 150,
        h: 36,
        minH: 36,
        pl: 30,
        pr: 10,
      }),
      ...(props.search?.style
        ? typeof props.search.style === "function"
          ? props.search.style()
          : props.search.style
        : {}),
    }),
    props.searchStyle
  );
  const triggerStyle = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    justify: "center",
    w: "fit",
    h: 36,
    minH: 36,
    px: 12,
    py: 0,
    gap: 8,
    shrink: 0,
    radius: 18,
    borderWidth: 1,
    borderColor: open.get() ? t().borderStrong : t().border,
    bg: open.get() ? t().surfaceMuted : t().surface,
    fg: t().foreground,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.labelWeight,
    cursor: "pointer",
    hover: { bg: t().surfaceMuted, borderColor: t().borderStrong, shadow: t().shadows.resting },
    pressed: { bg: t().surfaceMuted, borderColor: t().borderStrong },
    disabled: { opacity: 1, bg: t().surfaceMuted, fg: t().textMuted, borderColor: t().border },
    animate: reduce()
      ? { duration: -1, colors: true, pose: true, shadow: true }
      : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true, shadow: true },
  });
  const panelStyle = (): StyleSpec =>
    arcPickerPanelFace(t(), {
      w: 248,
      minW: 248,
      maxH: 300,
    });
  const optionStyle = (): StyleSpec => arcOptionFace(t());
  const iconButton = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    justify: "center",
    w: 22,
    h: 22,
    minW: 22,
    minH: 22,
    p: 0,
    radius: 9999,
    borderWidth: 0,
    bg: "#00000000",
    fg: t().textMuted,
    cursor: "pointer",
    hover: { bg: t().surfaceMuted, fg: t().foreground },
    pressed: { bg: t().surfacePressed, scale: reduce() ? 1 : 0.94 },
    animate: uiarcMotion(reduce()),
  });

  return (
    <Row
      role="group"
      label={props.label ?? "Filter toolbar"}
      style={style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Row style={groupStyle}>
        <Show when={hasQuerySearch}>
          <Box
            style={(): StyleSpec => ({
              position: "relative",
              w: 200,
              minW: 150,
              h: 36,
              minH: 36,
              shrink: 0,
            })}
          >
            <UIArcIcon
              name="Search"
              size={14}
              tone="muted"
              style={(): StyleSpec => ({
                position: "absolute",
                left: 10,
                top: 11,
                shrink: 0,
              })}
            />
            <Input
              label={searchLabel}
              placeholder={placeholder}
              value={queryCtrl.read}
              disabled={props.disabled}
              style={searchStyle}
              onChange={(e: EventPayload) =>
                queryCtrl.sync(e.value === undefined ? "" : String(e.value))
              }
            />
          </Box>
        </Show>

        <For each={chips} key={(chip: FilterChip) => chip.id}>
          {(chip: FilterChip) => (
            <Row
              style={(): StyleSpec => ({
                direction: "horizontal",
                align: "center",
                gap: 6,
                w: "fit",
                h: 36,
                minH: 36,
                pl: 12,
                pr: 6,
                radius: 9999,
                borderWidth: 1,
                borderColor: t().border,
                bg: t().surfaceMuted,
                shrink: 0,
                animate: uiarcMotion(reduce()),
              })}
            >
              <Text
                style={(): StyleSpec => ({
                  fg: t().textSecondary,
                  fontSize: TypeScale.xs,
                  noWrap: true,
                })}
              >
                {chip.label}
              </Text>
              <Show when={() => chip.value !== ""}>
                <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: TypeScale.xs, noWrap: true })}>
                  ·
                </Text>
                <Text
                  style={(): StyleSpec => ({
                    fg: t().foreground,
                    fontSize: TypeScale.xs,
                    fontWeight: TypeScale.labelWeight,
                    noWrap: true,
                  })}
                >
                  {chip.value}
                </Text>
              </Show>
              <ButtonBase
                role="button"
                label={"Remove " + chip.label}
                style={iconButton}
                onClick={() => removeChip(chip.id)}
              >
                <UIArcIcon name="X" size={13} tone="muted" />
              </ButtonBase>
            </Row>
          )}
        </For>

        <Show when={() => chips().length === 0 && queryCtrl.read() === "" && emptyText() !== ""}>
          <Text
            style={(): StyleSpec => ({
              fg: t().textMuted,
              fontSize: TypeScale.sm,
              noWrap: true,
            })}
          >
            {() => emptyText()}
          </Text>
        </Show>
      </Row>

      <Row style={actionsStyle}>
        <Show when={() => fields().length > 0}>
          <Column style={{ w: "fit", minW: 0, gap: 0 }}>
            <ButtonBase
              ref={(handle: NodeHandle | null) => {
                addTriggerRef.current = handle;
              }}
              label={() => addLabel()}
              role="button"
              disabled={props.disabled}
              style={triggerStyle}
              onKeyDown={(event: EventPayload) => {
                if (String(event.key || "").toLowerCase() === "escape" && open.get()) {
                  consumeKey(event);
                  closePopover();
                  return true;
                }
                return false;
              }}
              onClick={() => {
                if (!open.get()) activeFieldId.set("");
                open.set(!open.get());
              }}
            >
              <Row style={{ direction: "horizontal", align: "center", gap: 8 }}>
                <UIArcIcon name="Plus" size={15} tone="inherit" accessHidden />
                <Text style={{ noWrap: true }}>{() => addLabel()}</Text>
              </Row>
            </ButtonBase>
            <Overlay
              open={open}
              onChange={(e: EventPayload) => {
                const next = Boolean(e.value);
                open.set(next);
                if (next) activeFieldId.set("");
                else {
                  activeFieldId.set("");
                  addTriggerRef.current?.focus({ preventScroll: true });
                }
              }}
              triggerMode="manual"
              anchor={addTriggerRef}
              placement="bottom"
              align="start"
              offset={6}
              label={() => addLabel()}
              motion={arcPickerMotion(reduce())}
              style={panelStyle}
            >
            <Column style={{ gap: 2, w: "fill", minW: 0 }}>
              <Show
                when={() => activeFieldId.get() === ""}
                fallback={
                  <Column style={{ gap: 2, w: "fill", minW: 0 }}>
                    <Row
                      style={{
                        direction: "horizontal",
                        align: "center",
                        gap: 4,
                        h: 30,
                        minH: 30,
                        px: 6,
                        shrink: 0,
                      }}
                    >
                      <ButtonBase
                        role="button"
                        label="Back to fields"
                        style={(): StyleSpec => ({
                          w: 26,
                          h: 26,
                          minW: 26,
                          minH: 26,
                          radius: 9999,
                          align: "center",
                          justify: "center",
                          shrink: 0,
                          borderWidth: 0,
                          bg: "#00000000",
                          fg: t().textMuted,
                          cursor: "pointer",
                          hover: { bg: t().surfaceMuted, fg: t().foreground },
                        })}
                        onKeyDown={onPopoverKeyDown}
                        onClick={() => activeFieldId.set("")}
                      >
                        <UIArcIcon name="ChevronLeft" size={15} tone="muted" />
                      </ButtonBase>
                      <Text
                        style={(): StyleSpec => ({
                          fg: t().foreground,
                          fontSize: TypeScale.sm,
                          fontWeight: TypeScale.labelWeight,
                          noWrap: true,
                        })}
                      >
                        {() => {
                          const id = activeFieldId.get();
                          const found = fields().find((f) => f.id === id);
                          return found ? found.label : "";
                        }}
                      </Text>
                    </Row>
                    <For each={() => fields().filter((f) => f.id === activeFieldId.get())} key={(f: FilterField) => f.id}>
                      {(field: FilterField) => (
                        <For each={() => field.options} key={(o: FilterOption) => o.value}>
                          {(opt: FilterOption) => {
                            const text = () => (opt.label !== undefined && opt.label !== "" ? opt.label : opt.value);
                            return (
                              <ButtonBase
                                role="button"
                                label={text}
                                style={optionStyle}
                                onKeyDown={onPopoverKeyDown}
                                onClick={() => {
                                  addChip({ id: field.id, label: field.label, value: text() });
                                  closePopover();
                                }}
                              >
                                <Row style={{ direction: "horizontal", align: "center", gap: 8, grow: 1, minW: 0 }}>
                                  <Show when={() => opt.icon !== undefined}>
                                    <UIArcIcon name={opt.icon || "Info"} size={15} tone="muted" />
                                  </Show>
                                  <Text style={{ noWrap: true, grow: 1, minW: 0 }}>{() => text()}</Text>
                                </Row>
                                <Row style={{ direction: "horizontal", align: "center", gap: 6, shrink: 0 }}>
                                  <Show when={() => opt.hint !== undefined && opt.hint !== ""}>
                                    <Text
                                      style={(): StyleSpec => ({
                                        fg: t().textMuted,
                                        fontSize: TypeScale.xs,
                                        fontFeatures: "tnum",
                                        noWrap: true,
                                      })}
                                    >
                                      {opt.hint || ""}
                                    </Text>
                                  </Show>
                                  <Box style={{ w: 14, minW: 14, h: 14, minH: 14, align: "center", justify: "center" }}>
                                    <Show when={() => currentVal(field.id) === text()}>
                                      <UIArcIcon name="Check" size={14} tone="foreground" />
                                    </Show>
                                  </Box>
                                </Row>
                              </ButtonBase>
                            );
                          }}
                        </For>
                      )}
                    </For>
                  </Column>
                }
              >
                <Column style={{ gap: 2, w: "fill", minW: 0 }}>
                  <Row style={{ direction: "horizontal", align: "center", h: 30, minH: 30, px: 10, shrink: 0 }}>
                    <Text
                      style={(): StyleSpec => ({
                        fg: t().foreground,
                        fontSize: TypeScale.sm,
                        fontWeight: TypeScale.labelWeight,
                        noWrap: true,
                      })}
                    >
                      {() => addLabel()}
                    </Text>
                  </Row>
                  <For each={fields} key={(f: FilterField) => f.id}>
                    {(field: FilterField) => (
                      <ButtonBase
                        role="button"
                        label={field.label}
                        style={optionStyle}
                        onKeyDown={onPopoverKeyDown}
                        onClick={() => activeFieldId.set(field.id)}
                      >
                        <Row style={{ direction: "horizontal", align: "center", gap: 8, grow: 1, minW: 0 }}>
                          <Show when={() => field.icon !== undefined}>
                            <UIArcIcon name={field.icon || "Info"} size={15} tone="muted" />
                          </Show>
                          <Text style={{ noWrap: true, grow: 1, minW: 0 }}>{field.label}</Text>
                        </Row>
                        <Row style={{ direction: "horizontal", align: "center", gap: 4, shrink: 0 }}>
                          <Text
                            style={(): StyleSpec => ({
                              fg: t().textMuted,
                              fontSize: TypeScale.xs,
                              noWrap: true,
                            })}
                          >
                            {() => currentVal(field.id)}
                          </Text>
                          <UIArcIcon name="ChevronRight" size={14} tone="muted" />
                        </Row>
                      </ButtonBase>
                    )}
                  </For>
                </Column>
              </Show>
            </Column>
            </Overlay>
          </Column>
        </Show>

        {props.trailing !== undefined ? props.trailing : null}

        <Show when={() => props.resultCount !== undefined}>
          <Text
            style={(): StyleSpec => ({
              fg: hasAnyActive() ? t().foreground : t().textMuted,
              fontSize: TypeScale.sm,
              fontFeatures: "tnum",
              noWrap: true,
            })}
          >
            {() => resultText()}
          </Text>
        </Show>

        <Show when={hasAnyActive}>
          <ButtonBase
            role="button"
            label={props.clearLabel !== undefined ? strOf(props.clearLabel) : "Clear all"}
            style={(): StyleSpec => ({
              direction: "horizontal",
              align: "center",
              gap: 5,
              w: "fit",
              h: 36,
              minH: 36,
              px: 10,
              py: 0,
              radius: 18,
              borderWidth: 0,
              bg: "#00000000",
              fg: t().textSecondary,
              fontSize: TypeScale.sm,
              fontWeight: TypeScale.labelWeight,
              cursor: "pointer",
              hover: { bg: t().surfaceMuted, fg: t().foreground },
              animate: uiarcMotion(reduce()),
            })}
            onClick={clearAll}
          >
            <UIArcIcon name="X" size={14} tone="muted" />
            <Text style={{ noWrap: true }}>
              {() => (props.clearLabel !== undefined ? strOf(props.clearLabel) : "Clear all")}
            </Text>
          </ButtonBase>
        </Show>
      </Row>
    </Row>
  );
}
