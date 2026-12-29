// Unified local verification entry for mygo-tsx.
//
// Usage:
//   node scripts/verify.mjs [fast|full] [options]
//   npm run verify          -> fast
//   npm run verify:full     -> full
//
// Options:
//   --skip=<names>|--skip <names>   comma-separated step names to skip
//   --only=<names>|--only <names>   run only listed step names
//   --fail-fast                     stop after first failing step
//   --verbose                       print successful command output too
//   --list                          list steps for the selected mode
//   --help                          show usage
//
// The script is cross-platform (Node + child_process only, no shell-specific
// env syntax) and never triggers GitHub Actions CI.
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const NODE = process.execPath;
const TSC = path.join(ROOT, "node_modules", "typescript", "bin", "tsc");
const CHECK_DRIFT = path.join(ROOT, "scripts", "check-drift.mjs");
const DRIFT_TEST = path.join(ROOT, "scripts", "check-drift.test.mjs");
const GO = process.platform === "win32" ? "go.exe" : "go";
const GOFMT = process.platform === "win32" ? "gofmt.exe" : "gofmt";
const NPM = process.platform === "win32" ? "npm.cmd" : "npm";

const CGO_OFF = { CGO_ENABLED: "0" };
const CGO_ON = { CGO_ENABLED: "1" };

function gofmtCheck() {
  const res = spawnSync(GOFMT, ["-l", "."], { cwd: ROOT, encoding: "utf8", timeout: 120000 });
  if (res.error) {
    return { ok: false, output: `failed to run gofmt: ${res.error.message}` };
  }
  if (res.status !== 0) {
    return { ok: false, output: (res.stderr || res.stdout || "").trim() || `gofmt exited ${res.status}` };
  }
  const files = String(res.stdout || "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (files.length > 0) {
    return { ok: false, output: `unformatted Go files (run gofmt -w):\n${files.join("\n")}` };
  }
  return { ok: true, output: "" };
}

function npmStepScript(script) {
  const res = spawnSync(NPM, ["run", script], {
    cwd: ROOT,
    env: process.env,
    encoding: "utf8",
    timeout: 180000,
    shell: process.platform === "win32",
  });
  return res;
}

const sharedSteps = [
  {
    name: "core-tests",
    description: "@mygo-tsx/core unit tests",
    command: NODE,
    args: [path.join(ROOT, "scripts", "test-core.mjs")],
    commandText: "node scripts/test-core.mjs (npm run test:core)",
    timeoutMs: 120000,
  },
  {
    name: "mygoui-tests",
    description: "mygoui-tsx token/component unit tests",
    command: NODE,
    args: [path.join(ROOT, "scripts", "test-mygoui.mjs")],
    commandText: "node scripts/test-mygoui.mjs (npm run test:mygoui)",
    timeoutMs: 120000,
  },
  {
    name: "typecheck",
    description: "tsc -p tsconfig.json (npm run typecheck:examples)",
    command: NODE,
    args: [TSC, "-p", "tsconfig.json"],
    commandText: "tsc -p tsconfig.json (npm run typecheck:examples)",
    timeoutMs: 180000,
  },
  {
    name: "drift-tests",
    description: "check-drift helper self-tests",
    command: NODE,
    args: ["--test", DRIFT_TEST],
    commandText: "node --test scripts/check-drift.test.mjs (npm run test:drift)",
    timeoutMs: 60000,
  },
  {
    name: "go-vet",
    description: "go vet ./...",
    command: GO,
    args: ["vet", "./..."],
    commandText: "go vet ./...",
    env: CGO_OFF,
    timeoutMs: 180000,
  },
  {
    name: "gofmt",
    description: "gofmt -l . (must be empty)",
    check: gofmtCheck,
    commandText: "gofmt -l .",
    timeoutMs: 120000,
  },
];

const typedBindingsTypecheckStep = {
  name: "typed-bindings-typecheck",
  description: "tsc -p tsconfig.typed-bindings.json (skipLibCheck=false strict gate)",
  command: NODE,
  args: [TSC, "-p", "tsconfig.typed-bindings.json"],
  commandText: "tsc -p tsconfig.typed-bindings.json (npm run typecheck:typed-bindings)",
  timeoutMs: 180000,
};

const bindingsCheckStep = {
  name: "bindings-check",
  description: "typed-bindings generated declaration --check",
  command: GO,
  args: [
    "run",
    "./cmd/mygotsx-bindings",
    "--pkg",
    "./examples/typed-bindings/bindings",
    "--out",
    "examples/typed-bindings/src/host-bindings.d.ts",
    "--check",
  ],
  commandText:
    "go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check",
  env: CGO_OFF,
  timeoutMs: 180000,
};

const goBuildExamplesStep = {
  name: "go-build-examples",
  description: "compile all example entry points from embedded TSX sources (no dist/npm build required)",
  command: GO,
  args: ["build", "./examples/..."],
  commandText: "CGO_ENABLED=0 go build ./examples/...",
  env: CGO_OFF,
  timeoutMs: 240000,
};

const FAST_STEPS = [
  sharedSteps[2], // typecheck
  typedBindingsTypecheckStep,
  sharedSteps[0], // core-tests
  sharedSteps[1], // mygoui-tests
  sharedSteps[3], // drift-tests
  bindingsCheckStep,
  sharedSteps[4], // go-vet
  sharedSteps[5], // gofmt
  goBuildExamplesStep,
  {
    name: "go-core-tests",
    description: "Go core packages (root + protocol/runtime/reconciler/registry/bindinggen/cmd/compiler/quickstart)",
    command: GO,
    args: [
      "test",
      ".",
      "./protocol",
      "./runtime",
      "./reconciler",
      "./registry",
      "./bindinggen",
      "./cmd/mygotsx-bindings",
      "./compiler",
      "./quickstart",
      "-count=1",
      "-timeout",
      "240s",
    ],
    commandText:
      "go test . ./protocol ./runtime ./reconciler ./registry ./bindinggen ./cmd/mygotsx-bindings ./compiler ./quickstart -count=1 -timeout 240s",
    env: CGO_OFF,
    timeoutMs: 360000,
  },
];

const FULL_STEPS = [
  {
    name: "drift",
    description: "read-only drift checks (npm run check:drift)",
    command: NODE,
    args: [CHECK_DRIFT],
    commandText: "node scripts/check-drift.mjs (npm run check:drift)",
    timeoutMs: 240000,
    showOutput: true,
  },
  sharedSteps[2], // typecheck:examples
  typedBindingsTypecheckStep,
  sharedSteps[0],
  sharedSteps[1],
  sharedSteps[3],
  bindingsCheckStep,
  goBuildExamplesStep,
  {
    name: "build-examples",
    description: "build all reference examples (dev-state, gallery, typed-bindings, ...)",
    npmScript: "build:examples",
    commandText: "npm run build:examples",
    timeoutMs: 240000,
  },
  sharedSteps[4],
  sharedSteps[5],
  {
    name: "go-test-all",
    description: "CGO_ENABLED=0 go test ./... -count=1 -timeout 300s",
    command: GO,
    args: ["test", "./...", "-count=1", "-timeout", "300s"],
    commandText: "CGO_ENABLED=0 go test ./... -count=1 -timeout 300s",
    env: CGO_OFF,
    timeoutMs: 360000,
  },
  {
    name: "gallery-headless",
    description: "Gallery full headless package tests",
    command: GO,
    args: ["test", "./examples/mygoui-tsx-gallery", "-count=1", "-timeout", "300s"],
    commandText: "CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -timeout 300s",
    env: CGO_OFF,
    timeoutMs: 360000,
  },
  {
    name: "go-race",
    description: "CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s (skip with --skip=go-race)",
    command: GO,
    args: ["test", "-race", "./...", "-count=1", "-timeout", "480s"],
    commandText: "CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s",
    env: CGO_ON,
    timeoutMs: 600000,
  },
];

const MODES = { fast: FAST_STEPS, full: FULL_STEPS };

function usage() {
  return `Usage: node scripts/verify.mjs [fast|full] [options]

Modes:
  fast (default)  quick feedback: typecheck, typed-bindings strict typecheck,
                  core/mygoui tests, drift self-tests, typed-bindings --check,
                  go vet, gofmt, fresh example build, Go core + compiler/quickstart
  full            release preflight: check:drift, typecheck, typed-bindings checks,
                  fresh example build, build:examples, go vet/gofmt, go test ./...,
                  Gallery headless, -race

Options:
  --skip=<a,b>    skip comma-separated step names
  --only=<a,b>    run only comma-separated step names
  --fail-fast     stop after the first failing step
  --verbose       show output from passing steps
  --list          list steps for the selected mode
  --help          show this help
`;
}

export function parseVerifyArgs(argv) {
  const opts = {
    mode: "fast",
    skip: [],
    only: null,
    failFast: false,
    verbose: false,
    list: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "fast" || a === "full") {
      opts.mode = a;
    } else if (a === "--help" || a === "-h") {
      opts.help = true;
    } else if (a === "--list") {
      opts.list = true;
    } else if (a === "--fail-fast") {
      opts.failFast = true;
    } else if (a === "--verbose" || a === "-v") {
      opts.verbose = true;
    } else if (a === "--skip" || a.startsWith("--skip=")) {
      const val = a === "--skip" ? argv[++i] : a.slice("--skip=".length);
      if (!val) throw new Error("--skip requires a comma-separated step list");
      opts.skip.push(...val.split(",").map((s) => s.trim()).filter(Boolean));
    } else if (a === "--only" || a.startsWith("--only=")) {
      const val = a === "--only" ? argv[++i] : a.slice("--only=".length);
      if (!val) throw new Error("--only requires a comma-separated step list");
      opts.only = (opts.only || []).concat(val.split(",").map((s) => s.trim()).filter(Boolean));
    } else {
      throw new Error(`unknown argument: ${a}`);
    }
  }
  return opts;
}

function selectSteps(mode, opts) {
  const all = MODES[mode];
  if (!all) throw new Error(`unknown mode ${mode}`);
  const known = new Set(all.map((s) => s.name));
  const validateNames = (names, flag) => {
    for (const name of names) {
      if (!known.has(name)) throw new Error(`${flag}: unknown step "${name}" (known: ${[...known].join(", ")})`);
    }
  };
  if (opts.only) validateNames(opts.only, "--only");
  validateNames(opts.skip, "--skip");
  let selected = all;
  if (opts.only) {
    const only = new Set(opts.only);
    selected = selected.filter((s) => only.has(s.name));
  }
  if (opts.skip.length) {
    const skip = new Set(opts.skip);
    selected = selected.filter((s) => !skip.has(s.name));
  }
  return selected;
}

function trimOutput(text, limit = 16000) {
  const s = String(text || "").trim();
  if (!s) return "";
  if (s.length <= limit) return s;
  return `${s.slice(0, Math.floor(limit / 2))}\n... (truncated) ...\n${s.slice(-Math.floor(limit / 2))}`;
}

function indent(text, prefix = "    ") {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => prefix + line)
    .join("\n");
}

async function runStep(step, opts) {
  const started = process.hrtime.bigint();
  let ok = false;
  let output = "";
  let commandText = step.commandText || `${step.command} ${(step.args || []).join(" ")}`;

  if (step.check) {
    try {
      const res = await step.check();
      ok = Boolean(res.ok);
      output = res.output || "";
    } catch (err) {
      ok = false;
      output = err && err.stack ? err.stack : String(err);
    }
  } else if (step.npmScript) {
    const res = npmStepScript(step.npmScript);
    if (res.error) {
      output = `failed to run npm: ${res.error.message}`;
    } else {
      ok = res.status === 0;
      output = `${res.stdout || ""}\n${res.stderr || ""}`;
      if (!ok && res.status !== 0) output += `\nexit status: ${res.status}`;
    }
  } else {
    const res = spawnSync(step.command, step.args || [], {
      cwd: ROOT,
      env: { ...process.env, ...(step.env || {}) },
      encoding: "utf8",
      timeout: step.timeoutMs || 600000,
      maxBuffer: 16 * 1024 * 1024,
      shell: step.shell,
    });
    if (res.error) {
      output = res.error.code === "ETIMEDOUT"
        ? `timed out after ${step.timeoutMs || 600000}ms`
        : `failed to run ${step.command}: ${res.error.message}`;
    } else {
      ok = res.status === 0;
      output = `${res.stdout || ""}\n${res.stderr || ""}`;
      if (!ok) output += `\nexit status: ${res.status}`;
    }
  }
  const seconds = Number(process.hrtime.bigint() - started) / 1e9;
  return { step, ok, output: trimOutput(output), seconds, commandText };
}

async function main() {
  let opts;
  try {
    opts = parseVerifyArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`verify: ${err.message}\n`);
    console.error(usage());
    process.exitCode = 2;
    return;
  }
  if (opts.help) {
    process.stdout.write(usage());
    return;
  }
  let steps;
  try {
    steps = selectSteps(opts.mode, opts);
  } catch (err) {
    console.error(`verify: ${err.message}`);
    process.exitCode = 2;
    return;
  }
  if (opts.list) {
    console.log(`verify ${opts.mode} steps:`);
    for (const s of steps) {
      console.log(`  ${s.name.padEnd(16)} ${s.commandText || ""}`);
    }
    return;
  }
  if (steps.length === 0) {
    console.log("verify: no steps selected");
    return;
  }

  console.log(`verify (${opts.mode}): ${steps.length} step(s)`);
  const results = [];
  let stoppedEarly = false;
  for (let idx = 0; idx < steps.length; idx++) {
    const step = steps[idx];
    console.log(`\n[${idx + 1}/${steps.length}] ${step.name}: ${step.commandText || ""}`);
    const result = await runStep(step, opts);
    results.push(result);
    console.log(`[${idx + 1}/${steps.length}] ${result.ok ? "PASS" : "FAIL"} ${step.name} (${result.seconds.toFixed(2)}s)`);
    if (!result.ok) {
      if (result.output) {
        console.log("  command output:");
        console.log(indent(result.output));
      }
      if (opts.failFast) {
        stoppedEarly = true;
        break;
      }
    } else if ((opts.verbose || step.showOutput) && result.output) {
      console.log(indent(result.output));
    }
  }

  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok);
  const total = results.reduce((n, r) => n + r.seconds, 0);
  console.log("\n=== verify summary ===");
  for (const r of results) {
    console.log(
      `${r.ok ? "PASS" : "FAIL"}  ${r.step.name.padEnd(16)} ${r.seconds.toFixed(2).padStart(7)}s  ${r.commandText}`
    );
  }
  if (stoppedEarly) {
    const ran = new Set(results.map((r) => r.step.name));
    const notRun = steps.filter((s) => !ran.has(s.name)).map((s) => s.name);
    console.log(`stopped early (--fail-fast); not run: ${notRun.join(", ")}`);
  }
  console.log(`${passed} passed, ${failed.length} failed, ${total.toFixed(2)}s total`);
  if (failed.length) {
    console.log("\nFailed commands:");
    for (const r of failed) {
      console.log(`  ${r.step.name}: ${r.commandText}`);
    }
  }
  if (opts.mode === "full") {
    console.log(
      [
        "",
        "Opt-in checks are not run by verify:",
        "  Phase 4 metrics: MYGO_TSX_PHASE4_METRICS=1 CGO_ENABLED=0 go test . -run 'TestPhase4MetricsOptIn|TestPhase4MixedReloadStability' -count=1 -v -timeout 240s",
        "  Launcher metrics: MYGO_TSX_LAUNCHER_METRICS=1 go test ./examples/launcher -run TestLauncherMetrics -count=1 -v -timeout 180s",
        "  Gallery metrics: MYGO_TSX_GALLERY_METRICS=1 go test ./examples/mygoui-tsx-gallery -run TestGalleryMetrics -count=1 -v -timeout 300s",
        "  Real window: MYGO_TSX_SMOKE_WINDOW=1 go test ./examples/smoke-window -run TestRealWindowSmoke -count=1 -v -timeout 180s",
        "  See docs/testing-and-performance.md and docs/verification.md (PowerShell uses $env:NAME='1').",
      ].join("\n")
    );
  }
  if (failed.length) process.exitCode = 1;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() === path.resolve(fileURLToPath(import.meta.url)).toLowerCase()
) {
  main();
}
