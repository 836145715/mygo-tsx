// Markdown link scanning and checking helpers (read-only).
import fs from "node:fs";
import path from "node:path";

export function maskMarkdownCode(text) {
  const lines = text.split("\n");
  let fence = null;
  const out = lines.map((line) => {
    if (fence) {
      const close = line.match(/^\s*(`{3,}|~{3,})\s*$/);
      if (close && close[1][0] === fence[0] && close[1].length >= fence.length) {
        fence = null;
      }
      return " ".repeat(line.length);
    }
    const open = line.match(/^\s*(`{3,}|~{3,})/);
    if (open) {
      fence = open[1];
      return " ".repeat(line.length);
    }
    return line.replace(/(`+)([^`\n]*?)\1/g, (m) => " ".repeat(m.length));
  });
  return out.join("\n");
}

export function scanMarkdownLinks(text) {
  const masked = maskMarkdownCode(text);
  const links = [];
  let line = 1;
  let i = 0;
  const lineAt = (idx) => {
    // Only used for link definitions below; inline scan tracks line as it walks.
    return masked.slice(0, idx).split("\n").length;
  };
  while (i < masked.length) {
    const ch = masked[i];
    if (ch === "\n") {
      line++;
      i++;
      continue;
    }
    const isImage = ch === "!" && masked[i + 1] === "[";
    if (ch === "[" || isImage) {
      const startLine = line;
      let j = isImage ? i + 2 : i + 1;
      let depth = 1;
      while (j < masked.length && depth > 0) {
        if (masked[j] === "\\") {
          j += 2;
          continue;
        }
        if (masked[j] === "[") depth++;
        else if (masked[j] === "]") depth--;
        if (depth === 0) break;
        j++;
      }
      if (depth === 0 && masked[j + 1] === "(") {
        let k = j + 2;
        while (k < masked.length && /\s/.test(masked[k])) k++;
        let target = "";
        let end = k;
        if (masked[k] === "<") {
          let m = k + 1;
          while (m < masked.length && masked[m] !== ">" && masked[m] !== "\n") m++;
          if (masked[m] === ">") {
            target = masked.slice(k + 1, m);
            end = m + 1;
            while (end < masked.length && /\s/.test(masked[end])) end++;
            if (masked[end] === ")") {
              links.push({ line: startLine, target: target.trim() });
              i = end + 1;
              continue;
            }
          }
        } else {
          let parens = 1;
          let m = k;
          while (m < masked.length) {
            const c = masked[m];
            if (c === "\\") {
              m += 2;
              continue;
            }
            if (c === "(") parens++;
            else if (c === ")") {
              parens--;
              if (parens === 0) break;
            } else if (/\s/.test(c)) {
              break;
            }
            m++;
          }
          target = masked.slice(k, m);
          // Optional title after whitespace, then closing paren.
          if (m < masked.length && masked[m] !== ")") {
            const close = masked.indexOf(")", m);
            end = close;
          } else {
            end = m;
          }
          if (masked[m] === ")" || end >= 0) {
            if (!masked[m] || (m < masked.length && masked[m] !== ")")) {
              // Keep scanning from the closing paren line for line count.
            }
            const stop = masked[m] === ")" ? m : end;
            if (stop >= 0 && masked[stop] === ")") {
              const newlines = masked.slice(i, stop + 1).split("\n").length - 1;
              links.push({ line: startLine, target: target.trim() });
              line += newlines;
              i = stop + 1;
              continue;
            }
          }
        }
      }
    }
    i++;
  }

  // Reference-style link definitions: [label]: ./target.md "optional title"
  const defRe = /^[ \t]{0,3}\[[^\]]+\]:[ \t]*(?:<([^>\n]+)>|([^\s]+))/gm;
  let dm;
  while ((dm = defRe.exec(masked)) !== null) {
    const target = (dm[1] ?? dm[2] ?? "").trim();
    if (!target) continue;
    links.push({ line: lineAt(dm.index), target });
  }
  links.sort((a, b) => a.line - b.line);
  return links;
}

export function resolveMarkdownTarget(rootDir, fileRel, rawTarget) {
  let target = String(rawTarget || "").trim();
  if (!target) return null;
  if (target.startsWith("<") && target.endsWith(">")) target = target.slice(1, -1).trim();
  if (!target) return null;
  if (target.startsWith("#")) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(target)) return null;
  if (target.startsWith("//") || target.startsWith("/")) return null;
  const hash = target.indexOf("#");
  if (hash >= 0) target = target.slice(0, hash);
  const query = target.indexOf("?");
  if (query >= 0) target = target.slice(0, query);
  if (!target) return null;
  let decoded = target;
  try {
    decoded = decodeURIComponent(target);
  } catch (_) {
    // Keep raw target when it is not valid percent-encoding.
  }
  const abs = path.resolve(rootDir, path.dirname(fileRel), decoded);
  return { target: decoded, abs };
}

export function pathExistsExact(rootDir, absPath) {
  if (!fs.existsSync(absPath)) {
    return { ok: false, reason: "missing" };
  }
  const rel = path.relative(rootDir, absPath);
  if (rel === "") return { ok: true };
  if (rel.startsWith("..") || path.isAbsolute(rel)) return { ok: true };
  const parts = rel.split(path.sep).filter(Boolean);
  let cur = rootDir;
  for (const part of parts) {
    let entries;
    try {
      entries = fs.readdirSync(cur);
    } catch (_) {
      return { ok: false, reason: "unreadable parent directory" };
    }
    if (!entries.includes(part)) {
      const ci = entries.find((e) => e.toLowerCase() === part.toLowerCase());
      return {
        ok: false,
        reason: ci ? `case mismatch (found "${ci}", expected "${part}")` : "missing",
      };
    }
    cur = path.join(cur, part);
  }
  return { ok: true };
}

export function collectMarkdownFiles(rootDir) {
  const files = [];
  if (fs.existsSync(path.join(rootDir, "README.md"))) files.push("README.md");
  const docsDir = path.join(rootDir, "docs");
  const walk = (absDir) => {
    if (!fs.existsSync(absDir)) return;
    const entries = fs.readdirSync(absDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      const abs = path.join(absDir, entry.name);
      if (entry.isDirectory()) walk(abs);
      else if (entry.isFile() && entry.name.endsWith(".md")) {
        files.push(path.relative(rootDir, abs).split(path.sep).join("/"));
      }
    }
  };
  walk(docsDir);
  return files;
}

export function findBrokenMarkdownLinks(rootDir, files = collectMarkdownFiles(rootDir)) {
  const broken = [];
  for (const fileRel of files) {
    const abs = path.join(rootDir, ...fileRel.split("/"));
    const text = fs.readFileSync(abs, "utf8");
    for (const link of scanMarkdownLinks(text)) {
      const resolved = resolveMarkdownTarget(rootDir, fileRel, link.target);
      if (!resolved) continue;
      const exists = pathExistsExact(rootDir, resolved.abs);
      if (!exists.ok) {
        broken.push({
          file: fileRel,
          line: link.line,
          target: link.target,
          resolved: path.relative(rootDir, resolved.abs).split(path.sep).join("/"),
          reason: exists.reason,
        });
      }
    }
  }
  return broken;
}
