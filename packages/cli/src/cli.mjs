// @mygo-tsx/cli entry point and command routing.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { usage } from "./args.mjs";
import { runBuild } from "./build.mjs";
import { runDev } from "./dev.mjs";

const __filename = fileURLToPath(import.meta.url);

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
