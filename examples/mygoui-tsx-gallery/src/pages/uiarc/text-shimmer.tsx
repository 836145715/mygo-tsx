import { Column, Text } from "@mygo-tsx/core";
import { UIArcTextShimmer } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Draw attention to lightweight text with a native shimmer sweep.",
  code: [
    'import { UIArcTextShimmer } from "mygoui-tsx";',
    "",
    '<UIArcTextShimmer size={22}>Generating release notes…</UIArcTextShimmer>',
  ].join("\n"),
  api: [
    { name: "children / text", type: "string | number", defaultValue: "Shimmering text", description: "Status line text." },
    { name: "active / duration", type: "Reactive<boolean> / number (ms)", defaultValue: "true / 1800", description: "Toggle the glyph sweep and its linear phase loop duration." },
    { name: "size", type: "number", defaultValue: "14", description: "Font size in DIP." },
  ],
  keyboard: [{ keys: "Tab", description: "Shimmer text is informational and not focusable." }],
  accessibility: "The label text remains readable; the glyph shimmer is removed under ReduceMotion with secondary ink.",
  related: ["Text reveal", "Skeleton & Loading", "Slot text"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle, bodyStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcTextShimmer size={22} label="Generating release notes">Generating release notes…</UIArcTextShimmer>
      <Text style={bodyStyle}>{() => "The sweep runs in the native painter with no JS frame loop."}</Text>
      <Text style={stateStyle}>{() => "shimmer: active"}</Text>
    </Column>
  );
});
