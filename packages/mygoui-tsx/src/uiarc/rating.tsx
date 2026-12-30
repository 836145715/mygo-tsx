import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessRating, type HeadlessRatingProps } from "../headless/inputs/index";
import { mergeStyle } from "../shared/style";
import { UIArcIcon } from "./icons";
import { uiarcIconButton, uiarcTheme } from "./styles";

export interface UIArcRatingProps extends HeadlessRatingProps {}

/** UIArc rating: row of star buttons with accent-tinted selection. */
export function UIArcRating(props: UIArcRatingProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 2,
      w: "fit",
      alignSelf: "start",
    }),
    props.style
  );
  const starStyle = mergeStyle(
    () =>
      uiarcIconButton(t(), reduce(), {
        w: 32,
        h: 32,
        minW: 32,
        minH: 32,
        radius: 8,
      }),
    props.starStyle
  );
  const renderStar =
    props.renderStar ||
    ((_index: number, active: () => boolean) => (
      <UIArcIcon
        svg={() =>
          active()
            ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/></svg>`
            : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/></svg>`
        }
        size={20}
        style={() => ({ fg: active() ? t().warning : t().textMuted })}
      />
    ));
  return (
    <HeadlessRating
      {...props}
      style={style}
      starStyle={starStyle}
      renderStar={renderStar}
    />
  );
}
