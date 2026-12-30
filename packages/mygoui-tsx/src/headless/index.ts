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
import {
  HeadlessInput,
  HeadlessField,
  HeadlessFieldset,
  HeadlessForm,
  HeadlessNumberField,
  HeadlessOTPField,
  HeadlessPasswordField,
} from "./inputs/index";
import {
  HeadlessSelect,
  HeadlessListbox,
  HeadlessCombobox,
  HeadlessAutocomplete,
} from "./pickers/index";
import {
  HeadlessAccordion,
  HeadlessCollapsible,
  HeadlessTabs,
  HeadlessNavigationMenu,
} from "./disclosure/index";
import {
  HeadlessDialog,
  HeadlessAlertDialog,
  HeadlessDrawer,
  HeadlessPopover,
  HeadlessPreviewCard,
  HeadlessTooltip,
  HeadlessToast,
  HeadlessToastStack,
  HeadlessMenu,
  HeadlessContextMenu,
  HeadlessMenubar,
} from "./overlays/index";
import {
  HeadlessAvatar,
  HeadlessCarousel,
  HeadlessMeter,
  HeadlessProgress,
  HeadlessScrollArea,
  HeadlessSeparator,
} from "./display/index";

export * from "./types";
export * from "./controls/index";
export * from "./inputs/index";
export * from "./pickers/index";
export * from "./disclosure/index";
export * from "./overlays/index";
export * from "./display/index";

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
  Input: HeadlessInput,
  Field: HeadlessField,
  Fieldset: HeadlessFieldset,
  Form: HeadlessForm,
  NumberField: HeadlessNumberField,
  OTPField: HeadlessOTPField,
  PasswordField: HeadlessPasswordField,
  Select: HeadlessSelect,
  Listbox: HeadlessListbox,
  Combobox: HeadlessCombobox,
  Autocomplete: HeadlessAutocomplete,
  Accordion: HeadlessAccordion,
  Collapsible: HeadlessCollapsible,
  Tabs: HeadlessTabs,
  NavigationMenu: HeadlessNavigationMenu,
  Dialog: HeadlessDialog,
  AlertDialog: HeadlessAlertDialog,
  Drawer: HeadlessDrawer,
  Popover: HeadlessPopover,
  PreviewCard: HeadlessPreviewCard,
  Tooltip: HeadlessTooltip,
  Toast: HeadlessToast,
  ToastStack: HeadlessToastStack,
  Menu: HeadlessMenu,
  ContextMenu: HeadlessContextMenu,
  Menubar: HeadlessMenubar,
  Avatar: HeadlessAvatar,
  Carousel: HeadlessCarousel,
  Meter: HeadlessMeter,
  Progress: HeadlessProgress,
  ScrollArea: HeadlessScrollArea,
  Separator: HeadlessSeparator,
};
