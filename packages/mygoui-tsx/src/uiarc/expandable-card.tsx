import { ButtonBase, Column, Row, Show, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, Radii, TypeScale, alpha } from "../theme";
import { UIArcSeparator } from "./separator";
import { ArcChevron } from "./overlay-parts";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcExpandableCardProps {
  title: Reactive<string>;
  description?: Reactive<string>;
  /** Leading header slot rendered before the title column. */
  leading?: unknown;
  /** Footer content placed in the right-aligned action row of the details body. */
  footer?: unknown;
  children?: unknown;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  bodyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Card whose header button expands/collapses details with a spring height/opacity panel. */
export function UIArcExpandableCard(props: UIArcExpandableCardProps): unknown {
  const { t, reduce } = uiarcTheme();
  const openCtrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const triggerRef = createRef<NodeHandle>();
  const description = () => strOf(props.description);
  const inputMotion = (): StyleSpec["animate"] =>
    reduce()
      ? { duration: -1, colors: true }
      : { duration: MotionTokens.duration.fast, easing: MotionTokens.ease.standard, colors: true };

  // Reference headless.Button focus handling: Escape on the open card
  // collapses it and returns focus to the header trigger.
  const onCardKeyDown = (event: EventPayload): boolean | void => {
    const key = String(event.key || "").toLowerCase();
    const mods = event.mods;
    if (mods && ((Array.isArray(mods) && mods.length > 0) || (typeof mods === "string" && mods !== ""))) {
      return false;
    }
    if (key !== "escape" || !openCtrl.read()) return false;
    openCtrl.sync(false);
    triggerRef.current?.focus({ preventScroll: true });
    return true;
  };

  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const open = openCtrl.read();
      return {
        w: "fill",
        minW: 0,
        radius: Radii.panel,
        borderWidth: 1,
        borderColor: open ? tk.borderStrong : tk.border,
        bg: tk.surface,
        fg: tk.foreground,
        shadow: open ? tk.shadows.raised : tk.shadows.resting,
        overflow: "clip",
        shrink: 0,
        animate: reduce()
          ? { duration: -1, colors: true, shadow: true }
          : { spring: uiarcSpring("smooth"), colors: true, shadow: true },
      };
    },
    props.style
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      direction: "horizontal",
      align: "center",
      justify: "spaceBetween",
      gap: 12,
      pt: 16,
      pb: 16,
      pl: 18,
      pr: 18,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      cursor: "pointer",
      hover: { bg: alpha(t().surfaceMuted, 0.6) },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: inputMotion(),
    }),
    props.headerStyle
  );
  const panelStyle = mergeStyle(
    (): StyleSpec => {
      return {
        w: "fill",
        minW: 0,
        pt: 0,
        pr: 18,
        pb: 18,
        pl: 18,
        gap: 12,
        animate: reduce()
          ? { duration: -1, opacity: true, height: true }
          : { spring: uiarcSpring("smooth"), opacity: true, height: true },
        enter: { collapse: true, opacity: 0 },
        exit: { collapse: true, opacity: 0 },
        // The panel is removed by Show on collapse; MyGo keeps its exit
        // transition alive while the spring drives height and opacity.
        ...(reduce() ? {} : {}),
      };
    },
    props.bodyStyle
  );
  const footerRowStyle: StyleSpec = {
    direction: "horizontal",
    align: "center",
    justify: "end",
    gap: 8,
    w: "fill",
    minW: 0,
  };

  return (
    <Column
      label={props.label}
      style={style}
      hidden={props.hidden}
      key={props.key}
      onKeyDown={onCardKeyDown}
    >
      <ButtonBase
        ref={(node: NodeHandle | null) => {
          triggerRef.current = node;
        }}
        label={props.title}
        role="button"
        accessExpanded={openCtrl.read}
        disabled={props.disabled}
        style={triggerStyle}
        onClick={() => openCtrl.sync(!openCtrl.read())}
      >
        <Row style={{ direction: "horizontal", align: "center", gap: 12, grow: 1, minW: 0 }}>
          {props.leading !== undefined ? props.leading : null}
          <Column style={{ grow: 1, minW: 0, gap: 3 }}>
            <Text
              style={(): StyleSpec => ({
                fg: t().foreground,
                fontSize: TypeScale.base,
                fontWeight: TypeScale.headingWeight,
                noWrap: false,
              })}
            >
              {() => strOf(props.title)}
            </Text>
            <Show when={() => description() !== ""}>
              <Text
                style={(): StyleSpec => ({
                  fg: t().textSecondary,
                  fontSize: TypeScale.xs,
                  noWrap: false,
                })}
              >
                {() => description()}
              </Text>
            </Show>
          </Column>
        </Row>
        <ArcChevron open={openCtrl.read} reduce={reduce()} size={15} />
      </ButtonBase>
      <Show when={openCtrl.read}>
        <Column style={panelStyle}>
          <UIArcSeparator />
          {props.children}
          <Show when={() => props.footer !== undefined}>
            <Row style={footerRowStyle}>{props.footer}</Row>
          </Show>
        </Column>
      </Show>
    </Column>
  );
}
