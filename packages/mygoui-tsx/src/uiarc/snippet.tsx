import { Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { propText } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { uiarcTheme } from "./styles";

export interface UIArcSnippetProps {
  text?: string | number | (() => string | number);
  children?: unknown;
  tone?: "neutral" | "accent";
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Inline monospace snippet with a subtle token background. */
export function UIArcSnippet(props: UIArcSnippetProps = {}): unknown {
  const { t } = uiarcTheme();
  const text = propText(props, "");
  const accent = props.tone === "accent";
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      w: "fit",
      h: "fit",
      shrink: 0,
      px: 6,
      py: 2,
      radius: 6,
      borderWidth: 1,
      borderColor: accent ? t().accentBorder : t().border,
      bg: accent ? t().accentSubtle : t().surfaceMuted,
      fg: accent ? t().foreground : t().foreground,
      fontFamily: "monospace",
      fontSize: 12.5,
      lineHeight: 1.4,
      noWrap: true,
    }),
    props.style
  );
  return (
    <Row label={props.label} style={style} hidden={props.hidden} key={props.key}>
      {props.children !== undefined ? props.children : <Text style={{ noWrap: true }}>{() => text()}</Text>}
    </Row>
  );
}
