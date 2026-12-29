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
import { fileURLToPath } from "node:url";
import { parseVerifyArgs, selectSteps } from "./lib/verify-args.mjs";
import { usage } from "./lib/verify-steps.mjs";
import { runVerify } from "./lib/verify-runner.mjs";

export { parseVerifyArgs } from "./lib/verify-args.mjs";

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

  const code = await runVerify({ mode: opts.mode, steps, opts, log: console.log });
  if (code) process.exitCode = code;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() === path.resolve(fileURLToPath(import.meta.url)).toLowerCase()
) {
  main();
}
