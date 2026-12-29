// `mygo-tsx dev --hmr`: incremental HMR watch flow. The initial successful
// build writes an HMR bootstrap ESM artifact (same format as `build --hmr`) and
// a schema v2 Dev Bridge event with mode="hmr" (hosts load it with Reload).
// Later successful rebuilds write a classic-script update payload plus the
// updated bootstrap fallback, embed the HMR manifest in the manifest event and
// notify source map files; hosts apply them with Instance.HotUpdate and can
// fall back to Reload from the bootstrap outfile.
import fs from "node:fs";
import path from "node:path";
import { DEV_BRIDGE_SCHEMA_HMR, PROTOCOL_VERSION } from "./constants.mjs";
import { runShellCommand, writeManifest } from "./dev-shared.mjs";
import {
  buildHMRFromFiles,
  buildHMRBootstrap,
  buildHMRUpdate,
} from "./hmr-build.mjs";

function safeModuleName(id) {
  return String(id).replace(/[^A-Za-z0-9._-]+/g, "_");
}

function writeSourceMaps(outfile, modules) {
  const dir = path.dirname(outfile);
  const base = path.basename(outfile);
  const refs = [];
  for (const m of modules) {
    if (!m.sourceMap) continue;
    const mapFile = path.join(dir, `${base}.${safeModuleName(m.id)}.map`);
    fs.writeFileSync(mapFile, m.sourceMap, "utf8");
    refs.push({ module: m.id, source: m.sourceName || m.id, mapFile });
  }
  return refs;
}

function hmrEnv(baseEnv, event) {
  const env = {
    ...baseEnv,
    MYGO_TSX_RELOAD_MODE: "hmr",
    MYGO_TSX_RELOAD_HMR: "1",
  };
  if (event.hmrGeneration) env.MYGO_TSX_RELOAD_HMR_GENERATION = String(event.hmrGeneration);
  if (event.updateFile) env.MYGO_TSX_RELOAD_UPDATE_FILE = event.updateFile;
  if (event.updateManifest) env.MYGO_TSX_RELOAD_UPDATE_MANIFEST = JSON.stringify(event.updateManifest);
  if (event.sourceMaps && event.sourceMaps.length > 0) {
    env.MYGO_TSX_RELOAD_SOURCE_MAPS = JSON.stringify(event.sourceMaps);
  }
  return env;
}

export async function runDevHMR(args) {
  const entry = path.resolve(process.cwd(), args.entry || "src/ui.tsx");
  const outfile = path.resolve(process.cwd(), args.outfile || "dist/ui.js");
  const manifestPath = args.manifest ? path.resolve(process.cwd(), args.manifest) : null;
  const onReload = args.onReload || process.env.MYGO_TSX_ON_RELOAD || null;
  const onBuild = args.onBuild || process.env.MYGO_TSX_ON_BUILD || null;

  let generation = 0;
  let hmrGeneration = 0;
  let lastBuild = null;
  let entryID = path.relative(process.cwd(), entry).split(path.sep).join("/");
  let building = false;
  let pending = false;
  let timer = null;
  let closed = false;

  const notify = (command, env) => {
    runShellCommand(command, env, "build notification command failed");
  };

  async function rebuild(reason) {
    if (closed) return;
    if (building) {
      pending = true;
      return;
    }
    building = true;
    try {
      const next = await buildHMRFromFiles({ entry, cwd: process.cwd() });
      entryID = next.entryId;
      const bootstrap = buildHMRBootstrap(next, args.moduleId);
      fs.mkdirSync(path.dirname(outfile), { recursive: true });
      fs.writeFileSync(outfile, bootstrap, "utf8");
      const builtAt = new Date().toISOString();
      generation++;

      let event;
      let note;
      if (lastBuild === null) {
        const sourceMaps = writeSourceMaps(outfile, next.modules);
        event = {
          schema: DEV_BRIDGE_SCHEMA_HMR,
          mode: "hmr",
          generation,
          ok: true,
          outfile,
          entry: next.entryId,
          protocolVersion: PROTOCOL_VERSION,
          builtAt,
          sourceMaps,
        };
        note = `HMR bootstrap generation ${generation}`;
      } else {
        hmrGeneration++;
        const { script, manifest } = buildHMRUpdate(lastBuild, next, hmrGeneration);
        const updateFile = path.join(
          path.dirname(outfile),
          `${path.basename(outfile)}.update.${hmrGeneration}.js`
        );
        fs.writeFileSync(updateFile, script, "utf8");
        const updatedIDs = new Set(manifest.updatedModules || []);
        const updatedModules = next.modules.filter((m) => updatedIDs.has(m.id));
        const sourceMaps = writeSourceMaps(outfile, updatedModules);
        event = {
          schema: DEV_BRIDGE_SCHEMA_HMR,
          mode: "hmr",
          generation,
          ok: true,
          outfile,
          entry: next.entryId,
          protocolVersion: PROTOCOL_VERSION,
          builtAt,
          hmrGeneration,
          updateFile,
          updateManifest: manifest,
          sourceMaps,
        };
        note = `HMR update ${hmrGeneration} generation ${generation}`;
      }
      if (args.moduleId) event.moduleId = args.moduleId;
      lastBuild = next;
      if (manifestPath) writeManifest(manifestPath, event);
      process.stdout.write(
        `mygo-tsx: dev --hmr rebuilt ${path.relative(process.cwd(), outfile)} (${note}, ${Buffer.byteLength(bootstrap)} bytes, ${reason})\n`
      );
      const env = {
        ...hmrEnv(
          {
            ...process.env,
            MYGO_TSX_RELOAD_SCHEMA: String(DEV_BRIDGE_SCHEMA_HMR),
            MYGO_TSX_RELOAD_OK: "1",
            MYGO_TSX_RELOAD_FILE: outfile,
            MYGO_TSX_RELOAD_GENERATION: String(generation),
            MYGO_TSX_RELOAD_ENTRY: next.entryId,
            MYGO_TSX_RELOAD_BUILT_AT: builtAt,
          },
          event
        ),
      };
      if (args.moduleId) env.MYGO_TSX_RELOAD_MODULE_ID = args.moduleId;
      notify(onBuild, env);
      runShellCommand(onReload, env, "reload command failed");
    } catch (err) {
      const builtAt = new Date().toISOString();
      process.stderr.write(`mygo-tsx: dev --hmr compile error: ${err.message}\n`);
      if (manifestPath) {
        writeManifest(manifestPath, {
          schema: DEV_BRIDGE_SCHEMA_HMR,
          mode: "hmr",
          generation,
          ok: false,
          outfile,
          entry: entryID,
          moduleId: args.moduleId || null,
          protocolVersion: PROTOCOL_VERSION,
          error: err.message,
          builtAt,
        });
      }
      const env = {
        ...process.env,
        MYGO_TSX_RELOAD_SCHEMA: String(DEV_BRIDGE_SCHEMA_HMR),
        MYGO_TSX_RELOAD_MODE: "hmr",
        MYGO_TSX_RELOAD_OK: "0",
        MYGO_TSX_RELOAD_ERROR: err.message,
        MYGO_TSX_RELOAD_FILE: outfile,
        MYGO_TSX_RELOAD_GENERATION: String(generation),
        MYGO_TSX_RELOAD_ENTRY: entryID,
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

  const watchDir = path.dirname(entry);
  const outDir = path.dirname(outfile);
  const watchers = [];
  const ignored = (full) => {
    if (!full) return false;
    const resolved = path.resolve(full);
    if (resolved === path.resolve(outfile)) return true;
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
  process.stdout.write(`mygo-tsx: dev --hmr watching ${path.relative(process.cwd(), entry)}\n`);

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
  });
}
