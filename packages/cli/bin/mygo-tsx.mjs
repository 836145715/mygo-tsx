#!/usr/bin/env node
import { main } from "../src/cli.mjs";

main(process.argv.slice(2))
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error(`mygo-tsx: ${err && err.stack ? err.stack : err}`);
    process.exit(1);
  });
