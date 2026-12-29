// Step definitions for scripts/verify.mjs (fast and full modes).
import path from "node:path";
import { spawnSync } from "node:child_process";
import { REPO_ROOT } from "./repo-root.mjs";

export const ROOT = REPO_ROOT;
const NODE = process.execPath;
const TSC = path.join(ROOT, "node_modules", "typescript", "bin", "tsc");
const CHECK_DRIFT = path.join(ROOT, "scripts", "check-drift.mjs");
const DRIFT_TEST = path.join(ROOT, "scripts", "check-drift.test.mjs");
const GO = process.platform === "win32" ? "go.exe" : "go";
const GOFMT = process.platform === "win32" ? "gofmt.exe" : "gofmt";

const CGO_OFF = { CGO_ENABLED: "0" };
const CGO_ON = { CGO_ENABLED: "1" };

export function gofmtCheck() {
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
    description: "Go core packages (root + protocol/runtime/sourcemap/reconciler/registry/bindinggen/cmd/compiler/quickstart)",
    command: GO,
    args: [
      "test",
      ".",
      "./protocol",
      "./runtime",
      "./sourcemap",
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
      "go test . ./protocol ./runtime ./sourcemap ./reconciler ./registry ./bindinggen ./cmd/mygotsx-bindings ./compiler ./quickstart -count=1 -timeout 240s",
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

export const MODES = { fast: FAST_STEPS, full: FULL_STEPS };

export function usage() {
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
