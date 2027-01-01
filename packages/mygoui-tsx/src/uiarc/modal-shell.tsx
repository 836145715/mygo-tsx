// Shared structured modal anatomy (header/body/footer/grabber/close) for
// UIArc Dialog, Sheet and Drawer built on the Overlay modal layer.

import { Column, Row, ScrollView, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { TypeScale, type Tokens } from "../theme";
import { ArcModalCloseButton, ArcSheetGrabber } from "./overlay-parts";
import { useOverlayCompact } from "./overlay-styles";

export interface ArcModalContentProps {
  t: Tokens;
  reduce: boolean;
  title?: Reactive<string>;
  description?: Reactive<string>;
  label?: Reactive<string>;
  children?: unknown;
  actions?: unknown;
  showClose: boolean;
  closeLabel: () => string;
  onClose: () => void;
  isSheet?: boolean;
  closeStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  bodyStyle?: StyleSpec | (() => StyleSpec);
  footerStyle?: StyleSpec | (() => StyleSpec);
}

export function ArcModalContent(props: ArcModalContentProps): unknown {
  const { t, reduce } = props;
  const compact = useOverlayCompact();
  const hasTitle = props.title !== undefined;
  const hasDesc = props.description !== undefined;
  const hasActions = props.actions !== undefined;
  const structured = hasTitle || hasDesc || hasActions;
  const titleStyle = (): StyleSpec => ({
    fg: t.foreground,
    fontSize: TypeScale.lg,
    fontWeight: TypeScale.headingWeight,
    noWrap: false,
    ...(typeof props.titleStyle === "function" ? props.titleStyle() : props.titleStyle || {}),
  });
  const descriptionStyle = (): StyleSpec => ({
    fg: t.textSecondary,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.bodyWeight,
    noWrap: false,
    ...(typeof props.descriptionStyle === "function" ? props.descriptionStyle() : props.descriptionStyle || {}),
  });
  const bodyInner = (): StyleSpec => {
    const override = typeof props.bodyStyle === "function" ? props.bodyStyle() : props.bodyStyle || {};
    return compact()
      ? { w: "fill", minW: 0, pt: 10, pr: 8, pb: 16, pl: 8, gap: 12, ...override }
      : { w: "fill", minW: 0, p: 20, gap: 12, ...override };
  };

  if (!structured) {
    // The panel itself owns the modal padding/gap for the unstructured form;
    // the body and grabber mount directly inside it.
    return (
      <>
        {props.isSheet ? <ArcSheetGrabber t={t} /> : null}
        {props.children}
      </>
    );
  }

  return (
    <Column style={{ w: "fill", minW: 0, gap: 0, grow: 1, minH: 0 }}>
      {props.isSheet ? <ArcSheetGrabber t={t} /> : null}
      {hasTitle || hasDesc ? (
        <Row
          style={() => ({
            direction: "horizontal",
            w: "fill",
            minW: 0,
            align: "start",
            justify: "spaceBetween",
            gap: 16,
            ...(compact()
              ? { pt: 12, pr: 12, pb: 12, pl: 12 }
              : props.isSheet
                ? { pt: 6, pr: 20, pb: 14, pl: 20 }
                : { pt: 18, pr: 20, pb: 18, pl: 20 }),
            borderBottomWidth: 1,
            borderColor: t.borderSubtle,
            shrink: 0,
          })}
        >
          <Column style={{ grow: 1, minW: 0, gap: 4 }}>
            {hasTitle ? (
              <Text role="heading" style={titleStyle}>
                {() => (props.title === undefined ? "" : strOf(props.title))}
              </Text>
            ) : null}
            {hasDesc ? (
              <Text style={descriptionStyle}>
                {() => (props.description === undefined ? "" : strOf(props.description))}
              </Text>
            ) : null}
          </Column>
          {props.showClose ? (
            <ArcModalCloseButton
              t={t}
              reduce={reduce}
              label={props.closeLabel()}
              pill={props.isSheet}
              style={props.closeStyle}
              onClick={props.onClose}
            />
          ) : null}
        </Row>
      ) : null}
      <ScrollView
        fadeEdges
        style={() => ({
          w: "fill",
          minW: 0,
          grow: 1,
          minH: 0,
          ...(!hasActions && compact() ? { mb: 16 } : {}),
        })}
      >
        <Column style={bodyInner}>{props.children}</Column>
      </ScrollView>
      {hasActions ? (
        <Row
          style={() => {
            const c = compact();
            return {
              direction: "horizontal",
              w: "fill",
              minW: 0,
              align: "center",
              justify: "end",
              gap: 8,
              ...(c ? { pt: 12, pr: 12, pb: 12, pl: 12 } : { pt: 14, pr: 20, pb: 14, pl: 20 }),
              borderTopWidth: 1,
              borderColor: t.borderSubtle,
              wrap: c,
              shrink: 0,
              ...(typeof props.footerStyle === "function" ? props.footerStyle() : props.footerStyle || {}),
            };
          }}
        >
          {props.actions}
        </Row>
      ) : null}
    </Column>
  );
}
