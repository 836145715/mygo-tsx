import { Box, Show } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { propText } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { Badge } from "../components/badge";
import type { BadgeTone } from "../theme";
import { uiarcTheme } from "./styles";

export interface UIArcBadgeAnchorProps {
  /** Anchor content (icon, avatar, button, etc.). */
  children?: unknown;
  /** Numeric/text badge content; hidden when zero/empty unless dot is set. */
  count?: Reactive<string | number>;
  dot?: boolean;
  tone?: BadgeTone;
  max?: number;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  badgeStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Position a count or dot badge on the top-right corner of its anchor. */
export function UIArcBadgeAnchor(props: UIArcBadgeAnchorProps = {}): unknown {
  const { t } = uiarcTheme();
  const count = propText({ text: props.count }, "");
  const max = props.max === undefined ? 99 : props.max;
  const badgeText = () => {
    const raw = count().trim();
    if (raw === "") return "";
    const n = Number(raw);
    if (Number.isFinite(n) && n > max) return max + "+";
    return raw;
  };
  const show = () => Boolean(props.dot) || badgeText() !== "";
  const style = mergeStyle(
    (): StyleSpec => ({
      position: "relative",
      w: "fit",
      h: "fit",
      shrink: 0,
      overflow: "visible",
    }),
    props.style
  );
  const badgeStyle = mergeStyle(
    (): StyleSpec => ({
      position: "absolute",
      top: -6,
      right: -6,
      zIndex: 1,
      bg: props.dot ? t().accent : undefined,
      borderWidth: props.dot ? 0 : undefined,
      shadow: props.dot ? undefined : t().shadows.resting,
    }),
    props.badgeStyle
  );
  return (
    <Box
      label={props.label}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      {props.children}
      <Show when={show}>
        {props.dot ? (
          <Box
            style={mergeStyle(
              (): StyleSpec => ({
                position: "absolute",
                top: -3,
                right: -3,
                w: 10,
                h: 10,
                radius: 9999,
                bg: t().accent,
                borderWidth: 2,
                borderColor: t().background,
              }),
              props.badgeStyle
            )}
          />
        ) : (
          <Badge
            tone={props.tone || "danger"}
            size="small"
            pill
            text={badgeText}
            style={badgeStyle}
          />
        )}
      </Show>
    </Box>
  );
}
