import { Column, Text, onCleanup, signal } from "@mygo-tsx/core";
import { HeadlessPullToRefresh } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Drag down past a threshold to refresh, with a visible Refresh button fallback.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessPullToRefresh } from "mygoui-tsx";',
    "",
    "const refreshing = signal(false);",
    "",
    "<HeadlessPullToRefresh",
    '  label="Pull to refresh feed"',
    "  refreshing={refreshing}",
    "  threshold={60}",
    "  onRefresh={() => load()}",
    "/>",
  ].join("\n"),
  api: [
    { name: "refreshing / defaultRefreshing", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Refreshing state controlled by host or internal." },
    { name: "threshold / maxPull", type: "number", defaultValue: "64 / 96", description: "Pull distance to trigger and drag clamp." },
    { name: "onRefresh", type: "() => void", defaultValue: "—", description: "Called when a pull crosses the threshold or Refresh is activated." },
    { name: "refreshLabel", type: "Reactive<string>", defaultValue: '"Refresh"', description: "Fallback button label." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Activate the focused Refresh fallback button or pull surface." },
    { keys: "R", description: "Trigger refresh from the focused pull surface." },
  ],
  accessibility: "The pull surface is a focusable named group whose indicator announces pull/ready/refreshing text; the Refresh button stays keyboard reachable.",
  related: ["Refresh action", "Long press", "Swipe actions"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, reduce, stateStyle } = previewContext(app);
  const refreshing = signal(false);
  const count = signal(0);
  let timer: any = null;
  const clearTimer = () => {
    if (timer !== null && typeof clearTimeout === "function") clearTimeout(timer);
    timer = null;
  };
  onCleanup(() => clearTimer());
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <HeadlessPullToRefresh
        label="Pull to refresh feed"
        pullLabel="Pull down to refresh"
        readyLabel="Release to refresh"
        refreshingLabel="Refreshing..."
        refreshLabel="Refresh now"
        refreshing={refreshing}
        threshold={60}
        maxPull={90}
        onRefresh={() => {
          count.set(count.get() + 1);
          clearTimer();
          timer = setTimeout(() => {
            timer = null;
            refreshing.set(false);
          }, 140);
        }}
        style={(): any => ({
          w: "fill",
          gap: 8,
          p: 12,
          radius: 14,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          overflow: "clip",
        })}
        indicatorStyle={(): any => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}
        contentStyle={(): any => ({
          w: "fill",
          gap: 6,
          animate: { duration: reduce() ? 0 : 160, easing: "easeOut", pose: true },
        })}
        buttonStyle={(): any => ({
          w: "fit",
          h: 32,
          minH: 32,
          px: 12,
          radius: 9,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
          fg: t().foreground,
          fontSize: 12,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
          disabled: { opacity: 0.5, cursor: "default" },
        })}
      >
        <Column style={{ w: "fill", gap: 6 }}>
          <Text style={(): any => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
            Inbox item A
          </Text>
          <Text style={(): any => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}>
            Inbox item B
          </Text>
          <Text style={(): any => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}>
            Inbox item C
          </Text>
        </Column>
      </HeadlessPullToRefresh>
      <Text style={stateStyle}>
        {() => "refreshes: " + count.get() + " / refreshing: " + (refreshing.get() ? "yes" : "no")}
      </Text>
    </Column>
  );
});
