export type HeadlessCheckState = "off" | "on" | "mixed";

export interface HeadlessControlState {
  checked: () => boolean;
  mixed: () => boolean;
  disabled: () => boolean;
}

export interface HeadlessTriStateControlState extends HeadlessControlState {
  state: () => HeadlessCheckState;
}
