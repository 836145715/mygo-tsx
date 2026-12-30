import { ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Reactive, Signal, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";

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

function asSections(raw: unknown): InspectorSection[] {
  return Array.isArray(raw) ? (raw as InspectorSection[]) : [];
}

/**
 * Property inspector panel: titled header, collapsible sections of label /
 * value rows with optional row actions and an empty state. Behavior and
 * accessible roles live here; presentation is supplied by `style` props or
 * the UIArc inspector skin.
 */
export function HeadlessInspector(props: HeadlessInspectorProps = {}): unknown {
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
