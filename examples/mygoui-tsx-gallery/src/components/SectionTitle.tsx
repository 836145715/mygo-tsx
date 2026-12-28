import { Text } from "@mygo-tsx/core";

export function SectionTitle(props: { text: string; fg: () => string }) {
  return (
    <Text style={() => ({ fg: props.fg(), fontSize: 16, fontWeight: 600, noWrap: true })}>
      {props.text}
    </Text>
  );
}
