import { ButtonBase, Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessRatingProps {
  style?: StyleSpec | (() => StyleSpec);
  starStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  value?: Reactive<number>;
  defaultValue?: number;
  max?: Reactive<number>;
  allowClear?: boolean;
  readOnly?: boolean;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: number) => void;
  renderStar?: (index: number, active: () => boolean) => unknown;
}

function clampRating(n: number, max: number): number {
  if (!Number.isFinite(n)) return 0;
  const r = Math.round(n);
  if (r < 0) return 0;
  if (r > max) return max;
  return r;
}

/**
 * Star rating group: 1..max focusable star buttons with a controlled or
 * uncontrolled numeric value. Clicking/activating a star selects it; when
 * `allowClear` is set, activating the current value clears it to 0.
 */
export function HeadlessRating(props: HeadlessRatingProps = {}): unknown {
  const max = () => {
    const raw = Number(readReactive(props.max, 5));
    return Number.isFinite(raw) ? Math.max(1, Math.min(10, Math.floor(raw))) : 5;
  };
  const ctrl = useValueControl<number>({
    value: props.value,
    defaultValue: clampRating(Number(props.defaultValue ?? 0), max()),
    onChange: props.onChange,
    normalize: (raw) => clampRating(Number(raw), max()),
  });
  const current = () => ctrl.read();
  const choose = (index: number) => {
    if (Boolean(readReactive(props.disabled, false))) return;
    if (props.readOnly) return;
    const next = props.allowClear && current() === index ? 0 : index;
    ctrl.sync(next);
  };
  const stars: number[] = [];
  for (let i = 1; i <= max(); i++) stars.push(i);
  const labelText = () => strOf(props.label || "Rating");
  return (
    <Row
      role="group"
      label={labelText}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      {stars.map((index) => {
        const active = () => current() >= index;
        return (
          <ButtonBase
            key={index}
            label={index === 1 ? "1 star" : index + " stars"}
            checked={active}
            disabled={props.disabled || props.readOnly || undefined}
            style={props.starStyle}
            onClick={() => choose(index)}
          >
            {props.renderStar ? (
              props.renderStar(index, active)
            ) : (
              <Text style={props.valueStyle}>{() => (active() ? "★" : "☆")}</Text>
            )}
          </ButtonBase>
        );
      })}
    </Row>
  );
}
