// Read-only contract/artifact drift checks for mygo-tsx.
//
// Covers:
//   1. core virtual modules: runtime/*_virtual.js match esbuild output from packages/core/src
//   2. typed bindings: cmd/mygotsx-bindings --check for examples/typed-bindings
//   3. versions: root/core/cli package.json, protocol.EngineVersion, CLI constants,
//      core __mygo_tsx_meta__, package-lock root metadata, protocol version
//   4. gallery catalog: structured catalog counts vs docs numbers (CURRENT/README)
//   5. export parity: source barrels vs hand-written .d.ts exports (core, jsx-runtime, bridge, mygoui-tsx)
//   6. markdown relative links: docs/**/*.md and README.md
//
// Nothing here writes to the repository; only reads and runs read-only checks.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build, transform } from "esbuild";
import { checkPackageExportParity, PACKAGE_EXPORT_PARITY_CONFIG } from "./lib/export-parity.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const GO = process.platform === "win32" ? "go.exe" : "go";
const SEMVER_RE = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;

function readText(root, rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function readJSON(root, rel) {
  return JSON.parse(readText(root, rel));
}

function firstMatch(text, re, label) {
  const m = text.match(re);
  if (!m) return { error: `cannot parse ${label}` };
  return { value: m[1] };
}

function trimOutput(text) {
  const s = String(text || "").trim();
  if (!s) return "";
  return s.length > 12000 ? `${s.slice(0, 6000)}\n... (truncated) ...\n${s.slice(-6000)}` : s;
}

// ---------------------------------------------------------------------------
// Markdown link scanning / checking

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

// ---------------------------------------------------------------------------
// Version consistency

export function validateVersionSet(engineEntries, protocolEntries) {
  const issues = [];
  const checkGroup = (label, entries) => {
    if (!entries || entries.length === 0) {
      issues.push(`${label}: no sources found`);
      return;
    }
    const reference = entries[0];
    if (!reference.value) {
      issues.push(`${reference.source}: missing value`);
    }
    for (const entry of entries) {
      if (!entry.value && entry.value !== 0) {
        issues.push(`${entry.source}: missing value`);
        continue;
      }
      if (entry.value !== reference.value) {
        issues.push(`${entry.source} = ${entry.value} != ${reference.source} = ${reference.value}`);
      }
    }
  };
  checkGroup("engine version", engineEntries);
  checkGroup("protocol version", protocolEntries);
  return issues;
}

export function collectVersionInfo(rootDir = ROOT) {
  const engine = [];
  const protocol = [];
  const notes = [];

  const add = (arr, source, value) => {
    if (value === undefined || value === null) {
      arr.push({ source, value: "" });
      return;
    }
    arr.push({ source, value });
  };

  try {
    const rootPkg = readJSON(rootDir, "package.json");
    add(engine, "package.json version", rootPkg.version);
  } catch (err) {
    engine.push({ source: "package.json version", value: "" });
    notes.push(`package.json: ${err.message}`);
  }

  for (const [rel, label] of [
    ["packages/core/package.json", "packages/core/package.json version"],
    ["packages/cli/package.json", "packages/cli/package.json version"],
  ]) {
    try {
      add(engine, label, readJSON(rootDir, rel).version);
    } catch (err) {
      engine.push({ source: label, value: "" });
      notes.push(`${rel}: ${err.message}`);
    }
  }

  try {
    const protocolGo = readText(rootDir, "protocol/protocol.go");
    const ev = firstMatch(protocolGo, /const\s+EngineVersion\s*=\s*"([^"]+)"/, "protocol.EngineVersion");
    const pv = firstMatch(protocolGo, /const\s+ProtocolVersion\s*=\s*(\d+)/, "protocol.ProtocolVersion");
    add(engine, "protocol/protocol.go EngineVersion", ev.value ?? "");
    if (ev.error) notes.push(ev.error);
    add(protocol, "protocol/protocol.go ProtocolVersion", pv.value ? Number(pv.value) : "");
    if (pv.error) notes.push(pv.error);
  } catch (err) {
    engine.push({ source: "protocol/protocol.go EngineVersion", value: "" });
    protocol.push({ source: "protocol/protocol.go ProtocolVersion", value: "" });
    notes.push(`protocol/protocol.go: ${err.message}`);
  }

  try {
    const cli = readText(rootDir, "packages/cli/src/cli.mjs");
    const pv = firstMatch(cli, /const\s+PROTOCOL_VERSION\s*=\s*(\d+)/, "CLI PROTOCOL_VERSION");
    const mv = firstMatch(cli, /const\s+MIN_ENGINE_VERSION\s*=\s*"([^"]+)"/, "CLI MIN_ENGINE_VERSION");
    const vv = firstMatch(
      cli,
      /cmd\s*===\s*"--version"[\s\S]{0,240}?process\.stdout\.write\("([^"]+)\\n"\)/,
      "CLI --version output"
    );
    add(engine, "packages/cli/src/cli.mjs MIN_ENGINE_VERSION", mv.value ?? "");
    add(engine, "packages/cli/src/cli.mjs --version", vv.value ?? "");
    add(protocol, "packages/cli/src/cli.mjs PROTOCOL_VERSION", pv.value ? Number(pv.value) : "");
    for (const e of [pv, mv, vv]) if (e.error) notes.push(e.error);
  } catch (err) {
    engine.push({ source: "packages/cli/src/cli.mjs", value: "" });
    notes.push(`packages/cli/src/cli.mjs: ${err.message}`);
  }

  try {
    const metaSource = readText(rootDir, "packages/core/src/meta.ts");
    const meta = metaSource.match(/export const __mygo_tsx_meta__\s*=\s*\{([\s\S]*?)\};/);
    if (!meta) {
      notes.push("cannot parse packages/core/src/meta.ts __mygo_tsx_meta__");
      engine.push({ source: "packages/core/src/meta.ts minEngineVersion", value: "" });
      protocol.push({ source: "packages/core/src/meta.ts protocolVersion", value: "" });
    } else {
      const body = meta[1];
      const pv = body.match(/protocolVersion\s*:\s*(\d+)/);
      const mv = body.match(/minEngineVersion\s*:\s*"([^"]+)"/);
      add(engine, "packages/core/src/meta.ts __mygo_tsx_meta__.minEngineVersion", mv ? mv[1] : "");
      add(protocol, "packages/core/src/meta.ts __mygo_tsx_meta__.protocolVersion", pv ? Number(pv[1]) : "");
      if (!pv) notes.push("cannot parse __mygo_tsx_meta__.protocolVersion");
      if (!mv) notes.push("cannot parse __mygo_tsx_meta__.minEngineVersion");
    }
  } catch (err) {
    engine.push({ source: "packages/core/src/meta.ts", value: "" });
    notes.push(`packages/core/src/meta.ts: ${err.message}`);
  }

  try {
    const lock = readJSON(rootDir, "package-lock.json");
    add(engine, "package-lock.json version", lock.version);
    add(engine, 'package-lock.json packages[""].version', lock.packages?.[""]?.version);
  } catch (err) {
    engine.push({ source: "package-lock.json", value: "" });
    notes.push(`package-lock.json: ${err.message}`);
  }

  const independent = [];
  try {
    const refPkg = readJSON(rootDir, "packages/mygoui-tsx/package.json");
    independent.push({ source: "packages/mygoui-tsx/package.json version", value: refPkg.version });
    if (!SEMVER_RE.test(String(refPkg.version || ""))) {
      notes.push(`packages/mygoui-tsx/package.json version ${JSON.stringify(refPkg.version)} is not semver`);
    }
  } catch (err) {
    independent.push({ source: "packages/mygoui-tsx/package.json version", value: "" });
    notes.push(`packages/mygoui-tsx/package.json: ${err.message}`);
  }

  return { engine, protocol, independent, notes };
}

// ---------------------------------------------------------------------------
// Gallery catalog counts

export function checkCountPattern(text, pattern, description) {
  return pattern.test(text) ? null : `missing/mismatched ${description} (expected ${pattern})`;
}

export async function checkGalleryCatalog(rootDir = ROOT) {
  const issues = [];
  const catalogPath = path.join(rootDir, "examples", "mygoui-tsx-gallery", "src", "catalog.ts");
  let mod;
  try {
    const src = fs.readFileSync(catalogPath, "utf8");
    const out = await transform(src, { loader: "ts", format: "esm", target: "es2022" });
    const dataUrl = "data:text/javascript;base64," + Buffer.from(out.code, "utf8").toString("base64");
    mod = await import(dataUrl);
  } catch (err) {
    return { issues: [`cannot evaluate catalog.ts: ${err.message}`] };
  }

  const sections = mod.SECTIONS || [];
  const counts = {};
  for (const section of sections) {
    const pages = section.groups.flatMap((g) => g.pages);
    counts[section.id] = {
      groups: section.groups.length,
      total: pages.length,
      implemented: pages.filter((p) => p && p.implemented).length,
    };
  }
  const h = counts.headless;
  const u = counts.uiarc;
  const b = counts.blocks;
  const s = counts.screens;
  if (!h || !u || !b || !s) {
    return { issues: ["catalog.ts is missing one of headless/uiarc/blocks/screens sections"], counts };
  }

  const expectedExports = {
    TOTAL_HEADLESS: h.total,
    TOTAL_UIARC: u.total,
    TOTAL_BLOCKS: b.total,
    TOTAL_SCREENS: s.total,
  };
  for (const [name, want] of Object.entries(expectedExports)) {
    if (mod[name] !== want) {
      issues.push(`catalog.ts ${name} = ${mod[name]}, computed ${want}`);
    }
  }

  // Cross-check the catalog's implemented flags against the actual page modules.
  const controlsDir = path.join(rootDir, "examples", "mygoui-tsx-gallery", "src", "pages", "controls");
  let pageFiles = [];
  try {
    pageFiles = fs
      .readdirSync(controlsDir)
      .filter((f) => f.endsWith(".tsx"))
      .map((f) => f.slice(0, -4));
  } catch (err) {
    issues.push(`cannot read gallery controls pages: ${err.message}`);
  }
  const pageFileSet = new Set(pageFiles);
  const headlessImplemented = sections
    .find((s) => s.id === "headless")
    ?.groups.flatMap((g) => g.pages)
    .filter((p) => p.implemented)
    .map((p) => p.id);
  if (headlessImplemented) {
    const implSet = new Set(headlessImplemented);
    for (const id of implSet) {
      if (!pageFileSet.has(id)) issues.push(`Headless catalog marks "${id}" implemented but pages/controls/${id}.tsx is missing`);
    }
    for (const id of pageFileSet) {
      if (!implSet.has(id)) issues.push(`pages/controls/${id}.tsx exists but Headless catalog does not mark "${id}" implemented`);
    }
  }
  const uiarcImplemented = sections
    .find((s) => s.id === "uiarc")
    ?.groups.flatMap((g) => g.pages)
    .filter((p) => p.implemented)
    .map((p) => p.id);
  const moduleMap = mod.UIARC_MODULE_MAP || {};
  if (uiarcImplemented) {
    const implSet = new Set(uiarcImplemented);
    for (const id of implSet) {
      const moduleId = mod.uiarcModuleId ? mod.uiarcModuleId(id) : moduleMap[id] || id;
      if (!pageFileSet.has(moduleId)) {
        issues.push(`UIArc catalog marks "${id}" implemented but mapped module "${moduleId}" has no pages/controls/${moduleId}.tsx`);
      }
    }
    for (const key of Object.keys(moduleMap)) {
      if (!implSet.has(key)) {
        issues.push(`UIARC_MODULE_MAP maps "${key}" but catalog does not mark that UIArc page implemented`);
      }
    }
  }

  const checkDocs = (rel, patterns) => {
    const abs = path.join(rootDir, rel);
    if (!fs.existsSync(abs)) {
      issues.push(`missing doc ${rel}`);
      return;
    }
    const text = fs.readFileSync(abs, "utf8");
    const all = [
      ...patterns.fractions.map(([n, d, desc]) => [new RegExp(`\\b${n}/${d}\\b`), desc]),
      ...patterns.groups.map(([g, t, desc]) => [new RegExp(`\\b${g}\\s*组\\s*/\\s*${t}\\b|\\b${g}\\s*组/\\s*${t}\\b`), desc]),
    ];
    for (const [re, desc] of all) {
      const msg = checkCountPattern(text, re, desc);
      if (msg) issues.push(`${rel}: ${msg}`);
    }
  };

  // CURRENT and the reference library/gallery READMEs carry the visible counts.
  checkDocs("docs/notes/CURRENT.md", {
    fractions: [
      [h.implemented, h.total, "Headless implemented/total"],
      [u.implemented, u.total, "UIArc implemented/total"],
    ],
    groups: [],
  });
  checkDocs("examples/mygoui-tsx-gallery/README.md", {
    fractions: [
      [h.implemented, h.total, "Headless implemented/total"],
      [u.implemented, u.total, "UIArc implemented/total"],
    ],
    groups: [
      [h.groups, h.total, "Headless groups/total"],
      [u.groups, u.total, "UIArc groups/total"],
      [b.groups, b.total, "Blocks groups/total"],
      [s.groups, s.total, "Screens groups/total"],
    ],
  });
  checkDocs("packages/mygoui-tsx/README.md", {
    fractions: [
      [h.implemented, h.total, "Headless implemented/total"],
      [u.implemented, u.total, "UIArc implemented/total"],
    ],
    groups: [
      [h.groups, h.total, "Headless groups/total"],
      [u.groups, u.total, "UIArc groups/total"],
      [b.groups, b.total, "Blocks groups/total"],
      [s.groups, s.total, "Screens groups/total"],
    ],
  });

  return {
    issues,
    summary: `Headless ${h.implemented}/${h.total} (${h.groups} groups), UIArc ${u.implemented}/${u.total} (${u.groups} groups), Blocks ${b.implemented}/${b.total} (${b.groups} groups), Screens ${s.implemented}/${s.total} (${s.groups} groups)`,
    counts,
  };
}

// ---------------------------------------------------------------------------
// Core virtual modules and typed bindings

export async function checkCoreVirtual(rootDir = ROOT) {
  const issues = [];
  const makeOpts = (entry) => ({
    entryPoints: [path.join(rootDir, "packages", "core", "src", entry)],
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: ["es2022"],
    external: ["__mygo_bridge"],
    write: false,
    logLevel: "silent",
  });
  const pairs = [
    ["index.ts", "runtime/core_virtual.js"],
    ["jsx-runtime.ts", "runtime/jsx_runtime_virtual.js"],
  ];
  for (const [entry, rel] of pairs) {
    try {
      const result = await build(makeOpts(entry));
      const generated = Buffer.from(result.outputFiles?.[0]?.text ?? "", "utf8");
      const targetPath = path.join(rootDir, rel);
      if (!fs.existsSync(targetPath)) {
        issues.push(`${rel} is missing; run npm run build:core`);
        continue;
      }
      const current = fs.readFileSync(targetPath);
      if (Buffer.compare(generated, current) !== 0) {
        issues.push(
          `${rel} is out of sync with packages/core/src/${entry} (generated ${generated.length} B, committed ${current.length} B); run npm run build:core`
        );
      }
    } catch (err) {
      issues.push(`failed to bundle packages/core/src/${entry}: ${err.message}`);
    }
  }
  return { issues };
}

export function checkTypedBindings(rootDir = ROOT) {
  const args = [
    "run",
    "./cmd/mygotsx-bindings",
    "--pkg",
    "./examples/typed-bindings/bindings",
    "--out",
    "examples/typed-bindings/src/host-bindings.d.ts",
    "--check",
  ];
  const res = spawnSync(GO, args, {
    cwd: rootDir,
    env: { ...process.env, CGO_ENABLED: "0" },
    encoding: "utf8",
    timeout: 180000,
  });
  if (res.error) {
    return { issues: [`failed to run go: ${res.error.message}`] };
  }
  if (res.status !== 0) {
    const detail = trimOutput(`${res.stdout || ""}\n${res.stderr || ""}`) || "(no output)";
    return { issues: [`generated declaration is out of date (run npm run generate:typed-bindings)\n${detail}`] };
  }
  return { issues: [], summary: "host-bindings.d.ts up to date" };
}

// ---------------------------------------------------------------------------
// Runner

export async function runDriftChecks({ rootDir = ROOT, log = console.log } = {}) {
  const results = [];
  const record = (name, issues, summary) => {
    results.push({ name, ok: issues.length === 0, issues, summary });
  };

  {
    const { issues } = await checkCoreVirtual(rootDir);
    record("core-virtual", issues, issues.length ? "out of sync" : "runtime/*_virtual.js in sync");
  }

  {
    const { issues, summary } = checkTypedBindings(rootDir);
    record("typed-bindings", issues, summary || "checked");
  }

  {
    const info = collectVersionInfo(rootDir);
    const issues = [
      ...validateVersionSet(info.engine, info.protocol),
      ...info.notes.filter((n) => n.includes("not semver") || n.includes("cannot parse")),
    ];
    const engineVal = info.engine[0]?.value ?? "";
    const protocolVal = info.protocol[0]?.value ?? "";
    const independent = info.independent.map((e) => `${e.source.replace("packages/mygoui-tsx/package.json version", "mygoui-tsx")}=${e.value}`).join(", ");
    record(
      "versions",
      issues,
      issues.length
        ? "inconsistent"
        : `${engineVal} (protocol ${protocolVal}); ${independent} (independent, not compared)`
    );
  }

  {
    const { issues, summary } = await checkGalleryCatalog(rootDir);
    record("gallery-catalog", issues, summary || "checked");
  }

  {
    const { issues, summary } = checkPackageExportParity(rootDir, PACKAGE_EXPORT_PARITY_CONFIG);
    record("export-parity", issues, issues.length ? "source/.d.ts mismatch" : summary || "checked");
  }

  {
    const files = collectMarkdownFiles(rootDir);
    const broken = findBrokenMarkdownLinks(rootDir, files);
    const details = broken.map(
      (b) => `${b.file}:${b.line}: ${b.target} -> ${b.resolved} (${b.reason})`
    );
    record(
      "markdown-links",
      details,
      details.length ? `${details.length} broken` : `${files.length} markdown files, 0 broken`
    );
  }

  for (const r of results) {
    log(`${r.name.padEnd(16)} ${r.ok ? "PASS" : "FAIL"}  ${r.summary}`);
    for (const issue of r.issues) {
      for (const line of String(issue).split("\n")) {
        log(`  - ${line}`);
      }
    }
  }
  const failed = results.filter((r) => !r.ok);
  log(
    `\ndrift check: ${results.length - failed.length}/${results.length} passed` +
      (failed.length ? `, ${failed.length} failed` : "")
  );
  return { ok: failed.length === 0, results };
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() === path.resolve(fileURLToPath(import.meta.url)).toLowerCase()
) {
  const { ok } = await runDriftChecks({ log: console.log });
  if (!ok) process.exitCode = 1;
}
