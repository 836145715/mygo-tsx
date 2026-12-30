// Generic inline rich text descriptor: a paragraph of styled runs mapped by
// the Go adapter onto MyGo's native ui.RichText (multi-style wrapping, links,
// selection/copy, accessible label). No JS line-breaking or layout here.
import { host } from "../jsx";
import { isSignalLike, normalizeText } from "../text";

function readReactive<T>(value: any): T {
  if (isSignalLike(value)) return value.get();
  if (typeof value === "function") return value();
  return value;
}

// normalizeRichTextRun strips non-serializable callbacks (they stay in JS and
// are dispatched through the node's single "runclick" event) and records
// whether the run is interactive so the adapter can bind native OnClick.
function normalizeRichTextRun(run: any): any {
  if (run === null || run === undefined) return { text: "" };
  if (typeof run !== "object") return { text: normalizeText(run) };
  const out: any = {};
  for (const key of Object.keys(run)) {
    if (key === "onClick" || key === "children" || key === "text" || key === "key") continue;
    const v = run[key];
    if (v === undefined || typeof v === "function") continue;
    out[key] = v;
  }
  if (run.key !== undefined && run.key !== null) out.key = run.key;
  out.text = normalizeText(run.text !== undefined ? run.text : run.children);
  if (typeof run.onClick === "function") out.clickable = true;
  if (typeof run.link === "string" && run.link !== "") {
    out.link = run.link;
    out.clickable = true;
  }
  return out;
}

function normalizeRichTextRuns(value: any): any[] {
  const arr = readReactive<any>(value);
  if (!Array.isArray(arr)) return [];
  return arr.map(normalizeRichTextRun);
}

export function RichText(props: any = {}): any {
  const p = { ...props };
  delete p.children;
  const getRuns = (): any[] => {
    const arr = readReactive<any>(p.runs);
    return Array.isArray(arr) ? arr : [];
  };
  const onRunClick = (event: any) => {
    const ev = event && typeof event === "object" ? { ...event } : {};
    const runs = getRuns();
    const idx = typeof ev.index === "number" ? ev.index : -1;
    const run = idx >= 0 && idx < runs.length ? runs[idx] : undefined;
    if (run && typeof run === "object") {
      if (ev.url === undefined && typeof run.link === "string" && run.link !== "") ev.url = run.link;
      if (ev.text === undefined) ev.text = normalizeText(run.text);
    }
    if (ev.url && typeof p.onLink === "function") p.onLink(ev);
    if (run && typeof run === "object" && typeof run.onClick === "function") run.onClick(ev);
    if (typeof p.onRunClick === "function") p.onRunClick(ev);
  };
  const hostProps: any = { ...p };
  delete hostProps.onLink;
  delete hostProps.onRunClick;
  hostProps.runs = () => normalizeRichTextRuns(p.runs);
  hostProps.onRunClick = onRunClick;
  return host("RichText", hostProps);
}
