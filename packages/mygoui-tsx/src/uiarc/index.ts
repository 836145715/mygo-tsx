// UIArc styled controls layer. Each component consumes a Headless control for
// behavior/state/keyboard/accessibility and applies UIArc tokens and visuals.

export * from "./icons";
export * from "./styles";
export * from "./button";
export * from "./checkbox";
export * from "./tri-state-checkbox";
export * from "./checkbox-group";
export * from "./switch";
export * from "./toggle";
export * from "./toggle-group";
export * from "./radio-group";
export * from "./slider";
export * from "./toolbar";
export * from "./input";
export * from "./field";
export * from "./fieldset";
export * from "./form";
export * from "./number-field";
export * from "./otp-field";
export * from "./password-field";
export * from "./select";
export * from "./listbox";
export * from "./combobox";
export * from "./autocomplete";
export * from "./accordion";
export * from "./collapsible";
export * from "./tabs";
export * from "./navigation-menu";
export * from "./dialog";
export * from "./alert-dialog";
export * from "./drawer";
export * from "./popover";
export * from "./preview-card";
export * from "./tooltip";
export * from "./toast";
export * from "./menu";
export * from "./context-menu";
export * from "./menubar";
export * from "./avatar";
export * from "./meter";
export * from "./progress";
export * from "./scroll-area";
export * from "./separator";
export * from "./search-input";
export * from "./text-area";
export * from "./decimal-input";
export * from "./scrub-input";
export * from "./rating";
export * from "./file-dropzone";
export * from "./file-upload";
export * from "./inline-edit";
export * from "./shortcut-recorder";
export * from "./multi-select";
export * from "./tag-input";
export * from "./copy-button";
export * from "./link";
export * from "./button-group";
export * from "./action-button";
export * from "./segmented-control";
export * from "./chip-group";
export * from "./radio-cards";
export * from "./confirm-morph";

import { UIArcIcon } from "./icons";
import { UIArcButton } from "./button";
import { UIArcCheckbox } from "./checkbox";
import { UIArcTriStateCheckbox } from "./tri-state-checkbox";
import { UIArcCheckboxGroup } from "./checkbox-group";
import { UIArcSwitch } from "./switch";
import { UIArcToggle } from "./toggle";
import { UIArcToggleGroup } from "./toggle-group";
import { UIArcRadioGroup } from "./radio-group";
import { UIArcSlider } from "./slider";
import { UIArcToolbar } from "./toolbar";
import { UIArcInput } from "./input";
import { UIArcField } from "./field";
import { UIArcFieldset } from "./fieldset";
import { UIArcForm } from "./form";
import { UIArcNumberField } from "./number-field";
import { UIArcOTPField } from "./otp-field";
import { UIArcPasswordField } from "./password-field";
import { UIArcSelect } from "./select";
import { UIArcListbox } from "./listbox";
import { UIArcCombobox } from "./combobox";
import { UIArcAutocomplete } from "./autocomplete";
import { UIArcAccordion } from "./accordion";
import { UIArcCollapsible } from "./collapsible";
import { UIArcTabs } from "./tabs";
import { UIArcNavigationMenu } from "./navigation-menu";
import { UIArcDialog } from "./dialog";
import { UIArcAlertDialog } from "./alert-dialog";
import { UIArcDrawer } from "./drawer";
import { UIArcPopover } from "./popover";
import { UIArcPreviewCard } from "./preview-card";
import { UIArcTooltip } from "./tooltip";
import { UIArcToast } from "./toast";
import { UIArcMenu } from "./menu";
import { UIArcContextMenu } from "./context-menu";
import { UIArcMenubar } from "./menubar";
import { UIArcAvatar } from "./avatar";
import { UIArcMeter } from "./meter";
import { UIArcProgress } from "./progress";
import { UIArcScrollArea } from "./scroll-area";
import { UIArcSeparator } from "./separator";
import { UIArcSearchInput } from "./search-input";
import { UIArcTextArea } from "./text-area";
import { UIArcDecimalInput } from "./decimal-input";
import { UIArcScrubInput } from "./scrub-input";
import { UIArcRating } from "./rating";
import { UIArcFileDropzone } from "./file-dropzone";
import { UIArcFileUpload } from "./file-upload";
import { UIArcInlineEdit } from "./inline-edit";
import { UIArcShortcutRecorder } from "./shortcut-recorder";
import { UIArcMultiSelect } from "./multi-select";
import { UIArcTagInput } from "./tag-input";
import { UIArcCopyButton } from "./copy-button";
import { UIArcLink } from "./link";
import { UIArcButtonGroup } from "./button-group";
import { UIArcActionButton } from "./action-button";
import { UIArcSegmentedControl } from "./segmented-control";
import { UIArcChipGroup } from "./chip-group";
import { UIArcRadioCards } from "./radio-cards";
import { UIArcConfirmMorph } from "./confirm-morph";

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
  Input: UIArcInput,
  Field: UIArcField,
  Fieldset: UIArcFieldset,
  Form: UIArcForm,
  NumberField: UIArcNumberField,
  OTPField: UIArcOTPField,
  PasswordField: UIArcPasswordField,
  Select: UIArcSelect,
  Listbox: UIArcListbox,
  Combobox: UIArcCombobox,
  Autocomplete: UIArcAutocomplete,
  Accordion: UIArcAccordion,
  Collapsible: UIArcCollapsible,
  Tabs: UIArcTabs,
  NavigationMenu: UIArcNavigationMenu,
  Dialog: UIArcDialog,
  AlertDialog: UIArcAlertDialog,
  Drawer: UIArcDrawer,
  Popover: UIArcPopover,
  PreviewCard: UIArcPreviewCard,
  Tooltip: UIArcTooltip,
  Toast: UIArcToast,
  Menu: UIArcMenu,
  ContextMenu: UIArcContextMenu,
  Menubar: UIArcMenubar,
  Avatar: UIArcAvatar,
  Meter: UIArcMeter,
  Progress: UIArcProgress,
  ScrollArea: UIArcScrollArea,
  Separator: UIArcSeparator,
  SearchInput: UIArcSearchInput,
  TextArea: UIArcTextArea,
  DecimalInput: UIArcDecimalInput,
  ScrubInput: UIArcScrubInput,
  Rating: UIArcRating,
  FileDropzone: UIArcFileDropzone,
  FileUpload: UIArcFileUpload,
  InlineEdit: UIArcInlineEdit,
  ShortcutRecorder: UIArcShortcutRecorder,
  MultiSelect: UIArcMultiSelect,
  TagInput: UIArcTagInput,
  CopyButton: UIArcCopyButton,
  Link: UIArcLink,
  ButtonGroup: UIArcButtonGroup,
  ActionButton: UIArcActionButton,
  SegmentedControl: UIArcSegmentedControl,
  ChipGroup: UIArcChipGroup,
  RadioCards: UIArcRadioCards,
  ConfirmMorph: UIArcConfirmMorph,
};
