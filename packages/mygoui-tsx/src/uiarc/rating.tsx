import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessRating,
  type HeadlessRatingInfo,
  type HeadlessRatingProps,
} from "../headless/inputs/index";
import { mergeStyle } from "../shared/style";
import { alpha } from "../theme";
import { uiarcPoseMotion, uiarcReduce } from "./controls-helpers";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcRatingProps extends HeadlessRatingProps {}

const STAR_PATH = "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z";
const STAR_OUTLINE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="${STAR_PATH}"/></svg>`;
const STAR_SOLID = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="currentColor" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="${STAR_PATH}"/></svg>`;

/** UIArc rating: 32px r12 stars, 24px icons, hover preview and amber partials. */
export function UIArcRating(props: UIArcRatingProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 2,
      w: "fit",
      alignSelf: "start",
      shrink: 0,
      disabled: { opacity: 0.5 },
    }),
    props.style
  );
  const starStyle = mergeStyle(
    (): StyleSpec => {
      const red = uiarcReduce(reduce);
      return {
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: 32,
        h: 32,
        minW: 32,
        minH: 32,
        px: 0,
        py: 0,
        radius: 12,
        shrink: 0,
        borderWidth: 0,
        bg: "#00000000",
        cursor: "pointer",
        hover: { scale: red ? 1 : 1.12 },
        pressed: { scale: red ? 1 : 0.88 },
        animate: uiarcPoseMotion(red, false),
      };
    },
    props.starStyle
  );
  const colorFor = (index: number, info: HeadlessRatingInfo): string => {
    const tk = t();
    const cur = info.value;
    const h = info.hover;
    if (h >= 1) {
      if (index <= h) {
        if (index > cur && cur > 0) return alpha(tk.tones.amber, 0.78);
        return tk.tones.amber;
      }
      if (index <= cur) return alpha(tk.tones.amber, 0.3);
      return tk.border;
    }
    if (cur === 0) return tk.borderStrong;
    if (index <= cur) return tk.tones.amber;
    return tk.border;
  };
  const renderStar =
    props.renderStar ||
    ((index: number, active: () => boolean, info?: () => HeadlessRatingInfo) => (
      <UIArcIcon
        svg={() => {
          const state = info ? info() : { value: active() ? index : 0, hover: -1 };
          return state.value > 0 || state.hover >= 1 ? STAR_SOLID : STAR_OUTLINE;
        }}
        size={24}
        accessHidden
        style={() => {
          const state = info ? info() : { value: active() ? index : 0, hover: -1 };
          return { fg: colorFor(index, state) };
        }}
      />
    ));
  return (
    <HeadlessRating
      {...props}
      allowClear={props.allowClear === undefined ? true : props.allowClear}
      style={style}
      starStyle={starStyle}
      renderStar={renderStar}
    />
  );
}
