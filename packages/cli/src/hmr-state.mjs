// Top-level HMR state cell instrumentation. Mirrors compiler/hmr_state.go:
// wraps direct top-level `signal(...)` calls imported by name from
// @mygo-tsx/core with __mygo_hmr_state(siteId, () => ...) and prepends the
// internal import when a call site is wrapped.

function isIdentStart(ch) {
  return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_" || ch === "$";
}

function isIdentPart(ch) {
  return isIdentStart(ch) || (ch >= "0" && ch <= "9");
}

function skipLineComment(src, i) {
  while (i < src.length && src[i] !== "\n") i++;
  return i;
}

function skipBlockComment(src, i) {
  i += 2;
  while (i + 1 < src.length) {
    if (src[i] === "*" && src[i + 1] === "/") return i + 2;
    i++;
  }
  return src.length;
}

function skipQuoted(src, i, quote) {
  i++;
  while (i < src.length) {
    if (src[i] === "\\") {
      i += 2;
      continue;
    }
    if (src[i] === quote) return i + 1;
    if (src[i] === "\n" && quote !== "`") return i + 1;
    i++;
  }
  return src.length;
}

function skipTemplateExpr(src, i) {
  let depth = 1;
  while (i < src.length) {
    const ch = src[i];
    if (ch === "/" && src[i + 1] === "/") i = skipLineComment(src, i + 2);
    else if (ch === "/" && src[i + 1] === "*") i = skipBlockComment(src, i);
    else if (ch === "'" || ch === '"') i = skipQuoted(src, i, ch);
    else if (ch === "`") i = skipTemplate(src, i);
    else if (ch === "{") {
      depth++;
      i++;
    } else if (ch === "}") {
      depth--;
      i++;
      if (depth === 0) return i;
    } else i++;
  }
  return src.length;
}

function skipTemplate(src, i) {
  i++;
  while (i < src.length) {
    const ch = src[i];
    if (ch === "\\") {
      i += 2;
      continue;
    }
    if (ch === "`") return i + 1;
    if (ch === "$" && src[i + 1] === "{") {
      i = skipTemplateExpr(src, i + 2);
      continue;
    }
    i++;
  }
  return src.length;
}

function skipTrivia(src, i) {
  while (i < src.length) {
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

function readIdentifier(src, i) {
  if (i >= src.length || !isIdentStart(src[i])) return { word: "", end: i };
  const start = i;
  i++;
  while (i < src.length && isIdentPart(src[i])) i++;
  return { word: src.slice(start, i), end: i };
}

function findBalancedFrom(src, open, openCh, closeCh) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if (ch === "/" && src[i + 1] === "/") i = skipLineComment(src, i + 2) - 1;
    else if (ch === "/" && src[i + 1] === "*") i = skipBlockComment(src, i) - 1;
    else if (ch === "'" || ch === '"') i = skipQuoted(src, i, ch) - 1;
    else if (ch === "`") i = skipTemplate(src, i) - 1;
    else if (ch === openCh) depth++;
    else if (ch === closeCh) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function findFunctionBodyEnd(src, fnPos) {
  let i = fnPos + "function".length;
  i = skipTrivia(src, i);
  if (src[i] === "*") i = skipTrivia(src, i + 1);
  if (i < src.length && isIdentStart(src[i])) {
    i = readIdentifier(src, i).end;
  }
  i = skipTrivia(src, i);
  if (src[i] === "<") {
    const end = findBalancedFrom(src, i, "<", ">");
    if (end >= 0) i = skipTrivia(src, end + 1);
  }
  if (src[i] !== "(") return -1;
  const paramEnd = findBalancedFrom(src, i, "(", ")");
  if (paramEnd < 0) return -1;
  i = skipTrivia(src, paramEnd + 1);
  while (i < src.length && src[i] !== "{") {
    if (src[i] === "'" || src[i] === '"') i = skipQuoted(src, i, src[i]);
    else if (src[i] === "`") i = skipTemplate(src, i);
    else i++;
  }
  if (src[i] !== "{") return -1;
  const bodyEnd = findBalancedFrom(src, i, "{", "}");
  if (bodyEnd < 0) return -1;
  return bodyEnd + 1;
}

function findArrowExprEnd(src, pos) {
  let paren = 0;
  let brace = 0;
  let bracket = 0;
  for (let i = pos; i < src.length; i++) {
    const ch = src[i];
    if (ch === "/" && src[i + 1] === "/") i = skipLineComment(src, i + 2) - 1;
    else if (ch === "/" && src[i + 1] === "*") i = skipBlockComment(src, i) - 1;
    else if (ch === "'" || ch === '"') i = skipQuoted(src, i, ch) - 1;
    else if (ch === "`") i = skipTemplate(src, i) - 1;
    else if (ch === "(") paren++;
    else if (ch === ")") {
      if (paren > 0) paren--;
      else if (brace === 0 && bracket === 0) return i;
    } else if (ch === "{") brace++;
    else if (ch === "}") {
      if (brace > 0) brace--;
      else if (paren === 0 && bracket === 0) return i;
    } else if (ch === "[") bracket++;
    else if (ch === "]") {
      if (bracket > 0) bracket--;
      else if (paren === 0 && brace === 0) return i;
    } else if (paren === 0 && brace === 0 && bracket === 0 && (ch === ";" || ch === "\n" || ch === ",")) {
      return i;
    }
  }
  return src.length;
}

function findClassBodyEnd(src, classPos) {
  for (let i = classPos; i < src.length; i++) {
    const ch = src[i];
    if (ch === "/" && src[i + 1] === "/") i = skipLineComment(src, i + 2) - 1;
    else if (ch === "/" && src[i + 1] === "*") i = skipBlockComment(src, i) - 1;
    else if (ch === "'" || ch === '"') i = skipQuoted(src, i, ch) - 1;
    else if (ch === "`") i = skipTemplate(src, i) - 1;
    else if (ch === "{") {
      const end = findBalancedFrom(src, i, "{", "}");
      return end < 0 ? src.length : end + 1;
    }
  }
  return src.length;
}

function componentSegments(src) {
  // Reuse the HMR metadata scanner's component declarations by mirroring the
  // same top-level exported component segment parser as hmr-meta.mjs.
  const segments = [];
  const srcLen = src.length;
  let paren = 0;
  let brace = 0;
  let bracket = 0;
  for (let i = 0; i < srcLen; ) {
    const ch = src[i];
    if (ch === "/" && src[i + 1] === "/") i = skipLineComment(src, i + 2);
    else if (ch === "/" && src[i + 1] === "*") i = skipBlockComment(src, i);
    else if (ch === "'" || ch === '"') i = skipQuoted(src, i, ch);
    else if (ch === "`") i = skipTemplate(src, i);
    else if (ch === "(") {
      paren++;
      i++;
    } else if (ch === ")") {
      if (paren > 0) paren--;
      i++;
    } else if (ch === "[") {
      bracket++;
      i++;
    } else if (ch === "]") {
      if (bracket > 0) bracket--;
      i++;
    } else if (ch === "{") {
      brace++;
      i++;
    } else if (ch === "}") {
      if (brace > 0) brace--;
      i++;
    } else if (brace === 0 && paren === 0 && bracket === 0 && isIdentStart(ch)) {
      const r = readIdentifier(src, i);
      if (r.word === "export") {
        const seg = parseExportComponentSegment(src, i);
        if (seg) {
          segments.push(seg);
          i = seg.end;
          continue;
        }
      }
      i = r.end;
    } else i++;
  }
  const seen = new Map();
  const unique = [];
  for (const seg of segments) {
    if (seen.has(seg.name)) unique[seen.get(seg.name)] = seg;
    else {
      seen.set(seg.name, unique.length);
      unique.push(seg);
    }
  }
  unique.sort((a, b) => a.start - b.start);
  return unique;
}

function hasWordAt(src, i, word) {
  if (i + word.length > src.length || src.slice(i, i + word.length) !== word) return false;
  if (i > 0 && isIdentPart(src[i - 1])) return false;
  if (i + word.length < src.length && isIdentPart(src[i + word.length])) return false;
  return true;
}

function isComponentName(name) {
  if (name === "default") return true;
  if (!name || !isIdentStart(name[0])) return false;
  if (name.startsWith("__hmr_") || name.startsWith("__mygo")) return false;
  return name[0] >= "A" && name[0] <= "Z";
}

function parseExportComponentSegment(src, pos) {
  let i = pos + "export".length;
  i = skipTrivia(src, i);
  let isDefault = false;
  if (hasWordAt(src, i, "default")) {
    isDefault = true;
    i = skipTrivia(src, i + "default".length);
  }
  if (hasWordAt(src, i, "declare")) i = skipTrivia(src, i + "declare".length);
  if (hasWordAt(src, i, "async")) i = skipTrivia(src, i + "async".length);
  if (hasWordAt(src, i, "function")) {
    const fnPos = i;
    let j = skipTrivia(src, i + "function".length);
    if (src[j] === "*") j = skipTrivia(src, j + 1);
    let name = "";
    if (j < src.length && isIdentStart(src[j])) name = readIdentifier(src, j).word;
    if (isDefault) name = "default";
    if (!isComponentName(name)) return null;
    const end = findFunctionBodyEnd(src, fnPos);
    if (end < 0) return null;
    return { name, start: pos, end };
  }
  if (isDefault) return null;
  for (const kw of ["const", "let", "var"]) {
    if (!hasWordAt(src, i, kw)) continue;
    const r = readIdentifier(src, skipTrivia(src, i + kw.length));
    const name = r.word;
    if (!isComponentName(name)) return null;
    const next = skipTrivia(src, r.end);
    if (src[next] !== "=") return null;
    const end = findArrowConstEnd(src, next);
    if (end <= pos) return null;
    return { name, start: pos, end };
  }
  return null;
}

function findArrowConstEnd(src, eqPos) {
  let paren = 0;
  let brace = 0;
  let bracket = 0;
  for (let i = eqPos + 1; i < src.length; i++) {
    const ch = src[i];
    if (ch === "/" && src[i + 1] === "/") i = skipLineComment(src, i + 2) - 1;
    else if (ch === "/" && src[i + 1] === "*") i = skipBlockComment(src, i) - 1;
    else if (ch === "'" || ch === '"') i = skipQuoted(src, i, ch) - 1;
    else if (ch === "`") i = skipTemplate(src, i) - 1;
    else if (ch === "(") paren++;
    else if (ch === ")") {
      if (paren > 0) paren--;
    } else if (ch === "{") brace++;
    else if (ch === "}") {
      if (brace > 0) brace--;
    } else if (ch === "[") bracket++;
    else if (ch === "]") {
      if (bracket > 0) bracket--;
    } else if (ch === ";" && paren === 0 && brace === 0 && bracket === 0) {
      return i + 1;
    }
    if (paren === 0 && brace === 0 && bracket === 0 && ch === "\n") {
      const j = skipTrivia(src, i + 1);
      if (hasWordAt(src, j, "export")) return i;
    }
  }
  return src.length;
}

const NAMED_IMPORT_RE = /import\s+(?:[A-Za-z_$][A-Za-z0-9_$]*\s*,?\s*)?\{([^}]*)\}\s*from\s*["']@mygo-tsx\/core["']/gs;

function signalImportNames(src) {
  const names = new Set();
  let m;
  NAMED_IMPORT_RE.lastIndex = 0;
  while ((m = NAMED_IMPORT_RE.exec(src)) !== null) {
    for (const raw of m[1].split(",")) {
      let part = raw.trim();
      if (!part) continue;
      if (part.startsWith("type ")) part = part.slice(5).trim();
      const fields = part.split(/\s+/);
      if (fields.length === 0) continue;
      let imported = fields[0];
      let local = imported;
      if (fields.length === 3 && fields[1] === "as") local = fields[2];
      if (imported === "signal") names.add(local);
    }
  }
  return names;
}

export function stateCellEdits(src) {
  const signalNames = signalImportNames(src);
  if (signalNames.size === 0) return [];
  const segments = componentSegments(src);
  let segIdx = 0;
  const edits = [];
  let siteID = 0;
  for (let i = 0; i < src.length; ) {
    if (segIdx < segments.length && i >= segments[segIdx].start) {
      if (i < segments[segIdx].end) {
        i = segments[segIdx].end;
        continue;
      }
      segIdx++;
      continue;
    }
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
    if (ch === "=" && src[i + 1] === ">") {
      const j = skipTrivia(src, i + 2);
      let end;
      if (j < src.length && src[j] === "{") {
        const bodyEnd = findBalancedFrom(src, j, "{", "}");
        end = bodyEnd < 0 ? src.length : bodyEnd + 1;
      } else {
        end = findArrowExprEnd(src, j);
      }
      if (end <= i) end = i + 2;
      i = end;
      continue;
    }
    if (isIdentStart(ch)) {
      const r = readIdentifier(src, i);
      const word = r.word;
      if (word === "function") {
        const fnEnd = findFunctionBodyEnd(src, i);
        if (fnEnd > i) {
          i = fnEnd;
          continue;
        }
      }
      if (word === "class") {
        const classEnd = findClassBodyEnd(src, i);
        if (classEnd > i) {
          i = classEnd;
          continue;
        }
      }
      if (signalNames.has(word)) {
        const prev = i > 0 ? src[i - 1] : "";
        if (prev !== ".") {
          let j = skipTrivia(src, r.end);
          if (src[j] === "<") {
            const gEnd = findBalancedFrom(src, j, "<", ">");
            if (gEnd >= 0) j = skipTrivia(src, gEnd + 1);
          }
          if (src[j] === "(") {
            const closeIdx = findBalancedFrom(src, j, "(", ")");
            if (closeIdx >= 0) {
              const call = src.slice(i, closeIdx + 1);
              edits.push({ start: i, end: closeIdx + 1, repl: `__mygo_hmr_state(${siteID}, () => ${call})` });
              siteID++;
              i = closeIdx + 1;
              continue;
            }
          }
        }
      }
      i = r.end;
      continue;
    }
    i++;
  }
  return edits;
}

export function applyHMREdits(src, edits, imports) {
  if ((!edits || edits.length === 0) && (!imports || imports.length === 0)) return src;
  const sorted = (edits || []).slice().sort((a, b) => a.start - b.start);
  let out = "";
  for (const imp of imports || []) out += imp + "\n";
  let last = 0;
  for (const e of sorted) {
    if (e.start < last) continue;
    out += src.slice(last, e.start) + e.repl;
    last = e.end;
  }
  out += src.slice(last);
  return out;
}

export function instrumentHMRStateCells(src) {
  const edits = stateCellEdits(src);
  if (edits.length === 0) return src;
  return applyHMREdits(src, edits, ['import { __mygo_hmr_state } from "@mygo-tsx/core";']);
}
