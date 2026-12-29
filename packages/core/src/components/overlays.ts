// Overlay and shortcut host descriptors (popover, dialog, menu, toast).
import { host } from "../jsx";

export function PopoverBase(props: any = {}): any {
  return host("PopoverBase", { ...props });
}

export function DialogBase(props: any = {}): any {
  return host("DialogBase", { ...props });
}

export function Popover(props: any = {}): any {
  return host("Popover", { ...props });
}

export function Dialog(props: any = {}): any {
  return host("Dialog", { ...props });
}

export function Menu(props: any = {}): any {
  return host("Menu", { ...props });
}

export function Toast(props: any = {}): any {
  return host("Toast", { ...props });
}

export function Shortcut(props: any = {}): any {
  return host("Shortcut", { ...props });
}
