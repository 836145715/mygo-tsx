// Gallery catalog count and documentation cross-checks (read-only).
import fs from "node:fs";
import path from "node:path";
import { transform } from "esbuild";
import { REPO_ROOT } from "./repo-root.mjs";

export function checkCountPattern(text, pattern, description) {
  return pattern.test(text) ? null : `missing/mismatched ${description} (expected ${pattern})`;
}

export async function checkGalleryCatalog(rootDir = REPO_ROOT) {
  const issues = [];
  const catalogPath = path.join(rootDir, "examples", "mygoui-tsx-gallery", "src", "catalog.ts");
  let mod;
  try {
    const src = fs.readFileSync(catalogPath, "utf8");
    const out = await transform(src, { loader: "ts", format: "esm", target: "es2022" });
    const dataUrl = "data:text/javascript;base64," + Buffer.from(out.code, "utf8").toString("base64");
    mod = await import(dataUrl);
  } catch (err) {
    return { issues: [`cannot evaluate catalog.ts: ${err.message}`] };
  }

  const sections = mod.SECTIONS || [];
  const counts = {};
  for (const section of sections) {
    const pages = section.groups.flatMap((g) => g.pages);
    counts[section.id] = {
      groups: section.groups.length,
      total: pages.length,
      implemented: pages.filter((p) => p && p.implemented).length,
    };
  }
  const h = counts.headless;
  const u = counts.uiarc;
  const b = counts.blocks;
  const s = counts.screens;
  if (!h || !u || !b || !s) {
    return { issues: ["catalog.ts is missing one of headless/uiarc/blocks/screens sections"], counts };
  }

  const expectedExports = {
    TOTAL_HEADLESS: h.total,
    TOTAL_UIARC: u.total,
    TOTAL_BLOCKS: b.total,
    TOTAL_SCREENS: s.total,
  };
  for (const [name, want] of Object.entries(expectedExports)) {
    if (mod[name] !== want) {
      issues.push(`catalog.ts ${name} = ${mod[name]}, computed ${want}`);
    }
  }

  // Cross-check the catalog's implemented flags against the actual page modules.
  const controlsDir = path.join(rootDir, "examples", "mygoui-tsx-gallery", "src", "pages", "controls");
  let pageFiles = [];
  try {
    pageFiles = fs
      .readdirSync(controlsDir)
      .filter((f) => f.endsWith(".tsx"))
      .map((f) => f.slice(0, -4));
  } catch (err) {
    issues.push(`cannot read gallery controls pages: ${err.message}`);
  }
  const pageFileSet = new Set(pageFiles);
  const headlessImplemented = sections
    .find((s) => s.id === "headless")
    ?.groups.flatMap((g) => g.pages)
    .filter((p) => p.implemented)
    .map((p) => p.id);
  if (headlessImplemented) {
    const implSet = new Set(headlessImplemented);
    for (const id of implSet) {
      if (!pageFileSet.has(id)) issues.push(`Headless catalog marks "${id}" implemented but pages/controls/${id}.tsx is missing`);
    }
    for (const id of pageFileSet) {
      if (!implSet.has(id)) issues.push(`pages/controls/${id}.tsx exists but Headless catalog does not mark "${id}" implemented`);
    }
  }
  const uiarcImplemented = sections
    .find((s) => s.id === "uiarc")
    ?.groups.flatMap((g) => g.pages)
    .filter((p) => p.implemented)
    .map((p) => p.id);
  const moduleMap = mod.UIARC_MODULE_MAP || {};
  if (uiarcImplemented) {
    const implSet = new Set(uiarcImplemented);
    for (const id of implSet) {
      const moduleId = mod.uiarcModuleId ? mod.uiarcModuleId(id) : moduleMap[id] || id;
      if (!pageFileSet.has(moduleId)) {
        issues.push(`UIArc catalog marks "${id}" implemented but mapped module "${moduleId}" has no pages/controls/${moduleId}.tsx`);
      }
    }
    for (const key of Object.keys(moduleMap)) {
      if (!implSet.has(key)) {
        issues.push(`UIARC_MODULE_MAP maps "${key}" but catalog does not mark that UIArc page implemented`);
      }
    }
  }

  const checkDocs = (rel, patterns) => {
    const abs = path.join(rootDir, rel);
    if (!fs.existsSync(abs)) {
      issues.push(`missing doc ${rel}`);
      return;
    }
    const text = fs.readFileSync(abs, "utf8");
    const all = [
      ...patterns.fractions.map(([n, d, desc]) => [new RegExp(`\\b${n}/${d}\\b`), desc]),
      ...patterns.groups.map(([g, t, desc]) => [new RegExp(`\\b${g}\\s*组\\s*/\\s*${t}\\b|\\b${g}\\s*组/\\s*${t}\\b`), desc]),
    ];
    for (const [re, desc] of all) {
      const msg = checkCountPattern(text, re, desc);
      if (msg) issues.push(`${rel}: ${msg}`);
    }
  };

  // CURRENT and the reference library/gallery READMEs carry the visible counts.
  checkDocs("docs/notes/CURRENT.md", {
    fractions: [
      [h.implemented, h.total, "Headless implemented/total"],
      [u.implemented, u.total, "UIArc implemented/total"],
    ],
    groups: [],
  });
  checkDocs("examples/mygoui-tsx-gallery/README.md", {
    fractions: [
      [h.implemented, h.total, "Headless implemented/total"],
      [u.implemented, u.total, "UIArc implemented/total"],
    ],
    groups: [
      [h.groups, h.total, "Headless groups/total"],
      [u.groups, u.total, "UIArc groups/total"],
      [b.groups, b.total, "Blocks groups/total"],
      [s.groups, s.total, "Screens groups/total"],
    ],
  });
  checkDocs("packages/mygoui-tsx/README.md", {
    fractions: [
      [h.implemented, h.total, "Headless implemented/total"],
      [u.implemented, u.total, "UIArc implemented/total"],
    ],
    groups: [
      [h.groups, h.total, "Headless groups/total"],
      [u.groups, u.total, "UIArc groups/total"],
      [b.groups, b.total, "Blocks groups/total"],
      [s.groups, s.total, "Screens groups/total"],
    ],
  });

  return {
    issues,
    summary: `Headless ${h.implemented}/${h.total} (${h.groups} groups), UIArc ${u.implemented}/${u.total} (${u.groups} groups), Blocks ${b.implemented}/${b.total} (${b.groups} groups), Screens ${s.implemented}/${s.total} (${s.groups} groups)`,
    counts,
  };
}
