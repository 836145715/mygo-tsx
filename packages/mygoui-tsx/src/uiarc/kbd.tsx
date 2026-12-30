import { Kbd, type KbdProps } from "../components/index";

export interface UIArcKbdProps extends KbdProps {}

/** UIArc kbd: flat keyboard shortcut keycap (or subtle inline hint). */
export function UIArcKbd(props: UIArcKbdProps = {}): unknown {
  return Kbd(props);
}
