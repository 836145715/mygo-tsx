// HMR build mode (`mygo-tsx build --hmr`): transforms each local module into a
// CommonJS-style factory and emits a single-file ESM bootstrap containing the
// @mygo-tsx/core HMR kernel, module registry payload and static metadata header
// with format "mygo-tsx-hmr". Mirrors compiler.TransformFSHMR. Also builds the
// incremental classic-script update payloads used by `mygo-tsx dev --hmr`
// (mirrors compiler.BuildHMRUpdate). Default build mode is unchanged.
import fs from "node:fs";
import path from "node:path";
import { transform } from "esbuild";
import { MIN_ENGINE_VERSION, PROTOCOL_VERSION } from "./constants.mjs";
import { shortContentHash } from "./hmr-meta.mjs";
import { instrumentHMRSource, scanModuleMetadata } from "./hmr-style.mjs";
import {
  ScriptBuilder,
  hmrStylesObjectJS,
} from "./hmr-serialize.mjs";

const HMR_FORMAT = "mygo-tsx-hmr";
const HMR_SCHEMA = 1;
const REQUIRE_RE = /require\(\s*["']([^"']+)["']\s*\)/g;

function normalizeID(id) {
  return id.split(path.sep).join("/");
}

function loaderFor(file) {
  switch (path.extname(file)) {
    case ".tsx":
      return "tsx";
    case ".ts":
      return "ts";
    case ".jsx":
      return "jsx";
    case ".js":
    case ".mjs":
      return "js";
    case ".json":
      return "json";
    default:
      return null;
  }
}

function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch (_) {
    return false;
  }
}

function resolveFile(base) {
  if (isFile(base)) return base;
  for (const ext of [".tsx", ".ts", ".jsx", ".js", ".mjs", ".json"]) {
    if (isFile(base + ext)) return base + ext;
  }
  for (const idx of ["index.tsx", "index.ts", "index.jsx", "index.js"]) {
    const candidate = path.join(base, idx);
    if (isFile(candidate)) return path.resolve(candidate);
  }
  return null;
}

function formatTransformError(err) {
  if (err && Array.isArray(err.errors)) {
    return err.errors
      .map((e) => {
        const loc = e.location
          ? `${e.location.file}:${e.location.line}:${e.location.column}: `
          : "";
        return `${loc}${e.text}`;
      })
      .join("\n");
  }
  return err && err.message ? err.message : String(err);
}

export function buildHMRBootstrap(build, moduleId) {
  const meta = {
    protocolVersion: PROTOCOL_VERSION,
    minEngineVersion: MIN_ENGINE_VERSION,
  };
  if (moduleId) meta.moduleId = moduleId;
  meta.format = HMR_FORMAT;
  meta.hmrSchema = HMR_SCHEMA;
  meta.entryId = build.entryId;
  meta.capabilities = ["hmr-module-registry", "hmr-hot-update"];
  const out = new ScriptBuilder();
  out.addLine(`/* __MYGO_TSX_META__ ${JSON.stringify(meta)} */`);
  out.addLine(`import * as __mygo_core from "@mygo-tsx/core";`);
  build.externals.forEach((spec, i) => {
    out.addLine(`import * as __mygo_ext_${i} from ${JSON.stringify(spec)};`);
  });
  out.addLine("const __mygo_hmr_kernel = __mygo_core.__createHMRKernel(__mygo_core);");
  out.addLine("globalThis.__mygo_hmr = __mygo_hmr_kernel;");
  build.externals.forEach((spec, i) => {
    out.addLine(`__mygo_hmr_kernel.external(${JSON.stringify(spec)}, __mygo_ext_${i});`);
  });
  const info = {
    entry: build.entryId,
    active: build.modules.map((m) => m.id),
  };
  out.addLine(`__mygo_hmr_kernel.begin(0, ${JSON.stringify(info)});`);
  out.addLine("try {");
  const allStyles = [];
  for (const m of build.modules) {
    for (const st of m.styles || []) allStyles.push(st);
  }
  if (allStyles.length > 0) out.addLine(`  __mygo_hmr_kernel.styles(${hmrStylesObjectJS(allStyles)});`);
  for (const m of build.modules) {
    out.writeModule(m, "__mygo_hmr_kernel", "  ");
  }
  out.addLine("  __mygo_hmr_kernel.end();");
  out.addLine("} catch (err) { __mygo_hmr_kernel.abort(); throw err; }");
  out.addLine("export const __mygo_tsx_meta__ = __mygo_core.__mygo_tsx_meta__;");
  out.addLine(`export function __mygo_mount(props) { return __mygo_hmr_kernel.mount(${JSON.stringify(build.entryId)}, props || {}); }`);
  out.addLine("export function __mygo_dispatch(cbId, payloadJson) { return __mygo_core.__dispatchEvent(cbId, payloadJson); }");
  out.addLine("export function __mygo_export_dev_state() { return __mygo_core.__mygo_export_dev_state(); }");
  out.addLine("export function __mygo_restore_dev_state(state) { return __mygo_core.__mygo_restore_dev_state(state); }");
  out.addLine("export function __mygo_store_apply(key, entryJson) { return __mygo_core.__mygo_store_apply(key, entryJson); }");
  out.addLine("export function __mygo_store_reset(key) { return __mygo_core.__mygo_store_reset(key); }");
  out.addLine("export function __mygo_hmr_stats() { return __mygo_hmr_kernel.statsJson(); }");
  out.addLine("export function __mygo_hmr_probe(name) { return __mygo_hmr_kernel.probe(name); }");
  out.addLine("export function __mygo_devtools_set_enabled(enabled) { return __mygo_core.__mygo_devtools_set_enabled(enabled); }");
  out.addLine("export function __mygo_devtools_snapshot() { return JSON.stringify({ core: JSON.parse(__mygo_core.__mygo_core_metrics()), hmr: JSON.parse(__mygo_hmr_kernel.statsJson()) }); }");
  return out.toString();
}

// buildHMRUpdate mirrors compiler.BuildHMRUpdate: only added/changed module
// factories and changed style sites are emitted, while active module IDs cover
// removals. Returns { script, manifest } where manifest is the JSON manifest
// object embedded in devbridge schema v1 HMR update events.
export function buildHMRUpdate(prev, next, generation) {
  if (!next) throw new Error("mygo-tsx HMR: nil next build");
  if (prev && prev.entryId !== next.entryId) {
    throw new Error(
      `mygo-tsx HMR: entry changed from "${prev.entryId}" to "${next.entryId}" (use Instance.Reload instead)`
    );
  }
  const prevHash = new Map();
  const prevStyles = new Map();
  if (prev) {
    for (const m of prev.modules) {
      prevHash.set(m.id, m.hash);
      for (const st of m.styles || []) prevStyles.set(st.site, st.hash);
    }
  }
  const active = [];
  const updated = [];
  for (const m of next.modules) {
    active.push(m.id);
    if (!prev || prevHash.get(m.id) !== m.hash) updated.push(m);
  }
  const updatedStyles = [];
  for (const m of next.modules) {
    for (const st of m.styles || []) {
      if (!prev || prevStyles.get(st.site) !== st.hash) updatedStyles.push(st);
    }
  }
  const nextIDs = new Set(next.modules.map((m) => m.id));
  const removed = [];
  if (prev) {
    for (const m of prev.modules) {
      if (!nextIDs.has(m.id)) removed.push(m.id);
    }
    removed.sort();
  }
  const info = { entry: next.entryId, active };
  const out = new ScriptBuilder();
  out.addLine("(function () {");
  out.addLine("  var __hmr = globalThis.__mygo_hmr;");
  out.addLine('  if (!__hmr) { throw new Error("mygo-tsx HMR: kernel is not loaded"); }');
  out.addLine(`  __hmr.begin(${generation}, ${JSON.stringify(info)});`);
  out.addLine("  try {");
  if (updatedStyles.length > 0) {
    out.addLine(`    __hmr.styles(${hmrStylesObjectJS(updatedStyles)});`);
  }
  for (const m of updated) out.writeModule(m, "__hmr", "    ");
  out.addLine("    return JSON.stringify(__hmr.end());");
  out.addLine("  } catch (err) {");
  out.addLine("    __hmr.abort();");
  out.addLine("    throw err;");
  out.addLine("  }");
  out.addLine("})()");
  const manifest = {
    hmrSchema: HMR_SCHEMA,
    generation,
    entry: next.entryId,
    activeModuleIds: active,
  };
  if (updated.length > 0) manifest.updatedModules = updated.map((m) => m.id);
  if (removed.length > 0) manifest.removedModules = removed;
  if (updatedStyles.length > 0) manifest.updatedStyles = updatedStyles.map((st) => st.site);
  return { script: out.toString(), manifest };
}

export async function buildHMRFromFiles({ entry, cwd = process.cwd() }) {
  const entryAbs = path.resolve(cwd, entry);
  const entryFile = resolveFile(entryAbs);
  if (!entryFile) throw new Error(`entry file not found: ${entry}`);
  const rootDir = path.resolve(cwd);
  const raw = new Map();
  const externals = new Set();
  const toID = (abs) => normalizeID(path.relative(rootDir, abs));
  const queue = [entryFile];
  while (queue.length > 0) {
    const abs = queue.shift();
    const id = toID(abs);
    if (raw.has(id)) continue;
    const loader = loaderFor(abs);
    if (!loader) throw new Error(`unsupported source extension for ${id}`);
    const source = fs.readFileSync(abs, "utf8");
    const { components, initHash, styles: sites } = scanModuleMetadata(source);
    const instrumented = instrumentHMRSource(source, id, sites);
    let code;
    let sourceMap;
    try {
      const result = await transform(instrumented, {
        loader,
        format: "cjs",
        jsx: "automatic",
        jsxImportSource: "@mygo-tsx/core",
        platform: "neutral",
        target: "es2022",
        sourcefile: id,
        logLevel: "silent",
        charset: "utf8",
        sourcemap: "external",
        sourcesContent: true,
      });
      code = result.code;
      sourceMap = result.map || "";
    } catch (err) {
      throw new Error(formatTransformError(err));
    }
    const m = {
      id,
      code,
      sourceName: id,
      sourceMap,
      hash: shortContentHash(code),
      initHash,
      components,
      styles: sites.map((site) => ({
        site: `${id}#${site.key}`,
        hash: site.hash,
        spec: site.spec,
      })),
      deps: [],
    };
    const seen = new Set();
    REQUIRE_RE.lastIndex = 0;
    let match;
    while ((match = REQUIRE_RE.exec(code)) !== null) {
      const spec = match[1];
      if (seen.has(spec)) continue;
      seen.add(spec);
      if (spec.startsWith(".")) {
        const target = resolveFile(path.resolve(path.dirname(abs), spec));
        if (!target) throw new Error(`cannot resolve "${spec}" from "${id}"`);
        const depID = toID(target);
        if (!m.deps.includes(depID)) m.deps.push(depID);
        if (!raw.has(depID) && !queue.some((p) => toID(p) === depID)) queue.push(target);
        continue;
      }
      if (
        spec === "@mygo-tsx/core" ||
        spec === "@mygo-tsx/core/jsx-runtime" ||
        spec === "@mygo-tsx/core/hmr" ||
        spec === "__mygo_bridge"
      ) {
        continue;
      }
      externals.add(spec);
    }
    m.deps.sort();
    raw.set(id, m);
  }
  const entryID = toID(entryFile);
  const state = new Map();
  const order = [];
  const visit = (id) => {
    const st = state.get(id);
    if (st === 2) return;
    if (st === 1) {
      throw new Error(`circular module dependency involving "${id}" is not supported in HMR schema 1`);
    }
    state.set(id, 1);
    for (const dep of raw.get(id).deps) visit(dep);
    state.set(id, 2);
    order.push(raw.get(id));
  };
  visit(entryID);
  return {
    entryId: entryID,
    modules: order,
    externals: Array.from(externals).sort(),
  };
}

export async function buildHMROnce({ entry, outfile, moduleId }) {
  if (!fs.existsSync(entry)) {
    throw new Error(`entry file not found: ${entry}`);
  }
  const build = await buildHMRFromFiles({ entry, cwd: process.cwd() });
  const code = buildHMRBootstrap(build, moduleId);
  fs.mkdirSync(path.dirname(outfile), { recursive: true });
  fs.writeFileSync(outfile, code, "utf8");
  return { code, bytes: Buffer.byteLength(code), build };
}
