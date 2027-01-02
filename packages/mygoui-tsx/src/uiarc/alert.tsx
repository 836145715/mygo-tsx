import { ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import {
  FEEDBACK_DISPLAY_ICONS,
  noticeBaseStyle,
  noticeDismissStyle,
  noticeIconSvg,
  noticeToneColor,
} from "./feedback-display";
import type { FeedbackTone } from "./feedback-parts";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcAlertProps {
  tone?: FeedbackTone;
  title?: Reactive<string>;
  description?: Reactive<string>;
  children?: unknown;
  action?: unknown;
  dismissible?: boolean;
  dismissLabel?: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onDismiss?: () => void;
  style?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Resting-shadow notification card with top-aligned tone icon and optional dismiss. */
export function UIArcAlert(props: UIArcAlertProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const tone: FeedbackTone = props.tone || "info";
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen === undefined ? true : props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const title = () => strOf(props.title);
  const description = () => strOf(props.description);
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        ...noticeBaseStyle(),
        borderColor: tk.border,
        bg: tk.surface,
        fg: tk.foreground,
        shadow: tk.shadows.resting,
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
  const showDismiss = () => Boolean(props.dismissible) || props.onDismiss !== undefined;
  return (
    <Show when={ctrl.read}>
      <Row
        role="alert"
        label={props.title || props.description}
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
          <UIArcIcon
            svg={() => noticeIconSvg(tone)}
            size={18}
            accessHidden
            style={(): StyleSpec => ({ alignSelf: "start", mt: 1, fg: noticeToneColor(t(), tone) })}
          />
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
        <Show when={showDismiss}>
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
            <ButtonBase
              label={props.dismissLabel || (() => "Dismiss")}
              style={mergeStyle(() => noticeDismissStyle(t(), reduce(), false))}
              onClick={() => {
                ctrl.sync(false);
                if (props.onDismiss) props.onDismiss();
              }}
            >
              <UIArcIcon svg={FEEDBACK_DISPLAY_ICONS.X} size={14} accessHidden />
            </ButtonBase>
          </Row>
        </Show>
      </Row>
    </Show>
  );
}
