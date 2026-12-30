import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { HeadlessMotionGroup, UIArcButton } from "mygoui-tsx";
import type { MotionGroupItem } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Orchestrate staggered enter and exit transitions for a keyed item group.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessMotionGroup } from "mygoui-tsx";',
    "",
    "const items = signal([{ id: \"a\", label: \"Draft\" }, { id: \"b\", label: \"Review\" }]);",
    "const replay = signal(0);",
    "",
    "<HeadlessMotionGroup items={items} replay={replay} stagger={50} enterFrom=\"up\" />",
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<MotionGroupItem[]>", defaultValue: "—", description: "Keyed items; added/removed keys animate in and out." },
    { name: "stagger / duration / delay", type: "number (ms)", defaultValue: "35 / 220 / 0", description: "Per-index enter delay, transition duration and base delay." },
    { name: "enterFrom", type: '"up" | "down" | "fade" | "scale"', defaultValue: '"up"', description: "Enter/exit pose direction." },
    { name: "replay", type: "Reactive<number>", defaultValue: "0", description: "Changing this value remounts items to replay the enter stagger." },
    { name: "reducedMotion", type: "Reactive<boolean>", defaultValue: "false", description: "Collapses delays and durations to zero." },
  ],
  keyboard: [
    { keys: "Tab / Enter / Space", description: "Add, remove and replay controls are native keyboard buttons." },
  ],
  accessibility: "Items are a named list with labelled listitem entries; motion is declarative and respects the reduced-motion flag.",
  related: ["Text morph", "Text reveal", "Animated counter"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, reduce, stateStyle } = previewContext(app);
  const items = signal<MotionGroupItem[]>([
    { id: "draft", label: "Draft" },
    { id: "review", label: "Review" },
    { id: "approved", label: "Approved" },
    { id: "published", label: "Published" },
  ]);
  const replay = signal(0);
  let nextId = 5;
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <HeadlessMotionGroup
        label="Release stages"
        items={items}
        replay={replay}
        stagger={50}
        duration={220}
        enterFrom="up"
        reducedMotion={() => reduce()}
        style={{ w: "fill", gap: 8 }}
        itemStyle={(): any => ({
          w: "fill",
          p: 12,
          radius: 10,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          animate: { duration: reduce() ? 0 : 220, easing: "easeOut", opacity: true, pose: true, colors: true },
        })}
        textStyle={(): any => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Add item"
          text="Add item"
          variant="secondary"
          size="small"
          onClick={() => {
            const id = "stage-" + nextId;
            const label = "Stage " + nextId;
            nextId++;
            items.set([...items.get(), { id, label }]);
          }}
        />
        <UIArcButton
          label="Remove last"
          text="Remove last"
          variant="ghost"
          size="small"
          onClick={() => items.set(items.get().slice(0, -1))}
        />
        <UIArcButton
          label="Replay stagger"
          text="Replay stagger"
          variant="ghost"
          size="small"
          onClick={() => replay.set(replay.get() + 1)}
        />
      </Row>
      <Text style={stateStyle}>
        {() => "motion: " + items.get().length + " items / replay: " + replay.get()}
      </Text>
    </Column>
  );
});
