// Typed Go service bindings declaration check (read-only).
import { spawnSync } from "node:child_process";
import { REPO_ROOT } from "./repo-root.mjs";

const GO = process.platform === "win32" ? "go.exe" : "go";

function trimOutput(text) {
  const s = String(text || "").trim();
  if (!s) return "";
  return s.length > 12000 ? `${s.slice(0, 6000)}\n... (truncated) ...\n${s.slice(-6000)}` : s;
}

export function checkTypedBindings(rootDir = REPO_ROOT) {
  const args = [
    "run",
    "./cmd/mygotsx-bindings",
    "--pkg",
    "./examples/typed-bindings/bindings",
    "--out",
    "examples/typed-bindings/src/host-bindings.d.ts",
    "--check",
  ];
  const res = spawnSync(GO, args, {
    cwd: rootDir,
    env: { ...process.env, CGO_ENABLED: "0" },
    encoding: "utf8",
    timeout: 180000,
  });
  if (res.error) {
    return { issues: [`failed to run go: ${res.error.message}`] };
  }
  if (res.status !== 0) {
    const detail = trimOutput(`${res.stdout || ""}\n${res.stderr || ""}`) || "(no output)";
    return { issues: [`generated declaration is out of date (run npm run generate:typed-bindings)\n${detail}`] };
  }
  return { issues: [], summary: "host-bindings.d.ts up to date" };
}
