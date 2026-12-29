// Static style-site extraction and HMR source instrumentation for CLI HMR
// builds. Mirrors compiler/hmr_style.go: inline static style object literals
// inside component segments are replaced by __mygo_hmr_style("siteKey") calls,
// component hashes ignore the extracted literal contents, and a style bundle
// map carries the validated object-literal source per site.
import {
  shortContentHash,
  isIdentStart,
  skipLineComment,
  skipBlockComment,
  skipQuoted,
  skipTemplate,
  skipTrivia,
  readIdentifier,
  findBalancedFrom,
  scanComponentSegments,
} from "./hmr-meta.mjs";
import { stateCellEdits, applyHMREdits } from "./hmr-state.mjs";

function isStaticStyleLiteral(expr) {
  let i = 0;
  if (!scanStaticStyleValue(expr, () => i, (next) => (i = next))) return false;
  return skipTrivia(expr, i) === expr.length;
}

function skipStaticTrivia(src, i) {
  for (; i < src.length; ) {
    const ch = src[i];
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      i++;
      continue;
    }
    if (ch === "/" && src[i + 1] === "/") {
      i = skipLineComment(src, i + 2);
      continue;
    }
    if (ch === "/" && src[i + 1] === "*") {
      i = skipBlockComment(src, i);
      continue;
    }
    break;
  }
  return i;
}

// scanStaticStyleValue uses a mutable index holder object so nested parsing
// can advance positions cleanly.
function scanStaticStyleValue(src, getI, setI) {
  let i = skipStaticTrivia(src, getI());
  if (i >= src.length) return false;
  const ch = src[i];
  if (ch === "{") {
    i++;
    for (;;) {
      i = skipStaticTrivia(src, i);
      if (i >= src.length) return false;
      if (src[i] === "}") {
        setI(i + 1);
        return true;
      }
      if (src[i] === '"' || src[i] === "'") {
        const end = skipQuoted(src, i, src[i]);
        if (end <= i + 1 || end > src.length || src[end - 1] !== src[i]) return false;
        i = end;
      } else if (isIdentStart(src[i]) || src[i] === "$") {
        i = readIdentifier(src, i).end;
      } else {
        return false;
      }
      i = skipStaticTrivia(src, i);
      if (i >= src.length || src[i] !== ":") return false;
      i++;
      setI(i);
      if (!scanStaticStyleValue(src, getI, setI)) return false;
      i = getI();
      i = skipStaticTrivia(src, i);
      if (i >= src.length) return false;
      if (src[i] === ",") {
        i++;
        continue;
      }
      if (src[i] === "}") {
        setI(i + 1);
        return true;
      }
      return false;
    }
  }
  if (ch === "[") {
    i++;
    for (;;) {
      i = skipStaticTrivia(src, i);
      if (i >= src.length) return false;
      if (src[i] === "]") {
        setI(i + 1);
        return true;
      }
      setI(i);
      if (!scanStaticStyleValue(src, getI, setI)) return false;
      i = skipStaticTrivia(src, getI());
      if (i >= src.length) return false;
      if (src[i] === ",") {
        i++;
        continue;
      }
      if (src[i] === "]") {
        setI(i + 1);
        return true;
      }
      return false;
    }
  }
  if (ch === '"' || ch === "'") {
    const end = skipQuoted(src, i, ch);
    if (end <= i + 1 || end > src.length || src[end - 1] !== ch) return false;
    setI(end);
    return true;
  }
  if (ch === "`") {
    const end = skipTemplate(src, i);
    if (end <= i + 1 || end > src.length || src[end - 1] !== "`") return false;
    const body = src.slice(i + 1, end - 1);
    if (body.includes("${")) return false;
    setI(end);
    return true;
  }
  if ((ch === "-" && src[i + 1] >= "0" && src[i + 1] <= "9") || (ch >= "0" && ch <= "9")) {
    const start = i;
    if (ch === "-") i++;
    for (; i < src.length; ) {
      const c = src[i];
      if ((c >= "0" && c <= "9") || c === "." || c === "e" || c === "E" || c === "+" || c === "-") {
        i++;
        continue;
      }
      break;
    }
    if (i === start) return false;
    setI(i);
    return true;
  }
  if (isIdentStart(ch) || ch === "$") {
    const r = readIdentifier(src, i);
    if (r.word === "true" || r.word === "false" || r.word === "null" || r.word === "undefined") {
      setI(r.end);
      return true;
    }
    return false;
  }
  return false;
}

function trimExprSpan(src, start, end) {
  while (start < end && (src[start] === " " || src[start] === "\t" || src[start] === "\r" || src[start] === "\n")) start++;
  while (end > start && (src[end - 1] === " " || src[end - 1] === "\t" || src[end - 1] === "\r" || src[end - 1] === "\n")) end--;
  return [start, end];
}

function previousWordBefore(src, pos) {
  let i = pos - 1;
  while (i >= 0 && (src[i] === " " || src[i] === "\t" || src[i] === "\r" || src[i] === "\n")) i--;
  if (i < 0) return "";
  const end = i + 1;
  while (i >= 0 && (isIdentStart(src[i]) || (src[i] >= "0" && src[i] <= "9") || src[i] === "_" || src[i] === "$")) i--;
  return src.slice(i + 1, end);
}

function isDeclKeyword(word) {
  return (
    word === "const" ||
    word === "let" ||
    word === "var" ||
    word === "function" ||
    word === "class" ||
    word === "return" ||
    word === "new" ||
    word === "typeof" ||
    word === "await" ||
    word === "yield"
  );
}

export function scanStyleSites(src, seg) {
  const sites = [];
  let index = 0;
  for (let i = seg.start; i < seg.end; ) {
    const ch = src[i];
    if (ch === "/" && src[i + 1] === "/") {
      i = skipLineComment(src, i + 2);
      continue;
    }
    if (ch === "/" && src[i + 1] === "*") {
      i = skipBlockComment(src, i);
      continue;
    }
    if (ch === "'" || ch === '"') {
      i = skipQuoted(src, i, ch);
      continue;
    }
    if (ch === "`") {
      i = skipTemplate(src, i);
      continue;
    }
    if (isIdentStart(ch)) {
      const r = readIdentifier(src, i);
      const prev = i > 0 ? src[i - 1] : "";
      if (r.word === "style" && prev !== "." && prev !== "$" && !isDeclKeyword(previousWordBefore(src, i))) {
        let j = skipTrivia(src, r.end);
        if (src[j] === "=") {
          j = skipTrivia(src, j + 1);
          if (src[j] === "{") {
            const closeIdx = findBalancedFrom(src, j, "{", "}");
            if (closeIdx > j) {
              const [s, e] = trimExprSpan(src, j + 1, closeIdx);
              if (s < e && src[s] === "{" && src[e - 1] === "}") {
                const expr = src.slice(s, e);
                if (isStaticStyleLiteral(expr)) {
                  sites.push({
                    component: seg.name,
                    key: `${seg.name}#style${index}`,
                    start: s,
                    end: e,
                    spec: expr,
                    hash: shortContentHash(expr),
                  });
                  index++;
                }
                i = closeIdx + 1;
                continue;
              }
            }
          }
        }
      }
      i = r.end;
      continue;
    }
    i++;
  }
  return sites;
}

function componentSourceWithStylePlaceholders(src, seg, sites) {
  let out = "";
  let last = seg.start;
  for (const site of sites) {
    if (site.start < last || site.end > seg.end) continue;
    out += src.slice(last, site.start) + "__MYGO_HMR_STYLE__";
    last = site.end;
  }
  return out + src.slice(last, seg.end);
}

export function scanModuleMetadata(src) {
  const segments = scanComponentSegments(src);
  const components = {};
  let allSites = [];
  const sitesBySeg = [];
  for (const seg of segments) {
    const sites = scanStyleSites(src, seg);
    sitesBySeg.push(sites);
    allSites = allSites.concat(sites);
  }
  let outside = "";
  let last = 0;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.start < last) continue;
    outside += src.slice(last, seg.start);
    components[seg.name] = shortContentHash(componentSourceWithStylePlaceholders(src, seg, sitesBySeg[i]));
    last = seg.end;
  }
  outside += src.slice(last);
  allSites.sort((a, b) => a.start - b.start);
  return { components, initHash: shortContentHash(outside), styles: allSites };
}

function styleSiteEdits(moduleID, sites) {
  const edits = [];
  for (const site of sites) {
    edits.push({
      start: site.start,
      end: site.end,
      repl: `__mygo_hmr_style(${JSON.stringify(moduleID + "#" + site.key)})`,
    });
  }
  return edits;
}

export function instrumentHMRSource(src, moduleID, sites) {
  const stateEdits = stateCellEdits(src);
  const styleEdits = styleSiteEdits(moduleID, sites);
  const imports = [];
  if (stateEdits.length > 0) imports.push('import { __mygo_hmr_state } from "@mygo-tsx/core";');
  if (styleEdits.length > 0) imports.push('import { __mygo_hmr_style } from "@mygo-tsx/core";');
  return applyHMREdits(src, stateEdits.concat(styleEdits), imports);
}
