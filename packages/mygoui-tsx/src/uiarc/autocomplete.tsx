import type { HeadlessAutocompleteProps } from "../headless/pickers/index";
import { ArcCombo } from "./combo-shell";

export interface UIArcAutocompleteProps extends HeadlessAutocompleteProps {}

/** UIArc autocomplete: free-text combo shell over a measured suggestion Overlay. */
export function UIArcAutocomplete(props: UIArcAutocompleteProps): unknown {
  return (
    <ArcCombo
      freeText
      items={props.suggestions}
      value={props.value}
      defaultValue={props.defaultValue}
      open={props.open}
      defaultOpen={props.defaultOpen}
      label={props.label}
      placeholder={props.placeholder}
      style={props.style}
      inputStyle={props.inputStyle}
      listStyle={props.listStyle}
      optionStyle={props.optionStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      onChange={props.onChange}
      onOpenChange={props.onOpenChange}
    />
  );
}
