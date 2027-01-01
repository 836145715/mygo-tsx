import { Box, ButtonBase, Column, Row, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import type { ContextActionItem } from "../headless/commands/index";
import type { CommandItemStyle } from "../headless/commands/model";
import { boolOf, readReactive, strOf } from "../shared/reactive";
import { mergeStyle, normalizeSize } from "../shared/style";
import { MotionTokens, TypeScale, mix, mixOklab } from "../theme";
import type { ButtonVariant } from "./button";
import type { LooseSize } from "../types";
import { ArcChevron } from "./overlay-parts";
import { ArcMenuOverlay, type ArcMenuEntry } from "./menu-panel";
import { arcMenuSpringMotion } from "./overlay-styles";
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
      animate: reduce()
        ? { duration: -1, colors: true, pose: true, shadow: true }
        : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true, shadow: true },
    }),
    props.style
  );
  // Reference split segments: sRGB primary hover/press mixes, no press scale,
  // explicit concentric lead/trail corners instead of clipping the group (the
  // focus ring must stay visible outside the capsule).
  const segmentBase = (radius: [number, number, number, number], active: boolean, arrow: boolean): StyleSpec => {
    const tk = t();
    const red = reduce();
    if (primary) {
      return {
        direction: "horizontal",
        align: "center",
        justify: "center",
        shrink: 0,
        gap: 8,
        minH: height - 2,
        py: 0,
        borderWidth: 0,
        radius,
        bg: active ? mix(tk.foreground, tk.background, 0.08) : tk.foreground,
        fg: tk.background,
        fontSize: TypeScale.sm,
        fontWeight: TypeScale.labelWeight,
        cursor: "pointer",
        hover: { bg: mix(tk.foreground, tk.background, 0.08) },
        pressed: { bg: mix(tk.foreground, tk.background, 0.14) },
        disabled: { opacity: 0.52, cursor: "default" },
        animate: red
          ? { duration: -1, colors: true, pose: true }
          : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true },
      };
    }
    const ink = arrow && !active ? tk.textSecondary : tk.foreground;
    return {
      direction: "horizontal",
      align: "center",
      justify: "center",
      shrink: 0,
      gap: 8,
      minH: height - 2,
      py: 0,
      borderWidth: 0,
      radius,
      bg: active ? tk.surfaceMuted : tk.surface,
      fg: active ? tk.foreground : ink,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { bg: tk.surfaceMuted, fg: tk.foreground },
      pressed: { bg: tk.surfaceMuted, fg: tk.foreground },
      disabled: { opacity: 1, bg: tk.surfaceMuted, fg: tk.textMuted, cursor: "default" },
      animate: red
        ? { duration: -1, colors: true, pose: true }
        : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true },
    };
  };
  const primaryStyle = mergeStyle(
    () => ({ ...segmentBase([17, 0, 0, 17], false, false), px: padX }),
    props.primaryStyle
  );
  const arrowStyle = mergeStyle(
    () => ({
      ...segmentBase([0, 17, 17, 0], isOpen(), true),
      w: arrowW,
      px: 0,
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
  let arrowPointerPressed = false;
  const arrowTrigger = (
    <ButtonBase
      ref={(handle: NodeHandle | null) => {
        arrowRef.current = handle;
      }}
      label={menuLabel}
      role="menubutton"
      accessExpanded={isOpen}
      disabled={props.disabled}
      style={arrowStyle}
      onPointer={(event: EventPayload) => {
        if (disabled()) return;
        if (event.kind === "press" && Number(event.button) === 0) {
          arrowPointerPressed = true;
          ctrl.sync(!isOpen());
        }
      }}
      onClick={() => {
        if (disabled()) return;
        if (arrowPointerPressed) {
          arrowPointerPressed = false;
          return;
        }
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
      <Row role="group" style={groupStyle}>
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
        align="start"
        offset={4}
        panelStyle={props.menuStyle}
        itemStyle={itemStyle}
        separatorStyle={props.separatorStyle}
        shortcutStyle={props.shortcutStyle}
        descriptionStyle={props.descriptionStyle}
        motion={arcMenuSpringMotion(reduce())}
        disabled={props.disabled}
        minWidth={160}
      />
    </Column>
  );
}
