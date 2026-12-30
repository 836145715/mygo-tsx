import { ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { toneColors, toneIconName, type FeedbackTone } from "./feedback-parts";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcAlertProps {
  tone?: FeedbackTone;
  title?: Reactive<string>;
  description?: Reactive<string>;
  children?: unknown;
  dismissible?: boolean;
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

/** Inline alert banner with tone icon, title/description and optional dismiss. */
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
      const c = toneColors(t(), tone);
      return {
        w: "fill",
        minW: 0,
        direction: "horizontal",
        align: "start",
        gap: 10,
        p: 12,
        radius: 12,
        borderWidth: 1,
        borderColor: c.border,
        bg: c.bg,
        fg: c.fg,
        animate: uiarcMotion(reduce()),
      };
    },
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
    <Show when={ctrl.read}>
      <Row
        role="alert"
        label={props.title || props.description}
        style={style}
        hidden={props.hidden}
        key={props.key}
      >
        <UIArcIcon name={toneIconName(tone)} size={17} style={() => ({ fg: toneColors(t(), tone).mark })} />
        <Column style={{ w: "fill", minW: 0, gap: 3 }}>
          <Show when={() => title() !== ""}>
            <Text style={titleStyle}>{() => title()}</Text>
          </Show>
          <Show when={() => description() !== ""}>
            <Text style={descriptionStyle}>{() => description()}</Text>
          </Show>
          {props.children}
        </Column>
        <Show when={() => Boolean(props.dismissible)}>
          <ButtonBase
            label="Dismiss"
            style={mergeStyle(
              (): StyleSpec => ({
                w: 24,
                h: 24,
                minW: 24,
                minH: 24,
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
              ctrl.sync(false);
              if (props.onDismiss) props.onDismiss();
            }}
          >
            <UIArcIcon name="X" size={13} tone="inherit" />
          </ButtonBase>
        </Show>
      </Row>
    </Show>
  );
}
