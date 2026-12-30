import { ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessToastStack,
  type HeadlessToastStackProps,
  type ToastStackItem,
} from "../headless/overlays/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { toneColors, toneIconName, type FeedbackTone } from "./feedback-parts";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcToastStackProps extends HeadlessToastStackProps {
  maxWidth?: number;
}

function itemTone(item: ToastStackItem): FeedbackTone {
  const tone = item.tone;
  if (tone === "success" || tone === "warning" || tone === "danger" || tone === "info" || tone === "neutral") {
    return tone;
  }
  if (tone === "error") return "danger";
  if (tone === "accent") return "accent";
  return "info";
}

/** In-layout stack of themed toast cards with per-item dismiss buttons. */
export function UIArcToastStack(props: UIArcToastStackProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      maxW: props.maxWidth || 360,
      gap: 8,
    }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 8 }),
    props.listStyle
  );
  const renderItem = (item: ToastStackItem, dismiss: () => void) => {
    const tone = itemTone(item);
    const c = toneColors(t(), tone);
    return (
      <Row
        key={item.id}
        role="status"
        label={item.title || item.description || "Toast"}
        style={(): StyleSpec => ({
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
          shadow: t().shadows.raised,
          animate: uiarcMotion(reduce()),
        })}
      >
        <UIArcIcon name={toneIconName(tone)} size={16} style={() => ({ fg: toneColors(t(), tone).mark })} />
        <Column style={{ w: "fill", minW: 0, gap: 2 }}>
          <Show when={() => Boolean(item.title)}>
            <Text style={() => ({ fg: toneColors(t(), tone).fg, fontSize: TypeScale.sm, fontWeight: 600, noWrap: false })}>
              {item.title || ""}
            </Text>
          </Show>
          <Show when={() => Boolean(item.description)}>
            <Text style={() => ({ fg: toneColors(t(), tone).fg, fontSize: 13, lineHeight: 1.4, noWrap: false })}>
              {item.description || ""}
            </Text>
          </Show>
        </Column>
        <ButtonBase
          label={"Dismiss " + (item.title || item.id)}
          style={(): StyleSpec => ({
            w: 24,
            h: 24,
            minW: 24,
            minH: 24,
            px: 0,
            py: 0,
            radius: 8,
            borderWidth: 0,
            bg: "#00000000",
            fg: c.mark,
            cursor: "pointer",
            hover: { bg: t().surfaceHover },
            animate: uiarcMotion(reduce()),
          })}
          onClick={dismiss}
        >
          <UIArcIcon name="X" size={12} tone="inherit" />
        </ButtonBase>
      </Row>
    );
  };
  return (
    <HeadlessToastStack
      {...props}
      style={style}
      listStyle={listStyle}
      renderItem={renderItem}
    />
  );
}
