import { Box, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { toneColors, type FeedbackTone } from "./feedback-parts";
import { UIArcIcon, type UIArcIconName } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcCalloutProps {
  tone?: FeedbackTone;
  title?: Reactive<string>;
  description?: Reactive<string>;
  icon?: UIArcIconName;
  children?: unknown;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Accent-bar callout for guidance, tips and inline explanations. */
export function UIArcCallout(props: UIArcCalloutProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const tone: FeedbackTone = props.tone || "accent";
  const title = () => strOf(props.title);
  const description = () => strOf(props.description);
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      direction: "horizontal",
      align: "stretch",
      gap: 12,
      p: 12,
      radius: 12,
      borderWidth: 1,
      borderColor: toneColors(t(), tone).border,
      bg: toneColors(t(), tone).bg,
      fg: toneColors(t(), tone).fg,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const titleStyle = mergeStyle(
    () => ({
      fg: toneColors(t(), tone).fg,
      fontSize: TypeScale.sm,
      fontWeight: 600,
      noWrap: false,
    }),
    props.titleStyle
  );
  const descriptionStyle = mergeStyle(
    () => ({
      fg: toneColors(t(), tone).fg,
      fontSize: 13,
      lineHeight: 1.45,
      noWrap: false,
    }),
    props.descriptionStyle
  );
  return (
    <Row
      role="group"
      label={props.label || props.title || props.description}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Box
        style={(): StyleSpec => ({
          w: 3,
          minW: 3,
          radius: 2,
          bg: toneColors(t(), tone).mark,
          shrink: 0,
        })}
      />
      <UIArcIcon
        name={props.icon || "Info"}
        size={16}
        style={() => ({ fg: toneColors(t(), tone).mark })}
      />
      <Column style={{ w: "fill", minW: 0, gap: 3 }}>
        <Show when={() => title() !== ""}>
          <Text style={titleStyle}>{() => title()}</Text>
        </Show>
        <Show when={() => description() !== ""}>
          <Text style={descriptionStyle}>{() => description()}</Text>
        </Show>
        {props.children}
      </Column>
    </Row>
  );
}
