// UIArc styled controls layer. Each component consumes a Headless control for
// behavior/state/keyboard/accessibility and applies UIArc tokens and visuals.

export * from "./icons";
export * from "./styles";
export * from "./button";
export * from "./checkbox";
export * from "./switch";
export * from "./toggle";
export * from "./radio-group";
export * from "./slider";
export * from "./toolbar";

import { UIArcIcon } from "./icons";
import { UIArcButton } from "./button";
import {
  UIArcCheckbox,
  UIArcTriStateCheckbox,
  UIArcCheckboxGroup,
} from "./checkbox";
import { UIArcSwitch } from "./switch";
import { UIArcToggle, UIArcToggleGroup } from "./toggle";
import { UIArcRadioGroup } from "./radio-group";
import { UIArcSlider } from "./slider";
import { UIArcToolbar } from "./toolbar";

export const UIArc = {
  Button: UIArcButton,
  Checkbox: UIArcCheckbox,
  TriStateCheckbox: UIArcTriStateCheckbox,
  CheckboxGroup: UIArcCheckboxGroup,
  Switch: UIArcSwitch,
  Toggle: UIArcToggle,
  ToggleGroup: UIArcToggleGroup,
  RadioGroup: UIArcRadioGroup,
  Slider: UIArcSlider,
  Toolbar: UIArcToolbar,
  Icon: UIArcIcon,
};
