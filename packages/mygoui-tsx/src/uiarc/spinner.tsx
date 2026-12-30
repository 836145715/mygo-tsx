import type { StyleSpec } from "@mygo-tsx/core";
import { Spinner, type SpinnerProps } from "../components/spinner";
import { mergeStyle } from "../shared/style";
import { noticeToneColor } from "./feedback-display";
import type { FeedbackTone } from "./feedback-parts";
import { uiarcTheme } from "./styles";

export interface UIArcSpinnerProps extends SpinnerProps {
  tone?: FeedbackTone;
}

/** UIArc spinner: 14/18/24 native rotating indicator; neutral is TextMuted. */
export function UIArcSpinner(props: UIArcSpinnerProps = {}): unknown {
  const { t } = uiarcTheme();
  const tone: FeedbackTone = props.tone || "neutral";
  const style = mergeStyle(
    (): StyleSpec => ({
      fg: tone === "neutral" ? t().textMuted : noticeToneColor(t(), tone),
    }),
    props.style
  );
  return Spinner({ ...props, style });
}
