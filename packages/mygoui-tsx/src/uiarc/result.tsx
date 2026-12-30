import { Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { mixOklab, TypeScale } from "../theme";
import { noticeIconSvg, noticeToneColor } from "./feedback-display";
import type { FeedbackTone } from "./feedback-parts";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

export type UIArcResultStatus = "success" | "info" | "warning" | "error";

export interface UIArcResultProps {
  status?: UIArcResultStatus;
  tone?: FeedbackTone;
  title?: Reactive<string>;
  description?: Reactive<string>;
  extra?: unknown;
  actions?: unknown;
  content?: unknown;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function resultTone(status: UIArcResultStatus): FeedbackTone {
  switch (status) {
    case "success":
      return "success";
    case "warning":
      return "warning";
    case "error":
      return "danger";
    default:
      return "info";
  }
}

/** Outcome block with a 56px r18 tone-tinted icon box, copy and actions. */
export function UIArcResult(props: UIArcResultProps = {}): unknown {
  const { t } = uiarcTheme();
  const status: UIArcResultStatus = props.status || "info";
  const tone: FeedbackTone = props.tone || resultTone(status);
  const title = () => strOf(props.title);
  const description = () => strOf(props.description);
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      align: "center",
      justify: "center",
      px: 24,
      py: 32,
      gap: 16,
    }),
    props.style
  );
  const actions = props.actions !== undefined ? props.actions : props.extra;
  return (
    <Column
      role="group"
      label={props.label || props.title || (() => status)}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Row
        accessHidden
        style={(): StyleSpec => {
          const tk = t();
          const ink = noticeToneColor(tk, tone);
          return {
            w: 56,
            h: 56,
            minW: 56,
            minH: 56,
            radius: 18,
            borderWidth: 1,
            borderColor: mixOklab(tk.surface, ink, 0.26),
            bg: mixOklab(tk.surface, ink, 0.1),
            align: "center",
            justify: "center",
            shrink: 0,
          };
        }}
      >
        <UIArcIcon
          svg={() => noticeIconSvg(tone)}
          size={26}
          accessHidden
          style={(): StyleSpec => ({ fg: noticeToneColor(t(), tone) })}
        />
      </Row>
      <Show when={() => title() !== "" || description() !== ""}>
        <Column style={{ gap: 6, align: "center", maxW: 360, minW: 0 }}>
          <Show when={() => title() !== ""}>
            <Text
              style={(): StyleSpec => ({
                fg: t().foreground,
                fontSize: TypeScale.lg,
                fontWeight: TypeScale.headingWeight,
                noWrap: false,
              })}
            >
              {() => title()}
            </Text>
          </Show>
          <Show when={() => description() !== ""}>
            <Text
              style={(): StyleSpec => ({
                fg: t().textSecondary,
                fontSize: TypeScale.sm,
                lineHeight: 1.4,
                noWrap: false,
              })}
            >
              {() => description()}
            </Text>
          </Show>
        </Column>
      </Show>
      <Show when={() => actions !== undefined}>
        <Row
          style={{
            direction: "horizontal",
            wrap: true,
            justify: "center",
            align: "center",
            gap: 10,
          }}
        >
          {actions}
        </Row>
      </Show>
      <Show when={() => props.content !== undefined}>
        <Column style={{ minW: 0, align: "center" }}>{props.content}</Column>
      </Show>
    </Column>
  );
}
