import type { HeadlessNumberFieldProps } from "../headless/inputs/index";
import { UIArcNumberField } from "./number-field";

export interface UIArcDecimalInputProps extends HeadlessNumberFieldProps {
  /** Fixed decimal places rendered in the editor (default 2). */
  decimals?: number;
}

/** UIArc decimal input: bounded number field with fixed-precision formatting. */
export function UIArcDecimalInput(props: UIArcDecimalInputProps = {}): unknown {
  const decimals = Math.max(0, Math.min(8, props.decimals ?? props.precision ?? 2));
  const step = props.step ?? Math.pow(10, -decimals);
  const format =
    props.format ||
    ((value: number) => {
      const safe = Number.isFinite(value) ? value : 0;
      return safe.toFixed(decimals);
    });
  return (
    <UIArcNumberField
      {...({ ...props, precision: decimals, step, format } as HeadlessNumberFieldProps)}
    />
  );
}
