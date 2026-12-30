import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcRating } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Rate with a row of stars that can be cleared.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcRating } from "mygoui-tsx";',
    "",
    "const rating = signal(3);",
    "",
    '<UIArcRating label="Rating" value={rating} max={5} allowClear />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<number> / number", defaultValue: "0", description: "Current star rating." },
    { name: "max", type: "Reactive<number>", defaultValue: "5", description: "Number of stars (1..10)." },
    { name: "allowClear", type: "boolean", defaultValue: "false", description: "Activating the current value clears it to 0." },
    { name: "readOnly", type: "boolean", defaultValue: "false", description: "Displays the rating without allowing edits." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move between star buttons." },
    { keys: "Enter / Space", description: "Select the focused star." },
  ],
  accessibility: "Stars are labelled \"N stars\" inside a named group; selection is expressed through checked state.",
  related: ["Slider", "Radio cards", "Meter"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const rating = signal(3);
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <UIArcRating label="Rating" value={rating} max={5} allowClear />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset rating"
          text="Reset rating"
          variant="ghost"
          size="small"
          onClick={() => rating.set(3)}
        />
        <Text style={stateStyle}>{() => "rating: " + rating.get()}</Text>
      </Row>
    </Column>
  );
});
