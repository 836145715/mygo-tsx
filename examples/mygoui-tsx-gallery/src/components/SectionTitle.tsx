import { Text } from "@mygo-tsx/core";

export function SectionTitle(props: { text: string; fg: () => string }) {
  return (
    <Text
      style={() => ({
        fg: props.fg(),
        fontSize: 22,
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
