import { ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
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
  // Reference renderHorizontalNotice(noticeBanner): the banner face keeps the
  // notice row's natural intrinsic width (no forced fill), wrap and 10/16
  // padding; the non-inverted variant carries a 1px bottom rule, while the
  // inverted variant clears all borders.
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "center",
        gap: 12,
        px: 16,
        py: 10,
        wrap: true,
        radius: 0,
        borderWidth: 0,
        borderBottomWidth: inverted ? 0 : 1,
        borderColor: tk.border,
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
      noWrap: false,
    }),
    props.descriptionStyle
  );
  const showTrail = () => props.action !== undefined || Boolean(props.dismissible) || props.onDismiss !== undefined;
  const leadStyle = (): StyleSpec => ({
    direction: "horizontal",
    align: "start",
    gap: 12,
    grow: 1,
    basis: 280,
    minW: 0,
  });
  const trailStyle = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    gap: 8,
    wrap: true,
    minW: 0,
    maxW: "fill",
  });
  return (
    <Row
      role="status"
      label={props.label || props.title || props.description}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Row style={leadStyle}>
        <UIArcIcon
          svg={() => noticeIconSvg(tone)}
          size={18}
          accessHidden
          style={(): StyleSpec => ({ alignSelf: "start", mt: 1, fg: inverted ? t().background : noticeToneColor(t(), tone) })}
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
        <Row style={trailStyle}>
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
  );
}
