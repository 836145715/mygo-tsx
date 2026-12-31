import { Box, ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { alpha, TypeScale } from "../theme";
import {
  FEEDBACK_DISPLAY_ICONS,
  noticeDismissStyle,
  noticeIconSvg,
  noticeToneColor,
} from "./feedback-display";
import type { FeedbackTone } from "./feedback-parts";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcBannerProps {
  tone?: FeedbackTone;
  title?: Reactive<string>;
  description?: Reactive<string>;
  action?: unknown;
  inverted?: boolean;
  dismissible?: boolean;
  dismissLabel?: Reactive<string>;
  onDismiss?: () => void;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Full-width edge-to-edge status banner with radius0 and a bottom border. */
export function UIArcBanner(props: UIArcBannerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const tone: FeedbackTone = props.tone || "info";
  const inverted = Boolean(props.inverted);
  const title = () => strOf(props.title);
  const description = () => strOf(props.description);
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "vertical",
        w: "fill",
        minW: 0,
        gap: 0,
        radius: 0,
        borderWidth: 0,
        bg: inverted ? tk.foreground : tk.surfaceMuted,
        fg: inverted ? tk.background : tk.foreground,
        shrink: 0,
      };
    },
    props.style
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: inverted ? t().background : t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      noWrap: false,
    }),
    props.titleStyle
  );
  const descriptionStyle = mergeStyle(
    (): StyleSpec => ({
      fg: inverted ? alpha(t().background, 0.72) : t().textSecondary,
      fontSize: TypeScale.xs,
      lineHeight: 1.4,
      noWrap: false,
    }),
    props.descriptionStyle
  );
  const showTrail = () => props.action !== undefined || Boolean(props.dismissible) || props.onDismiss !== undefined;
  return (
    <Column
      role="status"
      label={props.label || props.title || props.description}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Row
        style={{
          direction: "horizontal",
          align: "center",
          gap: 12,
          px: 16,
          py: 10,
          wrap: true,
          minW: 0,
          w: "fill",
        }}
      >
        <Row
          style={{
            direction: "horizontal",
            align: "start",
            gap: 12,
            grow: 1,
            basis: 280,
            minW: 0,
          }}
        >
          <UIArcIcon
            svg={() => noticeIconSvg(tone)}
            size={18}
            accessHidden
            style={(): StyleSpec => ({ mt: 1, fg: inverted ? t().background : noticeToneColor(t(), tone) })}
          />
          <Column style={{ gap: 4, minW: 0, grow: 1 }}>
            <Show when={() => title() !== ""}>
              <Text style={titleStyle}>{() => title()}</Text>
            </Show>
            <Show when={() => description() !== ""}>
              <Text style={descriptionStyle}>{() => description()}</Text>
            </Show>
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
            <Show when={() => Boolean(props.dismissible) || props.onDismiss !== undefined}>
              <ButtonBase
                label={props.dismissLabel || (() => "Dismiss")}
                style={mergeStyle(() => noticeDismissStyle(t(), reduce(), inverted))}
                onClick={() => {
                  if (props.onDismiss) props.onDismiss();
                }}
              >
                <UIArcIcon svg={FEEDBACK_DISPLAY_ICONS.X} size={14} accessHidden />
              </ButtonBase>
            </Show>
          </Row>
        </Show>
      </Row>
      <Show when={() => !inverted}>
        <Box style={(): StyleSpec => ({ w: "fill", h: 1, minH: 1, bg: t().border, shrink: 0 })} />
      </Show>
    </Column>
  );
}
