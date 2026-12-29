// `mygo-tsx dev` watch loop: rebuilds, manifest updates, host callbacks and
// file watching / polling.
import fs from "node:fs";
import path from "node:path";
import { exec } from "node:child_process";
import { parseArgs, usage } from "./args.mjs";
import { buildOnce } from "./build.mjs";
import { DEV_BRIDGE_SCHEMA, PROTOCOL_VERSION } from "./constants.mjs";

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

export async function runDev(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    process.stdout.write(usage());
    return 0;
  }
  if (args.hmr) {
    process.stderr.write(
      "mygo-tsx: dev --hmr incremental updates are not implemented yet; use `mygo-tsx build --hmr` and Instance.HotUpdate in Phase 5 M1 (dev HMR transport is planned for M4)\n"
    );
    return 1;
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
