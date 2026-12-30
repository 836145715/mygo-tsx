import { Box, ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface StepItem {
  id?: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface UIArcStepsProps {
  steps: Reactive<StepItem[]>;
  current?: Reactive<number>;
  defaultCurrent?: number;
  onChange?: (index: number) => void;
  clickable?: boolean;
  orientation?: "horizontal" | "vertical";
  showNumbers?: boolean;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  stepStyle?: StyleSpec | (() => StyleSpec);
  activeStepStyle?: StyleSpec | (() => StyleSpec);
  doneStepStyle?: StyleSpec | (() => StyleSpec);
  markerStyle?: StyleSpec | (() => StyleSpec);
  activeMarkerStyle?: StyleSpec | (() => StyleSpec);
  doneMarkerStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  connectorStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asSteps(raw: unknown): StepItem[] {
  return Array.isArray(raw) ? (raw as StepItem[]) : [];
}

type StepCell = { kind: "step"; item: StepItem; index: number } | { kind: "connector"; id: string; index: number };

/**
 * UIArc steps: numbered/completed step markers with labels, descriptions,
 * optional clickable navigation and connector lines. Current index is
 * zero-based and can be controlled or uncontrolled.
 */
export function UIArcSteps(props: UIArcStepsProps): unknown {
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "horizontal";
  const internal = signal(props.defaultCurrent ?? 0);
  const steps = (): StepItem[] => asSteps(readReactive(props.steps, []));
  const current = (): number => {
    const list = steps();
    const raw = Math.floor(Number(props.current !== undefined ? readReactive(props.current, internal.get()) : internal.get()));
    if (!Number.isFinite(raw) || list.length === 0) return 0;
    return Math.max(0, Math.min(list.length - 1, raw));
  };
  const setCurrent = (index: number) => {
    if (Boolean(readReactive(props.disabled, false))) return;
    const list = steps();
    if (index < 0 || index >= list.length) return;
    if (list[index]?.disabled) return;
    if (index === current()) return;
    if (props.current === undefined) {
      internal.set(index);
    } else if (isSignalLike<number>(props.current)) {
      props.current.set(index);
    }
    if (props.onChange) props.onChange(index);
  };
  const label = () => (props.label !== undefined ? strOf(props.label) : "Steps");
  const clickable = () => props.clickable !== false;
  const showNumbers = () => props.showNumbers !== false;
  const cells = (): StepCell[] => {
    const list = steps();
    const result: StepCell[] = [];
    list.forEach((item, index) => {
      result.push({ kind: "step", item, index });
      if (index < list.length - 1) {
        result.push({ kind: "connector", id: "connector:" + index, index });
      }
    });
    return result;
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: orientation === "vertical" ? "vertical" : "horizontal",
      align: orientation === "vertical" ? "start" : "center",
      gap: orientation === "vertical" ? 6 : 8,
      w: "fill",
      minW: 0,
      wrap: orientation === "horizontal",
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const stepStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      w: "fit",
      minW: 0,
      px: 4,
      py: 4,
      radius: 8,
      cursor: clickable() ? "pointer" : "default",
      hover: { bg: t().surfaceHover },
      checked: { bg: t().accentSubtle },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.stepStyle
  );
  const activeStepStyle = mergeStyle((): StyleSpec => ({}), props.activeStepStyle);
  const doneStepStyle = mergeStyle((): StyleSpec => ({}), props.doneStepStyle);
  const markerStyle = mergeStyle(
    (): StyleSpec => ({
      w: 24,
      minW: 24,
      h: 24,
      minH: 24,
      radius: 12,
      align: "center",
      justify: "center",
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().textSecondary,
      fontSize: TypeScale.xs,
      fontWeight: 600,
      shrink: 0,
      animate: uiarcMotion(reduce()),
    }),
    props.markerStyle
  );
  const activeMarkerStyle = mergeStyle(
    (): StyleSpec => ({
      borderColor: t().accent,
      bg: t().accent,
      fg: t().accentForeground,
    }),
    props.activeMarkerStyle
  );
  const doneMarkerStyle = mergeStyle(
    (): StyleSpec => ({
      borderColor: t().accentBorder,
      bg: t().accentSubtle,
      fg: t().accent,
    }),
    props.doneMarkerStyle
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
    }),
    props.labelStyle
  );
  const descriptionStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      noWrap: true,
    }),
    props.descriptionStyle
  );
  const connectorStyle = mergeStyle(
    (): StyleSpec => ({
      w: orientation === "horizontal" ? 22 : 1,
      minW: orientation === "horizontal" ? 22 : 1,
      h: orientation === "horizontal" ? 1 : 18,
      minH: orientation === "horizontal" ? 1 : 18,
      radius: 1,
      bg: t().border,
      shrink: 0,
      alignSelf: orientation === "horizontal" ? "center" : "start",
    }),
    props.connectorStyle
  );

  const renderStep = (item: StepItem, index: number) => {
    const state = () => {
      if (index < current()) return "done";
      if (index === current()) return "active";
      return "todo";
    };
    const stepFace = () => {
      const base = stepStyle() as StyleSpec;
      const s = state();
      if (s === "active") return { ...base, ...(activeStepStyle() as StyleSpec) };
      if (s === "done") return { ...base, ...(doneStepStyle() as StyleSpec) };
      return base;
    };
    const markerFace = () => {
      const base = markerStyle() as StyleSpec;
      const s = state();
      if (s === "active") return { ...base, ...(activeMarkerStyle() as StyleSpec) };
      if (s === "done") return { ...base, ...(doneMarkerStyle() as StyleSpec) };
      return base;
    };
    const content = (
      <Row style={{ direction: "horizontal", align: "center", gap: 8, minW: 0 }}>
        <Box style={markerFace}>
          <Text style={{ noWrap: true }}>
            {() => (state() === "done" ? "✓" : showNumbers() ? String(index + 1) : "•")}
          </Text>
        </Box>
        <Column style={{ gap: 1, minW: 0, align: "start" }}>
          <Text style={labelStyle}>{item.label}</Text>
          <Show when={() => !!item.description}>
            <Text style={descriptionStyle}>{item.description || ""}</Text>
          </Show>
        </Column>
      </Row>
    );
    if (!clickable()) {
      return (
        <Row style={stepFace} label={item.label}>
          {content}
        </Row>
      );
    }
    return (
      <ButtonBase
        label={item.label}
        role="button"
        checked={() => index === current()}
        accessSelected={() => index === current()}
        disabled={() => Boolean(item.disabled) || Boolean(readReactive(props.disabled, false))}
        style={stepFace}
        onClick={() => setCurrent(index)}
      >
        {content}
      </ButtonBase>
    );
  };

  return (
    <Row
      role="list"
      label={label}
      style={rootStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={cells} key={(cell: StepCell) => (cell.kind === "step" ? "step:" + (cell.item.id ?? cell.index) : cell.id)}>
        {(cell: StepCell) =>
          cell.kind === "step" ? (
            <Row role="listitem" style={{ direction: "horizontal", align: "center", gap: 8, w: "fit", minW: 0 }}>
              {renderStep(cell.item, cell.index)}
            </Row>
          ) : (
            <Box style={connectorStyle} />
          )
        }
      </For>
      <Show when={() => steps().length === 0}>
        <Text style={props.emptyStyle}>No steps</Text>
      </Show>
    </Row>
  );
}
