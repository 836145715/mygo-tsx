import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessReorderableList,
  type ReorderableItem,
  type ReorderableListProps,
} from "../headless/collections/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcIconButton, uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcReorderableListProps extends ReorderableListProps {}

/** UIArc reorderable list: token-styled rows with drag handle and move controls. */
export function UIArcReorderableList(props: UIArcReorderableListProps): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      maxW: 360,
      alignSelf: "start",
      p: 8,
      gap: 4,
      radius: 14,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const rowStyle = (
    item: ReorderableItem,
    index: number,
    state: { dragging: () => boolean; dropTarget: () => boolean }
  ): StyleSpec | (() => StyleSpec) => {
    const upstream = props.rowStyle ? props.rowStyle(item, index, state) : undefined;
    return mergeStyle(
      (): StyleSpec => ({
        direction: "horizontal",
        align: "center",
        gap: 8,
        w: "fill",
        minW: 0,
        px: 8,
        radius: 10,
        borderWidth: 1,
        borderColor: state.dropTarget() ? t().accent : "#00000000",
        bg: state.dropTarget() ? t().accentSubtle : t().surface,
        fg: t().foreground,
        hover: { bg: state.dropTarget() ? t().accentSubtle : t().surfaceHover },
        opacity: state.dragging() ? 0.65 : 1,
        animate: uiarcMotion(reduce()),
      }),
      upstream
    );
  };
  const handleStyle = mergeStyle(
    () => uiarcIconButton(t(), reduce(), { cursor: "grab" }),
    props.handleStyle
  );
  const buttonStyle = mergeStyle(
    () => uiarcIconButton(t(), reduce()),
    props.buttonStyle
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: 500,
      noWrap: true,
    }),
    props.labelStyle
  );
  const descriptionStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      noWrap: true,
    }),
    props.descriptionStyle
  );
  return (
    <HeadlessReorderableList
      {...props}
      style={style}
      rowStyle={rowStyle}
      handleStyle={handleStyle}
      buttonStyle={buttonStyle}
      labelStyle={labelStyle}
      descriptionStyle={descriptionStyle}
      renderHandle={
        props.renderHandle ||
        (() => <UIArcIcon name="List" size={14} tone="muted" />)
      }
      renderMoveUp={
        props.renderMoveUp ||
        ((_item, disabled) => (
          <UIArcIcon name="ChevronUp" size={14} tone={disabled() ? "muted" : "secondary"} />
        ))
      }
      renderMoveDown={
        props.renderMoveDown ||
        ((_item, disabled) => (
          <UIArcIcon name="ChevronDown" size={14} tone={disabled() ? "muted" : "secondary"} />
        ))
      }
    />
  );
}
