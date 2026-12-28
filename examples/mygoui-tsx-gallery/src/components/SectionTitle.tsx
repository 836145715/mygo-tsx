import { Text } from "@mygo-tsx/core";
import { useViewport } from "../responsive";
import { pageLayout } from "../responsive";

export function SectionTitle(props: { text: string; fg: () => string }) {
  const vp = useViewport();
  return (
    <Text
      style={() => ({
        fg: props.fg(),
        fontSize: pageLayout(vp.width()).sectionTitleSize,
        fontWeight: 500,
        letterSpacing: -0.5,
        lineHeight: 1.25,
        noWrap: false,
      })}
    >
      {props.text}
    </Text>
  );
}
