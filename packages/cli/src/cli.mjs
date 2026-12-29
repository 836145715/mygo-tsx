// @mygo-tsx/cli build and dev commands.
import fs from "node:fs";
import path from "node:path";
import { exec } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const coreDir = path.resolve(__dirname, "../../core/src");
const coreIndex = path.join(coreDir, "index.ts");
const coreJsxRuntime = path.join(coreDir, "jsx-runtime.ts");
const mygouiIndex = path.resolve(__dirname, "../../mygoui-tsx/src/index.ts");

const PROTOCOL_VERSION = 1;
const MIN_ENGINE_VERSION = "0.4.0";
const DEV_BRIDGE_SCHEMA = 1;

function usage() {
  return `mygo-tsx build - compile TSX to a single-file ESM artifact for mygo-tsx

Usage:
  mygo-tsx build [entry] [--outfile <path>] [--module-id <id>]
  mygo-tsx dev [entry] [--outfile <path>] [--module-id <id>]
               [--manifest <path>] [--on-reload <command>]
               [--on-build <command>]
  mygo-tsx --help

Defaults:
  entry    src/ui.tsx
  outfile  dist/ui.js

build:
  The output is a single ESM module (jsx automatic, jsxImportSource
  "@mygo-tsx/core") with a static protocol metadata header:
    /* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.4.0"} */
  and exports __mygo_mount(props) / __mygo_dispatch / __mygo_tsx_meta__.
  It imports only the virtual __mygo_bridge module resolved by the Go runtime.

dev:
  Watches the entry file's directory, rebuilds on changes and writes the
  artifact. Host notification (documented mechanism for Instance.Reload):
    --manifest <path>       write/update JSON
                            {"schema":1,"generation":N,"ok":true,"outfile":...,
                             "entry":...,"moduleId":...,"builtAt":...}
                            ({"schema":1,"generation":N,"ok":false,"error":...,
                             "outfile":...,"entry":...,"builtAt":...} on a
                             failed rebuild; the last good artifact stays)
    --on-reload <command>   run a shell command after each successful rebuild
                            with env MYGO_TSX_RELOAD_FILE (absolute outfile),
                            MYGO_TSX_RELOAD_GENERATION, MYGO_TSX_RELOAD_ENTRY
                            and MYGO_TSX_RELOAD_OK=1.
    --on-build <command>    run a shell command after every build attempt
                            (success or failure) with MYGO_TSX_RELOAD_OK=1|0,
                            MYGO_TSX_RELOAD_ERROR (on failure) plus the fields
                            above; suitable for forwarding to a generic Dev
                            Bridge host.
  A host can watch the manifest or run a reload callback that re-reads the
  outfile and calls Instance.Reload(ctx, FromFile(...)).
`;
}

function parseArgs(argv) {
  const args = {
    entry: null,
    outfile: null,
    moduleId: null,
    manifest: null,
    onReload: null,
    onBuild: null,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") args.help = true;
    else if (a === "--outfile" || a === "-o") {
      args.outfile = argv[++i];
      if (!args.outfile) throw new Error("--outfile requires a path");
    } else if (a.startsWith("--outfile=")) args.outfile = a.slice("--outfile=".length);
    else if (a === "--module-id") {
      args.moduleId = argv[++i];
    } else if (a.startsWith("--module-id=")) {
      args.moduleId = a.slice("--module-id=".length);
    } else if (a === "--manifest") {
      args.manifest = argv[++i];
    } else if (a.startsWith("--manifest=")) args.manifest = a.slice("--manifest=".length);
    else if (a === "--on-reload") {
      args.onReload = argv[++i];
    } else if (a.startsWith("--on-reload=")) args.onReload = a.slice("--on-reload=".length);
    else if (a === "--on-build") {
      args.onBuild = argv[++i];
    } else if (a.startsWith("--on-build=")) args.onBuild = a.slice("--on-build=".length);
    else if (a.startsWith("-")) {
      throw new Error(`unknown option ${a}`);
    } else if (!args.entry) {
      args.entry = a;
    } else {
      throw new Error(`unexpected argument ${a}`);
    }
  }
  return args;
}

function makePlugin(entryPath) {
  return {
    name: "mygo-tsx-cli",
    setup(b) {
      b.onResolve({ filter: /^mygo-entry$/ }, () => ({ path: "mygo-entry", namespace: "mygo-entry" }));
      b.onResolve({ filter: /^mygo-tsx-entry$/ }, () => ({ path: entryPath }));
      b.onResolve({ filter: /^@mygo-tsx\/core$/ }, () => ({ path: coreIndex }));
      b.onResolve({ filter: /^@mygo-tsx\/core\/jsx-runtime$/ }, () => ({
        path: coreJsxRuntime,
      }));
      b.onResolve({ filter: /^mygoui-tsx$/ }, () => ({ path: mygouiIndex }));
      b.onLoad({ filter: /.*/, namespace: "mygo-entry" }, () => ({
        contents: `
import * as __core from "@mygo-tsx/core";
import __App from "mygo-tsx-entry";
export const __mygo_tsx_meta__ = __core.__mygo_tsx_meta__;
export function __mygo_mount(props) { return __core.__mountComponent(__App, props); }
export function __mygo_dispatch(cbId, payloadJson) { return __core.__dispatchEvent(cbId, payloadJson); }
export function __mygo_export_dev_state() { return __core.__mygo_export_dev_state(); }
export function __mygo_restore_dev_state(state) { return __core.__mygo_restore_dev_state(state); }
export default __App;
`,
        resolveDir: path.dirname(entryPath),
        loader: "js",
      }));
      // Host modules registered with Engine.RegisterModule (e.g. "host:add",
      // "launcher:host") are resolved by the Go runtime's virtual module
      // resolver at Load time, so leave bare specifiers external. Relative and
      // absolute imports still bundle from disk.
      b.onResolve({ filter: /^[^./]/ }, (args) => {
        if (args.path === "__mygo_bridge") {
          return { path: args.path, external: true };
        }
        if (args.path === "@mygo-tsx/core" || args.path === "@mygo-tsx/core/jsx-runtime" || args.path === "mygoui-tsx") {
          return null;
        }
        return { path: args.path, external: true };
      });
    },
  };
}

function formatBuildError(err) {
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

async function buildOnce({ entry, outfile, moduleId }) {
  if (!fs.existsSync(entry)) {
    throw new Error(`entry file not found: ${entry}`);
  }
  const meta = {
    protocolVersion: PROTOCOL_VERSION,
    minEngineVersion: MIN_ENGINE_VERSION,
  };
  if (moduleId) meta.moduleId = moduleId;

  let result;
  try {
    result = await build({
      entryPoints: ["mygo-entry"],
      absWorkingDir: process.cwd(),
      bundle: true,
      write: false,
      format: "esm",
      platform: "neutral",
      target: ["es2022"],
      jsx: "automatic",
      jsxImportSource: "@mygo-tsx/core",
      external: ["__mygo_bridge"],
      plugins: [makePlugin(entry)],
      logLevel: "silent",
      charset: "utf8",
    });
  } catch (err) {
    const e = new Error(formatBuildError(err));
    e.buildErrors = err && err.errors;
    throw e;
  }
  const out = result.outputFiles && result.outputFiles[0];
  if (!out) throw new Error("build produced no output");
  const header = `/* __MYGO_TSX_META__ ${JSON.stringify(meta)} */\n`;
  const code = header + out.text;
  fs.mkdirSync(path.dirname(outfile), { recursive: true });
  fs.writeFileSync(outfile, code, "utf8");
  return { code, bytes: Buffer.byteLength(code) };
}

async function runBuild(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    process.stdout.write(usage());
    return 0;
  }
  const entry = path.resolve(process.cwd(), args.entry || "src/ui.tsx");
  const outfile = path.resolve(process.cwd(), args.outfile || "dist/ui.js");
  try {
    const { bytes } = await buildOnce({ entry, outfile, moduleId: args.moduleId });
    process.stdout.write(
      `mygo-tsx: built ${path.relative(process.cwd(), outfile)} (${bytes} bytes, protocol ${PROTOCOL_VERSION})\n`
    );
    return 0;
  } catch (err) {
    console.error(`mygo-tsx: compile error: ${err.message}`);
    return 1;
  }
}

function writeManifest(manifestPath, data) {
  if (!manifestPath) return;
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  const tmp = `${manifestPath}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", "utf8");
  try {
    fs.renameSync(tmp, manifestPath);
  } catch (_) {
    // Windows rename over an existing file can fail; fall back to a direct
    // write (readers poll for valid JSON).
    fs.writeFileSync(manifestPath, JSON.stringify(data, null, 2) + "\n", "utf8");
    try {
      fs.rmSync(tmp, { force: true });
    } catch (_) {}
  }
}

function runReloadCommand(command, env, outfile) {
  if (!command) return;
  const child = exec(command, { env, windowsHide: true }, (err, stdout, stderr) => {
    if (err) {
      process.stderr.write(`mygo-tsx: reload command failed: ${err.message}\n`);
      return;
    }
    if (stdout) process.stdout.write(stdout);
    if (stderr) process.stderr.write(stderr);
  });
  child.on("error", () => {});
}

async function runDev(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    process.stdout.write(usage());
    return 0;
  }
  const entry = path.resolve(process.cwd(), args.entry || "src/ui.tsx");
  const outfile = path.resolve(process.cwd(), args.outfile || "dist/ui.js");
  const manifestPath = args.manifest ? path.resolve(process.cwd(), args.manifest) : null;
  const onReload =
    args.onReload || process.env.MYGO_TSX_ON_RELOAD || null;
  const onBuild =
    args.onBuild || process.env.MYGO_TSX_ON_BUILD || null;

  let generation = 0;
  let building = false;
  let pending = false;
  let timer = null;
  let closed = false;

  function notify(command, env) {
    if (!command) return;
    const child = exec(command, { env, windowsHide: true }, (err, stdout, stderr) => {
      if (err) {
        process.stderr.write(`mygo-tsx: build notification command failed: ${err.message}\n`);
        return;
      }
      if (stdout) process.stdout.write(stdout);
      if (stderr) process.stderr.write(stderr);
    });
    child.on("error", () => {});
  }

  async function rebuild(reason) {
    if (closed) return;
    if (building) {
      pending = true;
      return;
    }
    building = true;
    try {
      const { bytes } = await buildOnce({ entry, outfile, moduleId: args.moduleId });
      generation++;
      const builtAt = new Date().toISOString();
      process.stdout.write(
        `mygo-tsx: dev rebuilt ${path.relative(process.cwd(), outfile)} (generation ${generation}, ${bytes} bytes, ${reason})\n`
      );
      const event = {
        schema: DEV_BRIDGE_SCHEMA,
        generation,
        ok: true,
        outfile,
        entry,
        moduleId: args.moduleId || null,
        protocolVersion: PROTOCOL_VERSION,
        builtAt,
      };
      if (manifestPath) {
        writeManifest(manifestPath, event);
      }
      const env = {
        ...process.env,
        MYGO_TSX_RELOAD_SCHEMA: String(DEV_BRIDGE_SCHEMA),
        MYGO_TSX_RELOAD_OK: "1",
        MYGO_TSX_RELOAD_FILE: outfile,
        MYGO_TSX_RELOAD_GENERATION: String(generation),
        MYGO_TSX_RELOAD_ENTRY: entry,
        MYGO_TSX_RELOAD_BUILT_AT: builtAt,
      };
      if (args.moduleId) env.MYGO_TSX_RELOAD_MODULE_ID = args.moduleId;
      notify(onBuild, env);
      runReloadCommand(onReload, env, outfile);
    } catch (err) {
      const builtAt = new Date().toISOString();
      process.stderr.write(`mygo-tsx: dev compile error: ${err.message}\n`);
      if (manifestPath) {
        writeManifest(manifestPath, {
          schema: DEV_BRIDGE_SCHEMA,
          generation,
          ok: false,
          outfile,
          entry,
          moduleId: args.moduleId || null,
          protocolVersion: PROTOCOL_VERSION,
          error: err.message,
          builtAt,
        });
      }
      const env = {
        ...process.env,
        MYGO_TSX_RELOAD_SCHEMA: String(DEV_BRIDGE_SCHEMA),
        MYGO_TSX_RELOAD_OK: "0",
        MYGO_TSX_RELOAD_ERROR: err.message,
        MYGO_TSX_RELOAD_FILE: outfile,
        MYGO_TSX_RELOAD_GENERATION: String(generation),
        MYGO_TSX_RELOAD_ENTRY: entry,
        MYGO_TSX_RELOAD_BUILT_AT: builtAt,
      };
      if (args.moduleId) env.MYGO_TSX_RELOAD_MODULE_ID = args.moduleId;
      notify(onBuild, env);
    } finally {
      building = false;
      if (pending) {
        pending = false;
        schedule("queued change");
      }
    }
  }

  function schedule(reason) {
    if (closed) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void rebuild(reason);
    }, 50);
  }

  // Watch the entry directory; prefer recursive where supported so imported
  // local modules trigger a rebuild too. Watchers are installed before the
  // initial build so a change racing startup is never missed.
  const watchDir = path.dirname(entry);
  const outDir = path.dirname(outfile);
  const watchers = [];
  const ignored = (full) => {
    if (!full) return false;
    const resolved = path.resolve(full);
    if (resolved === path.resolve(outfile)) return true;
    if (manifestPath && resolved === path.resolve(manifestPath)) return true;
    if (resolved.startsWith(outDir + path.sep)) return true;
    return false;
  };
  const onChange = (event, filename) => {
    if (closed) return;
    if (filename && typeof filename === "string") {
      const lower = filename.toLowerCase();
      if (!/\.(tsx?|jsx?|mjs|cjs|css)$/.test(lower)) return;
      if (ignored(path.isAbsolute(filename) ? filename : path.join(watchDir, filename))) return;
    }
    schedule("file change");
  };
  try {
    watchers.push(fs.watch(watchDir, { recursive: true }, onChange));
  } catch (_) {
    watchers.push(fs.watch(watchDir, onChange));
  }
  if (fs.existsSync(entry)) {
    try {
      watchers.push(fs.watch(entry, onChange));
    } catch (_) {}
  }
  // Lightweight content poll as a cross-platform safety net for editors that
  // replace files atomically or within the filesystem timestamp granularity.
  let lastContent = null;
  try {
    lastContent = fs.readFileSync(entry, "utf8");
  } catch (_) {}
  const poll = setInterval(() => {
    if (closed) return;
    try {
      const cur = fs.readFileSync(entry, "utf8");
      if (cur !== lastContent) {
        lastContent = cur;
        schedule("file change");
      }
    } catch (_) {}
  }, 120);
  process.stdout.write(`mygo-tsx: dev watching ${path.relative(process.cwd(), entry)}\n`);

  // Initial build.
  await rebuild("initial");
  if (closed) return 0;

  return await new Promise((resolve) => {
    const stop = () => {
      if (closed) return;
      closed = true;
      if (timer) clearTimeout(timer);
      clearInterval(poll);
      for (const w of watchers) {
        try {
          w.close();
        } catch (_) {}
      }
      resolve(0);
    };
    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
    process.on("SIGHUP", stop);
    // The active fs.watch handles keep the process alive until a signal (or
    // the parent kills it); no stdin handling is needed.
  });
}

export async function main(argv) {
  const cmd = argv[0];
  if (!cmd || cmd === "--help" || cmd === "-h" || cmd === "help") {
    process.stdout.write(usage());
    return 0;
  }
  if (cmd === "--version" || cmd === "-v") {
    process.stdout.write("0.4.0\n");
    return 0;
  }
  if (cmd === "build") {
    return runBuild(argv.slice(1));
  }
  if (cmd === "dev") {
    return runDev(argv.slice(1));
  }
  console.error(`mygo-tsx: unknown command ${cmd}\n\n${usage()}`);
  return 1;
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath && path.resolve(__filename) === invokedPath) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((err) => {
      console.error(`mygo-tsx: ${err && err.stack ? err.stack : err}`);
      process.exit(1);
    });
}
