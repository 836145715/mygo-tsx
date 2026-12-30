import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcCard, UIArcLoadingOverlay, UIArcSkeleton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Show skeleton placeholders and an overlay while content is loading.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcLoadingOverlay, UIArcSkeleton } from "mygoui-tsx";',
    "",
    "const loading = signal(true);",
    "",
    "<UIArcLoadingOverlay loading={loading} label=\"Loading dashboard\">",
    '  <UIArcSkeleton lines={3} height={16} />',
    "</UIArcLoadingOverlay>",
  ].join("\n"),
  api: [
    { name: "lines / height / width", type: "number", defaultValue: "1 / 14 / fill", description: "Skeleton placeholder geometry." },
    { name: "loading", type: "Reactive<boolean>", defaultValue: "true", description: "Shows the spinner scrim over wrapped content." },
    { name: "label", type: "Reactive<string>", defaultValue: "Loading", description: "Accessible status name for both placeholders." },
  ],
  keyboard: [{ keys: "Tab", description: "Loading states are not focusable; the overlay hides content visually while remaining accessible." }],
  accessibility: "Skeletons and overlays expose role=status with a descriptive label.",
  related: ["Progress circle & Spinner", "Empty state & Result", "Card & Surface"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const loading = signal(true);
  return (
    <Column style={{ w: "fill", maxW: 400, gap: 12, align: "start" }}>
      <UIArcLoadingOverlay loading={loading} label="Loading dashboard">
        <UIArcCard title="Weekly overview" description="Usage and build health">
          <UIArcSkeleton lines={3} height={16} />
          <UIArcSkeleton lines={2} height={12} />
        </UIArcCard>
      </UIArcLoadingOverlay>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton label="Toggle loading" text="Toggle loading" variant="secondary" size="small" onClick={() => loading.set(!loading.get())} />
        <Text style={stateStyle}>{() => "loading: " + (loading.get() ? "on" : "off")}</Text>
      </Row>
    </Column>
  );
});
