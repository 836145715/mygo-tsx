import { Box, For, Row, Show, Text, host } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcTheme } from "./styles";

export interface UIArcToolbarBarProps {
  label?: Reactive<string>;
  leading?: unknown;
  trailing?: unknown;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  leadingStyle?: StyleSpec | (() => StyleSpec);
  trailingStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/**
 * UIArc desktop toolbar bar: reference toolbarFace (minH48, p8/12, gap8,
 * border-bottom Border, Background / transparent when vibrant).
 */
export function UIArcToolbarBar(props: UIArcToolbarBarProps = {}): unknown {
  const { t } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      let vibrant = false;
      try {
        vibrant = Boolean(host.window.vibrancy().get());
      } catch (_) {
        vibrant = false;
      }
      return {
        direction: "horizontal",
        align: "center",
        w: "fill",
        minW: 0,
        minH: 48,
        py: 8,
        px: 12,
        gap: 8,
        borderWidth: 0,
        borderBottomWidth: 1,
        borderColor: tk.border,
        bg: vibrant ? "#00000000" : tk.background,
        fg: tk.foreground,
        alignSelf: "stretch",
        shrink: 0,
      };
    },
    props.style
  );
  const contentStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      grow: 1,
      w: "fill",
      minW: 0,
      wrap: false,
    }),
    props.contentStyle
  );
  return (
    <Row
      role="toolbar"
      label={props.label ?? "Toolbar"}
      orientation="horizontal"
      style={style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={() => props.leading !== undefined && props.leading !== null}>
        <Row
          style={mergeStyle(
            (): StyleSpec => ({
              direction: "horizontal",
              align: "center",
              gap: 8,
              shrink: 0,
            }),
            props.leadingStyle
          )}
        >
          {props.leading}
        </Row>
      </Show>
      <Row style={contentStyle}>{props.children}</Row>
      <Show when={() => props.trailing !== undefined && props.trailing !== null}>
        <Row
          style={mergeStyle(
            (): StyleSpec => ({
              direction: "horizontal",
              align: "center",
              gap: 8,
              shrink: 0,
            }),
            props.trailingStyle
          )}
        >
          {props.trailing}
        </Row>
      </Show>
    </Row>
  );
}

export type StatusBarTone = "neutral" | "accent" | "success" | "warning" | "danger";

export interface StatusBarItem {
  id: string;
  label: string;
  tone?: StatusBarTone;
}

export interface UIArcStatusBarProps {
  label?: Reactive<string>;
  items?: Reactive<StatusBarItem[]>;
  leading?: unknown;
  trailing?: unknown;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asItems(raw: unknown): StatusBarItem[] {
  return Array.isArray(raw) ? (raw as StatusBarItem[]) : [];
}

/** UIArc status bar: p6/12 gap10 top border, 12/tnum muted text, wrap. */
export function UIArcStatusBar(props: UIArcStatusBarProps = {}): unknown {
  const { t } = uiarcTheme();
  const items = (): StatusBarItem[] => asItems(readReactive(props.items, []));
  const toneColor = (tone: StatusBarTone | undefined): string => {
    switch (tone) {
      case "accent":
        return t().accent;
      case "success":
        return t().success;
      case "warning":
        return t().warning;
      case "danger":
        return t().danger;
      default:
        return t().textSecondary;
    }
  };
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      let vibrant = false;
      try {
        vibrant = Boolean(host.window.vibrancy().get());
      } catch (_) {
        vibrant = false;
      }
      return {
        direction: "horizontal",
        align: "center",
        gap: 10,
        w: "fill",
        minW: 0,
        py: 6,
        px: 12,
        borderWidth: 0,
        borderTopWidth: 1,
        borderColor: tk.border,
        bg: vibrant ? "#00000000" : tk.background,
        fg: tk.textMuted,
        fontSize: TypeScale.xs,
        fontFeatures: "tnum",
        shrink: 0,
        wrap: true,
        alignSelf: "stretch",
      };
    },
    props.style
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 5,
      w: "fit",
      minW: 0,
      shrink: 0,
    }),
    props.itemStyle
  );
  const label = () => (props.label !== undefined ? strOf(props.label) : "Status bar");
  return (
    <Row
      role="status"
      label={label}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={() => props.leading !== undefined && props.leading !== null}>
        <Row style={{ direction: "horizontal", align: "center", gap: 6, shrink: 0 }}>
          {props.leading}
        </Row>
      </Show>
      <For each={() => items()} key={(item: StatusBarItem) => item.id}>
        {(item: StatusBarItem) => (
          <Row style={itemStyle}>
            <Box
              style={() => ({
                w: 6,
                h: 6,
                minW: 6,
                minH: 6,
                radius: 3,
                bg: toneColor(item.tone),
                shrink: 0,
              })}
            />
            <Text
              style={() => ({
                fg: toneColor(item.tone),
                fontSize: TypeScale.xs,
                fontWeight: TypeScale.labelWeight,
                noWrap: true,
              })}
            >
              {item.label}
            </Text>
          </Row>
        )}
      </For>
      <Row style={{ direction: "horizontal", align: "center", gap: 10, grow: 1, minW: 0, justify: "start" }}>
        {props.children}
      </Row>
      <Show when={() => props.trailing !== undefined && props.trailing !== null}>
        <Row style={{ direction: "horizontal", align: "center", gap: 6, shrink: 0 }}>
          {props.trailing}
        </Row>
      </Show>
    </Row>
  );
}
