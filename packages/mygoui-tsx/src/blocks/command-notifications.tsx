import { Box, Column, For, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton } from "../uiarc/button";
import { UIArcButtonGroup } from "../uiarc/button-group";
import { UIArcNotificationCenter } from "../uiarc/notification-center";
import { UIArcPopover } from "../uiarc/popover";
import { UIArcShortcutRecorder } from "../uiarc/shortcut-recorder";
import { UIArcToolbarBar } from "../uiarc/toolbar-status-bar";
import {
  BlockFrame,
  BlockIcon,
  BlockKeyValue,
  BlockMuted,
  BlockPropertyList,
  BlockSeparator,
  BlockToastOutlet,
  TogglePill,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface CommandNotificationsBlockProps extends CompositionBaseProps {}

interface NotificationRow {
  id: string;
  title: string;
  description?: string;
  time?: string;
  tone?: "success" | "info" | "warning" | "danger" | "neutral";
  read?: boolean;
}

const VIEWS = ["Workspace ready", "Recent deployments", "Audit stream", "Shortcut map"];

export function CommandNotificationsBlock(props: CommandNotificationsBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const shortcut = signal("Cmd+Shift+P");
  const notifOpen = signal(false);
  const histIdx = signal(0);
  const unreadOnly = signal(false);
  const notifications = signal<NotificationRow[]>([
    { id: "n-1", title: "Release v0.5.1 published", description: "All 3 target builds passed verification.", time: "2m", tone: "success" },
    { id: "n-2", title: "Inference Pool scaled", description: "Added 2 GPU workers in us-east-1.", time: "14m", tone: "info" },
    { id: "n-3", title: "Webhook latency spike", description: "eu-west-1 endpoint averaged 240 ms.", time: "1h", tone: "warning", read: true },
  ]);
  let pushSeq = 4;

  const unreadCount = (): number => notifications.get().filter((n) => !n.read).length;
  const filteredNotifs = (): NotificationRow[] => {
    if (!unreadOnly.get()) return notifications.get();
    return notifications.get().filter((n) => !n.read);
  };

  const markAllRead = () => {
    notifications.update((list) => list.map((n) => ({ ...n, read: true })));
  };
  const clearRead = () => {
    notifications.update((list) => list.filter((n) => !n.read));
  };

  const arrowButton = (
    dir: "left" | "right",
    label: string,
    disabled: () => boolean,
    onClick: () => void
  ) => (
    <UIArcButton
      label={label}
      variant="secondary"
      size="small"
      disabled={disabled}
      style={{ px: 10 }}
      onClick={onClick}
    >
      <BlockIcon name={dir === "left" ? "ChevronLeft" : "ChevronRight"} size={14} />
    </UIArcButton>
  );

  return (
    <BlockFrame label={props.label} style={props.style}>
      <Box
        style={() => ({
          w: "fill",
          minW: 0,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          overflow: "clip",
        })}
      >
        <UIArcToolbarBar
          label="Desktop command toolbar"
          style={() => ({ radius: 0, borderWidth: 0, px: 10, py: 6, bg: t().surface })}
          trailing={
            <>
              <UIArcShortcutRecorder
                label="Command shortcut"
                value={shortcut}
                placeholder="Record shortcut"
                recordLabel="Record shortcut"
                style={{ minW: 175 }}
                triggerStyle={{ minW: 175, h: 32, minH: 32 }}
              />
              <UIArcPopover
                anchor="Activity inbox"
                label="Activity inbox"
                open={notifOpen}
                onOpenChange={(open: boolean) => notifOpen.set(open)}
                placement="bottom"
                align="end"
                style={{ p: 0, minW: 320, maxW: 340, radius: 16 }}
              >
                <UIArcNotificationCenter
                  label="Activity inbox"
                  notifications={notifications}
                  onChange={(items: any[]) => notifications.set(items as NotificationRow[])}
                  style={{ w: 320, maxW: 320, borderWidth: 0, radius: 0, bg: "#00000000" }}
                />
              </UIArcPopover>
            </>
          }
        >
          <Row style={{ direction: "horizontal", align: "center", gap: 4 }}>
            {arrowButton("left", "Back", () => histIdx.get() <= 0, () => {
              if (histIdx.get() > 0) histIdx.set(histIdx.get() - 1);
            })}
            {arrowButton("right", "Forward", () => histIdx.get() >= VIEWS.length - 1, () => {
              if (histIdx.get() < VIEWS.length - 1) histIdx.set(histIdx.get() + 1);
            })}
            <UIArcButtonGroup label="History controls" gap={4}>
              <UIArcButton
                label="Next view"
                variant="secondary"
                size="small"
                style={{ px: 10 }}
                onClick={() => histIdx.set((histIdx.get() + 1) % VIEWS.length)}
              >
                <BlockIcon name="ArrowRight" size={14} />
              </UIArcButton>
              <UIArcButton
                label="Sync"
                variant="secondary"
                size="small"
                style={{ px: 10 }}
                onClick={() => toasts.push("Synchronized " + VIEWS[histIdx.get()])}
              >
                <BlockIcon name="RefreshCw" size={14} />
              </UIArcButton>
            </UIArcButtonGroup>
          </Row>
        </UIArcToolbarBar>
      </Box>

      <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, gap: 8, align: "center" }}>
        <TogglePill
          label="Unread only"
          icon="BellDot"
          active={() => unreadOnly.get()}
          onClick={() => unreadOnly.set(!unreadOnly.get())}
          height={30}
        />
        <UIArcButton
          label="Mark all read"
          text="Mark all read"
          variant="secondary"
          size="small"
          disabled={() => unreadCount() === 0}
          onClick={markAllRead}
        />
        <UIArcButton label="Clear read" text="Clear read" variant="ghost" size="small" onClick={clearRead} />
        <UIArcButton
          label="Info toast"
          text="Info toast"
          variant="secondary"
          size="small"
          onClick={() => toasts.push("Indexing workspace symbols", { description: "Background worker active", type: "info" })}
        />
        <UIArcButton
          label="Success toast"
          text="Success toast"
          variant="secondary"
          size="small"
          onClick={() => toasts.push("Artifact signed and cached", { type: "success" })}
        />
        <UIArcButton
          label="Warning toast"
          text="Warning toast"
          variant="secondary"
          size="small"
          onClick={() => toasts.push("Cache reached 85% capacity", { type: "warning" })}
        />
        <UIArcButton
          label="Push notification"
          text="Push notification"
          variant="primary"
          size="small"
          leading={<BlockIcon name="Bell" size={13} />}
          onClick={() => {
            pushSeq++;
            notifications.update((list) => [
              {
                id: `n-${pushSeq}`,
                title: `Build #${140 + pushSeq} completed`,
                description: "macOS, Linux, and Wasm artifacts verified.",
                time: "Just now",
                tone: "success",
              },
              ...list,
            ]);
          }}
        />
      </Row>

      <Column style={{ w: "fill", minW: 0, gap: 6 }}>
        <For each={filteredNotifs} key={(n: NotificationRow) => n.id}>
          {(n: NotificationRow) => (
            <BlockMuted padding={8} gap={4} radius={8} style={{ px: 10 }}>
              <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>{n.title}</Text>
                <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>{n.time || ""}</Text>
              </Row>
            </BlockMuted>
          )}
        </For>
      </Column>

      <BlockPropertyList>
        <BlockKeyValue
          label="History route"
          value={() => `${VIEWS[histIdx.get()]} (${histIdx.get() + 1}/${VIEWS.length})`}
        />
        <BlockSeparator />
        <BlockKeyValue label="Recorded shortcut" value={() => shortcut.get()} />
        <BlockSeparator />
        <BlockKeyValue label="Unread notifications" value={() => String(unreadCount())} />
      </BlockPropertyList>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
