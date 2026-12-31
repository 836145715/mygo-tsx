import { Column, Row, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { UIArcButton, UIArcSteps, type StepItem } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const ITEMS: StepItem[] = [
  { id: "plan", title: "Workspace", description: "Name and region" },
  { id: "auth", title: "Access keys", description: "Token scopes" },
  { id: "ship", title: "Deploy", description: "Verify rollout" },
];

export default defineControlPage({
  summary: "Horizontal and vertical multi-step wizard indicator with completed checkmarks, current ring, and error states.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcSteps } from "mygoui-tsx";',
    "",
    "const step = signal(1);",
    "",
    '<UIArcSteps label="Onboarding steps" steps={items} current={step}',
    "  onChange={(index) => step.set(index)} />",
  ].join("\n"),
  api: [
    { name: "steps", type: "Reactive<StepItem[]>", defaultValue: "—", description: "Items with id, title/label, description, optional error and disabled flags." },
    { name: "current / defaultCurrent", type: "Reactive<number> / number", defaultValue: "0", description: "Active step index; len(steps) completes all." },
    { name: "onChange / onSelect", type: "(index: number) => void", defaultValue: "—", description: "Makes completed steps clickable for stepping back." },
    { name: "orientation / allowUpcomingSelect", type: '"horizontal" | "vertical" / boolean', defaultValue: "horizontal / false", description: "Layout axis and whether upcoming steps are clickable." },
  ],
  keyboard: [
    { keys: "Arrows / Home / End", description: "Move focus between step triggers." },
    { keys: "Enter / Space", description: "Return to a completed step." },
  ],
  accessibility: "The step list is a named role=list; clickable steps are buttons exposing selected state, completed steps show a check icon and errors show CircleAlert.",
  related: ["Pagination", "Breadcrumb", "Tabs"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const step = signal(1);
  const title = () => ITEMS[Math.min(ITEMS.length - 1, Math.max(0, step.get()))]?.title || "";
  return (
    <Column style={{ w: "fill", maxW: 680, gap: 14, align: "start" }}>
      <Column style={{ w: "fill", minW: 0, gap: 10, align: "start" }}>
        <UIArcSteps
          label="Setup progress"
          steps={ITEMS}
          current={step}
          onChange={(next) => step.set(next)}
          style={{ w: "fill" }}
        />
        <Row style={{ direction: "horizontal", align: "center", gap: 8, wrap: true }}>
          <UIArcButton
            label="Back"
            text="Back"
            variant="secondary"
            size="small"
            disabled={() => step.get() <= 0}
            onClick={() => step.set(Math.max(0, step.get() - 1))}
          />
          <UIArcButton
            label="Next step"
            text="Next step"
            variant="primary"
            size="small"
            disabled={() => step.get() >= ITEMS.length - 1}
            onClick={() => step.set(Math.min(ITEMS.length - 1, step.get() + 1))}
          />
        </Row>
        <Text style={stateStyle}>{() => "step: " + step.get() + " / " + title()}</Text>
      </Column>
      <Column
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          pt: 12,
          gap: 10,
          align: "start",
          borderWidth: 0,
          borderTopWidth: 1,
          borderColor: t().borderSubtle,
        })}
      >
        <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
          Vertical with error state
        </Text>
        <UIArcSteps
          label="Build pipeline"
          orientation="vertical"
          current={1}
          clickable={false}
          steps={[
            { title: "Clone repository", description: "Fetched 124 objects" },
            { title: "Compile binary", error: "Missing CGO toolchain" },
            { title: "Publish artifact", description: "Pending build" },
          ]}
        />
      </Column>
    </Column>
  );
});
