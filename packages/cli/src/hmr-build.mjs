// HMR build mode (`mygo-tsx build --hmr`): transforms each local module into a
// CommonJS-style factory and emits a single-file ESM bootstrap containing the
// @mygo-tsx/core HMR kernel, module registry payload and static metadata header
// with format "mygo-tsx-hmr". Mirrors compiler.TransformFSHMR. Default build
// mode is unchanged; incremental dev updates are planned for Phase 5 M4.
import fs from "node:fs";
import path from "node:path";
import { transform } from "esbuild";
import { MIN_ENGINE_VERSION, PROTOCOL_VERSION } from "./constants.mjs";
import { scanModuleComponents, shortContentHash } from "./hmr-meta.mjs";
import { instrumentHMRStateCells } from "./hmr-state.mjs";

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

function metaJSON(meta) {
  return JSON.stringify(meta);
}

function moduleMetaJSON(m) {
  const components = {};
  for (const key of Object.keys(m.components || {}).sort()) {
    components[key] = m.components[key];
  }
  const obj = { components };
  if (m.deps && m.deps.length > 0) obj.deps = m.deps;
  return JSON.stringify(obj);
}

function buildBootstrap(build, moduleId) {
  const meta = {
    protocolVersion: PROTOCOL_VERSION,
    minEngineVersion: MIN_ENGINE_VERSION,
  };
  if (moduleId) meta.moduleId = moduleId;
  meta.format = HMR_FORMAT;
  meta.hmrSchema = HMR_SCHEMA;
  meta.entryId = build.entryId;
  meta.capabilities = ["hmr-module-registry", "hmr-hot-update"];
  const lines = [];
  lines.push(`/* __MYGO_TSX_META__ ${metaJSON(meta)} */`);
  lines.push(`import * as __mygo_core from "@mygo-tsx/core";`);
  build.externals.forEach((spec, i) => {
    lines.push(`import * as __mygo_ext_${i} from ${JSON.stringify(spec)};`);
  });
  lines.push("const __mygo_hmr_kernel = __mygo_core.__createHMRKernel(__mygo_core);");
  lines.push("globalThis.__mygo_hmr = __mygo_hmr_kernel;");
  build.externals.forEach((spec, i) => {
    lines.push(`__mygo_hmr_kernel.external(${JSON.stringify(spec)}, __mygo_ext_${i});`);
  });
  const info = {
    entry: build.entryId,
    active: build.modules.map((m) => m.id),
  };
  lines.push(`__mygo_hmr_kernel.begin(0, ${JSON.stringify(info)});`);
  lines.push("try {");
  for (const m of build.modules) {
    lines.push(`  __mygo_hmr_kernel.module(${JSON.stringify(m.id)}, ${JSON.stringify(m.hash)}, ${JSON.stringify(m.initHash)}, ${moduleMetaJSON(m)}, function (module, exports, require) {\n${m.code}\n  });`);
  }
  lines.push("  __mygo_hmr_kernel.end();");
  lines.push("} catch (err) { __mygo_hmr_kernel.abort(); throw err; }");
  lines.push("export const __mygo_tsx_meta__ = __mygo_core.__mygo_tsx_meta__;");
  lines.push(`export function __mygo_mount(props) { return __mygo_hmr_kernel.mount(${JSON.stringify(build.entryId)}, props || {}); }`);
  lines.push("export function __mygo_dispatch(cbId, payloadJson) { return __mygo_core.__dispatchEvent(cbId, payloadJson); }");
  lines.push("export function __mygo_export_dev_state() { return __mygo_core.__mygo_export_dev_state(); }");
  lines.push("export function __mygo_restore_dev_state(state) { return __mygo_core.__mygo_restore_dev_state(state); }");
  lines.push("export function __mygo_store_apply(key, entryJson) { return __mygo_core.__mygo_store_apply(key, entryJson); }");
  lines.push("export function __mygo_store_reset(key) { return __mygo_core.__mygo_store_reset(key); }");
  lines.push("export function __mygo_hmr_stats() { return __mygo_hmr_kernel.statsJson(); }");
  lines.push("export function __mygo_hmr_probe(name) { return __mygo_hmr_kernel.probe(name); }");
  return lines.join("\n") + "\n";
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
    let code;
    try {
      const result = await transform(instrumentHMRStateCells(source), {
        loader,
        format: "cjs",
        jsx: "automatic",
        jsxImportSource: "@mygo-tsx/core",
        platform: "neutral",
        target: "es2022",
        sourcefile: id,
        logLevel: "silent",
        charset: "utf8",
      });
      code = result.code;
    } catch (err) {
      throw new Error(formatTransformError(err));
    }
    const { components, initHash } = scanModuleComponents(source);
    const m = {
      id,
      code,
      hash: shortContentHash(code),
      initHash,
      components,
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
  const code = buildBootstrap(build, moduleId);
  fs.mkdirSync(path.dirname(outfile), { recursive: true });
  fs.writeFileSync(outfile, code, "utf8");
  return { code, bytes: Buffer.byteLength(code) };
}
