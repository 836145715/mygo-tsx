import { ButtonBase, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../headless/hooks";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { toneColors, toneIconName, type FeedbackTone } from "./feedback-parts";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

interface NotificationItem {
  id: string;
  title: string;
  description?: string;
  time?: string;
  tone?: FeedbackTone;
  read?: boolean;
}

export interface UIArcNotificationCenterProps {
  notifications?: Reactive<NotificationItem[]>;
  defaultNotifications?: NotificationItem[];
  title?: Reactive<string>;
  label?: Reactive<string>;
  maxWidth?: number;
  onChange?: (items: NotificationItem[]) => void;
  onMarkRead?: (id: string) => void;
  onDismiss?: (id: string) => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asNotifications(raw: unknown): NotificationItem[] {
  return Array.isArray(raw) ? (raw as NotificationItem[]) : [];
}

/** Notification inbox with unread markers, mark-all-read and per-item dismiss. */
export function UIArcNotificationCenter(props: UIArcNotificationCenterProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useValueControl<NotificationItem[]>({
    value: props.notifications,
    defaultValue: props.defaultNotifications ?? [],
    onChange: props.onChange,
    normalize: (raw) => asNotifications(raw),
  });
  const items = () => asNotifications(ctrl.read());
  const unread = () => items().filter((n) => !n.read).length;
  const markRead = (id: string) => {
    ctrl.sync(items().map((n) => (n.id === id ? { ...n, read: true } : n)));
    if (props.onMarkRead) props.onMarkRead(id);
  };
  const markAll = () => {
    ctrl.sync(items().map((n) => ({ ...n, read: true })));
  };
  const dismiss = (id: string) => {
    ctrl.sync(items().filter((n) => n.id !== id));
    if (props.onDismiss) props.onDismiss(id);
  };
  const title = () => strOf(props.title) || "Notifications";
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      maxW: props.maxWidth || 360,
      gap: 0,
      radius: 16,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      overflow: "clip",
    }),
    props.style
  );
  return (
    <Column label={props.label || props.title} style={style} hidden={props.hidden} key={props.key}>
      <Row
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          direction: "horizontal",
          align: "center",
          gap: 8,
          px: 14,
          py: 10,
          bg: t().surfaceMuted,
        })}
      >
        <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: TypeScale.sm, fontWeight: 600, noWrap: true, grow: 1, minW: 0 })}>
          {() => title()}
        </Text>
        <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11.5, fontFeatures: "tnum", noWrap: true })}>
          {() => (unread() > 0 ? String(unread()) + " unread" : "All read")}
        </Text>
        <Show when={() => unread() > 0}>
          <ButtonBase
            label="Mark all read"
            style={mergeStyle(
              (): StyleSpec => ({
                w: "fit",
                h: 26,
                minH: 26,
                px: 8,
                radius: 8,
                borderWidth: 0,
                bg: "#00000000",
                fg: t().textSecondary,
                cursor: "pointer",
                fontSize: 11.5,
                fontWeight: 500,
                hover: { bg: t().surfaceHover, fg: t().foreground },
                animate: uiarcMotion(reduce()),
              })
            )}
            onClick={markAll}
          >
            <Text style={{ fontSize: 11.5, fontWeight: 500, noWrap: true }}>Mark all read</Text>
          </ButtonBase>
        </Show>
      </Row>
      <Column role="list" style={{ w: "fill", minW: 0, gap: 0 }}>
        <For each={items} key={(n: NotificationItem) => n.id}>
          {(item: NotificationItem) => {
            const tone = item.tone || "info";
            return (
              <Row
                style={(): StyleSpec => ({
                  w: "fill",
                  minW: 0,
                  direction: "horizontal",
                  align: "start",
                  gap: 8,
                  px: 12,
                  py: 10,
                  borderWidth: 0,
                  bg: item.read ? "#00000000" : toneColors(t(), tone).bg,
                  animate: uiarcMotion(reduce()),
                })}
              >
                <ButtonBase
                  label={(item.read ? "" : "Unread: ") + item.title}
                  style={(): StyleSpec => ({
                    direction: "horizontal",
                    align: "start",
                    gap: 8,
                    grow: 1,
                    minW: 0,
                    px: 0,
                    py: 0,
                    borderWidth: 0,
                    bg: "#00000000",
                    cursor: item.read ? "default" : "pointer",
                  })}
                  onClick={() => {
                    if (!item.read) markRead(item.id);
                  }}
                >
                  <Row
                    style={(): StyleSpec => ({
                      w: 8,
                      h: 8,
                      minW: 8,
                      minH: 8,
                      radius: 9999,
                      bg: item.read ? "#00000000" : toneColors(t(), tone).mark,
                      shrink: 0,
                    })}
                  />
                  <Row
                    style={(): StyleSpec => ({
                      w: 26,
                      h: 26,
                      minW: 26,
                      minH: 26,
                      radius: 9999,
                      align: "center",
                      justify: "center",
                      bg: toneColors(t(), tone).bg,
                      shrink: 0,
                    })}
                  >
                    <UIArcIcon name={toneIconName(tone)} size={14} style={() => ({ fg: toneColors(t(), tone).mark })} />
                  </Row>
                  <Column style={{ w: "fill", minW: 0, gap: 2 }}>
                    <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
                      <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 13, fontWeight: item.read ? 500 : 600, noWrap: false, grow: 1, minW: 0 })}>
                        {item.title}
                      </Text>
                      <Show when={() => Boolean(item.time)}>
                        <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11, noWrap: true, shrink: 0 })}>
                          {item.time || ""}
                        </Text>
                      </Show>
                    </Row>
                    <Show when={() => Boolean(item.description)}>
                      <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: 12.5, lineHeight: 1.4, noWrap: false })}>
                        {item.description || ""}
                      </Text>
                    </Show>
                  </Column>
                </ButtonBase>
                <ButtonBase
                  label={"Dismiss " + item.title}
                  style={mergeStyle(
                    (): StyleSpec => ({
                      w: 24,
                      h: 24,
                      minW: 24,
                      minH: 24,
                      px: 0,
                      py: 0,
                      radius: 8,
                      borderWidth: 0,
                      bg: "#00000000",
                      fg: t().textMuted,
                      cursor: "pointer",
                      hover: { bg: t().surfaceHover, fg: t().foreground },
                      animate: uiarcMotion(reduce()),
                    })
                  )}
                  onClick={() => dismiss(item.id)}
                >
                  <UIArcIcon name="X" size={12} tone="inherit" />
                </ButtonBase>
              </Row>
            );
          }}
        </For>
        <Show when={() => items().length === 0}>
          <Row style={(): StyleSpec => ({ w: "fill", align: "center", justify: "center", py: 20 })}>
            <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 13, noWrap: true })}>You are all caught up</Text>
          </Row>
        </Show>
      </Column>
    </Column>
  );
}
