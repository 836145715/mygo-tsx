import { Box, ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../shared/reactive";
import { controlMotion, mergeStyle } from "../shared/style";
import { Radii, TypeScale, alpha, mixOklab } from "../theme";
import { uiarcInputMotion } from "./controls-helpers";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

export interface StepItem {
  id?: string;
  label?: string;
  title?: string;
  description?: string;
  error?: string;
  status?: "auto" | "completed" | "current" | "upcoming" | "error";
  disabled?: boolean;
}

export interface UIArcStepsProps {
  steps: Reactive<StepItem[]>;
  current?: Reactive<number>;
  defaultCurrent?: number;
  onChange?: (index: number) => void;
  /** Alias for onChange. */
  onSelect?: (index: number) => void;
  clickable?: boolean;
  allowUpcomingSelect?: boolean;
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

function stepTitleOf(item: StepItem): string {
  if (item.label !== undefined) return String(item.label);
  if (item.title !== undefined) return String(item.title);
  return "";
}

function resolveStepState(index: number, current: number, item: StepItem): "completed" | "current" | "upcoming" | "error" {
  if (item.status === "error" || (item.error !== undefined && item.error !== "")) return "error";
  if (item.status === "completed" || item.status === "current" || item.status === "upcoming") return item.status;
  if (index < current) return "completed";
  if (index === current) return "current";
  return "upcoming";
}

const MARKER_SIZE = 28;
const MARKER_SLOT = 34;

/**
 * UIArc steps: reference horizontal/vertical wizard indicator with 28px discs
 * in 34px halo slots, completed checkmarks, current ring, error state and
 * Medium labels; steps are clickable when a selection callback is supplied.
 */
export function UIArcSteps(props: UIArcStepsProps): unknown {
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "horizontal";
  const vertical = orientation === "vertical";
  const internal = signal(props.defaultCurrent ?? 0);
  const steps = (): StepItem[] => asSteps(readReactive(props.steps, []));
  const current = (): number => {
    const list = steps();
    const raw = Math.floor(Number(props.current !== undefined ? readReactive(props.current, internal.get()) : internal.get()));
    if (!Number.isFinite(raw) || list.length === 0) return 0;
    return raw;
  };
  const hasSelect = () => props.onChange !== undefined || props.onSelect !== undefined;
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
    const cb = props.onSelect || props.onChange;
    if (cb) cb(index);
  };
  const label = () => (props.label !== undefined ? strOf(props.label) : "Steps");
  const allowUpcoming = () => props.allowUpcomingSelect === true;
  const clickableFor = (state: () => string) => (): boolean => {
    if (props.clickable === false || Boolean(readReactive(props.disabled, false))) return false;
    const s = state();
    return s === "completed" || (allowUpcoming() && s !== "current");
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: vertical ? "vertical" : "horizontal",
      align: "stretch",
      w: "fill",
      minW: 0,
      gap: 0,
    }),
    props.style
  );

  const markerFace = (index: number, item: StepItem, state: () => string) => {
    const slotStyle = mergeStyle(
      (): StyleSpec => {
        const tk = t();
        const s = state();
        return {
          w: MARKER_SLOT,
          minW: MARKER_SLOT,
          h: MARKER_SLOT,
          minH: MARKER_SLOT,
          align: "center",
          justify: "center",
          shrink: 0,
          radius: Radii.pill,
          borderWidth: 0,
          bg:
            s === "current"
              ? tk.control.onSubtle
              : s === "error"
                ? alpha(tk.danger, 0.14)
                : "#00000000",
          animate: uiarcInputMotion(reduce()),
        };
      },
      undefined
    );
    const discStyle = mergeStyle(
      (): StyleSpec => {
        const tk = t();
        const s = state();
        const base: StyleSpec = {
          direction: "horizontal",
          align: "center",
          justify: "center",
          w: MARKER_SIZE,
          minW: MARKER_SIZE,
          h: MARKER_SIZE,
          minH: MARKER_SIZE,
          radius: Radii.pill,
          borderWidth: 1.5,
          bg: tk.surface,
          fg: tk.textMuted,
          fontSize: TypeScale.xs,
          fontWeight: TypeScale.labelWeight,
          fontFeatures: "tnum",
          noWrap: true,
          shrink: 0,
          animate: uiarcInputMotion(reduce()),
        };
        if (s === "completed") {
          base.bg = tk.control.on;
          base.borderColor = tk.control.on;
          base.fg = tk.control.glyph;
        } else if (s === "current") {
          base.bg = tk.surface;
          base.borderColor = tk.control.on;
          base.fg = tk.foreground;
        } else if (s === "error") {
          base.bg = mixOklab(tk.surface, tk.danger, 0.1);
          base.borderColor = tk.danger;
          base.fg = tk.danger;
        } else {
          base.bg = tk.surface;
          base.borderColor = tk.borderStrong;
          base.fg = tk.textMuted;
        }
        return base;
      },
      props.markerStyle
    );
    void index;
    void item;
    return (
      <Box style={slotStyle}>
        <Box style={discStyle} accessHidden>
          <Show
            when={() => state() === "completed" || state() === "error"}
            fallback={<Text style={{ noWrap: true }}>{index + 1}</Text>}
          >
            <UIArcIcon name={state() === "error" ? "CircleAlert" : "Check"} size={14} />
          </Show>
        </Box>
      </Box>
    );
  };

  const textColumn = (item: StepItem, state: () => string, centered: boolean) => {
    const title = stepTitleOf(item);
    const detail = item.error ? String(item.error) : item.description ? String(item.description) : "";
    const labelStyle = mergeStyle(
      (): StyleSpec => {
        const tk = t();
        const s = state();
        return {
          fg:
            s === "current" || s === "error"
              ? tk.foreground
              : s === "completed"
                ? tk.textSecondary
                : tk.textMuted,
          fontSize: TypeScale.sm,
          fontWeight: TypeScale.labelWeight,
          noWrap: true,
          textAlign: centered ? "center" : "start",
        };
      },
      props.labelStyle
    );
    const detailStyle = mergeStyle(
      (): StyleSpec => {
        const tk = t();
        return {
          fg: item.error ? tk.danger : tk.textMuted,
          fontSize: TypeScale.xs,
          lineHeight: 1.35,
          textAlign: centered ? "center" : "start",
          noWrap: false,
        };
      },
      props.descriptionStyle
    );
    const colStyle: StyleSpec = centered ? { gap: 2, minW: 0, align: "center" } : { gap: 2, minW: 0 };
    return (
      <Column style={colStyle}>
        <Text style={labelStyle}>{title}</Text>
        <Show when={() => detail !== ""}>
          <Text style={detailStyle}>{detail}</Text>
        </Show>
      </Column>
    );
  };

  const markerControl = (item: StepItem, index: number, state: () => string, inVertical: boolean) => {
    const marker = markerFace(index, item, state);
    if (!hasSelect()) {
      if (inVertical) return marker;
      return <Box role="listitem">{marker}</Box>;
    }
    const title = stepTitleOf(item);
    const clickable = clickableFor(state);
    return (
      <ButtonBase
        label={title}
        role="button"
        checked={() => state() === "current"}
        disabled={() => Boolean(item.disabled) || (!clickable() && state() !== "current")}
        style={(): StyleSpec => ({
          direction: "horizontal",
          align: "center",
          justify: "center",
          w: "fit",
          shrink: 0,
          radius: Radii.badge,
          borderWidth: 0,
          bg: "#00000000",
          cursor: clickable() ? "pointer" : "default",
          hover: clickable() ? { opacity: 0.88 } : {},
          checked: { bg: t().accent, fg: t().accentForeground },
          animate: controlMotion(),
        })}
        onClick={() => {
          if (clickable()) setCurrent(index);
        }}
      >
        {marker}
      </ButtonBase>
    );
  };

  const verticalConnector = (last: boolean, state: () => string) => {
    if (last) return null;
    return (
      <Box
        style={mergeStyle(
          (): StyleSpec => {
            const tk = t();
            return {
              w: 2,
              minW: 2,
              grow: 1,
              minH: 18,
              mt: 4,
              mb: 4,
              bg: state() === "completed" ? tk.control.on : tk.border,
              radius: Radii.pill,
              shrink: 0,
              animate: uiarcInputMotion(reduce()),
            };
          },
          props.connectorStyle
        )}
        accessHidden
      />
    );
  };

  const horizontalHalf = (visible: boolean, edgeIndex: number, list: StepItem[]) => {
    if (!visible) {
      return <Box style={{ grow: 1, basis: 0, minW: 4 }} accessHidden />;
    }
    return (
      <Box
        style={mergeStyle(
          (): StyleSpec => ({
            h: 2,
            grow: 1,
            basis: 0,
            minW: 8,
            bg: resolveStepState(edgeIndex, current(), list[edgeIndex] || {}) === "completed" ? t().control.on : t().border,
          }),
          props.connectorStyle
        )}
        accessHidden
      />
    );
  };

  const textBox = (index: number, item: StepItem, state: () => string, centered: boolean, style: StyleSpec) => {
    const clickable = clickableFor(state);
    return (
      <Box
        style={style}
        onClick={
          hasSelect()
            ? () => {
                if (clickable()) setCurrent(index);
              }
            : undefined
        }
      >
        {textColumn(item, state, centered)}
      </Box>
    );
  };

  const renderStep = (item: StepItem, index: number) => {
    const list = steps();
    const state = () => resolveStepState(index, current(), item);
    const last = index === list.length - 1;
    if (vertical) {
      return (
        <Row key={item.id ?? index} style={{ direction: "horizontal", align: "stretch", gap: 10, minW: 0 }}>
          <Column style={{ w: MARKER_SLOT, minW: MARKER_SLOT, align: "center", shrink: 0 }}>
            {markerControl(item, index, state, true)}
            {verticalConnector(last, state)}
          </Column>
          <Box style={{ grow: 1, minW: 0, pt: 6, pb: last ? 2 : 18 }}>
            {textBox(index, item, state, false, { w: "fill" })}
          </Box>
        </Row>
      );
    }
    return (
      <Column
        key={item.id ?? index}
        style={{ direction: "vertical", align: "center", grow: 1, basis: 0, gap: 6, minW: 0 }}
      >
        <Row style={{ direction: "horizontal", align: "center", w: "fill", gap: 3, minW: 0 }}>
          {horizontalHalf(index > 0, index - 1, list)}
          {markerControl(item, index, state, false)}
          {horizontalHalf(!last, index, list)}
        </Row>
        {textBox(index, item, state, true, { pl: 4, pr: 4 })}
      </Column>
    );
  };

  return (
    <Row
      role="list"
      label={label}
      focusGroup={vertical ? "vertical" : "horizontal"}
      style={rootStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={steps} key={(item: StepItem, index: number) => item.id ?? stepTitleOf(item) + ":" + index}>
        {(item: StepItem, index: number) => renderStep(item, index)}
      </For>
      <Show when={() => steps().length === 0}>
        <Text style={props.emptyStyle}>No steps</Text>
      </Show>
    </Row>
  );
}
