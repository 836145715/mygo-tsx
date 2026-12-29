// Component metadata extraction for HMR builds. Mirrors compiler/hmr_meta.go:
// top-level exported default/uppercase function declarations and exported
// uppercase const/let/var declarations are component segments; their segment
// hash is the component hash and initHash hashes all module source outside
// those segments.
import crypto from "node:crypto";

export function shortContentHash(text) {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16);
}

export function isIdentStart(ch) {
  return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_" || ch === "$";
}

export function isIdentPart(ch) {
  return isIdentStart(ch) || (ch >= "0" && ch <= "9");
}

function isComponentName(name) {
  if (name === "default") return true;
  if (!name || !isIdentStart(name[0])) return false;
  if (name.startsWith("__hmr_") || name.startsWith("__mygo")) return false;
  return name[0] >= "A" && name[0] <= "Z";
}

export function skipLineComment(src, i) {
  while (i < src.length && src[i] !== "\n") i++;
  return i;
}

export function skipBlockComment(src, i) {
  i += 2;
  while (i + 1 < src.length) {
    if (src[i] === "*" && src[i + 1] === "/") return i + 2;
    i++;
  }
  return src.length;
}

export function skipQuoted(src, i, quote) {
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

export function skipTemplate(src, i) {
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

export function skipTrivia(src, i) {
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

export function readIdentifier(src, i) {
  if (i >= src.length || !isIdentStart(src[i])) return { word: "", end: i };
  const start = i;
  i++;
  while (i < src.length && isIdentPart(src[i])) i++;
  return { word: src.slice(start, i), end: i };
}

function hasWordAt(src, i, word) {
  if (i + word.length > src.length || src.slice(i, i + word.length) !== word) return false;
  if (i > 0 && isIdentPart(src[i - 1])) return false;
  if (i + word.length < src.length && isIdentPart(src[i + word.length])) return false;
  return true;
}

export function findBalancedFrom(src, open, openCh, closeCh) {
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

function parseExportComponent(src, pos) {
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
    if (j < src.length && isIdentStart(src[j])) {
      const r = readIdentifier(src, j);
      name = r.word;
    }
    if (isDefault) name = "default";
    if (!isComponentName(name)) return null;
    const end = findFunctionBodyEnd(src, fnPos);
    if (end < 0) return null;
    return { name, start: pos, end };
  }
  if (isDefault) return null;
  for (const kw of ["const", "let", "var"]) {
    if (!hasWordAt(src, i, kw)) continue;
    let j = skipTrivia(src, i + kw.length);
    const r = readIdentifier(src, j);
    const name = r.word;
    if (!isComponentName(name)) return null;
    let next = skipTrivia(src, r.end);
    if (src[next] !== "=") return null;
    const end = findArrowConstEnd(src, next);
    if (end <= pos) return null;
    return { name, start: pos, end };
  }
  return null;
}

export function scanComponentSegments(src) {
  const segments = [];
  let paren = 0;
  let brace = 0;
  let bracket = 0;
  for (let i = 0; i < src.length; ) {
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
        const seg = parseExportComponent(src, i);
        if (seg) {
          segments.push(seg);
          i = seg.end;
          continue;
        }
      }
      i = r.end;
    } else i++;
  }
  // Deduplicate by name keeping the last declaration.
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

export function scanModuleComponents(src) {
  const unique = scanComponentSegments(src);
  const components = {};
  let outside = "";
  let last = 0;
  for (const seg of unique) {
    if (seg.start < last) continue;
    outside += src.slice(last, seg.start);
    components[seg.name] = shortContentHash(src.slice(seg.start, seg.end));
    last = seg.end;
  }
  outside += src.slice(last);
  return { components, initHash: shortContentHash(outside) };
}
