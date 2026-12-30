// Shared structured modal anatomy (header/body/footer/grabber/close) for
// UIArc Dialog, Sheet and Drawer built on the Overlay modal layer.

import { Column, Row, ScrollView, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { TypeScale, type Tokens } from "../theme";
import { ArcModalCloseButton, ArcSheetGrabber } from "./overlay-parts";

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
  const hasTitle = props.title !== undefined;
  const hasDesc = props.description !== undefined;
  const hasActions = props.actions !== undefined;
  const structured = hasTitle || hasDesc || hasActions;
  const titleStyle = (): StyleSpec => ({
    fg: t.foreground,
    fontSize: TypeScale.lg,
    fontWeight: TypeScale.headingWeight,
    lineHeight: 1.25,
    noWrap: false,
    ...(typeof props.titleStyle === "function" ? props.titleStyle() : props.titleStyle || {}),
  });
  const descriptionStyle = (): StyleSpec => ({
    fg: t.textSecondary,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.bodyWeight,
    lineHeight: 1.4,
    noWrap: false,
    ...(typeof props.descriptionStyle === "function" ? props.descriptionStyle() : props.descriptionStyle || {}),
  });
  const bodyInner = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    p: 20,
    gap: 12,
    ...(typeof props.bodyStyle === "function" ? props.bodyStyle() : props.bodyStyle || {}),
  });

  if (!structured) {
    return (
      <Column style={{ w: "fill", minW: 0, gap: 0 }}>
        {props.isSheet ? <ArcSheetGrabber t={t} /> : null}
        <Column
          style={{
            w: "fill",
            minW: 0,
            pt: props.isSheet ? 0 : 20,
            pb: 20,
            pl: props.isSheet ? 20 : 20,
            pr: 20,
            gap: 12,
          }}
        >
          {props.showClose ? (
            <Row style={{ direction: "horizontal", w: "fill", justify: "end" }}>
              <ArcModalCloseButton
                t={t}
                reduce={reduce}
                label={props.closeLabel()}
                pill={props.isSheet}
                style={props.closeStyle}
                onClick={props.onClose}
              />
            </Row>
          ) : null}
          {props.children}
        </Column>
      </Column>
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
            pt: props.isSheet ? 6 : 18,
            pb: props.isSheet ? 14 : 18,
            pl: 20,
            pr: 20,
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
      <ScrollView style={{ w: "fill", minW: 0, grow: 1, minH: 0 }}>
        <Column style={bodyInner}>{props.children}</Column>
      </ScrollView>
      {hasActions ? (
        <Row
          style={() => ({
            direction: "horizontal",
            w: "fill",
            minW: 0,
            align: "center",
            justify: "end",
            gap: 8,
            pt: 14,
            pb: 14,
            pl: 20,
            pr: 20,
            borderTopWidth: 1,
            borderColor: t.borderSubtle,
            wrap: true,
            shrink: 0,
            ...(typeof props.footerStyle === "function" ? props.footerStyle() : props.footerStyle || {}),
          })}
        >
          {props.actions}
        </Row>
      ) : null}
    </Column>
  );
}
