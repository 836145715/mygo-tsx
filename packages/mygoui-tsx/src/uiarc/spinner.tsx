import type { StyleSpec } from "@mygo-tsx/core";
import { Spinner, type SpinnerProps } from "../components/spinner";
import { mergeStyle } from "../shared/style";
import { toneColors, type FeedbackTone } from "./feedback-parts";
import { uiarcTheme } from "./styles";

export interface UIArcSpinnerProps extends SpinnerProps {
  tone?: FeedbackTone;
}

/** UIArc spinner: themed native rotating progress indicator. */
export function UIArcSpinner(props: UIArcSpinnerProps = {}): unknown {
  const { t } = uiarcTheme();
  const tone: FeedbackTone = props.tone || "neutral";
  const style = mergeStyle(
    (): StyleSpec => ({
      fg: toneColors(t(), tone).mark,
    }),
    props.style
  );
  return Spinner({ ...props, style });
}
