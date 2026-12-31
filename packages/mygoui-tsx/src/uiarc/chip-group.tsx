import { Box, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessToggleGroup,
  type HeadlessToggleGroupProps,
  type HeadlessToggleRenderState,
  type HeadlessToggleOption,
} from "../headless/controls/index";
import { mergeStyle } from "../shared/style";
import { chipFaceStyle, uiarcPoseMotion, uiarcReduce } from "./controls-helpers";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcChipGroupProps extends HeadlessToggleGroupProps {}

/** UIArc chip group: related pill chips with a reserved leading check cap. */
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
  const renderChip = (item: HeadlessToggleOption, state: HeadlessToggleRenderState) => (
    <>
      <Box
        style={() => ({
          w: 14,
          h: 14,
          minW: 14,
          minH: 14,
          align: "center",
          justify: "center",
          shrink: 0,
        })}
        accessHidden
      >
        <UIArcIcon
          name="Check"
          size={12}
          accessHidden
          style={() => ({
            scale: state.checked() ? 1 : 0,
            opacity: state.checked() ? 1 : 0,
            animate: uiarcPoseMotion(uiarcReduce(reduce), true),
          })}
        />
      </Box>
      <Text style={{ noWrap: true, shrink: 0 }}>{item.label}</Text>
    </>
  );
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
