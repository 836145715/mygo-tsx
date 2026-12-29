// Small shared helpers for `mygo-tsx dev` (manifest writes and callback shell
// commands) used by both the default Reload flow and the opt-in HMR flow.
import fs from "node:fs";
import path from "node:path";
import { exec } from "node:child_process";

export function writeManifest(manifestPath, data) {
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

export function runShellCommand(command, env, failurePrefix) {
  if (!command) return;
  const child = exec(command, { env, windowsHide: true }, (err, stdout, stderr) => {
    if (err) {
      process.stderr.write(`mygo-tsx: ${failurePrefix}: ${err.message}\n`);
      return;
    }
    if (stdout) process.stdout.write(stdout);
    if (stderr) process.stderr.write(stderr);
  });
  child.on("error", () => {});
}
