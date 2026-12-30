import { Column } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import {
  HeadlessCommandPalette,
  type CommandItem,
  type CommandItemStyle,
  type HeadlessCommandPaletteProps,
} from "../headless/commands/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale, alpha } from "../theme";
import { UIArcButton } from "./button";
import { uiarcInputFace, uiarcPanelFace, uiarcRowFace, uiarcTheme } from "./styles";

export interface UIArcCommandPaletteProps
  extends Omit<HeadlessCommandPaletteProps, "triggerStyle"> {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}

/** UIArc command palette: modal search surface with grouped command rows. */
export function UIArcCommandPalette(props: UIArcCommandPaletteProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const panelStyle = mergeStyle(
    (): StyleSpec =>
      uiarcPanelFace(t(), reduce(), {
        p: 12,
        gap: 10,
        minW: 320,
        maxW: 480,
        radius: 16,
        shadow: t().shadows.floating,
        borderWidth: 1,
        borderColor: t().border,
      }),
    props.style
  );
  const backdropStyle = mergeStyle(
    (): StyleSpec => ({
      align: "center",
      justify: "start",
      pt: 64,
      px: 16,
      bg: alpha("#000000", t().dark ? 0.5 : 0.32),
    }),
    props.backdropStyle
  );
  const inputStyle = mergeStyle(
    () => uiarcInputFace(t(), reduce(), { h: 40, minH: 40, radius: 11 }),
    props.inputStyle
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 6,
      maxH: 320,
    }),
    props.listStyle
  );
  const groupStyle = mergeStyle(
    (): StyleSpec => ({
      px: 8,
      pt: 6,
      pb: 2,
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      fontWeight: 500,
      noWrap: true,
    }),
    props.groupStyle
  );
  const itemStyle: CommandItemStyle = (item: CommandItem): StyleSpec => ({
    ...uiarcRowFace(t(), reduce(), {
      direction: "horizontal",
      align: "center",
      gap: 8,
      h: 34,
      minH: 34,
      px: 10,
    }),
    fg: item.danger ? t().danger : t().foreground,
    checked: { bg: t().accentSubtle, fg: t().foreground },
  });
  const labelStyle = mergeStyle(
    () => ({
      fontSize: TypeScale.sm,
      fontWeight: 500,
      grow: 1,
      noWrap: true,
    }),
    props.labelStyle
  );
  const descriptionStyle = mergeStyle(
    () => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      noWrap: true,
    }),
    props.descriptionStyle
  );
  const shortcutStyle = mergeStyle(
    () => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      fontFamily: "monospace",
      noWrap: true,
      shrink: 0,
    }),
    props.shortcutStyle
  );
  const emptyStyle = mergeStyle(
    () => ({
      fg: t().textMuted,
      fontSize: TypeScale.sm,
      px: 10,
      py: 12,
      noWrap: true,
    }),
    props.emptyStyle
  );
  const titleStyle = mergeStyle(
    () => ({
      fg: t().foreground,
      fontSize: TypeScale.lg,
      fontWeight: 600,
      letterSpacing: -0.2,
      noWrap: false,
    }),
    props.titleStyle
  );
  const descriptionTextStyle = mergeStyle(
    () => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      lineHeight: 1.5,
      noWrap: false,
    }),
    props.descriptionTextStyle
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fit",
      h: 38,
      minH: 38,
      px: 14,
      radius: 10,
      fontSize: TypeScale.sm,
    }),
    props.triggerStyle
  );
  const palette = (
    <HeadlessCommandPalette
      {...props}
      open={ctrl.read}
      defaultOpen={undefined}
      onOpenChange={(open: boolean) => ctrl.sync(open)}
      triggerLabel={undefined}
      style={panelStyle}
      backdropStyle={backdropStyle}
      inputStyle={inputStyle}
      listStyle={listStyle}
      groupStyle={groupStyle}
      itemStyle={props.itemStyle || itemStyle}
      labelStyle={labelStyle}
      descriptionStyle={descriptionStyle}
      shortcutStyle={shortcutStyle}
      emptyStyle={emptyStyle}
      titleStyle={titleStyle}
      descriptionTextStyle={descriptionTextStyle}
    />
  );
  if (props.triggerLabel === undefined) return palette;
  return (
    <Column style={{ w: "fill", minW: 0, gap: 8, align: "start" }}>
      <UIArcButton
        label={props.triggerLabel}
        text={() => strOf(props.triggerLabel)}
        variant="secondary"
        style={triggerStyle}
        onClick={() => ctrl.sync(true)}
      />
      {palette}
    </Column>
  );
}
