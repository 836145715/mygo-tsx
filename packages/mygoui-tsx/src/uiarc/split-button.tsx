import { Box, ButtonBase, Column, Row, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { ContextActionItem } from "../headless/commands/index";
import type { CommandItemStyle } from "../headless/commands/model";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { mergeStyle, normalizeSize } from "../shared/style";
import { MotionTokens, TypeScale, mixOklab } from "../theme";
import type { ButtonVariant } from "./button";
import type { LooseSize } from "../types";
import { ArcChevron } from "./overlay-parts";
import { ArcMenuOverlay, type ArcMenuEntry } from "./menu-panel";
import { arcMenuRowFace } from "./overlay-styles";
import { uiarcTheme } from "./styles";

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

function asActions(raw: unknown): ContextActionItem[] {
  return Array.isArray(raw) ? (raw as ContextActionItem[]) : [];
}

/** UIArc split button: joined primary/secondary capsule with 1px divider and Overlay menu. */
export function UIArcSplitButton(props: UIArcSplitButtonProps): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const arrowRef = createRef<NodeHandle>();
  const mainLabel = (): string => {
    if (props.primaryLabel !== undefined) return strOf(props.primaryLabel);
    if (props.label !== undefined) return strOf(props.label);
    return "Action";
  };
  const menuLabel = (): string => {
    if (props.menuLabel !== undefined) return strOf(props.menuLabel);
    return "More options";
  };
  const isOpen = () => ctrl.read();
  const size = normalizeSize(props.size);
  const height = size === "small" ? 36 : size === "large" ? 50 : 44;
  const padX = size === "small" ? 12 : size === "large" ? 20 : 16;
  const arrowW = size === "small" ? 34 : size === "large" ? 42 : 38;
  const primary = !props.variant || props.variant === "primary";
  const disabled = () => boolOf(props.disabled);

  const groupStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "stretch",
      alignSelf: "start",
      shrink: 0,
      w: "fit",
      minW: 0,
      minH: height,
      radius: 18,
      borderWidth: 1,
      borderColor: primary ? t().foreground : t().border,
      bg: primary ? t().foreground : t().surface,
      fg: primary ? t().background : t().foreground,
      overflow: "clip",
      animate: reduce()
        ? { duration: -1, colors: true, pose: true, shadow: true }
        : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true, shadow: true },
    }),
    props.style
  );
  const segmentStyle = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    justify: "center",
    shrink: 0,
    gap: 8,
    minH: height - 2,
    py: 0,
    borderWidth: 0,
    radius: 17,
    bg: "#00000000",
    fg: primary ? t().background : t().foreground,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.labelWeight,
    cursor: "pointer",
    hover: {
      bg: primary ? mixOklab(t().foreground, t().background, 0.08) : t().surfaceMuted,
      fg: primary ? t().background : t().foreground,
    },
    pressed: {
      bg: primary ? mixOklab(t().foreground, t().background, 0.14) : t().surfaceMuted,
      fg: primary ? t().background : t().foreground,
      scale: reduce() ? 1 : 0.97,
    },
    disabled: primary
      ? { opacity: 0.52, cursor: "default" }
      : { opacity: 1, bg: t().surfaceMuted, fg: t().textMuted, cursor: "default" },
    animate: reduce()
      ? { duration: -1, colors: true, pose: true }
      : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true },
  });
  const primaryStyle = mergeStyle(
    () => ({ ...segmentStyle(), px: padX }),
    props.primaryStyle
  );
  const arrowStyle = mergeStyle(
    (): StyleSpec => ({
      ...segmentStyle(),
      w: arrowW,
      px: 0,
      bg: isOpen() ? (primary ? mixOklab(t().foreground, t().background, 0.08) : t().surfaceMuted) : "#00000000",
      fg: primary ? t().background : isOpen() ? t().foreground : t().textSecondary,
    }),
    props.triggerStyle
  );
  const divider = (
    <Box
      style={() => ({
        w: 1,
        minW: 1,
        h: "fill",
        shrink: 0,
        bg: primary ? mixOklab(t().foreground, t().background, 0.18) : t().borderSubtle,
      })}
    />
  );
  const arrowTrigger = (
    <ButtonBase
      ref={(handle: NodeHandle | null) => {
        arrowRef.current = handle;
      }}
      label={menuLabel}
      role="button"
      accessExpanded={isOpen}
      disabled={props.disabled}
      style={arrowStyle}
      onClick={() => {
        if (disabled()) return;
        ctrl.sync(!isOpen());
      }}
    >
      <ArcChevron
        open={isOpen}
        reduce={reduce()}
        style={() => ({
          fg: primary ? t().background : isOpen() ? t().foreground : t().textMuted,
        })}
      />
    </ButtonBase>
  );
  const items = (): ArcMenuEntry[] => asActions(readReactive<ContextActionItem[]>(props.items, []));
  const itemStyle = (item: ArcMenuEntry): StyleSpec => {
    const base = arcMenuRowFace(t(), { fg: item.danger ? t().danger : t().foreground });
    const custom = props.itemStyle;
    if (custom === undefined) return base;
    if (typeof custom === "function") {
      const out = (custom as any).length >= 1 ? (custom as any)(item) : (custom as () => StyleSpec)();
      return { ...base, ...(typeof out === "function" ? out() : out) };
    }
    return { ...base, ...custom };
  };
  const pick = (item: ArcMenuEntry) => {
    if (item.disabled) return;
    const value = item.value === undefined ? item.label : item.value;
    if (props.onSelect) props.onSelect(value, item);
    ctrl.sync(false);
    arrowRef.current?.focus({ preventScroll: true });
  };
  return (
    <Column style={{ w: "fit", minW: 0, gap: 0, align: "start" }} hidden={props.hidden} key={props.key}>
      <Row role="group" label={mainLabel} style={groupStyle}>
        <ButtonBase
          label={mainLabel}
          role="button"
          disabled={props.disabled}
          style={primaryStyle}
          onClick={(event: EventPayload) => {
            if (disabled()) return;
            if (props.onClick) props.onClick(event);
            if (props.onPrimary) props.onPrimary();
          }}
        >
          <Text style={{ noWrap: true, maxLines: 1, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight }}>
            {mainLabel}
          </Text>
        </ButtonBase>
        {divider}
        {arrowTrigger}
      </Row>
      <ArcMenuOverlay
        t={t()}
        reduce={reduce()}
        open={isOpen}
        setOpen={(next) => ctrl.sync(next)}
        anchor={arrowRef}
        label={menuLabel}
        items={items}
        onPick={pick}
        placement="bottom"
        align="end"
        offset={6}
        panelStyle={props.menuStyle}
        itemStyle={itemStyle}
        separatorStyle={props.separatorStyle}
        shortcutStyle={props.shortcutStyle}
        descriptionStyle={props.descriptionStyle}
        disabled={props.disabled}
        minWidth={180}
      />
    </Column>
  );
}
