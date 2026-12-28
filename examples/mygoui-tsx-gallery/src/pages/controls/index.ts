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
import { inputMeta, InputPreview } from "./input";
import { fieldMeta, FieldPreview } from "./field";
import { fieldsetMeta, FieldsetPreview } from "./fieldset";
import { formMeta, FormPreview } from "./form";
import { numberFieldMeta, NumberFieldPreview } from "./number-field";
import { otpFieldMeta, OTPFieldPreview } from "./otp-field";
import { passwordFieldMeta, PasswordFieldPreview } from "./password-field";
import { selectMeta, SelectPreview } from "./select";
import { listboxMeta, ListboxPreview } from "./listbox";
import { comboboxMeta, ComboboxPreview } from "./combobox";
import { autocompleteMeta, AutocompletePreview } from "./autocomplete";
import { accordionMeta, AccordionPreview } from "./accordion";
import { collapsibleMeta, CollapsiblePreview } from "./collapsible";
import { tabsMeta, TabsPreview } from "./tabs";
import { navigationMenuMeta, NavigationMenuPreview } from "./navigation-menu";
import { dialogMeta, DialogPreview } from "./dialog";
import { alertDialogMeta, AlertDialogPreview } from "./alert-dialog";
import { drawerMeta, DrawerPreview } from "./drawer";
import { popoverMeta, PopoverPreview } from "./popover";
import { previewCardMeta, PreviewCardPreview } from "./preview-card";
import { tooltipMeta, TooltipPreview } from "./tooltip";
import { toastMeta, ToastPreview } from "./toast";
import { menuMeta, MenuPreview } from "./menu";
import { contextMenuMeta, ContextMenuPreview } from "./context-menu";
import { menubarMeta, MenubarPreview } from "./menubar";
import { avatarMeta, AvatarPreview } from "./avatar";
import { meterMeta, MeterPreview } from "./meter";
import { progressMeta, ProgressPreview } from "./progress";
import { scrollAreaMeta, ScrollAreaPreview } from "./scroll-area";
import { separatorMeta, SeparatorPreview } from "./separator";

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
  input: { meta: inputMeta, Preview: InputPreview },
  field: { meta: fieldMeta, Preview: FieldPreview },
  fieldset: { meta: fieldsetMeta, Preview: FieldsetPreview },
  form: { meta: formMeta, Preview: FormPreview },
  "number-field": { meta: numberFieldMeta, Preview: NumberFieldPreview },
  "otp-field": { meta: otpFieldMeta, Preview: OTPFieldPreview },
  "password-field": { meta: passwordFieldMeta, Preview: PasswordFieldPreview },
  select: { meta: selectMeta, Preview: SelectPreview },
  listbox: { meta: listboxMeta, Preview: ListboxPreview },
  combobox: { meta: comboboxMeta, Preview: ComboboxPreview },
  autocomplete: { meta: autocompleteMeta, Preview: AutocompletePreview },
  accordion: { meta: accordionMeta, Preview: AccordionPreview },
  collapsible: { meta: collapsibleMeta, Preview: CollapsiblePreview },
  tabs: { meta: tabsMeta, Preview: TabsPreview },
  "navigation-menu": { meta: navigationMenuMeta, Preview: NavigationMenuPreview },
  dialog: { meta: dialogMeta, Preview: DialogPreview },
  "alert-dialog": { meta: alertDialogMeta, Preview: AlertDialogPreview },
  drawer: { meta: drawerMeta, Preview: DrawerPreview },
  popover: { meta: popoverMeta, Preview: PopoverPreview },
  "preview-card": { meta: previewCardMeta, Preview: PreviewCardPreview },
  tooltip: { meta: tooltipMeta, Preview: TooltipPreview },
  toast: { meta: toastMeta, Preview: ToastPreview },
  menu: { meta: menuMeta, Preview: MenuPreview },
  "context-menu": { meta: contextMenuMeta, Preview: ContextMenuPreview },
  menubar: { meta: menubarMeta, Preview: MenubarPreview },
  avatar: { meta: avatarMeta, Preview: AvatarPreview },
  meter: { meta: meterMeta, Preview: MeterPreview },
  progress: { meta: progressMeta, Preview: ProgressPreview },
  "scroll-area": { meta: scrollAreaMeta, Preview: ScrollAreaPreview },
  separator: { meta: separatorMeta, Preview: SeparatorPreview },
};
