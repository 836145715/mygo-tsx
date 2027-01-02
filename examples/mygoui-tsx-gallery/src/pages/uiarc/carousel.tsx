import { Column, signal } from "@mygo-tsx/core";
import { UIArcCarousel } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

const SLIDES = [
  {
    id: "s1",
    title: "Oklab Tokens",
    description: "Perceptually uniform light & dark ramps.",
    tag: "Tokens",
    tone: "sky" as const,
    note: "Swipe, drag scrollbar, click dots, or press arrow keys.",
  },
  {
    id: "s2",
    title: "Native TitleBar",
    description: "Unified 52px chrome with traffic light inset.",
    tag: "Chrome",
    tone: "teal" as const,
    note: "Swipe, drag scrollbar, click dots, or press arrow keys.",
  },
  {
    id: "s3",
    title: "TreeTable & Grid",
    description: "10,000-row virtualized data tables.",
    tag: "Data",
    tone: "violet" as const,
    note: "Swipe, drag scrollbar, click dots, or press arrow keys.",
  },
  {
    id: "s4",
    title: "Charts & Motion",
    description: "Native ui/chart + GPU ColorEffect shimmer.",
    tag: "Charts",
    tone: "green" as const,
    note: "Swipe, drag scrollbar, click dots, or press arrow keys.",
  },
];

export default defineControlPage({
  summary: "Paged card carousel with circular prev/next buttons, morphing capsule dot indicators, keyboard arrows, and AutoPlay.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcCarousel } from "mygoui-tsx";',
    "",
    "const index = signal(0);",
    "",
    '<UIArcCarousel index={index} label="Feature highlights" slideWidth={260}',
    '  slides={[{ title: "Oklab Tokens", description: "Perceptually uniform ramps", tag: "Tokens", tone: "sky" }]} />',
  ].join("\n"),
  api: [
    { name: "slides", type: "Reactive<CarouselSlide[]>", defaultValue: "[]", description: "Slides with title, description, tag, tone, note or custom content." },
    { name: "index / onIndexChange", type: "Reactive<number> / fn", defaultValue: "0", description: "Controlled or uncontrolled active slide index." },
    { name: "slideWidth / gap", type: "number", defaultValue: "260 / 14", description: "Card width and inter-slide gap." },
    { name: "loop / showDots", type: "boolean", defaultValue: "false / true", description: "Wrap navigation and show capsule indicators." },
  ],
  keyboard: [
    { keys: "Left / Right", description: "Step to the previous or next slide." },
    { keys: "Home / End", description: "Jump to the first or last slide." },
  ],
  accessibility: "The focusable carousel region is labelled, dots are a tablist with Slide N of M tabs exposing selected state, and the prev/next controls are circular native buttons.",
  related: ["Image compare", "Tabs", "Card & Surface"],
}, (_props: ControlPreviewProps): unknown => {
  const index = signal(0);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcCarousel slides={SLIDES} index={index} label="Feature highlights" slideWidth={260} />
    </Column>
  );
});
