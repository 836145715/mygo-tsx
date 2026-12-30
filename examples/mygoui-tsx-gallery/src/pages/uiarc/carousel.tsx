import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcCarousel } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const SLIDES = [
  { id: "s1", title: "Token-based theming", description: "Every component reads colors from the active appearance palette." },
  { id: "s2", title: "Native interactions", description: "Dragging, keyboard activation and focus stay in Go." },
  { id: "s3", title: "Responsive gallery", description: "Preview cards adapt across compact and wide breakpoints." },
];

export default defineControlPage({
  summary: "Step through slides with prev/next controls and dot indicators.",
  code: [
    'import { UIArcCarousel } from "mygoui-tsx";',
    "",
    'const slides = [{ title: "First", description: "Intro" }, { title: "Second", description: "Details" }];',
    "",
    '<UIArcCarousel slides={slides} label="Feature tour" />',
  ].join("\n"),
  api: [
    { name: "slides", type: "Reactive<CarouselSlide[]>", defaultValue: "[]", description: "Slides with title, description or custom content." },
    { name: "index / onIndexChange", type: "Reactive<number> / fn", defaultValue: "0", description: "Controlled or uncontrolled active slide index." },
    { name: "loop / showDots", type: "boolean", defaultValue: "false / true", description: "Wrap navigation and show dot indicators." },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "Previous, next and dot buttons are native keyboard buttons." }],
  accessibility: "The carousel region is labelled Slide N of M and dots expose selected state.",
  related: ["Image compare", "Tabs", "Card & Surface"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const index = signal(0);
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 10, align: "start" }}>
      <UIArcCarousel slides={SLIDES} index={index} label="Feature tour" />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton label="First slide" text="First slide" variant="ghost" size="small" onClick={() => index.set(0)} />
        <Text style={stateStyle}>{() => "slide: " + (index.get() + 1) + "/" + SLIDES.length}</Text>
      </Row>
    </Column>
  );
});
