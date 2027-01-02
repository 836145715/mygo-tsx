import { ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale, alpha } from "../theme";
import { uiarcControlMotion, uiarcInputMotion } from "./controls-helpers";
import { UIARC_ICONS, UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcTitleBarProps {
  label?: Reactive<string>;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  leading?: unknown;
  trailing?: unknown;
  center?: unknown;
  minHeight?: number;
  borderless?: boolean;
  embedded?: boolean;
  leadingInset?: number | (() => number);
  showWindowControls?: boolean;
  controlsPosition?: "left" | "right";
  minimizeLabel?: Reactive<string>;
  maximizeLabel?: Reactive<string>;
  closeLabel?: Reactive<string>;
  onMinimize?: () => void;
  onMaximize?: () => void;
  onClose?: () => void;
  style?: StyleSpec | (() => StyleSpec);
  leadingStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  subtitleStyle?: StyleSpec | (() => StyleSpec);
  trailingStyle?: StyleSpec | (() => StyleSpec);
  controlsStyle?: StyleSpec | (() => StyleSpec);
  controlStyle?: StyleSpec | (() => StyleSpec);
  closeControlStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/**
 * UIArc title bar: reference 52px integrated window chrome with background
 * surface, bottom hairline, centered 14px Medium title, 32px icon-button
 * window controls (14% danger hover on close) and leading/trailing groups.
 */
export function UIArcTitleBar(props: UIArcTitleBarProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const title = () => (props.title !== undefined ? strOf(props.title) : "");
  const subtitle = () => (props.subtitle !== undefined ? strOf(props.subtitle) : "");
  const label = () => (props.label !== undefined ? strOf(props.label) : title() || "Title bar");
  const minimizeLabel = () =>
    props.minimizeLabel !== undefined ? strOf(props.minimizeLabel) : "Minimize window";
  const maximizeLabel = () =>
    props.maximizeLabel !== undefined ? strOf(props.maximizeLabel) : "Maximize window";
  const closeLabel = () => (props.closeLabel !== undefined ? strOf(props.closeLabel) : "Close window");
  const showControls = () => props.showWindowControls === true;
  const controlsLeft = () => props.controlsPosition === "left";
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const barHeight = () => {
    const raw = Number(props.minHeight);
    return Number.isFinite(raw) && raw > 0 ? raw : 52;
  };
  const inset = () => {
    const raw = typeof props.leadingInset === "function" ? props.leadingInset() : props.leadingInset;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      // Reference TitleBar base face: horizontal center row, min-height
      // only, 16 DIP horizontal inset, 160ms colors transition (inputMotion).
      return {
        direction: "horizontal",
        align: "center",
        gap: 8,
        w: "fill",
        minW: 0,
        minH: barHeight(),
        shrink: 0,
        px: 16,
        pl: 16 + inset(),
        py: 0,
        bg: tk.background,
        fg: tk.foreground,
        borderWidth: 0,
        borderBottomWidth: props.borderless ? 0 : 1,
        borderColor: tk.border,
        radius: 0,
        animate: uiarcInputMotion(reduce()),
      };
    },
    props.style
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      singleLine: true,
      minW: 0,
    }),
    props.titleStyle
  );
  const centerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      gap: 8,
      grow: 1,
      minW: 0,
      shrink: 0,
    }),
    undefined
  );
  const subtitleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      noWrap: true,
    }),
    props.subtitleStyle
  );
  const leadingStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      shrink: 0,
    }),
    props.leadingStyle
  );
  const trailingStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      shrink: 0,
      maxW: "fill",
      wrap: true,
    }),
    props.trailingStyle
  );
  const controlsStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 4,
      shrink: 0,
    }),
    props.controlsStyle
  );
  const controlStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const red = reduce();
      return {
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: 32,
        minW: 32,
        h: 32,
        minH: 32,
        px: 0,
        py: 0,
        radius: 8,
        borderWidth: 0,
        bg: "#00000000",
        fg: tk.textSecondary,
        cursor: "default",
        hover: { bg: tk.surfaceMuted, fg: tk.foreground },
        pressed: { bg: tk.surfaceMuted, fg: tk.foreground, scale: 0.94 },
        disabled: { opacity: 0.45, cursor: "default" },
        animate: uiarcControlMotion(red),
      };
    },
    props.controlStyle
  );
  const closeControlStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const red = reduce();
      return {
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: 32,
        minW: 32,
        h: 32,
        minH: 32,
        px: 0,
        py: 0,
        radius: 8,
        borderWidth: 0,
        bg: "#00000000",
        fg: tk.textSecondary,
        cursor: "default",
        hover: { bg: alpha(tk.danger, 0.14), fg: tk.danger },
        // Reference windowControlButton keeps the danger ink while pressed
        // but swaps the pressed background to SurfaceMuted and scales .94.
        pressed: { bg: tk.surfaceMuted, fg: tk.danger, scale: 0.94 },
        disabled: { opacity: 0.45, cursor: "default" },
        animate: uiarcControlMotion(red),
      };
    },
    props.closeControlStyle
  );

  const controls = () => (
    <Row style={controlsStyle}>
      <ButtonBase
        label={minimizeLabel}
        role="button"
        disabled={props.disabled}
        style={controlStyle}
        onClick={() => {
          if (!disabled() && props.onMinimize) props.onMinimize();
        }}
      >
        <UIArcIcon name="Minus" size={14} />
      </ButtonBase>
      <ButtonBase
        label={maximizeLabel}
        role="button"
        disabled={props.disabled}
        style={controlStyle}
        onClick={() => {
          if (!disabled() && props.onMaximize) props.onMaximize();
        }}
      >
        <UIArcIcon name="Square" size={14} />
      </ButtonBase>
      <ButtonBase
        label={closeLabel}
        role="button"
        disabled={props.disabled}
        style={closeControlStyle}
        onClick={() => {
          if (!disabled() && props.onClose) props.onClose();
        }}
      >
        <UIArcIcon name="X" size={14} />
      </ButtonBase>
    </Row>
  );

  return (
    <Row role="banner" label={label} style={style} hidden={props.hidden} key={props.key}>
      <Show when={() => showControls() && controlsLeft()}>{controls()}</Show>
      <Show when={() => props.leading !== undefined && props.leading !== null}>
        <Row style={leadingStyle}>{props.leading}</Row>
      </Show>
      <Show
        when={() => props.center !== undefined && props.center !== null}
        fallback={
          <Show
            when={() => title() !== "" || subtitle() !== ""}
            fallback={<Row style={{ grow: 1, minW: 0 }} />}
          >
            <Row style={centerStyle}>
              <Show
                when={() => subtitle() !== ""}
                fallback={<Text style={titleStyle}>{title}</Text>}
              >
                <Column style={{ align: "center", gap: 0, minW: 0 }}>
                  <Show when={() => title() !== ""}>
                    <Text style={titleStyle}>{title}</Text>
                  </Show>
                  <Text style={subtitleStyle}>{subtitle}</Text>
                </Column>
              </Show>
            </Row>
          </Show>
        }
      >
        <Row style={centerStyle}>{props.center}</Row>
      </Show>
      <Show when={() => props.trailing !== undefined || showControls()}>
        <Row style={trailingStyle}>
          <Show when={() => props.trailing !== undefined && props.trailing !== null}>
            {props.trailing}
          </Show>
          <Show when={() => showControls() && !controlsLeft()}>{controls()}</Show>
        </Row>
      </Show>
    </Row>
  );
}

export interface UIArcSidebarToggleProps {
  collapsed: Reactive<boolean>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
}

/** Reference SidebarToggle: 36px ghost icon button toggling PanelLeftOpen/PanelLeftClose. */
export function UIArcSidebarToggle(props: UIArcSidebarToggleProps): unknown {
  const { t, reduce } = uiarcTheme();
  const label = () =>
    props.label !== undefined ? strOf(props.label) : readReactive(props.collapsed, false) ? "Expand sidebar" : "Collapse sidebar";
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const red = reduce();
      return {
        direction: "horizontal",
        align: "center",
        justify: "center",
        alignSelf: "center",
        w: 36,
        minW: 36,
        h: 36,
        minH: 36,
        px: 0,
        py: 0,
        gap: 8,
        radius: 10,
        borderWidth: 1,
        borderColor: "#00000000",
        shrink: 0,
        bg: "#00000000",
        fg: tk.textSecondary,
        cursor: "pointer",
        hover: { bg: tk.surfaceMuted, fg: tk.foreground },
        pressed: { bg: tk.surfaceMuted, fg: tk.foreground, scale: red ? 1 : 0.95 },
        disabled: { opacity: 1, fg: tk.textMuted, cursor: "default" },
        animate: uiarcControlMotion(red),
      };
    },
    props.style
  );
  return (
    <ButtonBase
      label={label}
      role="button"
      style={style}
      onClick={() => {
        const next = !Boolean(readReactive(props.collapsed, false));
        if (props.collapsed && typeof (props.collapsed as any).set === "function") {
          (props.collapsed as any).set(next);
        }
      }}
    >
      <UIArcIcon
        svg={() => Boolean(readReactive(props.collapsed, false)) ? UIARC_ICONS.PanelLeftOpen : UIARC_ICONS.PanelLeftClose}
        size={16}
        contentTransition={{ animation: { spring: { duration: 260, bounce: 0 } } }}
      />
    </ButtonBase>
  );
}
