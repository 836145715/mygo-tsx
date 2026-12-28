import type { ControlMeta, ControlPreviewProps } from "./types";
import { buttonMeta, ButtonPreview } from "./button";
import { checkboxMeta, CheckboxPreview } from "./checkbox";
import { checkboxGroupMeta, CheckboxGroupPreview } from "./checkbox-group";
import { switchMeta, SwitchPreview } from "./switch";
import { toggleMeta, TogglePreview } from "./toggle";
import { toggleGroupMeta, ToggleGroupPreview } from "./toggle-group";
import { radioGroupMeta, RadioGroupPreview } from "./radio-group";
import { sliderMeta, SliderPreview } from "./slider";
import { toolbarMeta, ToolbarPreview } from "./toolbar";

export * from "./types";

export interface ControlPageModule {
  meta: ControlMeta;
  Preview: (props: ControlPreviewProps) => unknown;
}

export const CONTROL_PAGES: Record<string, ControlPageModule> = {
  button: { meta: buttonMeta, Preview: ButtonPreview },
  checkbox: { meta: checkboxMeta, Preview: CheckboxPreview },
  "checkbox-group": { meta: checkboxGroupMeta, Preview: CheckboxGroupPreview },
  switch: { meta: switchMeta, Preview: SwitchPreview },
  toggle: { meta: toggleMeta, Preview: TogglePreview },
  "toggle-group": { meta: toggleGroupMeta, Preview: ToggleGroupPreview },
  "radio-group": { meta: radioGroupMeta, Preview: RadioGroupPreview },
  slider: { meta: sliderMeta, Preview: SliderPreview },
  toolbar: { meta: toolbarMeta, Preview: ToolbarPreview },
};
