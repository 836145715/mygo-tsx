import { Box, ButtonBase, Column, For, Row, Show, Text, createRef, effect, signal, windowSize } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, Signal, StyleSpec } from "@mygo-tsx/core";
import { boolOf, isSignalLike, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import { consumeKey } from "../commands/keyboard";
import {
  clampPaneWidth,
  paneWidthRange,
  type HeadlessPaneOptions,
  type SplitLimits,
} from "./pane-options";

export interface InspectorAction {
  id: string;
  label: string;
  disabled?: boolean;
}

export interface InspectorRow {
  id: string;
  label: string;
  value?: string;
  actions?: InspectorAction[];
}

export interface InspectorSection {
  id: string;
  title: string;
  rows: InspectorRow[];
  /** Initial expanded state for the section (defaults to true). */
  open?: boolean;
}

export interface HeadlessInspectorProps {
  /** Trailing-pane mode (reference parity): retained resizable inspector. */
  pane?: HeadlessPaneOptions;
  content?: unknown;
  inspector?: unknown;
  /** Optional style merged into the inspector's resize splitter. */
  dividerStyle?: StyleSpec | (() => StyleSpec);
  /** Legacy property-list mode fields (used by block compositions). */
  label?: Reactive<string>;
  title?: Reactive<string>;
  sections?: Reactive<InspectorSection[]>;
  emptyLabel?: Reactive<string>;
  collapsible?: boolean;
  onAction?: (action: InspectorAction, row: InspectorRow, section: InspectorSection) => void;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  sectionStyle?: StyleSpec | (() => StyleSpec);
  sectionHeaderStyle?: StyleSpec | (() => StyleSpec);
  sectionTitleStyle?: StyleSpec | (() => StyleSpec);
  rowStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

const INSPECTOR_DEFAULT_LIMITS: SplitLimits = {
  firstMin: 360,
  secondMin: 180,
  secondMax: 320,
};

function asSections(raw: unknown): InspectorSection[] {
  return Array.isArray(raw) ? (raw as InspectorSection[]) : [];
}

function resolveSlot(slot: unknown): unknown {
  return typeof slot === "function" ? (slot as () => unknown)() : slot;
}

function pointerX(event: EventPayload): number {
  const wx = Number(event.windowX);
  if (Number.isFinite(wx)) return wx;
  return Number(event.x) || 0;
}

function hasLegacySectionsProps(props: HeadlessInspectorProps): boolean {
  return (
    props.sections !== undefined ||
    props.title !== undefined ||
    props.emptyLabel !== undefined ||
    props.onAction !== undefined ||
    props.collapsible !== undefined
  );
}

/**
 * Inspector adds a retained, resizable trailing panel to content. The panel
 * owns a focusable splitter with range/value semantics, keyboard/pointer
 * sizing, double-click reset and external collapse while its contents stay
 * mounted. The legacy labeled-sections mode remains available for blocks.
 */
export function HeadlessInspector(props: HeadlessInspectorProps = {}): unknown {
  if (hasLegacySectionsProps(props)) {
    return renderSectionsInspector(props);
  }
  return <TrailingInspector {...props} />;
}

function TrailingInspector(props: HeadlessInspectorProps): unknown {
  const pane: HeadlessPaneOptions = props.pane || {};
  const reset = Number.isFinite(Number(pane.reset)) ? Number(pane.reset) : 220;
  const internalWidth = signal(reset);
  const rootRef = createRef<NodeHandle>();
  const dividerRef = createRef<NodeHandle>();
  const fallbackRef = createRef<NodeHandle>();
  const limits = pane.limits || INSPECTOR_DEFAULT_LIMITS;
  const hidden = (): boolean => boolOf(pane.collapsed);
  const rawWidth = (): number => {
    if (pane.width !== undefined) {
      const n = Number(readReactive(pane.width, reset));
      return Number.isFinite(n) ? n : reset;
    }
    return internalWidth.get();
  };
  const totalWidth = (): number => {
    const b = rootRef.current?.bounds();
    if (b && b.width > 0) return b.width;
    return windowSize().get().width || 0;
  };
  const clamp = (raw: number): number => clampPaneWidth(raw, totalWidth(), limits, true);
  const width = (): number => clamp(rawWidth());
  const writeWidth = (next: number): void => {
    const clamped = clamp(next);
    if (pane.width === undefined) {
      internalWidth.set(clamped);
    } else if (isSignalLike<number>(pane.width)) {
      pane.width.set(clamped);
    }
  };
  const range = (): { min: number; max: number; now: number } =>
    paneWidthRange(totalWidth(), rawWidth(), limits, true);

  let dragging = false;
  let dragPointer = 0;
  let dragFrom = 0;
  const onDividerPointer = (event: EventPayload): void => {
    const kind = String(event.kind || "");
    if (event.button !== undefined && Number(event.button) !== 0 && (kind === "press" || kind === "move")) {
      return;
    }
    if (kind === "press") {
      if (Number(event.clicks) >= 2) {
        writeWidth(reset);
        return;
      }
      dividerRef.current?.focus();
      dragPointer = pointerX(event);
      dragFrom = width();
      dragging = true;
      return;
    }
    if (kind === "move") {
      if (!dragging) return;
      const dx = pointerX(event) - dragPointer;
      writeWidth(dragFrom - dx);
      return;
    }
    if (kind === "release" || kind === "cancel") dragging = false;
  };
  const onDividerKeyDown = (event: EventPayload): boolean | void => {
    const key = String(event.key || "").toLowerCase();
    if (key === "left") {
      consumeKey(event);
      writeWidth(width() + 10);
      return true;
    }
    if (key === "right") {
      consumeKey(event);
      writeWidth(width() - 10);
      return true;
    }
    return false;
  };

  let wasHidden = hidden();
  effect(() => {
    const now = hidden();
    if (now && !wasHidden) {
      fallbackRef.current?.focus({ preventScroll: true, noRing: true });
    }
    wasHidden = now;
  });

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      position: "relative",
      align: "stretch",
      w: "fill",
      minW: 0,
      minH: 0,
      grow: 1,
      overflow: "clip",
    }),
    props.style
  );
  const dividerStyle = mergeStyle(
    (): StyleSpec => ({
      position: "absolute",
      top: 0,
      bottom: 0,
      w: 12,
      right: width() - 6,
      zIndex: 6,
      cursor: "ew-resize",
      direction: "horizontal",
      align: "center",
      justify: "center",
    }),
    props.dividerStyle
  );
  const dividerLabel = pane.label || "Inspector divider";
  return (
    <Row ref={rootRef} style={rootStyle}>
      <Box
        ref={fallbackRef}
        style={{ position: "absolute", w: 0, h: 0 }}
        tabStop={false}
        passThrough
        accessHidden
      />
      <Column style={{ grow: 1, w: "fill", minW: 0, minH: 0, h: "fill", overflow: "clip" }}>
        {resolveSlot(props.content)}
      </Column>
      <Column
        hidden={hidden}
        accessHidden={hidden}
        style={() => ({
          w: width(),
          minW: 0,
          shrink: 0,
          h: "fill",
          overflow: "clip",
        })}
      >
        {resolveSlot(props.inspector)}
      </Column>
      <Box
        ref={dividerRef}
        role="splitter"
        label={dividerLabel}
        orientation="horizontal"
        focusable
        hidden={hidden}
        accessHidden={hidden}
        range={range}
        valueText={() => String(Math.round(range().now))}
        step={10}
        style={dividerStyle}
        onPointer={onDividerPointer}
        onKeyDown={onDividerKeyDown}
      >
        <Box passThrough accessHidden style={{ w: 1, h: "fill", alignSelf: "center", bg: "border" }} />
      </Box>
    </Row>
  );
}

function renderSectionsInspector(props: HeadlessInspectorProps): unknown {
  const openMap = new Map<string, Signal<boolean>>();
  const sections = (): InspectorSection[] => asSections(readReactive(props.sections, []));
  const title = () => (props.title !== undefined ? strOf(props.title) : "Inspector");
  const emptyLabel = () =>
    props.emptyLabel !== undefined ? strOf(props.emptyLabel) : "No properties";
  const hasCustomChildren = () => props.children !== undefined && props.children !== null;
  const sectionOpen = (section: InspectorSection): boolean => {
    let sig = openMap.get(section.id);
    if (!sig) {
      sig = signal(section.open === undefined ? true : section.open);
      openMap.set(section.id, sig);
    }
    return sig.get();
  };
  const toggleSection = (section: InspectorSection) => {
    let sig = openMap.get(section.id);
    if (!sig) {
      sig = signal(section.open === undefined ? true : section.open);
      openMap.set(section.id, sig);
    }
    sig.set(!sig.get());
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 8,
      align: "start",
    }),
    props.style
  );
  const sectionStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 4, align: "start" }),
    props.sectionStyle
  );
  const sectionHeaderStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 6,
      w: "fill",
      minW: 0,
      cursor: "pointer",
      py: 3,
    }),
    props.sectionHeaderStyle
  );
  const rowStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      w: "fill",
      minW: 0,
      py: 3,
    }),
    props.rowStyle
  );

  return (
    <Column
      role="complementary"
      label={props.label ?? (() => title())}
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Row style={mergeStyle((): StyleSpec => ({ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 }), props.headerStyle)}>
        <Text style={props.titleStyle}>{title}</Text>
      </Row>
      <Show when={() => sections().length === 0 && !hasCustomChildren()}>
        <Text style={props.emptyStyle}>{emptyLabel}</Text>
      </Show>
      <For each={() => sections()} key={(section: InspectorSection) => section.id}>
        {(section: InspectorSection) => (
          <Column style={sectionStyle}>
            {props.collapsible !== false ? (
              <ButtonBase
                label={section.title}
                role="button"
                accessExpanded={() => sectionOpen(section)}
                style={sectionHeaderStyle}
                onClick={() => toggleSection(section)}
              >
                <Row style={{ direction: "horizontal", align: "center", gap: 6, w: "fill", minW: 0 }}>
                  <Text style={props.sectionTitleStyle}>{section.title}</Text>
                  <Text style={props.sectionTitleStyle}>{() => (sectionOpen(section) ? "▾" : "▸")}</Text>
                </Row>
              </ButtonBase>
            ) : (
              <Text style={props.sectionTitleStyle}>{section.title}</Text>
            )}
            <Show when={() => props.collapsible === false || sectionOpen(section)}>
              <Column style={{ w: "fill", minW: 0, gap: 2 }}>
                <For each={() => section.rows || []} key={(row: InspectorRow) => row.id}>
                  {(row: InspectorRow) => (
                    <Row style={rowStyle} label={row.label}>
                      <Text style={props.labelStyle}>{row.label}</Text>
                      <Row style={{ direction: "horizontal", align: "center", gap: 6, grow: 1, minW: 0, justify: "end" }}>
                        <Text style={props.valueStyle}>{row.value ?? ""}</Text>
                        <For each={() => row.actions || []} key={(action: InspectorAction) => action.id}>
                          {(action: InspectorAction) => (
                            <ButtonBase
                              label={action.label}
                              role="button"
                              disabled={action.disabled}
                              style={props.actionStyle}
                              onClick={() => {
                                if (action.disabled) return;
                                if (props.onAction) props.onAction(action, row, section);
                              }}
                            >
                              <Text style={{ noWrap: true }}>{action.label}</Text>
                            </ButtonBase>
                          )}
                        </For>
                      </Row>
                    </Row>
                  )}
                </For>
              </Column>
            </Show>
          </Column>
        )}
      </For>
      <Show when={() => hasCustomChildren()}>
        <Column style={{ w: "fill", minW: 0, gap: 6 }}>{props.children}</Column>
      </Show>
    </Column>
  );
}
