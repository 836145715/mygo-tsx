// Argument parsing and step selection for scripts/verify.mjs.
import { MODES } from "./verify-steps.mjs";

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

export function selectSteps(mode, opts) {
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
