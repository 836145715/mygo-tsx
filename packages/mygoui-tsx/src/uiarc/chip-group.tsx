import { Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessToggleGroup,
  type HeadlessToggleGroupProps,
  type HeadlessToggleRenderState,
  type HeadlessToggleOption,
} from "../headless/controls/index";
import { mergeStyle } from "../shared/style";
import { chipFaceStyle } from "./controls-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcChipGroupProps extends HeadlessToggleGroupProps {}

/** UIArc chip group: wrapping pill chips with subtle accent checked face. */
export function UIArcChipGroup(props: UIArcChipGroupProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const mode = props.mode || "multiple";
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "start",
      alignSelf: "start",
      gap: 8,
      wrap: true,
      w: "fit",
    }),
    props.style
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => chipFaceStyle(t(), reduce()),
    props.itemStyle as any
  );
  const renderChip = (
    item: HeadlessToggleOption,
    _state: HeadlessToggleRenderState
  ) => <Text style={{ noWrap: true, shrink: 0 }}>{item.label}</Text>;
  const renderItem =
    props.renderItem ||
    ((item: HeadlessToggleOption, state: HeadlessToggleRenderState) =>
      renderChip(item, state));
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
