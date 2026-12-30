import { ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { toneColors, toneIconName, type FeedbackTone } from "./feedback-parts";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcBannerProps {
  tone?: FeedbackTone;
  title?: Reactive<string>;
  description?: Reactive<string>;
  action?: unknown;
  dismissible?: boolean;
  onDismiss?: () => void;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Full-width page/feature banner with icon, copy and optional action. */
export function UIArcBanner(props: UIArcBannerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const tone: FeedbackTone = props.tone || "accent";
  const title = () => strOf(props.title);
  const description = () => strOf(props.description);
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      direction: "horizontal",
      align: "center",
      gap: 12,
      px: 14,
      py: 12,
      radius: 14,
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
      role="region"
      label={props.label || props.title || props.description}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <UIArcIcon name={toneIconName(tone)} size={17} style={() => ({ fg: toneColors(t(), tone).mark })} />
      <Column style={{ w: "fill", minW: 0, gap: 2 }}>
        <Show when={() => title() !== ""}>
          <Text style={titleStyle}>{() => title()}</Text>
        </Show>
        <Show when={() => description() !== ""}>
          <Text style={descriptionStyle}>{() => description()}</Text>
        </Show>
      </Column>
      {props.action ? <Row style={{ shrink: 0 }}>{props.action}</Row> : null}
      <Show when={() => Boolean(props.dismissible)}>
        <ButtonBase
          label="Dismiss banner"
          style={mergeStyle(
            (): StyleSpec => ({
              w: 26,
              h: 26,
              minW: 26,
              minH: 26,
              px: 0,
              py: 0,
              radius: 8,
              borderWidth: 0,
              bg: "#00000000",
              fg: toneColors(t(), tone).mark,
              cursor: "pointer",
              hover: { bg: t().surfaceHover },
              animate: uiarcMotion(reduce()),
            })
          )}
          onClick={() => {
            if (props.onDismiss) props.onDismiss();
          }}
        >
          <UIArcIcon name="X" size={13} tone="inherit" />
        </ButtonBase>
      </Show>
    </Row>
  );
}
