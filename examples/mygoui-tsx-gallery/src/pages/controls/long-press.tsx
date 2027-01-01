import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessLongPress } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Hold a pointer down for a timed long press with move, leave and release cancellation.",
  code: [
    'import { HeadlessLongPress } from "mygoui-tsx";',
    "",
    '<HeadlessLongPress',
    '  label="Hold to archive"',
    '  description="Press and hold, or press Enter / Space"',
    "  longPressMs={120}",
    "  onLongPress={() => archived.set(true)}",
    "/>",
  ].join("\n"),
  api: [
    { name: "longPressMs", type: "number", defaultValue: "500", description: "Hold duration before firing onLongPress." },
    { name: "moveTolerance", type: "number", defaultValue: "12", description: "Pointer movement that cancels the press." },
    { name: "onPressStart / onPressCancel / onLongPress", type: "callbacks", defaultValue: "—", description: "Press lifecycle notifications." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Immediate activation fallback on the focused surface." },
    { keys: "Tab", description: "Focus the long-press button surface." },
  ],
  accessibility: "The surface is a focusable button named by its label; pressing exposes its held state and cancels cleanly without triggering.",
  related: ["Swipe actions", "Pull to refresh", "Context actions"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, reduce, stateStyle } = previewContext(app);
  const status = signal("idle");
  const count = signal(0);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <HeadlessLongPress
        label="Hold to archive"
        description="Press and hold, or press Enter / Space"
        pressingLabel="Keep holding..."
        longPressMs={120}
        moveTolerance={12}
        onPressStart={() => status.set("pressing")}
        onPressCancel={() => status.set("idle")}
        onLongPress={() => {
          count.set(count.get() + 1);
          status.set("triggered");
        }}
        style={(): any => ({
          w: "fill",
          maxW: 280,
          p: 16,
          gap: 4,
          radius: 14,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
          animate: { duration: reduce() ? 0 : 140, colors: true, pose: true },
        })}
        labelStyle={(): any => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, noWrap: true })}
        hintStyle={(): any => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}
      />
      <Text style={stateStyle}>
        {() => "long-press: " + status.get() + " / count: " + count.get()}
      </Text>
    </Column>
  );
});
