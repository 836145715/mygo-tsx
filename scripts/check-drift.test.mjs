// Self-tests for scripts/check-drift.mjs pure helpers.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  scanMarkdownLinks,
  resolveMarkdownTarget,
  findBrokenMarkdownLinks,
  validateVersionSet,
  checkCountPattern,
} from "./check-drift.mjs";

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
        { source: "a", value: "0.3.0" },
        { source: "b", value: "0.3.0" },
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
      { source: "a", value: "0.3.0" },
      { source: "b", value: "0.4.0" },
    ],
    [
      { source: "p", value: 1 },
      { source: "q", value: 2 },
    ]
  );
  assert.equal(issues.length, 2);
  assert.match(issues[0], /b = 0\.4\.0/);
  assert.match(issues[1], /q = 2/);
});

test("count pattern helper reports mismatches", () => {
  assert.equal(checkCountPattern("39/86 Headless", /\b39\/86\b/, "Headless"), null);
  assert.match(checkCountPattern("40/86 Headless", /\b39\/86\b/, "Headless"), /missing\/mismatched/);
});
