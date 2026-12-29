// Export-surface parity checks: compare the exports reachable from a package's
// source barrel against the exports declared by its hand-written `.d.ts`.
//
// The scanner is intentionally lightweight (Node standard library only): it
// handles the declaration/barrel syntax used in this repository, including
// `export * from`, named/type re-exports and top-level declaration exports.
import fs from "node:fs";
import path from "node:path";

const IDENT_RE = /^[A-Za-z_$][\w$]*$/;

// Replace comments and string/template contents with spaces while preserving
// newlines and character offsets, so export headers can be scanned without
// being confused by comments or string payloads. The original text is used to
// recover module specifiers and declaration names.
export function maskTypeScript(text) {
  const out = text.split("");
  let i = 0;
  const n = text.length;
  const blank = (from, to) => {
    for (let k = from; k < to; k++) {
      if (out[k] !== "\n" && out[k] !== "\r") out[k] = " ";
    }
  };
  while (i < n) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === "/" && next === "/") {
      const start = i;
      i += 2;
      while (i < n && text[i] !== "\n") i++;
      blank(start, i);
      continue;
    }
    if (ch === "/" && next === "*") {
      const start = i;
      i += 2;
      while (i < n && !(text[i] === "*" && text[i + 1] === "/")) i++;
      i = Math.min(n, i + 2);
      blank(start, i);
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      const start = i;
      i++;
      while (i < n) {
        if (text[i] === "\\") {
          i += 2;
          continue;
        }
        if (text[i] === quote) {
          i++;
          break;
        }
        i++;
      }
      blank(start, i);
      continue;
    }
    i++;
  }
  return out.join("");
}

function skipSpace(text, i) {
  while (i < text.length && /\s/.test(text[i])) i++;
  return i;
}

function readWord(text, i) {
  const start = i;
  while (i < text.length && /[A-Za-z0-9_$]/.test(text[i])) i++;
  return { word: text.slice(start, i), end: i };
}

function findMatchingBrace(masked, open) {
  let depth = 0;
  for (let i = open; i < masked.length; i++) {
    if (masked[i] === "{") depth++;
    else if (masked[i] === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function parseNamedSpecifiers(specText) {
  const entries = [];
  for (const raw of specText.split(",")) {
    let part = raw.trim();
    if (!part) continue;
    let explicitType = false;
    if (/^type\s+/.test(part)) {
      explicitType = true;
      part = part.replace(/^type\s+/, "").trim();
    }
    const asMatch = part.match(/^(.*?)\s+as\s+([A-Za-z_$][\w$]*)$/);
    let imported;
    let exported;
    if (asMatch) {
      imported = asMatch[1].trim();
      exported = asMatch[2].trim();
    } else {
      imported = part;
      exported = part;
    }
    if (!IDENT_RE.test(exported) || !IDENT_RE.test(imported)) continue;
    entries.push({ imported, exported, explicitType });
  }
  return entries;
}

function readModuleSpecifier(original, masked, fromPos) {
  const at = skipSpace(masked, fromPos);
  if (!/^from\b/.test(masked.slice(at, at + 5))) return null;
  let afterFrom = at + 4;
  while (afterFrom < original.length && /\s/.test(original[afterFrom])) afterFrom++;
  const quote = original[afterFrom];
  if (quote !== '"' && quote !== "'") return null;
  let end = afterFrom + 1;
  while (end < original.length && original[end] !== quote) end++;
  if (end >= original.length) return null;
  return original.slice(afterFrom + 1, end);
}

// Parse direct declarations and re-export directives from one file.
export function parseExportHeader(text) {
  const masked = maskTypeScript(text);
  const direct = new Map();
  const namedReexports = [];
  const stars = [];
  const localExports = [];
  const errors = [];

  for (let i = 0; i < masked.length; i++) {
    if (!masked.startsWith("export", i)) continue;
    const before = i === 0 ? "\n" : masked[i - 1];
    const after = masked[i + 6] || "";
    if (/[A-Za-z0-9_$]/.test(before) || /[A-Za-z0-9_$]/.test(after)) continue;

    let p = skipSpace(masked, i + 6);
    if (masked.startsWith("declare", p) && !/[A-Za-z0-9_$]/.test(masked[p + 7] || "")) {
      p = skipSpace(masked, p + 7);
    }
    const restOriginal = text.slice(p);
    const restMasked = masked.slice(p);

    if (restMasked.startsWith("type") && /^type\s*(?:\{|from\b)/.test(restMasked)) {
      const afterType = skipSpace(masked, p + 4);
      if (masked[afterType] === "{") {
        const close = findMatchingBrace(masked, afterType);
        if (close < 0) {
          errors.push("unterminated export type list");
          continue;
        }
        const entries = parseNamedSpecifiers(masked.slice(afterType + 1, close));
        const spec = readModuleSpecifier(text, masked, skipSpace(masked, close + 1));
        for (const entry of entries) {
          if (spec) namedReexports.push({ module: spec, ...entry, explicitType: true });
          else localExports.push({ name: entry.exported, kind: "type" });
        }
        continue;
      }
    }

    if (restMasked.startsWith("{")) {
      const open = p;
      const close = findMatchingBrace(masked, open);
      if (close < 0) {
        errors.push("unterminated export list");
        continue;
      }
      const entries = parseNamedSpecifiers(masked.slice(open + 1, close));
      const spec = readModuleSpecifier(text, masked, skipSpace(masked, close + 1));
      for (const entry of entries) {
        if (spec) namedReexports.push({ module: spec, ...entry });
        else localExports.push({ name: entry.exported, kind: entry.explicitType ? "type" : null });
      }
      continue;
    }

    if (restMasked.startsWith("*")) {
      let q = skipSpace(masked, p + 1);
      let namespaceName = null;
      if (masked.startsWith("as", q) && !/[A-Za-z0-9_$]/.test(masked[q + 2] || "")) {
        q = skipSpace(masked, q + 2);
        const w = readWord(masked, q);
        if (w.word) {
          namespaceName = w.word;
          q = w.end;
        }
      }
      const spec = readModuleSpecifier(text, masked, q);
      if (spec) {
        if (namespaceName) namedReexports.push({ module: spec, imported: "*", exported: namespaceName, explicitType: false, namespace: true });
        else stars.push(spec);
      } else {
        errors.push("cannot parse export * directive");
      }
      continue;
    }

    const decl = restOriginal.match(
      /^(?:(abstract|async|declare)\s+)*(function\s*\*?|class|const|let|var|interface|type|enum|namespace|module)\s+([A-Za-z_$][\w$]*)/
    );
    if (decl) {
      const keyword = decl[2].replace(/\s*\*$/, "").trim();
      const name = decl[3];
      let kind;
      if (keyword === "interface" || keyword === "type") kind = "type";
      else if (keyword === "class" || keyword === "enum") kind = "both";
      else if (keyword === "namespace" || keyword === "module") kind = "type";
      else kind = "value";
      direct.set(name, kind);
      continue;
    }

    // `export default` and other unsupported forms are ignored; callers still
    // get missing/extra diagnostics from the remaining declaration surface.
  }

  return { direct, namedReexports, stars, localExports, errors };
}

function candidateFilesForSpecifier(fromAbs, spec, mode) {
  if (!spec.startsWith(".")) return [];
  const base = path.resolve(path.dirname(fromAbs), spec);
  const dtsFirst = mode === "declaration";
  const sourceCandidates = [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")];
  const declCandidates = [base, `${base}.d.ts`, path.join(base, "index.d.ts")];
  let ordered = dtsFirst ? [...declCandidates, ...sourceCandidates] : [...sourceCandidates, ...declCandidates];
  if (spec.endsWith(".js")) {
    const stem = base.slice(0, -3);
    ordered = [...ordered, `${stem}.ts`, `${stem}.tsx`, `${stem}.d.ts`];
  }
  return ordered;
}

const DEFAULT_EXTERNAL_MODULES = {
  source: {
    "@mygo-tsx/core": "packages/core/src/index.ts",
    "@mygo-tsx/core/jsx-runtime": "packages/core/src/jsx-runtime.ts",
  },
  declaration: {
    "@mygo-tsx/core": "packages/core/index.d.ts",
    "@mygo-tsx/core/jsx-runtime": "packages/core/jsx-runtime.d.ts",
  },
};

function resolveSpecifier(rootDir, fromAbs, spec, mode, externalModules) {
  if (!spec.startsWith(".")) {
    const mapped = (externalModules?.[mode] || DEFAULT_EXTERNAL_MODULES[mode])?.[spec];
    if (!mapped) return null;
    const abs = path.resolve(rootDir, ...mapped.split("/"));
    return fs.existsSync(abs) ? abs : null;
  }
  const candidates = candidateFilesForSpecifier(fromAbs, spec, mode);
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    } catch (_) {
      // Ignore unreadable candidates and try the next extension.
    }
  }
  return null;
}

// Recursively collect the exports reachable from a module entry file.
// Returns { exports: Map<name, kind>, errors: string[] }.
export function collectModuleExports(
  rootDir,
  entryRel,
  { mode = "source", externalModules = null, cache = new Map(), visiting = new Set() } = {}
) {
  const entryAbs = path.resolve(rootDir, ...entryRel.split("/"));
  return collectAbs(rootDir, entryAbs, { mode, externalModules, cache, visiting, rootDir });
}

function collectAbs(rootDir, abs, opts) {
  if (opts.cache.has(abs)) return opts.cache.get(abs);
  if (opts.visiting.has(abs)) return { exports: new Map(), errors: [] };
  opts.visiting.add(abs);

  const result = { exports: new Map(), errors: [] };
  let text;
  try {
    text = fs.readFileSync(abs, "utf8");
  } catch (err) {
    result.errors.push(`cannot read ${path.relative(rootDir, abs)}: ${err.message}`);
    opts.visiting.delete(abs);
    opts.cache.set(abs, result);
    return result;
  }

  const header = parseExportHeader(text);
  for (const err of header.errors) {
    result.errors.push(`${path.relative(rootDir, abs).split(path.sep).join("/")}: ${err}`);
  }

  // Local declarations exported by name (`export { foo }`) inherit the local
  // declaration kind when it can be inferred from the same file.
  const localDirect = new Map(header.direct);
  for (const local of header.localExports) {
    if (local.kind) result.exports.set(local.name, local.kind);
    else result.exports.set(local.name, localDirect.get(local.name) || "value");
  }
  for (const [name, kind] of header.direct) result.exports.set(name, kind);

  for (const reexport of header.namedReexports) {
    let kind = reexport.explicitType ? "type" : null;
    if (!kind && !reexport.namespace) {
      const target = resolveSpecifier(rootDir, abs, reexport.module, opts.mode, opts.externalModules);
      if (target) {
        const targetExports = collectAbs(rootDir, target, opts).exports;
        kind = targetExports.get(reexport.imported) || null;
      }
    }
    if (!kind) kind = "value";
    result.exports.set(reexport.exported, kind);
  }

  for (const spec of header.stars) {
    const target = resolveSpecifier(rootDir, abs, spec, opts.mode, opts.externalModules);
    if (!target) {
      result.errors.push(
        `${path.relative(rootDir, abs).split(path.sep).join("/")}: cannot resolve re-export "${spec}" (${opts.mode})`
      );
      continue;
    }
    const child = collectAbs(rootDir, target, opts);
    for (const err of child.errors) {
      if (!result.errors.includes(err)) result.errors.push(err);
    }
    for (const [name, kind] of child.exports) {
      if (!result.exports.has(name)) result.exports.set(name, kind);
    }
  }

  opts.visiting.delete(abs);
  opts.cache.set(abs, result);
  return result;
}

function formatNameList(names) {
  return names.length ? names.join(", ") : "(none)";
}

function kindCompatible(sourceKind, declKind) {
  if (sourceKind === declKind) return true;
  if (sourceKind === "both" || declKind === "both") return true;
  return false;
}

// Compare source barrel exports with `.d.ts` exports for one package.
//
// `allowedDeclarationOnly`: explicit allowlist of type-only exports that exist
// only in `.d.ts` (for example public prop-schema interfaces whose
// implementation uses untyped host descriptors). Keep this list small and
// commented; runtime/value exports can never be allowlisted.
export function compareExportSets(
  sourceExports,
  declExports,
  { allowedDeclarationOnly = [], declarationName = "index.d.ts" } = {}
) {
  const issues = [];
  const allowed = new Set(allowedDeclarationOnly);
  const sourceNames = [...sourceExports.keys()].sort();
  const declNames = [...declExports.keys()].sort();

  for (const name of sourceNames) {
    if (!declExports.has(name)) {
      issues.push(`missing in ${declarationName}: ${name} (${sourceExports.get(name)})`);
      continue;
    }
    const sk = sourceExports.get(name);
    const dk = declExports.get(name);
    if (!kindCompatible(sk, dk)) {
      issues.push(`export kind mismatch for ${name}: source=${sk}, declaration=${dk}`);
    }
  }
  for (const name of declNames) {
    if (sourceExports.has(name)) continue;
    const dk = declExports.get(name);
    if (dk === "type" && allowed.has(name)) continue;
    issues.push(`extra in ${declarationName} (not exported by source): ${name} (${dk})`);
  }
  return {
    issues,
    sourceCount: sourceNames.length,
    declarationCount: declNames.length,
    sourceNames,
    declarationNames: declNames,
  };
}

export function checkPackageExportParity(rootDir, packages) {
  const issues = [];
  const summaries = [];
  for (const pkg of packages) {
    const source = collectModuleExports(rootDir, pkg.source, { mode: pkg.sourceMode || "source" });
    const decl = collectModuleExports(rootDir, pkg.declaration, { mode: "declaration" });
    const pkgIssues = [...source.errors, ...decl.errors];
    const result = compareExportSets(source.exports, decl.exports, {
      allowedDeclarationOnly: pkg.allowedDeclarationOnly || [],
      declarationName: pkg.declaration,
    });
    for (const issue of result.issues) pkgIssues.push(`${pkg.name}: ${issue}`);
    issues.push(...pkgIssues);
    summaries.push(
      `${pkg.name} ${result.sourceCount}/${result.declarationCount}` +
        (pkgIssues.length ? ` (${pkgIssues.length} issues)` : "")
    );
  }
  return { issues, summary: summaries.join("; ") };
}

export function listSourceExportNames(rootDir, entryRel, mode = "source") {
  const res = collectModuleExports(rootDir, entryRel, { mode });
  return [...res.exports.keys()].sort();
}

// Public prop/style/descriptor types live only in packages/core/index.d.ts:
// core host components are untyped (`any` props) in the runtime source, so
// these declaration-only type exports are the deliberate TS contract. Runtime
// (value) exports are still checked in both directions and cannot be listed
// here; add new core prop types to this explicit allowlist when extending the
// declaration surface.
const CORE_DECLARATION_ONLY_TYPES = [
  "AlignValue",
  "AnimationSpec",
  "BadgeProps",
  "BoxProps",
  "ButtonBaseProps",
  "ButtonProps",
  "CanvasColor",
  "CanvasCommand",
  "CanvasProps",
  "CheckboxBaseProps",
  "CheckboxProps",
  "ColorToken",
  "ColumnProps",
  "ComboboxBaseProps",
  "CommonProps",
  "ConstantStyleSpec",
  "DialogBaseProps",
  "DialogProps",
  "DividerProps",
  "DynamicProps",
  "EasingSpec",
  "EventPayload",
  "FontWeightValue",
  "ForProps",
  "GridProps",
  "HostFunc",
  "HostValue",
  "IconProps",
  "ImageProps",
  "InputProps",
  "LengthValue",
  "ListItem",
  "ListProps",
  "MaybeGetter",
  "MenuItemDef",
  "MenuProps",
  "OverflowValue",
  "OverlayOpenProps",
  "PopoverBaseProps",
  "PopoverProps",
  "ProgressProps",
  "RadioBaseProps",
  "RadioGroupProps",
  "Reactive",
  "RowProps",
  "ScrollViewProps",
  "ScrollbarStyleSpec",
  "SelectProps",
  "ShaderBoxProps",
  "ShaderPreset",
  "ShaderUniforms",
  "ShadowSpec",
  "ShortcutProps",
  "ShowProps",
  "SidebarItem",
  "SidebarProps",
  "SidebarSection",
  "SliderProps",
  "SpinnerProps",
  "SplitProps",
  "SpringOptionsSpec",
  "StyleSpec",
  "SvgProps",
  "SwitchBaseProps",
  "SwitchProps",
  "TableColumnDef",
  "TableItem",
  "TableProps",
  "TabsBaseProps",
  "TabsProps",
  "TextProps",
  "ThemeProviderProps",
  "ToastProps",
  "ToggleBaseProps",
  "ToggleProps",
  "TrackSpec",
  "TreeItem",
  "TreeProps",
];

export const PACKAGE_EXPORT_PARITY_CONFIG = [
  {
    name: "@mygo-tsx/core",
    source: "packages/core/src/index.ts",
    declaration: "packages/core/index.d.ts",
    allowedDeclarationOnly: CORE_DECLARATION_ONLY_TYPES,
  },
  {
    name: "@mygo-tsx/core/jsx-runtime",
    source: "packages/core/src/jsx-runtime.ts",
    declaration: "packages/core/jsx-runtime.d.ts",
    // `JSX` is the ambient TSX namespace declared only in jsx-runtime.d.ts;
    // it has no runtime value export.
    allowedDeclarationOnly: ["JSX"],
  },
  {
    name: "@mygo-tsx/core bridge",
    source: "runtime/bridge.js",
    declaration: "packages/core/src/bridge.d.ts",
    sourceMode: "source",
  },
  {
    name: "mygoui-tsx",
    source: "packages/mygoui-tsx/src/index.ts",
    declaration: "packages/mygoui-tsx/index.d.ts",
    allowedDeclarationOnly: [],
  },
];
