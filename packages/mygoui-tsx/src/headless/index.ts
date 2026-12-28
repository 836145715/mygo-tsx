import {
  HeadlessButton,
  HeadlessCheckbox,
  HeadlessTriStateCheckbox,
  HeadlessCheckboxGroup,
  HeadlessSwitch,
  HeadlessToggle,
  HeadlessToggleGroup,
  HeadlessRadioGroup,
  HeadlessSlider,
  HeadlessToolbar,
} from "./controls/index";

export * from "./types";
export * from "./controls/index";

export const Headless = {
  Button: HeadlessButton,
  Checkbox: HeadlessCheckbox,
  TriStateCheckbox: HeadlessTriStateCheckbox,
  CheckboxGroup: HeadlessCheckboxGroup,
  Switch: HeadlessSwitch,
  Toggle: HeadlessToggle,
  ToggleGroup: HeadlessToggleGroup,
  RadioGroup: HeadlessRadioGroup,
  Slider: HeadlessSlider,
  Toolbar: HeadlessToolbar,
};
