import { Row, Show, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessToggleGroup,
  type HeadlessToggleGroupProps,
  type HeadlessToggleRenderState,
  type HeadlessToggleOption,
} from "../headless/controls/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcChipGroupProps extends HeadlessToggleGroupProps {}

/** UIArc chip group: multi-select (or single) pill chips with check marks. */
export function UIArcChipGroup(props: UIArcChipGroupProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const mode = props.mode || "multiple";
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      wrap: true,
      w: "fit",
      alignSelf: "start",
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 5,
      w: "fit",
      shrink: 0,
      px: 11,
      py: 6,
      radius: 999,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { bg: t().surfaceMuted, borderColor: t().borderStrong },
      pressed: { scale: reduce() ? 1 : 0.97 },
      checked: { bg: t().accentSubtle, borderColor: t().accent },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.itemStyle
  );
  const renderChip = (label: string, checked: () => boolean) => (
    <Row style={{ direction: "horizontal", align: "center", gap: 5 }}>
      <Show when={checked}>
        <UIArcIcon name="Check" size={12} tone="accent" />
      </Show>
      <Text
        style={() => ({
          fg: checked() ? t().accent : t().foreground,
          fontSize: TypeScale.sm,
          fontWeight: TypeScale.labelWeight,
          noWrap: true,
        })}
      >
        {label}
      </Text>
    </Row>
  );
  const renderItem =
    props.renderItem ||
    ((item: HeadlessToggleOption, state: HeadlessToggleRenderState) =>
      renderChip(item.label, state.checked));
  const items = props.items || [];
  return (
    <HeadlessToggleGroup
      {...props}
      mode={mode}
      orientation="horizontal"
      items={items}
      style={style}
      itemStyle={itemStyle}
      renderItem={renderItem}
    />
  );
}
