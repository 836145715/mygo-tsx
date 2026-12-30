// ScrollView host descriptor wrapper: converts write-back signal props
// (scrollOffset/viewportSize/contentSize/edges) into an internal metrics
// event handler while passing through callbacks, fadeEdges and followEnd.
import { host } from "../jsx";
import { isSignalLike } from "../text";
import { sameScrollEdges, sameScrollOffset, sameScrollSize } from "../scroll";

function takeSignal(p: Record<string, any>, key: string): any {
  const v = p[key];
  delete p[key];
  return isSignalLike(v) ? v : null;
}

export function ScrollView(props: any = {}): any {
  const p = { ...props };
  const offsetSig = takeSignal(p, "scrollOffset");
  const viewportSig = takeSignal(p, "viewportSize");
  const contentSig = takeSignal(p, "contentSize");
  const edgesSig = takeSignal(p, "edges");
  if (offsetSig || viewportSig || contentSig || edgesSig) {
    const userHandler = typeof p.onScrollMetrics === "function" ? p.onScrollMetrics : null;
    p.onScrollMetrics = (event: any) => {
      if (event && typeof event === "object") {
        if (offsetSig && event.offset && !sameScrollOffset(offsetSig.get(), event.offset)) {
          offsetSig.set({ x: event.offset.x, y: event.offset.y });
        }
        if (viewportSig && event.viewport && !sameScrollSize(viewportSig.get(), event.viewport)) {
          viewportSig.set({ width: event.viewport.width, height: event.viewport.height });
        }
        if (contentSig && event.content && !sameScrollSize(contentSig.get(), event.content)) {
          contentSig.set({ width: event.content.width, height: event.content.height });
        }
        if (edgesSig && event.edges && !sameScrollEdges(edgesSig.get(), event.edges)) {
          edgesSig.set({
            top: event.edges.top,
            bottom: event.edges.bottom,
            left: event.edges.left,
            right: event.edges.right,
            atStart: event.edges.atStart,
            atEnd: event.edges.atEnd,
          });
        }
      }
      if (userHandler) userHandler(event);
    };
  }
  return host("ScrollView", p);
}
