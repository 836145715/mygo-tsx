import { signal } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import type { HeadlessCheckState } from "mygoui-tsx";

export interface GallerySignals {
  buttonSaved: Signal<boolean>;
  checkbox: Signal<boolean>;
  checkboxTri: Signal<HeadlessCheckState>;
  checkboxGroup: Signal<string[]>;
  switchOn: Signal<boolean>;
  togglePinned: Signal<boolean>;
  toggleGroupView: Signal<string>;
  radioDelivery: Signal<string>;
  sliderVolume: Signal<number>;
  toolbarBold: Signal<boolean>;
  toolbarItalic: Signal<boolean>;
}

export function createGallerySignals(): GallerySignals {
  return {
    buttonSaved: signal(false),
    checkbox: signal(true),
    checkboxTri: signal<HeadlessCheckState>("mixed"),
    checkboxGroup: signal<string[]>(["Photos"]),
    switchOn: signal(true),
    togglePinned: signal(false),
    toggleGroupView: signal(""),
    radioDelivery: signal("Daily digest"),
    sliderVolume: signal(65),
    toolbarBold: signal(true),
    toolbarItalic: signal(false),
  };
}
