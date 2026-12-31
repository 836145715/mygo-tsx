import { Box, Column, Grid, Image, Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { HeadlessSlider } from "../headless/controls/index";
import { useValueControl } from "../headless/hooks";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcTheme } from "./styles";

export interface UIArcImageCompareProps {
  before?: Reactive<string>;
  after?: Reactive<string>;
  /** Custom light/before layer; rendered in place of the before image. */
  beforeContent?: unknown;
  /** Custom dark/after layer; rendered in place of the after image. */
  afterContent?: unknown;
  beforeLabel?: Reactive<string>;
  afterLabel?: Reactive<string>;
  value?: Reactive<number>;
  defaultValue?: number;
  height?: number;
  label?: Reactive<string>;
  onChange?: (value: number) => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function clampPercent(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 50;
  return Math.max(0, Math.min(100, n));
}

/** Before/after image comparison driven by a native slider split position. */
export function UIArcImageCompare(props: UIArcImageCompareProps): unknown {
  const { t } = uiarcTheme();
  const ctrl = useValueControl<number>({
    value: props.value,
    defaultValue: props.defaultValue === undefined ? 50 : props.defaultValue,
    onChange: props.onChange,
    normalize: clampPercent,
    onChangePolicy: "delegate",
  });
  const position = () => clampPercent(ctrl.read());
  const before = () => strOf(props.before);
  const after = () => strOf(props.after);
  const height = props.height === undefined ? 210 : props.height;
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 10 }),
    props.style
  );
  return (
    <Column label={props.label || (() => "Image compare")} style={style} hidden={props.hidden} key={props.key}>
      <Row
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          h: height,
          minH: height,
          radius: 14,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
          overflow: "clip",
          direction: "horizontal",
          gap: 0,
        })}
      >
        <Grid
          columns={() => {
            const p = Math.round(position());
            return p <= 0 ? "0fr 1fr" : p >= 100 ? "1fr 0fr" : p + "fr " + (100 - p) + "fr";
          }}
          style={{ w: "fill", h: "fill", minW: 0, gap: 0 }}
        >
          <Box
            style={(): StyleSpec => ({
              w: "fill",
              h: "fill",
              minW: 0,
              overflow: "clip",
              bg: t().surfaceMuted,
              position: "relative",
            })}
          >
            {props.beforeContent !== undefined ? (
              props.beforeContent
            ) : (
              <Image src={before} fit="cover" style={{ w: "fill", h: "fill" }} />
            )}
            <Row
              style={(): StyleSpec => ({
                position: "absolute",
                top: 8,
                left: 8,
                px: 6,
                py: 2,
                radius: 9999,
                bg: t().surface,
                borderWidth: 1,
                borderColor: t().border,
              })}
            >
              <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 11, fontWeight: 500, noWrap: true })}>
                {() => strOf(props.beforeLabel) || "Before"}
              </Text>
            </Row>
          </Box>
          <Box
            style={(): StyleSpec => ({
              w: "fill",
              h: "fill",
              minW: 0,
              overflow: "clip",
              bg: t().surfaceMuted,
              position: "relative",
            })}
          >
            {props.afterContent !== undefined ? (
              props.afterContent
            ) : (
              <Image src={after} fit="cover" style={{ w: "fill", h: "fill" }} />
            )}
            <Row
              style={(): StyleSpec => ({
                position: "absolute",
                top: 8,
                right: 8,
                px: 6,
                py: 2,
                radius: 9999,
                bg: t().surface,
                borderWidth: 1,
                borderColor: t().border,
              })}
            >
              <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 11, fontWeight: 500, noWrap: true })}>
                {() => strOf(props.afterLabel) || "After"}
              </Text>
            </Row>
          </Box>
        </Grid>
      </Row>
      <HeadlessSlider
        label={props.label || "Compare position"}
        value={position}
        min={0}
        max={100}
        step={1}
        format={(v: number) => Math.round(v) + "%"}
        onChange={(next: number) => ctrl.sync(next)}
        style={(): StyleSpec => ({ w: "fill", minW: 0, gap: 6 })}
        labelStyle={(): StyleSpec => ({ fg: t().textSecondary, fontSize: TypeScale.xs, fontWeight: 500, noWrap: true })}
        valueStyle={(): StyleSpec => ({ fg: t().textMuted, fontSize: TypeScale.xs, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}
      />
    </Column>
  );
}
