// Cross-platform step runner and summary output for scripts/verify.mjs.
import { spawnSync } from "node:child_process";
import { ROOT } from "./verify-steps.mjs";

const NPM = process.platform === "win32" ? "npm.cmd" : "npm";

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

export async function runStep(step, opts) {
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
      output =
        res.error.code === "ETIMEDOUT"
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

// Runs the selected steps, prints progress and the summary, and returns the
// process exit code (0 when every step passed).
export async function runVerify({ mode, steps, opts, log = console.log }) {
  log(`verify (${mode}): ${steps.length} step(s)`);
  const results = [];
  let stoppedEarly = false;
  for (let idx = 0; idx < steps.length; idx++) {
    const step = steps[idx];
    log(`\n[${idx + 1}/${steps.length}] ${step.name}: ${step.commandText || ""}`);
    const result = await runStep(step, opts);
    results.push(result);
    log(`[${idx + 1}/${steps.length}] ${result.ok ? "PASS" : "FAIL"} ${step.name} (${result.seconds.toFixed(2)}s)`);
    if (!result.ok) {
      if (result.output) {
        log("  command output:");
        log(indent(result.output));
      }
      if (opts.failFast) {
        stoppedEarly = true;
        break;
      }
    } else if ((opts.verbose || step.showOutput) && result.output) {
      log(indent(result.output));
    }
  }

  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok);
  const total = results.reduce((n, r) => n + r.seconds, 0);
  log("\n=== verify summary ===");
  for (const r of results) {
    log(
      `${r.ok ? "PASS" : "FAIL"}  ${r.step.name.padEnd(16)} ${r.seconds.toFixed(2).padStart(7)}s  ${r.commandText}`
    );
  }
  if (stoppedEarly) {
    const ran = new Set(results.map((r) => r.step.name));
    const notRun = steps.filter((s) => !ran.has(s.name)).map((s) => s.name);
    log(`stopped early (--fail-fast); not run: ${notRun.join(", ")}`);
  }
  log(`${passed} passed, ${failed.length} failed, ${total.toFixed(2)}s total`);
  if (failed.length) {
    log("\nFailed commands:");
    for (const r of failed) {
      log(`  ${r.step.name}: ${r.commandText}`);
    }
  }
  if (mode === "full") {
    log(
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
  return failed.length ? 1 : 0;
}
