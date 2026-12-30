import { Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { toneColors, toneIconName, type FeedbackTone } from "./feedback-parts";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

export type UIArcResultStatus = "success" | "info" | "warning" | "error";

export interface UIArcResultProps {
  status?: UIArcResultStatus;
  title?: Reactive<string>;
  description?: Reactive<string>;
  extra?: unknown;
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

/** Result summary for completed actions, success screens and error states. */
export function UIArcResult(props: UIArcResultProps = {}): unknown {
  const { t } = uiarcTheme();
  const status: UIArcResultStatus = props.status || "info";
  const tone = resultTone(status);
  const title = () => strOf(props.title) || (status === "error" ? "Something went wrong" : "Done");
  const description = () => strOf(props.description);
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      align: "center",
      justify: "center",
      gap: 8,
      px: 16,
      py: 22,
    }),
    props.style
  );
  return (
    <Column
      role="status"
      label={props.label || props.title || (() => status)}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Row
        style={(): StyleSpec => ({
          w: 46,
          h: 46,
          minW: 46,
          minH: 46,
          radius: 9999,
          align: "center",
          justify: "center",
          bg: toneColors(t(), tone).bg,
          borderWidth: 1,
          borderColor: toneColors(t(), tone).border,
        })}
      >
        <UIArcIcon name={toneIconName(tone)} size={22} style={() => ({ fg: toneColors(t(), tone).mark })} />
      </Row>
      <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: TypeScale.lg, fontWeight: 600, noWrap: false })}>
        {() => title()}
      </Text>
      <Show when={() => description() !== ""}>
        <Text
          style={(): StyleSpec => ({
            fg: t().textSecondary,
            fontSize: TypeScale.sm,
            lineHeight: 1.5,
            noWrap: false,
            maxW: 340,
          })}
        >
          {() => description()}
        </Text>
      </Show>
      {props.extra ? <Row style={{ pt: 6, gap: 8 }}>{props.extra}</Row> : null}
    </Column>
  );
}
