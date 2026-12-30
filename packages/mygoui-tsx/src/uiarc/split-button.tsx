import { Row } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { HeadlessContextActions, type ContextActionItem } from "../headless/commands/index";
import type { CommandItemStyle } from "../headless/commands/model";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcButton, type ButtonVariant } from "./button";
import type { LooseSize } from "../types";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcPanelFace, uiarcRowFace, uiarcTheme } from "./styles";

export interface UIArcSplitButtonProps {
  label?: Reactive<string>;
  primaryLabel?: Reactive<string>;
  items: Reactive<ContextActionItem[]>;
  variant?: ButtonVariant;
  size?: LooseSize;
  menuLabel?: Reactive<string>;
  onClick?: (event: EventPayload) => void;
  onPrimary?: () => void;
  onSelect?: (value: string, item: any) => void;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: Reactive<boolean>;
  style?: StyleSpec | (() => StyleSpec);
  primaryStyle?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  menuStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: CommandItemStyle;
  itemLabelStyle?: StyleSpec | (() => StyleSpec);
  separatorStyle?: StyleSpec | (() => StyleSpec);
  shortcutStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** UIArc split button: primary action plus a secondary chevron menu. */
export function UIArcSplitButton(props: UIArcSplitButtonProps): unknown {
  const { t, reduce } = uiarcTheme();
  const mainLabel = () => {
    if (props.primaryLabel !== undefined) return strOf(props.primaryLabel);
    if (props.label !== undefined) return strOf(props.label);
    return "Action";
  };
  const menuLabel = () => {
    if (props.menuLabel !== undefined) return strOf(props.menuLabel);
    return "More actions";
  };
  const menuTriggerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: 36,
      h: 38,
      minH: 38,
      px: 0,
      radius: 10,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      cursor: "pointer",
      hover: { bg: t().surfaceHover, borderColor: t().borderStrong },
      pressed: { bg: t().surfacePressed },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.triggerStyle
  );
  const menuStyle = mergeStyle(
    (): StyleSpec =>
      uiarcPanelFace(t(), reduce(), {
        p: 4,
        gap: 2,
        minW: 200,
        maxW: 280,
        top: 42,
        right: 0,
        left: "auto",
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
  const renderTarget = (state: { open: () => boolean }) => (
    <UIArcIcon
      name="ChevronDown"
      size={15}
      tone="muted"
      style={() => ({
        rotate: state.open() ? 180 : 0,
        animate: { duration: reduce() ? -1 : 140, easing: "easeOut", pose: true },
      })}
    />
  );
  return (
    <Row
      style={mergeStyle(
        (): StyleSpec => ({
          direction: "horizontal",
          align: "center",
          gap: 4,
          w: "fit",
          minW: 0,
          shrink: 0,
        }),
        props.style
      )}
      hidden={props.hidden}
      key={props.key}
    >
      <UIArcButton
        label={mainLabel}
        text={mainLabel}
        variant={props.variant || "primary"}
        size={props.size}
        disabled={props.disabled}
        style={props.primaryStyle}
        onClick={(event: EventPayload) => {
          if (props.onClick) props.onClick(event);
          if (props.onPrimary) props.onPrimary();
        }}
      />
      <HeadlessContextActions
        targetLabel={menuLabel}
        label={menuLabel}
        items={props.items}
        openOn="click"
        open={props.open}
        defaultOpen={props.defaultOpen}
        onOpenChange={props.onOpenChange}
        onSelect={props.onSelect}
        disabled={props.disabled}
        renderTarget={renderTarget}
        targetStyle={menuTriggerStyle}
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
        style={() => ({ position: "relative", w: "fit", minW: 0, gap: 0, align: "start", zIndex: 30 })}
      />
    </Row>
  );
}
