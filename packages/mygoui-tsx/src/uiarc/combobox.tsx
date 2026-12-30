import type { HeadlessComboboxProps } from "../headless/pickers/index";
import { ArcCombo } from "./combo-shell";

export interface UIArcComboboxProps extends HeadlessComboboxProps {}

/** UIArc combobox: reference combo shell over a measured suggestion Overlay. */
export function UIArcCombobox(props: UIArcComboboxProps): unknown {
  return (
    <ArcCombo
      freeText={false}
      items={props.options}
      value={props.value}
      defaultValue={props.defaultValue}
      query={props.query}
      defaultQuery={props.defaultQuery}
      open={props.open}
      defaultOpen={props.defaultOpen}
      label={props.label}
      placeholder={props.placeholder}
      style={props.style}
      inputStyle={props.inputStyle}
      listStyle={props.listStyle}
      optionStyle={props.optionStyle}
      emptyStyle={props.emptyStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      onChange={props.onChange}
      onQueryChange={props.onQueryChange}
      onOpenChange={props.onOpenChange}
    />
  );
}
