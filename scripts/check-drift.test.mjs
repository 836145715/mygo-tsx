// Self-tests for scripts/check-drift.mjs pure helpers.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  scanMarkdownLinks,
  resolveMarkdownTarget,
  findBrokenMarkdownLinks,
  validateVersionSet,
  checkCountPattern,
} from "./check-drift.mjs";
import {
  collectModuleExports,
  compareExportSets,
  checkPackageExportParity,
  PACKAGE_EXPORT_PARITY_CONFIG,
} from "./lib/export-parity.mjs";

test("markdown link scanner ignores code fences, inline code, external links and anchors", () => {
  const md = [
    "# Title",
    "[good](./docs/a.md) and [anchor](#title) and [web](https://example.com/x)",
    "`[inline](./ignored.md)`",
    "",
    "```md",
    "[fenced](./also-ignored.md)",
    "```",
    "[image](./docs/a.md) ![pic](./docs/a.md)",
    '[ref]: ./docs/a.md "title"',
  ].join("\n");
  const targets = scanMarkdownLinks(md).map((l) => l.target);
  // Anchors/external links are scanned here but filtered by resolveMarkdownTarget.
  assert.deepEqual(targets, [
    "./docs/a.md",
    "#title",
    "https://example.com/x",
    "./docs/a.md",
    "./docs/a.md",
    "./docs/a.md",
  ]);
});

test("markdown link checker reports missing targets, case mismatches and ignores valid/external links", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mygo-tsx-drift-links-"));
  try {
    fs.mkdirSync(path.join(root, "docs"), { recursive: true });
    fs.writeFileSync(path.join(root, "README.md"), "# Root\n\n[ok](./docs/a.md)\n[web](https://example.com)\n", "utf8");
    fs.writeFileSync(
      path.join(root, "docs", "a.md"),
      [
        "[missing](./nope.md)",
        "[case](./A.md)",
        "[valid](./a.md#section)",
        "`[inline](./nope-inline.md)`",
        "[ref]: ./nope-ref.md",
      ].join("\n"),
      "utf8"
    );
    const broken = findBrokenMarkdownLinks(root, ["README.md", "docs/a.md"]);
    assert.equal(broken.length, 3);
    assert.deepEqual(
      broken.map((b) => `${b.file}:${b.line}:${b.target}`),
      ["docs/a.md:1:./nope.md", "docs/a.md:2:./A.md", "docs/a.md:5:./nope-ref.md"]
    );
    assert.ok(broken[1].reason === "case mismatch (found \"a.md\", expected \"A.md\")" || broken[1].reason === "missing");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("markdown target resolver strips anchors/queries and ignores non-relative schemes", () => {
  assert.equal(resolveMarkdownTarget("/repo", "docs/x.md", "#anchor"), null);
  assert.equal(resolveMarkdownTarget("/repo", "docs/x.md", "https://example.com"), null);
  assert.equal(resolveMarkdownTarget("/repo", "docs/x.md", "mailto:a@b.c"), null);
  const res = resolveMarkdownTarget("/repo", "docs/x.md", "../README.md?x=1#top");
  assert.ok(res);
  assert.equal(res.target, "../README.md");
  assert.equal(path.basename(res.abs), "README.md");
});

test("version validation requires all engine and protocol sources to agree", () => {
  assert.deepEqual(
    validateVersionSet(
      [
        { source: "a", value: "0.4.0" },
        { source: "b", value: "0.4.0" },
      ],
      [
        { source: "p", value: 1 },
        { source: "q", value: 1 },
      ]
    ),
    []
  );
  const issues = validateVersionSet(
    [
      { source: "a", value: "0.4.0" },
      { source: "b", value: "0.5.0" },
    ],
    [
      { source: "p", value: 1 },
      { source: "q", value: 2 },
    ]
  );
  assert.equal(issues.length, 2);
  assert.match(issues[0], /b = 0\.5\.0/);
  assert.match(issues[1], /q = 2/);
});

test("count pattern helper reports mismatches", () => {
  assert.equal(checkCountPattern("39/86 Headless", /\b39\/86\b/, "Headless"), null);
  assert.match(checkCountPattern("40/86 Headless", /\b39\/86\b/, "Headless"), /missing\/mismatched/);
});

function makeParityFixture(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mygo-tsx-drift-exports-"));
  for (const [rel, text] of Object.entries(files)) {
    const abs = path.join(root, ...rel.split("/"));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, text, "utf8");
  }
  return root;
}

test("export scanner follows export *, named/type re-exports and declaration kinds", () => {
  const root = makeParityFixture({
    "src/a.ts": [
      "// export ignoredInComment = 1",
      'const note = "export ignoredInString";',
      "export interface A { value: number }",
      "export function a(): void {}",
      "export const shared = 1;",
    ].join("\n"),
    "src/b.ts": 'export type Choices = "a" | "b";\nexport function b(): number { return 1; }',
    "src/index.ts": [
      'export * from "./a";',
      "export {",
      "  b as bee,",
      "  type Choices as Choice,",
      '} from "./b";',
      "export type Local<T> = T[];",
      "export const local = 1;",
    ].join("\n"),
  });
  try {
    const { exports, errors } = collectModuleExports(root, "src/index.ts");
    assert.deepEqual(errors, []);
    assert.deepEqual([...exports.keys()].sort(), ["A", "Choice", "Local", "a", "bee", "local", "shared"]);
    assert.equal(exports.get("A"), "type");
    assert.equal(exports.get("Choice"), "type");
    assert.equal(exports.get("Local"), "type");
    assert.equal(exports.get("a"), "value");
    assert.equal(exports.get("bee"), "value");
    assert.equal(exports.get("local"), "value");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("export parity reports missing, extra and kind-mismatched exports with allowlist for type-only helpers", () => {
  const source = new Map([
    ["a", "value"],
    ["T", "type"],
    ["same", "value"],
    ["missing", "value"],
  ]);
  const decl = new Map([
    ["a", "value"],
    ["T", "type"],
    ["same", "type"],
    ["stray", "value"],
    ["ExtraType", "type"],
  ]);
  const base = compareExportSets(source, decl, {
    allowedDeclarationOnly: ["ExtraType", "stray"],
    declarationName: "pkg/index.d.ts",
  });
  const text = base.issues.join("\n");
  assert.equal(base.issues.length, 3);
  assert.match(text, /missing in pkg\/index\.d\.ts: missing \(value\)/);
  assert.match(text, /export kind mismatch for same: source=value, declaration=type/);
  assert.match(text, /extra in pkg\/index\.d\.ts \(not exported by source\): stray \(value\)/);
  // Type-only declaration extras are allowed by the explicit allowlist, and
  // value extras can never be suppressed by it.
  assert.doesNotMatch(text, /ExtraType/);
});

test("package export parity passes a clean package and fails with clear diagnostics when declarations drift", () => {
  const cleanFiles = {
    "src/a.ts": "export interface A { x: number }\nexport function a(): void {}",
    "src/b.ts": "export function b(): number { return 1; }",
    "src/index.ts": 'export * from "./a";\nexport { b as bee } from "./b";\nexport const local = 1;',
    "index.d.ts": [
      "export interface A { x: number }",
      "export function a(): void;",
      "export function bee(): number;",
      "export const local: number;",
    ].join("\n"),
  };
  const cleanRoot = makeParityFixture(cleanFiles);
  const driftRoot = makeParityFixture({
    ...cleanFiles,
    "index.d.ts": [
      "export interface A { x: number }",
      "export function a(): void;",
      "export const local: number;",
      "export function stray(): void;",
    ].join("\n"),
  });
  try {
    const config = [{ name: "demo", source: "src/index.ts", declaration: "index.d.ts" }];
    const clean = checkPackageExportParity(cleanRoot, config);
    assert.deepEqual(clean.issues, []);
    const drift = checkPackageExportParity(driftRoot, config);
    assert.ok(drift.issues.some((i) => i.includes("demo: missing in index.d.ts: bee")));
    assert.ok(drift.issues.some((i) => i.includes("demo: extra in index.d.ts (not exported by source): stray")));
  } finally {
    fs.rmSync(cleanRoot, { recursive: true, force: true });
    fs.rmSync(driftRoot, { recursive: true, force: true });
  }
});

test("repository package export parity is clean for core, jsx-runtime, bridge and mygoui-tsx", () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const { issues } = checkPackageExportParity(repoRoot, PACKAGE_EXPORT_PARITY_CONFIG);
  assert.deepEqual(issues, []);
});
