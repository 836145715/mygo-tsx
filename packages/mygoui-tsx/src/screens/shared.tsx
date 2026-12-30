// Shared application-shell and compact control helpers for the composed
// Screens. Mirrors mygoui v0.6.0's screenAppScaffold (workspace_kit.go) and
// the gallery's compact inline controls so each screen ports the reference
// layout/content rather than a generic frame.

import {
  Box,
  ButtonBase,
  Column,
  For,
  Input,
  Row,
  ScrollView,
  Show,
  Text,
  effect,
  signal,
  windowSize,
} from "@mygo-tsx/core";
import type { Reactive, Signal, StyleSpec } from "@mygo-tsx/core";
import { UIArcAvatar } from "../uiarc/avatar";
import { UIArcButton } from "../uiarc/button";
import { UIArcCheckbox } from "../uiarc/checkbox";
import { UIArcDialog } from "../uiarc/dialog";
import { UIArcDrawer } from "../uiarc/drawer";
import { UIArcIcon } from "../uiarc/icons";
import { UIArcSelect } from "../uiarc/select";
import { UIArcInput } from "../uiarc/input";
import { HeadlessSwitch } from "../headless/index";
import { Badge } from "../components/badge";
import { alpha, type BadgeTone } from "../theme";
import { uiarcTheme, uiarcMotion } from "../uiarc/styles";
import { strOf } from "../shared/reactive";
import { ScreenIcon, type ScreenIconName } from "./icons";

export { ScreenIcon, type ScreenIconName };
export type { CompositionBaseProps } from "../blocks/shared";

export interface ScreenScaffoldLimits {
  firstMin?: number;
  firstMax?: number;
  secondMin?: number;
}

export interface ScreenToastItem {
  id: string;
  title: string;
  description?: string;
  tone?: BadgeTone;
  action?: string;
  onAction?: () => void;
}

export interface ScreenToasts {
  items: Signal<ScreenToastItem[]>;
  push: (
    toast:
      | string
      | {
          title: string;
          description?: string;
          tone?: "success" | "error" | "info" | "warning" | "neutral";
          action?: string;
          onAction?: () => void;
        }
  ) => void;
  dismiss: (id: string) => void;
}

/** Local in-frame toast queue mirroring the gallery's window.AddToast calls. */
export function useScreenToasts(): ScreenToasts {
  const items = signal<ScreenToastItem[]>([]);
  let seq = 0;
  const push: ScreenToasts["push"] = (toast) => {
    seq += 1;
    const raw = typeof toast === "string" ? { title: toast } : toast;
    const tone: BadgeTone =
      raw.tone === "error"
        ? "danger"
        : raw.tone === "warning"
        ? "warning"
        : raw.tone === "success"
        ? "success"
        : raw.tone === "info"
        ? "info"
        : "neutral";
    items.set([
      ...items.get(),
      {
        id: `t-${seq}`,
        title: raw.title,
        description: raw.description,
        tone,
        action: raw.action,
        onAction: raw.onAction,
      },
    ]);
  };
  const dismiss = (id: string) => items.set(items.get().filter((it) => it.id !== id));
  return { items, push, dismiss };
}

/** Screen-scoped theme + window width helpers. */
export function useScreenKit() {
  const { t, reduce } = uiarcTheme();
  const vp = windowSize();
  const width = () => vp.get().width;
  const phone = () => {
    const w = width();
    return w > 0 && w < 640;
  };
  return { t, reduce, width, phone };
}

/** Render queued toasts inside the frame, bottom-right. */
function ScreenToastLayer(props: { toasts: ScreenToasts }) {
  const { t } = useScreenKit();
  return (
    <Show when={() => props.toasts.items.get().length > 0}>
      <Box
        style={{
          position: "absolute",
          bottom: 12,
          right: 12,
          zIndex: 60,
          w: 318,
          maxW: "fill",
        }}
      >
        <Column style={() => ({ w: "fill", minW: 0, gap: 8 })}>
          <For each={() => props.toasts.items.get()} key={(item: ScreenToastItem) => item.id}>
            {(item: ScreenToastItem) => (
              <Row
                role="status"
                label={item.title}
                style={() => ({
                  w: "fill",
                  minW: 0,
                  direction: "horizontal",
                  align: "start",
                  gap: 10,
                  p: 10,
                  radius: 12,
                  borderWidth: 1,
                  borderColor: t().border,
                  bg: t().surfaceRaised,
                  shadow: t().shadows.floating,
                })}
              >
                <Column style={{ w: "fill", minW: 0, gap: 2, grow: 1 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 12.5, fontWeight: 500, noWrap: false })}>
                    {item.title}
                  </Text>
                  {item.description ? (
                    <Text style={() => ({ fg: t().textSecondary, fontSize: 11.5, noWrap: false })}>
                      {item.description}
                    </Text>
                  ) : null}
                </Column>
                {item.action ? (
                  <ButtonBase
                    label={item.action}
                    onClick={() => {
                      if (item.onAction) item.onAction();
                      props.toasts.dismiss(item.id);
                    }}
                    style={() => ({
                      h: 24,
                      minH: 24,
                      px: 8,
                      radius: 7,
                      borderWidth: 1,
                      borderColor: t().border,
                      bg: t().surface,
                      fg: t().foreground,
                      fontSize: 11.5,
                      fontWeight: 500,
                      cursor: "pointer",
                      hover: { bg: t().surfaceMuted },
                    })}
                  >
                    <Text style={() => ({ fg: t().foreground, fontSize: 11.5, fontWeight: 500 })}>
                      {item.action}
                    </Text>
                  </ButtonBase>
                ) : null}
                <ButtonBase
                  label={"Dismiss " + item.title}
                  onClick={() => props.toasts.dismiss(item.id)}
                  style={() => ({
                    w: 22,
                    h: 22,
                    minW: 22,
                    minH: 22,
                    p: 0,
                    radius: 6,
                    borderWidth: 0,
                    bg: "#00000000",
                    fg: t().textMuted,
                    cursor: "pointer",
                    hover: { bg: t().surfaceHover, fg: t().foreground },
                  })}
                >
                  <ScreenIcon name="X" size={12} />
                </ButtonBase>
              </Row>
            )}
          </For>
        </Column>
      </Box>
    </Show>
  );
}

export interface ScreenShellProps {
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  height?: number;
  sidebarWidth?: number;
  sidebarLimits?: ScreenScaffoldLimits;
  compactWidth?: number;
  fullWidthTitleBar?: boolean;
  brandName?: string;
  brandIcon?: ScreenIconName;
  /** Custom brand/leading content for the start bar (overrides brandName). */
  startBarLeading?: unknown;
  /** Title-bar leading content rendered after the sidebar toggle. */
  titleLeading?: unknown;
  /** Title-bar trailing content. */
  trailing?: unknown;
  /** Title bar centred title (used when titleLeading is omitted). */
  titleText?: string;
  toggleLabel?: string;
  showToggle?: boolean;
  collapseSignal?: Signal<boolean>;
  sidebar?: unknown;
  sidebarHeader?: unknown;
  sidebarFooter?: unknown;
  sidebarBackground?: StyleSpec | (() => StyleSpec);
  scrollContent?: boolean;
  scrollLabel?: string;
  content?: unknown;
  children?: unknown;
  statusBar?: unknown;
  toasts?: ScreenToasts;
  /** Content-width padding for the scroll body; defaults to the reference screen padding. */
  contentPadding?: number;
  contentGap?: number;
}

/**
 * Reference screenAppScaffold: 680px rounded-14 framed desktop app with a
 * compact <640 phone frame, integrated start bar, title bar with sidebar
 * toggle, collapsible sidebar and fade-edge vertical workspace.
 */
export function ScreenShell(props: ScreenShellProps) {
  const { t, phone } = useScreenKit();
  const vp = windowSize();
  const height = props.height === undefined ? 680 : props.height;
  const sidebarWidth = props.sidebarWidth === undefined ? 184 : props.sidebarWidth;
  const compactWidth = props.compactWidth === undefined ? 900 : props.compactWidth;
  const limits = props.sidebarLimits || {};
  const firstMin = limits.firstMin === undefined ? 150 : limits.firstMin;
  const firstMax = limits.firstMax === undefined ? 240 : limits.firstMax;
  const collapsed = props.collapseSignal || signal(false);

  const hostWidth = () => vp.get().width;
  const narrowHost = () => {
    const w = hostWidth();
    return w > 0 && w < compactWidth;
  };
  let prevNarrow = narrowHost();
  effect(() => {
    const narrow = narrowHost();
    if (narrow !== prevNarrow) {
      prevNarrow = narrow;
      collapsed.set(narrow);
    }
  });
  const isCollapsed = () => collapsed.get();

  const startBar = () => {
    if (props.startBarLeading !== undefined) return props.startBarLeading;
    if (!props.brandName && !props.brandIcon) return null;
    return (
      <Row style={{ direction: "horizontal", align: "center", gap: 7 }}>
        {props.brandIcon ? <ScreenIcon name={props.brandIcon} size={15} /> : null}
        {props.brandName ? (
          <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
            {props.brandName}
          </Text>
        ) : null}
      </Row>
    );
  };

  const toggle = () => (
    <ButtonBase
      label={props.toggleLabel || "Toggle sidebar"}
      role="button"
      onClick={() => collapsed.set(!collapsed.get())}
      style={() => ({
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: 30,
        h: 30,
        minW: 30,
        minH: 30,
        p: 0,
        radius: 10,
        borderWidth: 1,
        borderColor: "#00000000",
        bg: "#00000000",
        fg: t().textSecondary,
        cursor: "pointer",
        hover: { bg: t().surfaceMuted, fg: t().foreground },
        animate: uiarcMotion(false),
      })}
    >
      <UIArcIcon
        name={isCollapsed() ? "PanelLeftOpen" : "PanelLeftClose"}
        size={16}
        tone="inherit"
      />
    </ButtonBase>
  );

  const titleBar = () => (
    <Row
      role="banner"
      style={() => {
        const narrow = phone();
        return {
          direction: "horizontal",
          align: "center",
          gap: narrow ? 6 : 8,
          w: "fill",
          minW: 0,
          minH: 46,
          shrink: 0,
          wrap: narrow,
          p: narrow ? 8 : 0,
          px: narrow ? 8 : 12,
          py: 0,
          bg: t().background,
          borderWidth: 0,
          borderColor: t().border,
        };
      }}
    >
      <Row style={{ direction: "horizontal", align: "center", gap: 8, shrink: 0 }}>
        {props.showToggle !== false ? toggle() : null}
        {props.titleLeading !== undefined ? props.titleLeading : null}
        {props.titleLeading === undefined && props.titleText ? (
          <Text style={() => ({ fg: t().foreground, fontSize: 13.5, fontWeight: 500, noWrap: true })}>
            {props.titleText}
          </Text>
        ) : null}
      </Row>
      <Box style={{ grow: 1, minW: 0 }} />
      {props.trailing !== undefined ? (
        <Row style={{ direction: "horizontal", align: "center", gap: 6, wrap: true, minW: 0 }}>
          {props.trailing}
        </Row>
      ) : null}
    </Row>
  );

  const sidebarNode = () => (
    <Column
      label="Sidebar"
      style={() => ({
        w: "fill",
        minW: 0,
        h: "fill",
        minH: 0,
        gap: 0,
        bg: t().background,
        borderWidth: 0,
      })}
    >
      {(!props.fullWidthTitleBar && startBar() !== null) ? (
        <Row
          style={() => ({
            direction: "horizontal",
            align: "center",
            gap: 7,
            w: "fill",
            minW: 0,
            minH: 46,
            shrink: 0,
            px: 12,
            py: 0,
            bg: t().background,
          })}
        >
          {startBar()}
        </Row>
      ) : null}
      {props.sidebarHeader !== undefined ? (
        <Column style={{ w: "fill", minW: 0, shrink: 0 }}>{props.sidebarHeader}</Column>
      ) : null}
      <ScrollView
        label="Sidebar navigation"
        keepScrollbars={false}
        style={() => ({
          w: "fill",
          minW: 0,
          grow: 1,
          minH: 0,
          gap: 0,
          overflow: "scroll",
        })}
      >
        <Column style={{ w: "fill", minW: 0, gap: 6, p: 8 }}>{props.sidebar}</Column>
      </ScrollView>
      {props.sidebarFooter !== undefined ? (
        <Column
          style={() => ({
            w: "fill",
            minW: 0,
            shrink: 0,
            gap: 0,
            p: 10,
            px: 12,
            borderWidth: 0,
            borderColor: t().borderSubtle,
          })}
        >
          {props.sidebarFooter}
        </Column>
      ) : null}
    </Column>
  );

  const body = () => (
    <Row style={{ w: "fill", minW: 0, grow: 1, minH: 0, gap: 0, align: "stretch" }}>
      <Show when={() => !isCollapsed()}>
        <Column
          label="Sidebar pane"
          style={() => ({
            w: sidebarWidth,
            minW: firstMin,
            maxW: firstMax,
            h: "fill",
            minH: 0,
            shrink: 0,
            gap: 0,
            bg: t().background,
            borderWidth: 0,
            borderColor: t().border,
            ...(props.sidebarBackground ? (typeof props.sidebarBackground === "function" ? props.sidebarBackground() : props.sidebarBackground) : {}),
          })}
        >
          {sidebarNode()}
        </Column>
      </Show>
      <Column style={{ grow: 1, w: "fill", minW: 0, minH: 0, h: "fill", gap: 0 }}>
        {!props.fullWidthTitleBar ? titleBar() : null}
        {!props.fullWidthTitleBar ? (
          <Box style={() => ({ w: "fill", h: 1, minH: 1, shrink: 0, bg: t().border })} />
        ) : null}
        <Box style={{ w: "fill", minW: 0, grow: 1, minH: 0, direction: "vertical" }}>
          {props.scrollContent ? (
            <ScrollView
              label={props.scrollLabel || "Screen workspace"}
              keepScrollbars={false}
              style={() => ({
                w: "fill",
                minW: 0,
                grow: 1,
                minH: 0,
                overflow: "scroll",
                bg: t().background,
              })}
            >
              <Column
                style={() => ({
                  w: "fill",
                  minW: 0,
                  p: props.contentPadding === undefined ? 16 : props.contentPadding,
                  gap: props.contentGap === undefined ? 14 : props.contentGap,
                })}
              >
                {props.content !== undefined ? props.content : props.children}
              </Column>
            </ScrollView>
          ) : (
            <Box style={{ w: "fill", minW: 0, grow: 1, minH: 0, direction: "vertical" }}>
              {props.content !== undefined ? props.content : props.children}
            </Box>
          )}
        </Box>
        {props.statusBar !== undefined ? (
          <Row
            style={() => ({
              w: "fill",
              minW: 0,
              minH: 30,
              shrink: 0,
              px: 12,
              gap: 8,
              align: "center",
              borderWidth: 0,
              borderColor: t().border,
              bg: t().background,
            })}
          >
            {props.statusBar}
          </Row>
        ) : null}
      </Column>
    </Row>
  );

  return (
    <Box
      label={props.label || "Screen application"}
      style={() => ({ w: "fill", minW: 0, position: "relative", ...(props.style ? (typeof props.style === "function" ? props.style() : props.style) : {}) })}
    >
      <Box
        style={() => {
          const narrow = phone();
          if (narrow) {
            return {
              w: "fill",
              minW: 0,
              h: 760,
              radius: 0,
              borderWidth: 0,
              borderColor: t().border,
              bg: t().background,
              overflow: "clip",
              position: "relative",
            };
          }
          return {
            w: "fill",
            minW: 0,
            h: height,
            radius: 14,
            borderWidth: 1,
            borderColor: t().border,
            bg: t().background,
            overflow: "clip",
            position: "relative",
          };
        }}
      >
        <Column style={{ w: "fill", minW: 0, h: "fill", minH: 0, gap: 0 }}>
          {props.fullWidthTitleBar ? (
            <>
              {titleBar()}
              <Box style={() => ({ w: "fill", h: 1, minH: 1, shrink: 0, bg: t().border })} />
            </>
          ) : null}
          {body()}
        </Column>
        {props.toasts ? <ScreenToastLayer toasts={props.toasts} /> : null}
      </Box>
    </Box>
  );
}

/** Reference AvatarWith: initials avatar with optional online presence dot. */
export function ScreenAvatar(props: {
  name: string;
  size?: "sm" | "md" | "lg";
  status?: "online" | "offline";
}) {
  const { t } = useScreenKit();
  const dim = props.size === "sm" ? 28 : props.size === "lg" ? 48 : 36;
  return (
    <Box style={{ position: "relative", w: dim, h: dim, minW: dim, minH: dim, shrink: 0 }}>
      <UIArcAvatar
        name={props.name}
        size={props.size === "sm" ? "small" : props.size === "lg" ? "large" : "medium"}
        style={() => ({ w: dim, h: dim, minW: dim, minH: dim })}
      />
      {props.status === "online" ? (
        <Box
          style={() => ({
            position: "absolute",
            right: -1,
            bottom: -1,
            w: 9,
            h: 9,
            radius: 999,
            borderWidth: 1.5,
            borderColor: t().background,
            bg: t().success,
          })}
        />
      ) : null}
    </Box>
  );
}

/** Inline ratio bar (reference Width(Percent) track). */
export function MiniBar(props: { ratio: number; tone?: string; height?: number }) {
  const { t } = useScreenKit();
  const r = Math.max(0, Math.min(1, props.ratio));
  const h = props.height === undefined ? 3 : props.height;
  return (
    <Row style={() => ({ w: "fill", minW: 0, h, minH: h, radius: 999, overflow: "clip", bg: t().surfaceMuted })}>
      <Box style={() => ({ grow: Math.max(0.0001, r), h: "fill", bg: props.tone || t().tones.sky })} />
      <Box style={{ grow: Math.max(0.0001, 1 - r), h: "fill" }} />
    </Row>
  );
}

/** Compact sidebar item matching uiarc SidebarWith row metrics. */
export function SidebarItem(props: {
  label: string;
  text?: string;
  active: () => boolean;
  onClick: () => void;
  icon?: ScreenIconName;
  trailing?: unknown;
  badge?: string | number | (() => string | number);
}) {
  const { t } = useScreenKit();
  return (
    <ButtonBase
      role="button"
      label={props.label}
      onClick={props.onClick}
      style={() => ({
        direction: "horizontal",
        align: "center",
        gap: 8,
        w: "fill",
        minW: 0,
        h: 32,
        minH: 32,
        px: 9,
        py: 0,
        radius: 8,
        borderWidth: 0,
        bg: props.active() ? t().surfaceMuted : "#00000000",
        fg: props.active() ? t().foreground : t().textSecondary,
        cursor: "pointer",
        hover: { bg: props.active() ? t().surfaceMuted : t().surfaceHover, fg: t().foreground },
        animate: uiarcMotion(false),
      })}
    >
      {props.icon ? (
        <ScreenIcon name={props.icon} size={14} tone={props.active() ? "foreground" : "secondary"} />
      ) : null}
      <Text
        style={() => ({
          fg: props.active() ? t().foreground : t().textSecondary,
          fontSize: 12.5,
          fontWeight: 500,
          noWrap: true,
          grow: 1,
          minW: 0,
        })}
      >
        {props.text || props.label}
      </Text>
      {props.badge !== undefined ? (
        typeof props.badge === "function" ? (
          <CountPill label={() => String((props.badge as () => string | number)())} />
        ) : (
          <CountPill label={() => String(props.badge)} />
        )
      ) : null}
      {props.trailing !== undefined ? props.trailing : null}
    </ButtonBase>
  );
}

export function SidebarHeading(props: { text: string }) {
  const { t } = useScreenKit();
  return (
    <Text
      style={() => ({
        fg: t().textMuted,
        fontSize: 11,
        fontWeight: 500,
        px: 10,
        pt: 10,
        pb: 4,
        noWrap: true,
      })}
    >
      {props.text}
    </Text>
  );
}

export function CountPill(props: { label: () => string; tone?: "neutral" | "muted" }) {
  const { t } = useScreenKit();
  return (
    <Box
      style={() => ({
        h: 18,
        minH: 18,
        minW: 18,
        px: 6,
        radius: 999,
        align: "center",
        justify: "center",
        shrink: 0,
        borderWidth: 1,
        borderColor: t().borderSubtle,
        bg: t().surfaceMuted,
      })}
    >
      <Text style={() => ({ fg: t().textSecondary, fontSize: 10.5, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
        {() => props.label()}
      </Text>
    </Box>
  );
}

/** Small pill button used for filter chips and priority options. */
export function PillOption(props: {
  label: string;
  ariaLabel?: string;
  active: () => boolean;
  onClick: () => void;
  height?: number;
  paddingX?: number;
  fontSize?: number;
  idleMuted?: boolean;
}) {
  const { t } = useScreenKit();
  const height = props.height === undefined ? 26 : props.height;
  const padX = props.paddingX === undefined ? 10 : props.paddingX;
  const fontSize = props.fontSize === undefined ? 12 : props.fontSize;
  return (
    <ButtonBase
      role="radio"
      label={props.ariaLabel || props.label}
      checked={props.active}
      onClick={props.onClick}
      style={() => ({
        minH: height,
        h: height,
        px: padX,
        py: 0,
        radius: 999,
        borderWidth: 1,
        align: "center",
        justify: "center",
        shrink: 0,
        cursor: "pointer",
        bg: props.active() ? t().foreground : props.idleMuted ? t().surfaceMuted : t().surface,
        borderColor: props.active() ? t().foreground : t().border,
        fg: props.active() ? t().background : t().textSecondary,
        hover: props.active()
          ? { bg: t().foreground, borderColor: t().foreground }
          : { fg: t().foreground, borderColor: t().borderStrong },
        animate: uiarcMotion(false),
      })}
    >
      <Text
        style={() => ({
          fg: props.active() ? t().background : t().textSecondary,
          fontSize,
          fontWeight: 500,
          noWrap: true,
        })}
      >
        {props.label}
      </Text>
    </ButtonBase>
  );
}

/** Toggle pill with a leading icon (Compare, Diff, Elevated only). */
export function TogglePill(props: {
  label: string;
  ariaLabel?: string;
  active: () => boolean;
  onToggle: () => void;
  icon?: ScreenIconName;
  height?: number;
}) {
  const { t } = useScreenKit();
  const height = props.height === undefined ? 30 : props.height;
  return (
    <ButtonBase
      role="togglebutton"
      label={props.ariaLabel || props.label}
      checked={props.active}
      onClick={props.onToggle}
      style={() => ({
        direction: "horizontal",
        align: "center",
        gap: 6,
        h: height,
        minH: height,
        px: 10,
        py: 0,
        radius: 9,
        borderWidth: 1,
        shrink: 0,
        cursor: "pointer",
        bg: props.active() ? t().surfaceMuted : t().surface,
        borderColor: props.active() ? t().foreground : t().border,
        fg: props.active() ? t().foreground : t().textSecondary,
        hover: props.active()
          ? {}
          : { borderColor: t().borderStrong, fg: t().foreground },
        animate: uiarcMotion(false),
      })}
    >
      {props.icon ? <ScreenIcon name={props.icon} size={13.5} /> : null}
      <Text
        style={() => ({
          fg: props.active() ? t().foreground : t().textSecondary,
          fontSize: 12,
          fontWeight: 500,
          noWrap: true,
        })}
      >
        {props.label}
      </Text>
    </ButtonBase>
  );
}

/** Reference blockSegmentedControl: 32px tray, 26px items, 8px radius. */
export function SegmentedControl(props: {
  label: string;
  items: string[];
  value: Signal<number> | Signal<string>;
  style?: StyleSpec | (() => StyleSpec);
}) {
  const { t } = useScreenKit();
  const selectedIndex = (): number => {
    const raw = props.value.get() as string | number;
    if (typeof raw === "number") return raw;
    return props.items.indexOf(raw);
  };
  const choose = (index: number) => {
    const raw = props.value.get() as string | number;
    if (typeof raw === "number") (props.value as Signal<number>).set(index);
    else (props.value as Signal<string>).set(props.items[index]);
  };
  return (
    <Row
      role="radiogroup"
      label={props.label}
      style={() => ({
        direction: "horizontal",
        align: "center",
        gap: 2,
        h: 32,
        minH: 32,
        p: 2,
        radius: 10,
        w: "fit",
        bg: t().surfaceHover,
        shrink: 0,
        ...(props.style ? (typeof props.style === "function" ? props.style() : props.style) : {}),
      })}
    >
      <For each={() => props.items} key={(item: string) => item}>
        {(item: string, index: number) => {
          const active = () => selectedIndex() === index;
          return (
            <ButtonBase
              role="radio"
              label={item}
              checked={active}
              onClick={() => choose(index)}
              style={() => ({
                minH: 26,
                h: 26,
                px: 10,
                py: 0,
                radius: 8,
                borderWidth: 0,
                align: "center",
                justify: "center",
                shrink: 0,
                cursor: "pointer",
                bg: active() ? t().surface : "#00000000",
                fg: active() ? t().foreground : t().textSecondary,
                shadow: active() ? t().shadows.resting : undefined,
                hover: { fg: t().foreground },
                animate: uiarcMotion(false),
              })}
            >
              <Text
                style={() => ({
                  fg: active() ? t().foreground : t().textSecondary,
                  fontSize: 12,
                  fontWeight: 500,
                  noWrap: true,
                })}
              >
                {item}
              </Text>
            </ButtonBase>
          );
        }}
      </For>
    </Row>
  );
}

/** Reference TabsUnderline: underline tabs with active foreground bar. */
export function TabsUnderline(props: {
  label: string;
  items: string[];
  value: Signal<number> | Signal<string>;
  style?: StyleSpec | (() => StyleSpec);
  fontSize?: number;
}) {
  const { t } = useScreenKit();
  const selectedIndex = (): number => {
    const raw = props.value.get() as string | number;
    if (typeof raw === "number") return raw;
    return props.items.indexOf(raw);
  };
  const choose = (index: number) => {
    const raw = props.value.get() as string | number;
    if (typeof raw === "number") (props.value as Signal<number>).set(index);
    else (props.value as Signal<string>).set(props.items[index]);
  };
  return (
    <Row
      role="tablist"
      label={props.label}
      style={() => ({
        direction: "horizontal",
        align: "center",
        gap: 14,
        w: "fill",
        minW: 0,
        borderWidth: 0,
        borderColor: t().border,
        ...(props.style ? (typeof props.style === "function" ? props.style() : props.style) : {}),
      })}
    >
      <For each={() => props.items} key={(item: string) => item}>
        {(item: string, index: number) => {
          const active = () => selectedIndex() === index;
          return (
            <ButtonBase
              role="tab"
              label={item}
              checked={active}
              onClick={() => choose(index)}
              style={() => ({
                direction: "vertical",
                align: "center",
                justify: "spaceBetween",
                h: 32,
                minH: 32,
                px: 2,
                pb: 6,
                pt: 0,
                gap: 0,
                borderWidth: 0,
                bg: "#00000000",
                shrink: 0,
                cursor: "pointer",
              })}
            >
              <Text
                style={() => ({
                  fg: active() ? t().foreground : t().textSecondary,
                  fontSize: props.fontSize === undefined ? 12.5 : props.fontSize,
                  fontWeight: 500,
                  noWrap: true,
                })}
              >
                {item}
              </Text>
              <Box
                style={() => ({
                  w: "fill",
                  h: 2,
                  minH: 2,
                  radius: 1,
                  bg: active() ? t().foreground : "#00000000",
                })}
              />
            </ButtonBase>
          );
        }}
      </For>
    </Row>
  );
}

/** Search field with muted magnifier, compact reference styling. */
export function SearchInput(props: {
  label: string;
  placeholder?: string;
  value: Signal<string>;
  style?: StyleSpec | (() => StyleSpec);
  height?: number;
}) {
  const { t } = useScreenKit();
  const height = props.height === undefined ? 32 : props.height;
  return (
    <Row
      style={() => ({
        direction: "horizontal",
        align: "center",
        gap: 6,
        w: "fill",
        minW: 0,
        h: height,
        minH: height,
        px: 9,
        radius: 10,
        borderWidth: 1,
        borderColor: t().border,
        bg: t().surface,
        ...(props.style ? (typeof props.style === "function" ? props.style() : props.style) : {}),
      })}
    >
      <ScreenIcon name="Search" size={14} tone="muted" />
      <Input
        label={props.label}
        placeholder={props.placeholder}
        value={() => props.value.get()}
        onChange={(e: { value?: unknown }) => props.value.set(String(e.value === undefined ? "" : e.value))}
        style={() => ({
          w: "fill",
          minW: 0,
          grow: 1,
          h: height - 4,
          minH: height - 4,
          px: 0,
          py: 0,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().foreground,
          placeholderColor: t().textMuted,
          fontSize: 12.5,
          cursor: "text",
        })}
      />
    </Row>
  );
}

/** Text input with Field label/error; wraps UIArcField + UIArcInput. */
export function ScreenField(props: {
  label: string;
  value: Signal<string>;
  placeholder?: string;
  error?: Signal<string>;
  description?: string;
  multiline?: boolean;
  rows?: number;
  style?: StyleSpec | (() => StyleSpec);
  onSubmit?: () => void;
}) {
  const { t } = useScreenKit();
  return (
    <Column style={() => ({ w: "fill", minW: 0, gap: 6, ...(props.style ? (typeof props.style === "function" ? props.style() : props.style) : {}) })}>
      <Text style={() => ({ fg: t().foreground, fontSize: 12.5, fontWeight: 500, noWrap: true })}>
        {props.label}
      </Text>
      {props.description ? (
        <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, noWrap: false })}>
          {props.description}
        </Text>
      ) : null}
      <UIArcInput
        label={props.label}
        placeholder={props.placeholder}
        value={props.value}
        multiline={props.multiline}
        rows={props.rows}
        onSubmit={() => {
          if (props.onSubmit) props.onSubmit();
        }}
        style={props.multiline ? { h: "fit", minH: 96, py: 8 } : { h: 36, minH: 36 }}
      />
      {props.error ? (
        <Show when={() => props.error!.get() !== ""}>
          <Text style={() => ({ fg: t().danger, fontSize: 12, noWrap: false })}>
            {() => props.error!.get()}
          </Text>
        </Show>
      ) : null}
    </Column>
  );
}

/** Labelled select with compact trigger matching the reference 32-36px fields. */
export function ScreenSelect(props: {
  label: string;
  options: string[];
  value: Signal<string>;
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  placeholder?: string;
  onChange?: (value: string) => void;
}) {
  const { t } = useScreenKit();
  return (
    <UIArcSelect
      label={props.label}
      options={props.options}
      value={props.value}
      placeholder={props.placeholder}
      onChange={props.onChange}
      style={props.style || { w: "fill", maxW: "fill" }}
      triggerStyle={
        props.triggerStyle || {
          h: 34,
          minH: 34,
          px: 10,
          radius: 9,
          borderColor: t().border,
          bg: t().surface,
          fontSize: 12.5,
        }
      }
    />
  );
}

/** Labelled field wrapping a select. */
export function ScreenSelectField(props: {
  label: string;
  options: string[];
  value: Signal<string>;
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  onChange?: (value: string) => void;
}) {
  const { t } = useScreenKit();
  return (
    <Column style={() => ({ w: "fill", minW: 0, gap: 6, ...(props.style ? (typeof props.style === "function" ? props.style() : props.style) : {}) })}>
      <Text style={() => ({ fg: t().foreground, fontSize: 12.5, fontWeight: 500, noWrap: true })}>
        {props.label}
      </Text>
      <ScreenSelect
        label={props.label}
        options={props.options}
        value={props.value}
        style={{ w: "fill", maxW: "fill" }}
        triggerStyle={props.triggerStyle}
        onChange={props.onChange}
      />
    </Column>
  );
}

/** Borderless track switch with accessible label (no duplicated row text). */
export function ToggleSwitch(props: {
  label: string;
  checked: Signal<boolean>;
  onChange?: (value: boolean) => void;
  disabled?: boolean;
}) {
  const { t, reduce } = useScreenKit();
  return (
    <HeadlessSwitch
      label={props.label}
      checked={props.checked}
      onChange={props.onChange}
      disabled={props.disabled}
      style={() => ({ w: "fit", h: "fit", p: 0, gap: 0, shrink: 0, cursor: "pointer", borderWidth: 0, bg: "#00000000" })}
    >
      {(state: { checked: () => boolean }) => (
        <Row
          style={() => ({
            direction: "horizontal",
            align: "center",
            justify: state.checked() ? "end" : "start",
            w: 38,
            h: 22,
            minW: 38,
            minH: 22,
            p: 3,
            radius: 11,
            shrink: 0,
            bg: state.checked() ? t().accent : t().textMuted,
            animate: { duration: reduce() ? 0 : 160, easing: "easeOut", colors: true },
          })}
        >
          <Box
            style={() => ({
              w: 16,
              h: 16,
              radius: 8,
              shrink: 0,
              bg: state.checked() ? t().accentForeground : t().background,
            })}
          />
        </Row>
      )}
    </HeadlessSwitch>
  );
}

/** Native core Checkbox with a compact row wrapper. */
export function CheckboxRow(props: {
  label: string;
  checked: Signal<boolean>;
  onChange?: (checked: boolean) => void;
  description?: string;
  style?: StyleSpec | (() => StyleSpec);
}) {
  return (
    <UIArcCheckbox
      label={props.label}
      checked={props.checked}
      onChange={props.onChange}
      description={props.description}
      style={props.style}
    />
  );
}

/** UsageMeter equivalent: label + value, tone-aware progress track. */
export function UsageMeter(props: {
  label: string;
  value: number | (() => number);
  max?: number;
  unit?: string;
  warnAt?: number;
  dangerAt?: number;
  style?: StyleSpec | (() => StyleSpec);
}) {
  const { t } = useScreenKit();
  const read = (): number => (typeof props.value === "function" ? props.value() : props.value);
  const max = props.max === undefined || props.max <= 0 ? 100 : props.max;
  const ratio = () => Math.max(0, Math.min(1, read() / max));
  const fillColor = () => {
    const r = ratio();
    if (props.dangerAt !== undefined && r >= props.dangerAt) return t().danger;
    if (props.warnAt !== undefined && r >= props.warnAt) return t().warning;
    return t().foreground;
  };
  const formatValue = () => {
    const v = read();
    const shown = Number.isInteger(v) ? String(v) : v.toFixed(1);
    return `${shown}${props.unit ? (props.unit === "%" ? "%" : " " + props.unit) : ""}`;
  };
  return (
    <Column
      style={() => ({
        w: "fill",
        minW: 0,
        gap: 6,
        ...(props.style ? (typeof props.style === "function" ? props.style() : props.style) : {}),
      })}
    >
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
        <Text style={() => ({ fg: t().textSecondary, fontSize: 12.5, fontWeight: 500, noWrap: true })}>
          {props.label}
        </Text>
        <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
          {() => formatValue()}
        </Text>
      </Row>
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          h: 6,
          minH: 6,
          radius: 999,
          bg: t().surfaceMuted,
          overflow: "clip",
        })}
      >
        <Box style={() => ({ grow: Math.max(0.0001, ratio()), h: "fill", bg: fillColor() })} />
        <Box style={() => ({ grow: Math.max(0.0001, 1 - ratio()), h: "fill" })} />
      </Row>
    </Column>
  );
}

/** Progress bar equivalent used by goals/project completion. */
export function ProgressBar(props: {
  value: number | (() => number);
  label?: string;
  showLabel?: boolean;
  tone?: "accent" | "success" | "warning";
}) {
  const { t } = useScreenKit();
  const read = (): number => (typeof props.value === "function" ? props.value() : props.value);
  const ratio = () => Math.max(0, Math.min(1, read()));
  const color = () =>
    props.tone === "success" ? t().success : props.tone === "warning" ? t().warning : t().accent;
  return (
    <Column style={{ w: "fill", minW: 0, gap: 6 }}>
      {props.label && props.showLabel !== false ? (
        <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween" }}>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12.5, fontWeight: 500, noWrap: true })}>
            {props.label}
          </Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, fontFeatures: "tnum", noWrap: true })}>
            {() => `${Math.round(ratio() * 100)}%`}
          </Text>
        </Row>
      ) : null}
      <Row style={() => ({ w: "fill", h: 6, minH: 6, radius: 999, bg: t().surfaceMuted, overflow: "clip" })}>
        <Box style={() => ({ grow: Math.max(0.0001, ratio()), h: "fill", bg: color() })} />
        <Box style={() => ({ grow: Math.max(0.0001, 1 - ratio()), h: "fill" })} />
      </Row>
    </Column>
  );
}

/** Reference Surface panel. */
export function ScreenSurface(props: {
  label?: Reactive<string>;
  padding?: number;
  gap?: number;
  radius?: number;
  borderSubtle?: boolean;
  muted?: boolean;
  raised?: boolean;
  shadow?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  children?: unknown;
}) {
  const { t } = useScreenKit();
  return (
    <Column
      label={props.label}
      style={() => ({
        w: "fill",
        minW: 0,
        p: props.padding === undefined ? 0 : props.padding,
        gap: props.gap === undefined ? 0 : props.gap,
        radius: props.radius === undefined ? 16 : props.radius,
        borderWidth: 1,
        borderColor: props.muted ? t().borderSubtle : t().border,
        bg: props.raised ? t().surfaceRaised : props.muted ? t().surfaceMuted : t().surface,
        shadow: props.shadow ? t().shadows.resting : undefined,
        animate: { colors: true },
        ...(props.style ? (typeof props.style === "function" ? props.style() : props.style) : {}),
      })}
    >
      {props.children}
    </Column>
  );
}

/** Reference StatCard strip tile (kit.StatCard) used by screen stat strips. */
export function StatCard(props: {
  label: string;
  value: Reactive<string>;
  caption?: Reactive<string>;
  delta?: Reactive<string>;
  basis?: number;
  minWidth?: number;
  padding?: number;
}) {
  const { t } = useScreenKit();
  const basis = props.basis === undefined ? 170 : props.basis;
  const minW = props.minWidth === undefined ? 130 : props.minWidth;
  const padding = props.padding === undefined ? 14 : props.padding;
  return (
    <ScreenSurface padding={padding} gap={6} radius={12} style={{ grow: basis, minW: minW }}>
      <Text style={() => ({ fg: t().textSecondary, fontSize: 12.5, noWrap: true })}>{props.label}</Text>
      <Row style={{ direction: "horizontal", align: "baseline", gap: 8, wrap: true }}>
        <Text style={() => ({ fg: t().foreground, fontSize: 22, fontWeight: 500, fontFeatures: "tnum", letterSpacing: -0.5, noWrap: true })}>
          {() => strOf(props.value)}
        </Text>
        {props.delta ? (
          <Text style={() => ({ fg: t().success, fontSize: 12, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
            {() => strOf(props.delta as Reactive<string>)}
          </Text>
        ) : null}
      </Row>
      {props.caption ? (
        <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, noWrap: false })}>
          {() => strOf(props.caption as Reactive<string>)}
        </Text>
      ) : null}
    </ScreenSurface>
  );
}

/** Reference Card: radius 26, p 20, gap 16, title 18 medium, description. */
export function ScreenCard(props: {
  title?: string;
  description?: string;
  trailing?: unknown;
  padding?: number;
  gap?: number;
  radius?: number;
  style?: StyleSpec | (() => StyleSpec);
  children?: unknown;
}) {
  const { t } = useScreenKit();
  return (
    <Column
      style={() => ({
        w: "fill",
        minW: 0,
        p: props.padding === undefined ? 20 : props.padding,
        gap: props.gap === undefined ? 16 : props.gap,
        radius: props.radius === undefined ? 26 : props.radius,
        borderWidth: 1,
        borderColor: t().border,
        bg: t().surface,
        shadow: t().shadows.resting,
        ...(props.style ? (typeof props.style === "function" ? props.style() : props.style) : {}),
      })}
    >
      {props.title || props.description || props.trailing !== undefined ? (
        <Column style={{ w: "fill", minW: 0, gap: 4 }}>
          {props.title || props.trailing !== undefined ? (
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 10 }}>
              {props.title ? (
                <Text style={() => ({ fg: t().foreground, fontSize: 18, fontWeight: 500, noWrap: false, grow: 1, minW: 0 })}>
                  {props.title}
                </Text>
              ) : (
                <Box style={{ grow: 1 }} />
              )}
              {props.trailing !== undefined ? props.trailing : null}
            </Row>
          ) : null}
          {props.description ? (
            <Text style={() => ({ fg: t().textSecondary, fontSize: 14, noWrap: false })}>
              {props.description}
            </Text>
          ) : null}
        </Column>
      ) : null}
      {props.children}
    </Column>
  );
}

/** Reference PropertyList (Surface with padding 16 gap 12). */
export function PropertyList(props: {
  padding?: number;
  gap?: number;
  radius?: number;
  muted?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  children?: unknown;
}) {
  return (
    <ScreenSurface
      padding={props.padding === undefined ? 16 : props.padding}
      gap={props.gap === undefined ? 12 : props.gap}
      radius={props.radius === undefined ? 16 : props.radius}
      muted={props.muted}
      style={props.style}
    >
      {props.children}
    </ScreenSurface>
  );
}

export function Separator() {
  const { t } = useScreenKit();
  return <Box style={() => ({ w: "fill", h: 1, minH: 1, shrink: 0, bg: t().borderSubtle })} />;
}

export function KeyValue(props: {
  label: string;
  value: Reactive<string>;
  mono?: boolean;
}) {
  const { t } = useScreenKit();
  return (
    <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 12 }}>
      <Text style={() => ({ fg: t().textMuted, fontSize: 14, noWrap: true, shrink: 0 })}>{props.label}</Text>
      <Text
        style={() => ({
          fg: t().foreground,
          fontSize: 14,
          fontWeight: 500,
          fontFeatures: "tnum",
          fontFamily: props.mono ? "monospace" : undefined,
          noWrap: true,
          grow: 1,
          minW: 0,
          justify: "end",
        })}
      >
        {() => strOf(props.value)}
      </Text>
    </Row>
  );
}

export function ScreenBadge(props: {
  tone?: BadgeTone;
  pill?: boolean;
  size?: "small" | "medium" | "large";
  children: Reactive<string> | string;
}) {
  return (
    <Badge tone={props.tone || "neutral"} size={props.size || "small"} pill={props.pill}>
      {props.children}
    </Badge>
  );
}

export function FieldError(props: { error: Signal<string> }) {
  const { t } = useScreenKit();
  return (
    <Show when={() => props.error.get() !== ""}>
      <Text style={() => ({ fg: t().danger, fontSize: 12, noWrap: false })}>
        {() => props.error.get()}
      </Text>
    </Show>
  );
}

/** Reference EmptyState card. */
export function EmptyState(props: {
  title: string;
  description?: string;
  action?: unknown;
  style?: StyleSpec | (() => StyleSpec);
}) {
  const { t } = useScreenKit();
  return (
    <Column
      role="group"
      label={props.title}
      style={() => ({
        w: "fill",
        minW: 0,
        p: 28,
        gap: 10,
        radius: 16,
        borderWidth: 1,
        borderColor: t().border,
        bg: t().surface,
        align: "center",
        justify: "center",
        ...(props.style ? (typeof props.style === "function" ? props.style() : props.style) : {}),
      })}
    >
      <Box
        style={() => ({
          w: 44,
          h: 44,
          radius: 999,
          align: "center",
          justify: "center",
          shrink: 0,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
        })}
      >
        <ScreenIcon name="Inbox" size={20} tone="secondary" />
      </Box>
      <Column style={{ maxW: 288, minW: 0, gap: 6, align: "center" }}>
        <Text style={() => ({ fg: t().foreground, fontSize: 16, fontWeight: 500, noWrap: false })}>
          {props.title}
        </Text>
        {props.description ? (
          <Row style={{ w: "fill", justify: "center" }}>
            <Text style={() => ({ fg: t().textSecondary, fontSize: 14, noWrap: false })}>
              {props.description}
            </Text>
          </Row>
        ) : null}
      </Column>
      {props.action ? <Row style={{ gap: 10, wrap: true, justify: "center" }}>{props.action}</Row> : null}
    </Column>
  );
}

/** Reference modal close X button (top-right of dialog/drawer header). */
export function ModalClose(props: { label?: string; onClose: () => void }) {
  const { t } = useScreenKit();
  return (
    <ButtonBase
      role="button"
      label={props.label || "Close"}
      onClick={props.onClose}
      style={() => ({
        w: 28,
        h: 28,
        minW: 28,
        minH: 28,
        p: 0,
        radius: 10,
        align: "center",
        justify: "center",
        shrink: 0,
        borderWidth: 1,
        borderColor: t().border,
        bg: alpha(t().surfaceMuted, t().dark ? 0.45 : 0.55),
        fg: t().textSecondary,
        cursor: "pointer",
        hover: { bg: t().surfaceMuted, borderColor: t().borderStrong, fg: t().foreground },
        pressed: { bg: t().surfacePressed },
      })}
    >
      <ScreenIcon name="X" size={14} />
    </ButtonBase>
  );
}

/** Controlled modal dialog with reference width/title/description and footer slot. */
export function ScreenDialog(props: {
  open: Signal<boolean>;
  title: string;
  description?: string;
  label?: string;
  width?: number;
  footer?: unknown;
  children?: unknown;
}) {
  const { t } = useScreenKit();
  return (
    <UIArcDialog
      open={props.open}
      onOpenChange={(open: boolean) => {
        if (!open) props.open.set(false);
      }}
      label={props.label || props.title}
      showClose={false}
      style={() => ({
        w: props.width === undefined ? 420 : props.width,
        maxW: "fill",
        p: 20,
        gap: 12,
        radius: 18,
        borderColor: t().border,
        bg: t().surface,
      })}
    >
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", justify: "spaceBetween", gap: 10 }}>
        <Column style={{ grow: 1, minW: 0, gap: 4 }}>
          <Text style={() => ({ fg: t().foreground, fontSize: 18, fontWeight: 500, letterSpacing: -0.2, noWrap: false })}>
            {props.title}
          </Text>
          {props.description ? (
            <Text style={() => ({ fg: t().textSecondary, fontSize: 13.5, lineHeight: 1.45, noWrap: false })}>
              {props.description}
            </Text>
          ) : null}
        </Column>
        <ModalClose onClose={() => props.open.set(false)} />
      </Row>
      {props.children}
      {props.footer !== undefined ? (
        <Row
          style={{
            w: "fill",
            minW: 0,
            direction: "horizontal",
            align: "center",
            justify: "end",
            gap: 8,
            wrap: true,
          }}
        >
          {props.footer}
        </Row>
      ) : null}
    </UIArcDialog>
  );
}

/** Controlled edge drawer matching reference ModalOptions drawer usage. */
export function ScreenDrawer(props: {
  open: Signal<boolean>;
  title: string;
  label?: string;
  width?: number;
  children?: unknown;
}) {
  const { t } = useScreenKit();
  return (
    <UIArcDrawer
      open={props.open}
      onOpenChange={(open: boolean) => {
        if (!open) props.open.set(false);
      }}
      label={props.label || props.title}
      showClose={false}
      style={() => ({
        w: props.width === undefined ? 380 : props.width,
        maxW: "fill",
        p: 18,
        gap: 12,
        borderColor: t().border,
        bg: t().surface,
      })}
    >
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
        <Text style={() => ({ fg: t().foreground, fontSize: 17, fontWeight: 500, grow: 1, minW: 0, noWrap: false })}>
          {props.title}
        </Text>
        <ModalClose onClose={() => props.open.set(false)} />
      </Row>
      {props.children}
    </UIArcDrawer>
  );
}

/** Compact row button with reference 30px titlebar size override. */
export function TitleButton(props: {
  text: string | (() => string);
  onClick: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  leading?: ScreenIconName;
  disabled?: Reactive<boolean>;
  label?: string;
}) {
  return (
    <UIArcButton
      text={props.text}
      label={props.label}
      variant={props.variant || "secondary"}
      size="small"
      disabled={props.disabled}
      onClick={props.onClick}
      leading={props.leading ? <ScreenIcon name={props.leading} size={13} /> : undefined}
      style={{ minH: 30, h: 30, radius: 9, px: 10, fontSize: 12 }}
    />
  );
}

/** Popup pill button for dialog footer/primary actions. */
export function DialogButton(props: {
  text: string;
  onClick: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
  style?: StyleSpec | (() => StyleSpec);
}) {
  return (
    <UIArcButton
      text={props.text}
      label={props.text}
      variant={props.variant || "secondary"}
      size="small"
      disabled={props.disabled}
      onClick={props.onClick}
      style={props.style}
    />
  );
}

/** Shared KPI card from workspace_kit.go galleryKPICard. */
export function KpiCard(props: {
  title: string;
  ariaLabel?: string;
  value: () => string;
  delta?: () => string;
  dir?: () => number;
  positive?: () => boolean;
  selected?: () => boolean;
  onClick?: () => void;
  basis?: number;
  minWidth?: number;
  children?: unknown;
}) {
  const { t } = useScreenKit();
  const basis = props.basis === undefined ? 220 : props.basis;
  const minW = props.minWidth === undefined ? 160 : props.minWidth;
  const selected = props.selected;
  return (
    <ButtonBase
      role={selected ? "radio" : "button"}
      label={props.ariaLabel || props.title}
      checked={selected}
      onClick={props.onClick}
      style={() => ({
        direction: "vertical",
        align: "start",
        grow: basis,
        minW,
        p: 12,
        px: 14,
        gap: 6,
        radius: 12,
        borderWidth: 1,
        cursor: "pointer",
        bg: selected && selected() ? t().surfaceMuted : t().surface,
        borderColor: selected && selected() ? t().foreground : t().border,
        hover: selected && selected()
          ? { bg: t().surfaceMuted, borderColor: t().foreground }
          : { bg: t().surfaceMuted, borderColor: t().borderStrong },
        animate: uiarcMotion(false),
      })}
    >
      <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true, w: "fill" })}>
        {props.title}
      </Text>
      <Row style={{ direction: "horizontal", align: "baseline", gap: 8, wrap: true }}>
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: 22,
            fontWeight: 500,
            fontFeatures: "tnum",
            letterSpacing: -0.5,
            noWrap: true,
          })}
        >
          {() => props.value()}
        </Text>
        {props.delta && props.dir && props.positive ? (
          <DeltaInline delta={props.delta} dir={props.dir} positive={props.positive} />
        ) : null}
      </Row>
      {props.children}
    </ButtonBase>
  );
}

/** Directional delta: TrendingUp/Down/ArrowRight + 12px medium tnum text. */
export function DeltaInline(props: { delta: () => string; dir: () => number; positive: () => boolean }) {
  const { t } = useScreenKit();
  const color = () => {
    if (props.dir() === 0) return t().textMuted;
    return props.positive() ? t().success : t().danger;
  };
  const icon = () => (props.dir() === 1 ? "TrendingUp" : props.dir() === -1 ? "TrendingDown" : "ArrowRight");
  return (
    <Row style={{ direction: "horizontal", align: "center", gap: 4, shrink: 0 }}>
      <ScreenIcon name={icon()} size={13} style={() => ({ fg: color() })} />
      <Text
        style={() => ({
          fg: color(),
          fontSize: 12,
          fontWeight: 500,
          fontFeatures: "tnum",
          noWrap: true,
        })}
      >
        {() => props.delta()}
      </Text>
    </Row>
  );
}

export function formatIntComma(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function formatMoneyComma(v: number): string {
  let whole = Math.trunc(v);
  let cents = Math.trunc((v - whole) * 100 + 0.5);
  if (cents >= 100) {
    whole += 1;
    cents -= 100;
  }
  return `${formatIntComma(whole)}.${String(cents).padStart(2, "0")}`;
}

export function pageSlug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Split layout: main + inspector columns with reference basis/minWidth. */
export function SplitLayout(props: {
  main: unknown;
  inspector: unknown;
  mainBasis?: number;
  inspectorBasis?: number;
  padding?: number;
  gap?: number;
}) {
  const mainBasis = props.mainBasis === undefined ? 390 : props.mainBasis;
  const inspectorBasis = props.inspectorBasis === undefined ? 236 : props.inspectorBasis;
  const padding = props.padding === undefined ? 16 : props.padding;
  const gap = props.gap === undefined ? 14 : props.gap;
  return (
    <Row
      style={{
        direction: "horizontal",
        wrap: true,
        align: "start",
        w: "fill",
        minW: 0,
        p: padding,
        gap,
      }}
    >
      <Column style={{ grow: mainBasis, minW: 260, gap: 12 }}>{props.main}</Column>
      <Column style={{ grow: inspectorBasis, minW: 220, maxW: 340, gap: 12 }}>
        {props.inspector}
      </Column>
    </Row>
  );
}

/** Compact status pair used in sidebars/footers. */
export function MetaText(props: { children: Reactive<string> | string; muted?: boolean }) {
  const { t } = useScreenKit();
  return (
    <Text
      style={() => ({
        fg: props.muted === false ? t().textSecondary : t().textMuted,
        fontSize: 11.5,
        fontFeatures: "tnum",
        noWrap: false,
      })}
    >
      {props.children}
    </Text>
  );
}
