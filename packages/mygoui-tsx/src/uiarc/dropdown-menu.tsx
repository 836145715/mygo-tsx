import { Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessContextActions,
  type ContextActionsTargetState,
  type HeadlessContextActionsProps,
} from "../headless/commands/index";
import type { CommandItemStyle } from "../headless/commands/model";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcAnchorFace, uiarcPanelFace, uiarcRowFace, uiarcTheme } from "./styles";

export interface UIArcDropdownMenuProps extends Omit<HeadlessContextActionsProps, "targetLabel"> {
  label?: Reactive<string>;
  targetLabel?: Reactive<string>;
}

/** UIArc dropdown menu: trigger button with chevron and a styled action panel. */
export function UIArcDropdownMenu(props: UIArcDropdownMenuProps): unknown {
  const { t, reduce } = uiarcTheme();
  const triggerLabel = (): string => {
    if (props.label !== undefined) return strOf(props.label);
    if (props.targetLabel !== undefined) return strOf(props.targetLabel);
    return "Actions";
  };
  const targetStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcAnchorFace(t(), reduce()),
      gap: 6,
    }),
    props.targetStyle
  );
  const menuStyle = mergeStyle(
    (): StyleSpec =>
      uiarcPanelFace(t(), reduce(), {
        p: 4,
        gap: 2,
        minW: 200,
        maxW: 280,
        top: 40,
        radius: 12,
        shadow: t().shadows.raised,
      }),
    props.menuStyle
  );
  const itemStyle: CommandItemStyle = (item: any): StyleSpec => ({
    ...uiarcRowFace(t(), reduce(), {
      direction: "horizontal",
      align: "center",
      gap: 8,
      h: 32,
      minH: 32,
      px: 9,
    }),
    fg: item.danger ? t().danger : t().foreground,
    checked: { bg: t().accentSubtle, fg: t().foreground },
  });
  const separatorStyle = (): StyleSpec => ({
    w: "fill",
    h: 1,
    minH: 1,
    shrink: 0,
    bg: t().borderSubtle,
  });
  const renderTarget =
    props.renderTarget ||
    ((state: ContextActionsTargetState) => (
      <Row style={{ direction: "horizontal", align: "center", gap: 6, w: "fill", justify: "center" }}>
        <Text style={{ noWrap: true }}>{triggerLabel}</Text>
        <UIArcIcon
          name="ChevronDown"
          size={14}
          tone="muted"
          style={() => ({
            rotate: state.open() ? 180 : 0,
            animate: { duration: reduce() ? -1 : 140, easing: "easeOut", pose: true },
          })}
        />
      </Row>
    ));
  return (
    <HeadlessContextActions
      {...props}
      openOn={props.openOn || "click"}
      targetLabel={props.targetLabel !== undefined ? props.targetLabel : props.label !== undefined ? props.label : "Actions"}
      label={props.label}
      renderTarget={renderTarget}
      targetStyle={targetStyle}
      menuStyle={menuStyle}
      itemStyle={props.itemStyle || itemStyle}
      separatorStyle={props.separatorStyle || separatorStyle}
      shortcutStyle={
        props.shortcutStyle ||
        (() => ({
          fg: t().textMuted,
          fontSize: TypeScale.xs,
          fontFamily: "monospace",
          noWrap: true,
          shrink: 0,
        }))
      }
      descriptionStyle={
        props.descriptionStyle ||
        (() => ({
          fg: t().textMuted,
          fontSize: TypeScale.xs,
          noWrap: true,
        }))
      }
      style={mergeStyle(
        (): StyleSpec => ({ position: "relative", w: "fit", minW: 0, gap: 0, align: "start" }),
        props.style
      )}
    />
  );
}
