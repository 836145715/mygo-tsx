// Version consistency checks across package manifests, protocol constants, CLI
// constants and generated metadata (read-only).
import fs from "node:fs";
import path from "node:path";
import { REPO_ROOT } from "./repo-root.mjs";

const SEMVER_RE = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;

function readText(root, rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function readJSON(root, rel) {
  return JSON.parse(readText(root, rel));
}

function firstMatch(text, re, label) {
  const m = text.match(re);
  if (!m) return { error: `cannot parse ${label}` };
  return { value: m[1] };
}

export function validateVersionSet(engineEntries, protocolEntries) {
  const issues = [];
  const checkGroup = (label, entries) => {
    if (!entries || entries.length === 0) {
      issues.push(`${label}: no sources found`);
      return;
    }
    const reference = entries[0];
    if (!reference.value) {
      issues.push(`${reference.source}: missing value`);
    }
    for (const entry of entries) {
      if (!entry.value && entry.value !== 0) {
        issues.push(`${entry.source}: missing value`);
        continue;
      }
      if (entry.value !== reference.value) {
        issues.push(`${entry.source} = ${entry.value} != ${reference.source} = ${reference.value}`);
      }
    }
  };
  checkGroup("engine version", engineEntries);
  checkGroup("protocol version", protocolEntries);
  return issues;
}

export function collectVersionInfo(rootDir = REPO_ROOT) {
  const engine = [];
  const protocol = [];
  const notes = [];

  const add = (arr, source, value) => {
    if (value === undefined || value === null) {
      arr.push({ source, value: "" });
      return;
    }
    arr.push({ source, value });
  };

  try {
    const rootPkg = readJSON(rootDir, "package.json");
    add(engine, "package.json version", rootPkg.version);
  } catch (err) {
    engine.push({ source: "package.json version", value: "" });
    notes.push(`package.json: ${err.message}`);
  }

  for (const [rel, label] of [
    ["packages/core/package.json", "packages/core/package.json version"],
    ["packages/cli/package.json", "packages/cli/package.json version"],
  ]) {
    try {
      add(engine, label, readJSON(rootDir, rel).version);
    } catch (err) {
      engine.push({ source: label, value: "" });
      notes.push(`${rel}: ${err.message}`);
    }
  }

  try {
    const protocolGo = readText(rootDir, "protocol/protocol.go");
    const ev = firstMatch(protocolGo, /const\s+EngineVersion\s*=\s*"([^"]+)"/, "protocol.EngineVersion");
    const pv = firstMatch(protocolGo, /const\s+ProtocolVersion\s*=\s*(\d+)/, "protocol.ProtocolVersion");
    add(engine, "protocol/protocol.go EngineVersion", ev.value ?? "");
    if (ev.error) notes.push(ev.error);
    add(protocol, "protocol/protocol.go ProtocolVersion", pv.value ? Number(pv.value) : "");
    if (pv.error) notes.push(pv.error);
  } catch (err) {
    engine.push({ source: "protocol/protocol.go EngineVersion", value: "" });
    protocol.push({ source: "protocol/protocol.go ProtocolVersion", value: "" });
    notes.push(`protocol/protocol.go: ${err.message}`);
  }

  try {
    const cliConstants = readText(rootDir, "packages/cli/src/constants.mjs");
    const pv = firstMatch(cliConstants, /const\s+PROTOCOL_VERSION\s*=\s*(\d+)/, "CLI PROTOCOL_VERSION");
    const mv = firstMatch(cliConstants, /const\s+MIN_ENGINE_VERSION\s*=\s*"([^"]+)"/, "CLI MIN_ENGINE_VERSION");
    add(engine, "packages/cli/src/constants.mjs MIN_ENGINE_VERSION", mv.value ?? "");
    add(protocol, "packages/cli/src/constants.mjs PROTOCOL_VERSION", pv.value ? Number(pv.value) : "");
    for (const e of [pv, mv]) if (e.error) notes.push(e.error);
  } catch (err) {
    engine.push({ source: "packages/cli/src/constants.mjs", value: "" });
    notes.push(`packages/cli/src/constants.mjs: ${err.message}`);
  }

  try {
    const cli = readText(rootDir, "packages/cli/src/cli.mjs");
    const vv = firstMatch(
      cli,
      /cmd\s*===\s*"--version"[\s\S]{0,240}?process\.stdout\.write\("([^"]+)\\n"\)/,
      "CLI --version output"
    );
    add(engine, "packages/cli/src/cli.mjs --version", vv.value ?? "");
    if (vv.error) notes.push(vv.error);
  } catch (err) {
    engine.push({ source: "packages/cli/src/cli.mjs --version", value: "" });
    notes.push(`packages/cli/src/cli.mjs: ${err.message}`);
  }

  try {
    const metaSource = readText(rootDir, "packages/core/src/meta.ts");
    const meta = metaSource.match(/export const __mygo_tsx_meta__\s*=\s*\{([\s\S]*?)\};/);
    if (!meta) {
      notes.push("cannot parse packages/core/src/meta.ts __mygo_tsx_meta__");
      engine.push({ source: "packages/core/src/meta.ts minEngineVersion", value: "" });
      protocol.push({ source: "packages/core/src/meta.ts protocolVersion", value: "" });
    } else {
      const body = meta[1];
      const pv = body.match(/protocolVersion\s*:\s*(\d+)/);
      const mv = body.match(/minEngineVersion\s*:\s*"([^"]+)"/);
      add(engine, "packages/core/src/meta.ts __mygo_tsx_meta__.minEngineVersion", mv ? mv[1] : "");
      add(protocol, "packages/core/src/meta.ts __mygo_tsx_meta__.protocolVersion", pv ? Number(pv[1]) : "");
      if (!pv) notes.push("cannot parse __mygo_tsx_meta__.protocolVersion");
      if (!mv) notes.push("cannot parse __mygo_tsx_meta__.minEngineVersion");
    }
  } catch (err) {
    engine.push({ source: "packages/core/src/meta.ts", value: "" });
    notes.push(`packages/core/src/meta.ts: ${err.message}`);
  }

  try {
    const lock = readJSON(rootDir, "package-lock.json");
    add(engine, "package-lock.json version", lock.version);
    add(engine, 'package-lock.json packages[""].version', lock.packages?.[""]?.version);
  } catch (err) {
    engine.push({ source: "package-lock.json", value: "" });
    notes.push(`package-lock.json: ${err.message}`);
  }

  const independent = [];
  try {
    const refPkg = readJSON(rootDir, "packages/mygoui-tsx/package.json");
    independent.push({ source: "packages/mygoui-tsx/package.json version", value: refPkg.version });
    if (!SEMVER_RE.test(String(refPkg.version || ""))) {
      notes.push(`packages/mygoui-tsx/package.json version ${JSON.stringify(refPkg.version)} is not semver`);
    }
  } catch (err) {
    independent.push({ source: "packages/mygoui-tsx/package.json version", value: "" });
    notes.push(`packages/mygoui-tsx/package.json: ${err.message}`);
  }

  return { engine, protocol, independent, notes };
}
