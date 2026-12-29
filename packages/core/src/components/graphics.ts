// Graphics escape-hatch host descriptors: all rendering happens in Go/MyGo;
// TSX only declares markup/commands/preset names, never runs a frame loop.
import { host } from "../jsx";

export function Svg(props: any = {}): any {
  const p = { ...props };
  if (p.svg === undefined) {
    if (p.content !== undefined) p.svg = p.content;
    else if (p.src !== undefined) p.svg = p.src;
  }
  delete p.content;
  delete p.src;
  delete p.children;
  return host("Svg", p);
}

export function Canvas(props: any = {}): any {
  const p = { ...props };
  delete p.children;
  return host("Canvas", p);
}

export function ShaderBox(props: any = {}): any {
  const p = { ...props };
  delete p.children;
  return host("ShaderBox", p);
}
