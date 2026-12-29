// Data/control host descriptors: navigation, lists, inputs and selection
// controls, including the headless bases.
import { host } from "../jsx";

export function Tabs(props: any = {}): any {
  return host("Tabs", { ...props });
}

export function TabsBase(props: any = {}): any {
  return host("TabsBase", { ...props });
}

export function Sidebar(props: any = {}): any {
  return host("Sidebar", { ...props });
}

export function List(props: any = {}): any {
  return host("List", { ...props });
}

export function Table(props: any = {}): any {
  return host("Table", { ...props });
}

export function Tree(props: any = {}): any {
  return host("Tree", { ...props });
}

export function Select(props: any = {}): any {
  return host("Select", { ...props });
}

export function ComboboxBase(props: any = {}): any {
  return host("ComboboxBase", { ...props });
}

export function Toggle(props: any = {}): any {
  const p = { ...props };
  if (p.checked === undefined && p.value !== undefined) p.checked = p.value;
  delete p.children;
  return host("Toggle", p);
}

export function Checkbox(props: any = {}): any {
  const p = { ...props };
  if (p.checked === undefined && p.value !== undefined) p.checked = p.value;
  delete p.children;
  return host("Checkbox", p);
}

export function Switch(props: any = {}): any {
  const p = { ...props };
  if (p.checked === undefined && p.value !== undefined) p.checked = p.value;
  delete p.children;
  return host("Switch", p);
}

// Headless (unstyled, app-composed) bases from MyGo 1.0. They keep children
// so callers can draw their own checkbox mark, switch track/thumb or radio
// dot while MyGo owns focus, keys and accessibility.
export function CheckboxBase(props: any = {}): any {
  const p = { ...props };
  if (p.checked === undefined && p.value !== undefined) p.checked = p.value;
  return host("CheckboxBase", p);
}

export function SwitchBase(props: any = {}): any {
  const p = { ...props };
  if (p.checked === undefined && p.value !== undefined) p.checked = p.value;
  return host("SwitchBase", p);
}

export function ToggleBase(props: any = {}): any {
  const p = { ...props };
  if (p.checked === undefined && p.value !== undefined) p.checked = p.value;
  return host("ToggleBase", p);
}

export function RadioGroup(props: any = {}): any {
  return host("RadioGroup", { ...props });
}

export function RadioBase(props: any = {}): any {
  return host("RadioBase", { ...props });
}

export function Slider(props: any = {}): any {
  return host("Slider", { ...props });
}
