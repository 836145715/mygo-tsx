// Declarative vector paint host descriptors: rendering happens in Go/MyGo
// through native Painter calls. TSX only declares the layer list; reactive
// props update the compiled display list and native animation runs in Go
// (never a JS frame callback).
import { host } from "../jsx";

export function Draw(props: any = {}): any {
  return host("Draw", { ...props });
}

export function DrawOver(props: any = {}): any {
  return host("Draw", { ...props, over: true });
}
