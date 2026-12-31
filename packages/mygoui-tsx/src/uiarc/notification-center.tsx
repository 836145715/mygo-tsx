import { Box, ButtonBase, Column, For, Overlay, Row, ScrollView, Show, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useValueControl } from "../headless/hooks";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale, alpha, mixOklab } from "../theme";
import { noticeToneColor } from "./feedback-display";
import { toneIconName, type FeedbackTone } from "./feedback-parts";
import { UIArcIcon } from "./icons";
import { UIArcAvatar } from "./avatar";
import { UIArcBadgeAnchor } from "./badge-anchor";
import { arcOverlaySurface, arcPopupMotion, arcShellIconFace } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface NotificationActor {
  name: string;
  src?: string;
  presence?: "online" | "offline" | "none";
}

export interface NotificationItem {
  id: string;
  title: string;
  description?: string;
  time?: string;
  tone?: FeedbackTone;
  read?: boolean;
  actor?: NotificationActor;
}

export interface UIArcNotificationCenterProps {
  notifications?: Reactive<NotificationItem[]>;
  defaultNotifications?: NotificationItem[];
  title?: Reactive<string>;
  label?: Reactive<string>;
  maxWidth?: number;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  placement?: "top" | "bottom" | "left" | "right";
  onChange?: (items: NotificationItem[]) => void;
  onMarkRead?: (id: string) => void;
  onMarkAllRead?: () => void;
  onDismiss?: (id: string) => void;
  onClearRead?: () => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asNotifications(raw: unknown): NotificationItem[] {
  return Array.isArray(raw) ? (raw as NotificationItem[]) : [];
}

/** Notification center: bell trigger + BadgeAnchor + reference 380px Overlay inbox. */
export function UIArcNotificationCenter(props: UIArcNotificationCenterProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useValueControl<NotificationItem[]>({
    value: props.notifications,
    defaultValue: props.defaultNotifications ?? [],
    onChange: props.onChange,
    normalize: (raw) => asNotifications(raw),
  });
  const openCtrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const triggerRef = createRef<NodeHandle>();
  const filterIdx = signal(0);
  const items = () => asNotifications(ctrl.read());
  const unread = () => items().filter((n) => !n.read).length;
  const readCount = () => items().length - unread();
  const markRead = (id: string, next: boolean) => {
    ctrl.sync(items().map((n) => (n.id === id ? { ...n, read: next } : n)));
    if (props.onMarkRead) props.onMarkRead(id);
  };
  const markAll = () => {
    ctrl.sync(items().map((n) => ({ ...n, read: true })));
    if (props.onMarkAllRead) props.onMarkAllRead();
  };
  const dismiss = (id: string) => {
    ctrl.sync(items().filter((n) => n.id !== id));
    if (props.onDismiss) props.onDismiss(id);
  };
  const clearRead = () => {
    ctrl.sync(items().filter((n) => !n.read));
    if (props.onClearRead) props.onClearRead();
  };
  const visible = () => (filterIdx.get() === 1 ? items().filter((n) => !n.read) : items());
  const title = () => strOf(props.title) || "Notifications";
  const label = () => strOf(props.label) || title();

  const panelStyle = mergeStyle(
    (): StyleSpec =>
      arcOverlaySurface(t(), {
        p: 0,
        gap: 0,
        w: props.maxWidth || 380,
        radius: 26,
        overflow: "clip",
      }),
    props.style
  );
  const triggerStyle = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    justify: "center",
    w: 36,
    h: 36,
    minW: 36,
    minH: 36,
    p: 0,
    radius: 18,
    borderWidth: 1,
    borderColor: openCtrl.read() ? t().borderStrong : t().border,
    bg: openCtrl.read() ? t().surfaceMuted : t().surface,
    fg: t().foreground,
    cursor: "pointer",
    hover: { bg: t().surfaceMuted, borderColor: t().borderStrong, shadow: t().shadows.resting },
    pressed: { bg: t().surfaceMuted, borderColor: t().borderStrong },
    animate: reduce()
      ? { duration: -1, colors: true, pose: true, shadow: true }
      : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true, shadow: true },
  });
  const trigger = (
    <ButtonBase
      label={label}
      role="button"
      accessExpanded={openCtrl.read}
      style={triggerStyle}
      onClick={() => openCtrl.sync(!openCtrl.read())}
    >
      <UIArcIcon name="Bell" size={17} tone="inherit" accessHidden />
    </ButtonBase>
  );
  const triggerWithBadge = (
    <Box
      ref={(handle: NodeHandle | null) => {
        triggerRef.current = handle;
      }}
      style={{ w: "fit", h: "fit", shrink: 0 }}
    >
      <UIArcBadgeAnchor
        count={() => String(unread())}
        hideZero
        max={99}
        tone="danger"
        style={{ shrink: 0 }}
      >
        {trigger}
      </UIArcBadgeAnchor>
    </Box>
  );
  const smallButtonStyle = (overrides?: StyleSpec): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    justify: "center",
    w: "fit",
    minH: 30,
    h: 30,
    px: 8,
    py: 0,
    gap: 5,
    radius: 18,
    borderWidth: 0,
    bg: "#00000000",
    fg: t().textSecondary,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.labelWeight,
    cursor: "pointer",
    hover: { bg: t().surfaceMuted, fg: t().foreground },
    pressed: { bg: t().surfaceMuted, fg: t().foreground },
    disabled: { opacity: 1, fg: t().textMuted },
    animate: reduce()
      ? { duration: -1, colors: true }
      : { spring: { ...MotionTokens.spring.snappy }, colors: true },
    ...(overrides || {}),
  });
  const segmentedButton = (active: boolean): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    justify: "center",
    w: "fit",
    minH: 30,
    h: 30,
    px: 10,
    py: 0,
    radius: 15,
    borderWidth: 1,
    borderColor: active ? t().border : "#00000000",
    bg: active ? t().surface : "#00000000",
    fg: active ? t().foreground : t().textMuted,
    fontSize: TypeScale.xs,
    fontWeight: TypeScale.labelWeight,
    cursor: "pointer",
    hover: { fg: t().foreground },
    shadow: active ? t().shadows.resting : undefined,
    animate: reduce()
      ? { duration: -1, colors: true }
      : { spring: { ...MotionTokens.spring.snappy }, colors: true },
  });
  const actionButtonStyle = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    justify: "center",
    w: "fit",
    px: 6,
    py: 2,
    radius: 6,
    borderWidth: 0,
    bg: "#00000000",
    fg: t().textMuted,
    fontSize: 11,
    fontWeight: TypeScale.labelWeight,
    cursor: "pointer",
    hover: { bg: t().surfaceMuted, fg: t().foreground },
    animate: reduce()
      ? { duration: -1, colors: true }
      : { spring: { ...MotionTokens.spring.snappy }, colors: true },
  });
  const closeStyle = (): StyleSpec => arcShellIconFace(t(), reduce(), 28, { radius: 9999 });

  return (
    <Column style={{ w: "fit", minW: 0, gap: 0, align: "start" }} hidden={props.hidden} key={props.key}>
      {triggerWithBadge}
      <Overlay
        open={openCtrl.read}
        onChange={(e: EventPayload) => openCtrl.sync(Boolean(e.value))}
        triggerMode="manual"
        anchor={triggerRef}
        placement={props.placement || "bottom"}
        align="end"
        offset={8}
        label={label}
        role="dialog"
        motion={arcPopupMotion(reduce())}
        style={panelStyle}
      >
      <Column style={{ w: "fill", minW: 0, gap: 0 }}>
        <Row
          style={() => ({
            direction: "horizontal",
            align: "center",
            justify: "spaceBetween",
            w: "fill",
            pt: 14,
            pb: 10,
            pl: 16,
            pr: 16,
          })}
        >
          <Row style={{ direction: "horizontal", align: "center", gap: 8 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.base, fontWeight: TypeScale.headingWeight, noWrap: true })}>
              {() => title()}
            </Text>
            <Row
              style={() => ({
                direction: "horizontal",
                align: "center",
                justify: "center",
                h: 20,
                minH: 20,
                px: 8,
                radius: 9999,
                borderWidth: 1,
                borderColor: t().borderSubtle,
                bg: t().surfaceMuted,
              })}
            >
              <Text style={() => ({ fg: t().textSecondary, fontSize: 11, fontWeight: TypeScale.labelWeight, fontFeatures: "tnum", noWrap: true })}>
                {() => String(unread()) + " unread"}
              </Text>
            </Row>
          </Row>
          <ButtonBase label="Close notifications" style={closeStyle} onClick={() => openCtrl.sync(false)}>
            <UIArcIcon name="X" size={15} tone="muted" accessHidden />
          </ButtonBase>
        </Row>

        <Row
          style={() => ({
            direction: "horizontal",
            align: "center",
            justify: "spaceBetween",
            w: "fill",
            pl: 16,
            pr: 16,
            pb: 12,
            gap: 8,
            borderBottomWidth: 1,
            borderColor: t().borderSubtle,
          })}
        >
          <Row
            role="group"
            label="Notification filter"
            style={() => ({
              direction: "horizontal",
              align: "center",
              p: 3,
              gap: 2,
              radius: 18,
              borderWidth: 1,
              borderColor: t().border,
              bg: t().surfaceMuted,
            })}
          >
            <ButtonBase
              label="All"
              role="tab"
              checked={() => filterIdx.get() === 0}
              accessSelected={() => filterIdx.get() === 0}
              style={() => segmentedButton(filterIdx.get() === 0)}
              onClick={() => filterIdx.set(0)}
            >
              <Text style={{ noWrap: true }}>All</Text>
            </ButtonBase>
            <ButtonBase
              label="Unread"
              role="tab"
              checked={() => filterIdx.get() === 1}
              accessSelected={() => filterIdx.get() === 1}
              style={() => segmentedButton(filterIdx.get() === 1)}
              onClick={() => filterIdx.set(1)}
            >
              <Text style={{ noWrap: true }}>Unread</Text>
            </ButtonBase>
          </Row>
          <Show when={() => unread() > 0}>
            <ButtonBase label="Mark all read" style={smallButtonStyle} onClick={markAll}>
              <UIArcIcon name="CheckCheck" size={14} tone="muted" accessHidden />
              <Text style={{ noWrap: true }}>Mark all read</Text>
            </ButtonBase>
          </Show>
        </Row>

        <ScrollView fadeEdges style={{ w: "fill", minW: 0, maxH: 310 }}>
          <Column style={{ w: "fill", minW: 0, p: 8, gap: 4 }}>
            <Show when={() => visible().length === 0}>
              <Show
                when={() => filterIdx.get() === 1 && items().length > 0}
                fallback={
                  <Column style={{ w: "fill", minW: 0, pt: 24, pb: 24, pl: 16, pr: 16, gap: 4, align: "center", justify: "center" }}>
                    <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight, noWrap: true })}>
                      All clear
                    </Text>
                    <Text style={() => ({ fg: t().textSecondary, fontSize: TypeScale.xs, noWrap: false })}>
                      New updates will appear here.
                    </Text>
                  </Column>
                }
              >
                <Column style={{ w: "fill", minW: 0, pt: 24, pb: 24, pl: 16, pr: 16, gap: 6, align: "center", justify: "center" }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight, noWrap: true })}>
                    Nothing unread
                  </Text>
                  <Text style={() => ({ fg: t().textSecondary, fontSize: TypeScale.xs, noWrap: false })}>
                    You have caught up on all notifications.
                  </Text>
                  <ButtonBase
                    label="View all"
                    style={() => ({
                      direction: "horizontal",
                      align: "center",
                      justify: "center",
                      minH: 36,
                      px: 12,
                      py: 0,
                      radius: 18,
                      borderWidth: 1,
                      borderColor: t().border,
                      bg: t().surface,
                      fg: t().foreground,
                      fontSize: TypeScale.sm,
                      fontWeight: TypeScale.labelWeight,
                      cursor: "pointer",
                      hover: { bg: t().surfaceMuted, borderColor: t().borderStrong },
                    })}
                    onClick={() => filterIdx.set(0)}
                  >
                    <Text style={{ noWrap: true }}>View all</Text>
                  </ButtonBase>
                </Column>
              </Show>
            </Show>
            <Show when={() => visible().length > 0}>
              <For each={visible} key={(n: NotificationItem) => n.id}>
                {(item: NotificationItem) => {
                  const tone: FeedbackTone = item.tone || "info";
                  const c = () => noticeToneColor(t(), tone);
                  const isRead = () => Boolean(item.read);
                  return (
                    <Row
                      style={() => ({
                        direction: "horizontal",
                        align: "start",
                        gap: 10,
                        w: "fill",
                        minW: 0,
                        p: 10,
                        radius: 14,
                        borderWidth: 1,
                        borderColor: isRead() ? "#00000000" : t().borderSubtle,
                        bg: isRead() ? "#00000000" : t().surfaceMuted,
                        hover: { bg: t().surfaceMuted },
                        animate: reduce()
                          ? { duration: -1, colors: true }
                          : { duration: MotionTokens.duration.fast, easing: MotionTokens.ease.standard, colors: true },
                      })}
                    >
                      {item.actor ? (
                        <UIArcAvatar
                          name={item.actor.name}
                          src={item.actor.src}
                          presence={item.actor.presence}
                          size="sm"
                          style={{ shrink: 0 }}
                        />
                      ) : (
                        <Row
                          style={() => ({
                            w: 28,
                            h: 28,
                            minW: 28,
                            minH: 28,
                            radius: 9999,
                            align: "center",
                            justify: "center",
                            shrink: 0,
                            bg: mixOklab(t().surface, c(), 0.12),
                            fg: c(),
                          })}
                        >
                          <UIArcIcon name={toneIconName(tone)} size={14} style={() => ({ fg: c() })} accessHidden />
                        </Row>
                      )}
                      <Column style={{ grow: 1, minW: 0, gap: 3 }}>
                        <Row style={{ direction: "horizontal", align: "center", gap: 6, w: "fill", minW: 0 }}>
                          <Text
                            style={() => ({
                              fg: t().foreground,
                              fontSize: TypeScale.sm,
                              fontWeight: TypeScale.labelWeight,
                              grow: 1,
                              minW: 0,
                              maxLines: 1,
                              noWrap: true,
                            })}
                          >
                            {item.title}
                          </Text>
                          <Show when={() => !isRead()}>
                            <Row style={{ w: 7, h: 7, minW: 7, minH: 7, radius: 9999, shrink: 0, bg: t().info }} />
                          </Show>
                          <Show when={() => Boolean(item.time)}>
                            <Text
                              style={() => ({
                                fg: t().textMuted,
                                fontSize: 11,
                                fontFeatures: "tnum",
                                noWrap: true,
                                shrink: 0,
                              })}
                            >
                              {item.time || ""}
                            </Text>
                          </Show>
                        </Row>
                        <Show when={() => Boolean(item.description)}>
                          <Text
                            style={() => ({
                              fg: t().textSecondary,
                              fontSize: TypeScale.xs,
                              lineHeight: 1.4,
                              noWrap: false,
                            })}
                          >
                            {item.description || ""}
                          </Text>
                        </Show>
                        <Row style={{ direction: "horizontal", align: "center", gap: 6, mt: 2 }}>
                          <ButtonBase
                            label={(isRead() ? "Mark unread " : "Mark read ") + item.title}
                            style={actionButtonStyle}
                            onClick={() => markRead(item.id, !isRead())}
                          >
                            <Text style={{ fontSize: 11, fontWeight: TypeScale.labelWeight, noWrap: true }}>
                              {() => (isRead() ? "Mark unread" : "Mark read")}
                            </Text>
                          </ButtonBase>
                          <ButtonBase
                            label={"Dismiss " + item.title}
                            style={actionButtonStyle}
                            onClick={() => dismiss(item.id)}
                          >
                            <Text style={{ fontSize: 11, fontWeight: TypeScale.labelWeight, noWrap: true }}>
                              Dismiss
                            </Text>
                          </ButtonBase>
                        </Row>
                      </Column>
                    </Row>
                  );
                }}
              </For>
            </Show>
          </Column>
        </ScrollView>

        <Show when={() => readCount() > 0}>
          <Row
            style={() => ({
              direction: "horizontal",
              align: "center",
              justify: "spaceBetween",
              w: "fill",
              pt: 10,
              pb: 10,
              pl: 16,
              pr: 16,
              borderTopWidth: 1,
              borderColor: t().borderSubtle,
              bg: alpha(t().surfaceMuted, 0.5),
            })}
          >
            <Text style={() => ({ fg: t().textMuted, fontSize: TypeScale.xs, fontFeatures: "tnum", noWrap: true })}>
              {() => String(readCount()) + " read"}
            </Text>
            <ButtonBase
              label="Clear read"
              style={() => smallButtonStyle({ h: 28, minH: 28 })}
              onClick={clearRead}
            >
              <Text style={{ noWrap: true }}>Clear read</Text>
            </ButtonBase>
          </Row>
        </Show>
        </Column>
      </Overlay>
    </Column>
  );
}
