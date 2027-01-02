import { ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { mixOklab, TypeScale } from "../theme";
import {
  FEEDBACK_DISPLAY_ICONS,
  noticeBaseStyle,
  noticeDismissStyle,
  noticeIconSvg,
  noticeToneColor,
} from "./feedback-display";
import type { FeedbackTone } from "./feedback-parts";
import { UIArcIcon, type UIArcIconName } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcCalloutProps {
  tone?: FeedbackTone;
  title?: Reactive<string>;
  description?: Reactive<string>;
  icon?: UIArcIconName;
  action?: unknown;
  children?: unknown;
  onDismiss?: () => void;
  dismissLabel?: Reactive<string>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Static inline tone-tinted callout block (no accent bar), distinct from Alert. */
export function UIArcCallout(props: UIArcCalloutProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const tone: FeedbackTone = props.tone || "info";
  const title = () => strOf(props.title);
  const description = () => strOf(props.description);
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const ink = noticeToneColor(tk, tone);
      return {
        ...noticeBaseStyle(),
        bg: mixOklab(tk.surface, ink, 0.06),
        borderColor: mixOklab(tk.surface, ink, 0.22),
        fg: tk.foreground,
      };
    },
    props.style
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      noWrap: false,
    }),
    props.titleStyle
  );
  const descriptionStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: TypeScale.xs,
      noWrap: false,
    }),
    props.descriptionStyle
  );
  const showTrail = () => props.action !== undefined || props.onDismiss !== undefined;
  return (
    <Row
      role="group"
      label={props.label || props.title || props.description}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Row
        style={(): StyleSpec => ({
          direction: "horizontal",
          align: "start",
          gap: 12,
          grow: 1,
          basis: 280,
          minW: 0,
        })}
      >
        {props.icon ? (
          <UIArcIcon
            name={props.icon}
            size={18}
            accessHidden
            style={(): StyleSpec => ({ alignSelf: "start", mt: 1, fg: noticeToneColor(t(), tone) })}
          />
        ) : (
          <UIArcIcon
            svg={() => noticeIconSvg(tone)}
            size={18}
            accessHidden
            style={(): StyleSpec => ({ alignSelf: "start", mt: 1, fg: noticeToneColor(t(), tone) })}
          />
        )}
        <Column style={{ gap: 4, minW: 0, grow: 1 }}>
          <Show when={() => title() !== ""}>
            <Text style={titleStyle}>{() => title()}</Text>
          </Show>
          <Show when={() => description() !== ""}>
            <Text style={descriptionStyle}>{() => description()}</Text>
          </Show>
          {props.children}
        </Column>
      </Row>
      <Show when={showTrail}>
        <Row
          style={{
            direction: "horizontal",
            align: "center",
            gap: 8,
            wrap: true,
            minW: 0,
            maxW: "fill",
            shrink: 0,
          }}
        >
          {props.action}
          <Show when={() => props.onDismiss !== undefined}>
            <ButtonBase
              label={props.dismissLabel || (() => "Dismiss")}
              style={mergeStyle(() => noticeDismissStyle(t(), reduce(), false))}
              onClick={() => (props.onDismiss ? props.onDismiss() : undefined)}
            >
              <UIArcIcon svg={FEEDBACK_DISPLAY_ICONS.X} size={14} accessHidden />
            </ButtonBase>
          </Show>
        </Row>
      </Show>
    </Row>
  );
}
