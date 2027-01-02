import { ButtonBase, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";

export interface BreadcrumbItem {
  id?: string;
  label: string;
  href?: string;
  disabled?: boolean;
  current?: boolean;
}

export interface HeadlessBreadcrumbProps {
  items: Reactive<BreadcrumbItem[]>;
  onNavigate?: (item: BreadcrumbItem, index: number) => void;
  label?: Reactive<string>;
  separator?: Reactive<string>;
  /** Optional custom separator element (for example an SVG chevron icon). */
  renderSeparator?: () => unknown;
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  currentStyle?: StyleSpec | (() => StyleSpec);
  separatorStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asItems(raw: unknown): BreadcrumbItem[] {
  return Array.isArray(raw) ? (raw as BreadcrumbItem[]) : [];
}

/**
 * Breadcrumb trail with `role=navigation`, clickable ancestors and a current
 * (last) page that is not actionable, matching the mygoui reference: when
 * `onNavigate` is omitted every segment is a static text, otherwise ancestors
 * are link-role buttons and the current segment is plain text. Navigation
 * intent is reported through `onNavigate`; routing stays with the host.
 */
export function HeadlessBreadcrumb(props: HeadlessBreadcrumbProps = { items: [] }): unknown {
  const items = (): BreadcrumbItem[] => asItems(readReactive(props.items, []));
  const label = () => (props.label !== undefined ? strOf(props.label) : "Breadcrumb");
  const separator = () => (props.separator !== undefined ? strOf(props.separator) : "/");
  const isCurrent = (item: BreadcrumbItem, index: number): boolean => {
    const list = items();
    return item.current === true || index === list.length - 1;
  };
  const disabled = (): boolean => Boolean(readReactive(props.disabled, false));
  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 4,
      wrap: true,
    }),
    props.style
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      w: "fit",
      minW: 0,
      px: 4,
      py: 2,
      radius: 4,
      cursor: "pointer",
    }),
    props.itemStyle
  );
  const currentStyle = mergeStyle(
    (): StyleSpec => ({
      px: 4,
      py: 2,
      w: "fit",
      minW: 0,
      noWrap: true,
    }),
    props.currentStyle
  );
  const separatorStyle = mergeStyle(
    (): StyleSpec => ({
      fontSize: 12,
      noWrap: true,
      shrink: 0,
    }),
    props.separatorStyle
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      noWrap: true,
    }),
    props.labelStyle
  );

  return (
    <Row
      role="navigation"
      label={label}
      style={rootStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={() => items()} key={(item: BreadcrumbItem, index: number) => item.id ?? item.label + ":" + index}>
        {(item: BreadcrumbItem, index: number) => (
          <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
            <Show when={() => index > 0}>
              {props.renderSeparator ? (
                props.renderSeparator()
              ) : (
                <Text style={separatorStyle} accessHidden>{separator()}</Text>
              )}
            </Show>
            <Show when={() => isCurrent(item, index)}>
              <Text role="text" label={item.label} style={currentStyle}>
                {item.label}
              </Text>
            </Show>
            <Show when={() => !isCurrent(item, index)}>
              {props.onNavigate ? (
                <ButtonBase
                  label={item.label}
                  role="link"
                  disabled={() => Boolean(item.disabled) || disabled()}
                  style={itemStyle}
                  onClick={() => {
                    if (Boolean(item.disabled) || disabled() || isCurrent(item, index)) return;
                    if (props.onNavigate) props.onNavigate(item, index);
                  }}
                >
                  <Text style={labelStyle}>{item.label}</Text>
                </ButtonBase>
              ) : (
                <Text role="text" label={item.label} style={itemStyle}>
                  {item.label}
                </Text>
              )}
            </Show>
          </Row>
        )}
      </For>
    </Row>
  );
}
