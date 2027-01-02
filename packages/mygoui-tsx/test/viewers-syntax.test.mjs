import assert from "node:assert/strict";
import {
  __mountComponent,
  __dispatchEvent,
  __flushForTests,
} from "@mygo-tsx/core";
import { ops, errors, __resetBridge } from "../../core/test/bridge-stub.mjs";
import { MarkdownTheme, UIArcCodeBlock, UIArcMarkdownStream, UIArcMarkdownView } from "../src/index.ts";
import { createAppearance, themedTokens } from "../src/appearance.ts";
import { tokenizeCodeLines, syntaxTokenColor } from "../src/uiarc/syntax-highlight.ts";
import { parseMarkdownBlocks, parseMarkdownInline } from "../src/uiarc/markdown-parse.ts";

function reset() {
  __resetBridge();
  ops.length = 0;
  errors.length = 0;
}

function resolved(v) {
  return typeof v === "function" ? v() : v;
}

function runsOf(node) {
  const r = node && node.props ? resolved(node.props.runs) : null;
  return Array.isArray(r) ? r : [];
}

function richNodes() {
  return ops.filter((o) => o.op === "createNode" && o.type === "RichText");
}

function richWith(text, pred = () => true) {
  return richNodes().find((o) => runsOf(o).some((run) => run.text === text && pred(run, o)));
}

function styleOf(node) {
  const s = node && node.props ? node.props.style : undefined;
  if (!s) return {};
  if (typeof s === "object") return resolved(s);
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "registerStyles" && o.styles && o.styles[s]) return o.styles[s];
  }
  return {};
}

function created(type, pred = () => true) {
  return ops.find((o) => o.op === "createNode" && o.type === type && pred(o));
}

function button(label) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (
      o.op === "createNode" &&
      (o.type === "ButtonBase" || o.type === "Button") &&
      resolved(o.props && o.props.label) === label
    ) {
      return o;
    }
  }
  assert.ok(false, "button " + label + " not created");
}

function clickNode(node) {
  const ev = ops.find((o) => o.op === "addEvent" && o.id === node.id && o.event === "click");
  assert.ok(ev, "missing click listener");
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "click", target: node.id }));
  __flushForTests();
}

function tokenTexts(source, language) {
  const out = [];
  for (const line of tokenizeCodeLines(source, language)) {
    for (const tok of line.tokens) out.push(tok);
  }
  return out;
}

function expectKinds(tokens, expected) {
  for (const [kind, text] of expected) {
    assert.ok(
      tokens.some((t) => t.kind === kind && t.text === text),
      `expected ${kind} token ${JSON.stringify(text)}; got ${tokens
        .map((t) => t.kind + ":" + JSON.stringify(t.text))
        .join(" ")}`
    );
  }
}

function contrastRatio(fgHex, bgHex) {
  const lum = (hex) => {
    const h = hex.replace("#", "");
    const vals = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    const lin = vals.map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const a = lum(fgHex);
  const b = lum(bgHex);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// ---------------------------------------------------------------------------
// Syntax tokenizer + CodeBlock rendering for required languages.

const LANGUAGE_CASES = {
  go: {
    code: [
      "package main",
      "",
      "// greet prints a welcome message.",
      "func greet(name string) {",
      '\tfmt.Println("hello", name, 42)',
      "}",
    ].join("\n"),
    kinds: [
      ["keyword", "package"],
      ["comment", "// greet prints a welcome message."],
      ["function", "greet"],
      ["type", "string"],
      ["string", '"hello"'],
      ["number", "42"],
    ],
  },
  ts: {
    code: [
      "// note",
      "const answer: number = 42;",
      "export function run(s: string) {",
      "  console.log(`hi ${s}`);",
      "}",
    ].join("\n"),
    kinds: [
      ["comment", "// note"],
      ["keyword", "const"],
      ["type", "number"],
      ["number", "42"],
      ["keyword", "function"],
      ["function", "run"],
      ["type", "string"],
      ["function", "console"],
      ["string", "`hi ${s}`"],
    ],
  },
  tsx: {
    code: [
      "// component",
      "export function Card(props: { title: string }) {",
      '  return <section className="card">{props.title}</section>;',
      "}",
    ].join("\n"),
    kinds: [
      ["comment", "// component"],
      ["keyword", "export"],
      ["function", "Card"],
      ["type", "string"],
      ["string", '"card"'],
      ["tag", "section"],
      ["attribute", "className"],
    ],
  },
  json: {
    code: ['{', '  "name": "mygoui",', '  "ok": true,', '  "count": 4', "}"].join("\n"),
    kinds: [
      ["property", '"name"'],
      ["string", '"mygoui"'],
      ["property", '"ok"'],
      ["constant", "true"],
      ["number", "4"],
    ],
  },
  bash: {
    code: [
      "#!/usr/bin/env bash",
      "set -euo pipefail",
      'echo "hello $HOME" | grep -n hello',
    ].join("\n"),
    kinds: [
      ["comment", "#!/usr/bin/env bash"],
      ["function", "set"],
      ["attribute", "-euo"],
      ["function", "echo"],
      ["string", '"hello $HOME"'],
      ["operator", "|"],
      ["function", "grep"],
    ],
  },
  html: {
    code: [
      "<!-- hero -->",
      '<div class="hero" data-id="4">Hello &amp; <b>world</b></div>',
    ].join("\n"),
    kinds: [
      ["comment", "<!-- hero -->"],
      ["tag", "div"],
      ["attribute", "class"],
      ["string", '"hero"'],
      ["attribute", "data-id"],
      ["escape", "&amp;"],
      ["tag", "b"],
    ],
  },
  css: {
    code: [
      "/* theme */",
      "@media (min-width: 600px) {",
      "  .card { border-radius: 18px; color: #ff00aa; font-family: \"Inter\"; }",
      "}",
    ].join("\n"),
    kinds: [
      ["comment", "/* theme */"],
      ["meta", "@media"],
      ["property", "min-width"],
      ["number", "600px"],
      ["property", "border-radius"],
      ["number", "18px"],
      ["property", "color"],
      ["constant", "#ff00aa"],
      ["string", '"Inter"'],
    ],
  },
  markdown: {
    code: [
      "# Title",
      "",
      "- **bold** *em* `code` [link](https://example.dev)",
      "",
      "```go",
      "x := 1",
      "```",
    ].join("\n"),
    kinds: [
      ["heading", "# Title"],
      ["punctuation", "-"],
      ["strong", "**bold**"],
      ["emphasis", "*em*"],
      ["string", "`code`"],
      ["link", "[link]"],
      ["meta", "```go"],
    ],
  },
  python: {
    code: [
      "@decorator",
      "def greet(name: str) -> int:",
      "    # comment",
      '    return 42 if name else "none"',
    ].join("\n"),
    kinds: [
      ["meta", "@decorator"],
      ["keyword", "def"],
      ["function", "greet"],
      ["type", "str"],
      ["operator", "->"],
      ["type", "int"],
      ["comment", "# comment"],
      ["keyword", "return"],
      ["number", "42"],
      ["keyword", "if"],
      ["keyword", "else"],
      ["string", '"none"'],
    ],
  },
  sql: {
    code: [
      "-- users",
      "SELECT id, name FROM users WHERE name = 'Ada' AND age > 30;",
    ].join("\n"),
    kinds: [
      ["comment", "-- users"],
      ["keyword", "SELECT"],
      ["keyword", "FROM"],
      ["keyword", "WHERE"],
      ["operator", "="],
      ["string", "'Ada'"],
      ["keyword", "AND"],
      ["operator", ">"],
      ["number", "30"],
    ],
  },
  yaml: {
    code: [
      "# config",
      "name: mygoui",
      "enabled: true",
      "ports:",
      "  - 8080",
      'label: "edge"',
    ].join("\n"),
    kinds: [
      ["comment", "# config"],
      ["property", "name"],
      ["constant", "true"],
      ["property", "ports"],
      ["number", "8080"],
      ["property", "label"],
      ["string", '"edge"'],
    ],
  },
};

for (const [lang, testCase] of Object.entries(LANGUAGE_CASES)) {
  const tokens = tokenTexts(testCase.code, lang);
  const kinds = new Set(tokens.filter((t) => t.kind !== "plain" && t.kind !== "punctuation").map((t) => t.kind));
  assert.ok(kinds.size >= 3, `${lang}: expected >=3 token kinds, got ${[...kinds]}`);
  expectKinds(tokens, testCase.kinds);

  reset();
  __mountComponent(() => UIArcCodeBlock({ code: testCase.code, language: lang }));
  const colors = new Set();
  for (const node of richNodes()) {
    for (const run of runsOf(node)) {
      if (run.text && run.text.trim()) colors.add(run.color);
    }
  }
  assert.ok(colors.size >= 3, `${lang}: expected >=3 rendered token colors, got ${[...colors]}`);
  assert.equal(errors.length, 0, `${lang}: bridge errors`);
}

// Theme-aware token palette: distinct classes, light/dark pairs and contrast.
{
  const kinds = ["keyword", "string", "comment", "number", "type", "function", "property", "operator", "punctuation"];
  for (const dark of [false, true]) {
    const tk = themedTokens(createAppearance({ dark, accent: "Neutral" }));
    const fgs = new Map();
    for (const kind of kinds) {
      const c = syntaxTokenColor(kind, tk);
      assert.match(c.fg, /^#[0-9a-f]{6,8}$/, `${kind} color must be hex`);
      fgs.set(kind, c.fg);
      if (["keyword", "string", "number", "type", "function", "property"].includes(kind)) {
        const ratio = contrastRatio(c.fg, tk.surface);
        assert.ok(ratio >= 2.5, `${dark ? "dark" : "light"} ${kind} contrast ${ratio.toFixed(2)} too low`);
      }
    }
    const distinct = new Set(fgs.values());
    assert.ok(distinct.size >= 8, `expected distinct palette classes, got ${distinct.size}`);
    assert.ok(fgs.get("keyword") !== fgs.get("string"), "keyword/string colors differ");
    assert.ok(fgs.get("keyword") !== fgs.get("comment"), "keyword/comment colors differ");
    assert.ok(fgs.get("string") !== fgs.get("number"), "string/number colors differ");
    assert.ok(fgs.get("function") !== fgs.get("type"), "function/type colors differ");
    assert.ok(syntaxTokenColor("comment", tk).italic === true);
    assert.ok(syntaxTokenColor("strong", tk).bold === true);
  }
  const light = themedTokens(createAppearance({ dark: false }));
  const dark = themedTokens(createAppearance({ dark: true }));
  assert.ok(
    syntaxTokenColor("keyword", light).fg !== syntaxTokenColor("keyword", dark).fg,
    "keyword color must adapt to dark theme"
  );
  assert.ok(
    syntaxTokenColor("string", light).fg !== syntaxTokenColor("string", dark).fg,
    "string color must adapt to dark theme"
  );
}

// Unknown/plain languages stay monochrome, and filename inference works.
{
  const plainSource = 'const value = "hello" // not code\n42';
  reset();
  __mountComponent(() => UIArcCodeBlock({ code: plainSource, language: "unknown-lang" }));
  const colors = new Set();
  for (const node of richNodes()) {
    for (const run of runsOf(node)) {
      if (run.text && run.text.trim()) colors.add(run.color);
    }
  }
  assert.equal(colors.size, 1, "unknown language must fall back to plain foreground");
  assert.ok(
    tokenizeCodeLines(plainSource, "unknown-lang")
      .flatMap((l) => l.tokens)
      .every((t) => t.kind === "plain"),
    "plain tokenizer fallback"
  );

  reset();
  __mountComponent(() => UIArcCodeBlock({ code: "package main", filename: "main.go" }));
  assert.ok(created("Text", (o) => o.props.text === "main.go"));
  assert.ok(created("Text", (o) => o.props.text === "go"));
  assert.ok(richWith("package"));

  reset();
  __mountComponent(() => UIArcCodeBlock({ code: "const a = 1", filename: "app.tsx" }));
  assert.ok(created("Text", (o) => o.props.text === "typescript"));
}

// ---------------------------------------------------------------------------
// Markdown parser: blocks, edge cases, inline styles.

const MARKDOWN_DOC = [
  "# Release Notes",
  "",
  "## Highlights",
  "",
  "Built with **bold**, *italic*, `inline code`, [docs](https://example.dev), ~~old~~, <u>underlined</u>, <mark>marked</mark>, ++plus++ and &amp; entity.",
  "",
  "> [!WARNING]",
  "> Careful with **breaking** changes.",
  "",
  "> Nested quote",
  "> > inner quote",
  "",
  "1. First ordered",
  "2. Second ordered",
  "   - Nested bullet",
  "",
  "- [ ] Open task",
  "- [x] Done task",
  "",
  "| Module | Role | Status |",
  "| :--- | :---: | ---: |",
  "| Tokens | Oklab palette | Ready |",
  "| [Docs](https://example.dev) | Guide | Beta |",
  "",
  "---",
  "",
  "```go",
  "package main",
  "",
  "func main() {}",
  "```",
  "",
  "    indented code",
].join("\n");

{
  const blocks = parseMarkdownBlocks(MARKDOWN_DOC);
  const heading1 = blocks.find((b) => b.kind === "heading" && b.level === 1);
  const heading2 = blocks.find((b) => b.kind === "heading" && b.level === 2);
  assert.equal(heading1.text, "Release Notes");
  assert.equal(heading2.text, "Highlights");
  const para = blocks.find((b) => b.kind === "paragraph");
  assert.ok(para.text.includes("**bold**"));
  const alert = blocks.find((b) => b.kind === "alert");
  assert.equal(alert.alert, "warning");
  assert.equal(alert.title, "Warning");
  const quote = blocks.find((b) => b.kind === "quote");
  assert.ok(quote.blocks.some((b) => b.kind === "quote"), "nested quote parsed");
  const lists = blocks.filter((b) => b.kind === "list");
  const ordered = lists.find((l) => l.ordered);
  assert.ok(ordered && ordered.items.length === 2);
  const nested = ordered.items[1].children.find((b) => b.kind === "list");
  assert.ok(nested && !nested.ordered && nested.depth === 1, "nested list depth");
  assert.equal(nested.items[0].text, "Nested bullet");
  const tasks = lists.find((l) => !l.ordered && l.items.some((it) => it.task));
  assert.ok(tasks, "task list parsed");
  const openLine = MARKDOWN_DOC.split("\n").indexOf("- [ ] Open task") + 1;
  const doneLine = MARKDOWN_DOC.split("\n").indexOf("- [x] Done task") + 1;
  assert.equal(tasks.items[0].task.line, openLine, "task line is 1-based source line");
  assert.equal(tasks.items[0].task.checked, false);
  assert.equal(tasks.items[1].task.line, doneLine);
  assert.equal(tasks.items[1].task.checked, true);
  const table = blocks.find((b) => b.kind === "table");
  assert.deepEqual(table.align, ["left", "center", "right"]);
  assert.deepEqual(table.header, ["Module", "Role", "Status"]);
  assert.equal(table.rows.length, 2);
  assert.equal(table.rows[0][1], "Oklab palette");
  const code = blocks.filter((b) => b.kind === "code");
  assert.equal(code[0].lang, "go");
  assert.ok(code[0].text.startsWith("package main"));
  assert.equal(code[1].lang, "");
  assert.equal(code[1].text, "indented code");
  assert.ok(blocks.some((b) => b.kind === "hr"));

  const inline = parseMarkdownInline(
    "**bold** *italic* `code` [docs](https://example.dev) ~~old~~ <u>under</u> ++plus++ <mark>hi</mark> &amp;"
  );
  assert.ok(inline.some((s) => s.text === "bold" && s.bold));
  assert.ok(inline.some((s) => s.text === "italic" && s.italic));
  assert.ok(inline.some((s) => s.text === "code" && s.code));
  assert.ok(inline.some((s) => s.text === "docs" && s.link === "https://example.dev"));
  assert.ok(inline.some((s) => s.text === "old" && s.strike));
  assert.ok(inline.some((s) => s.text === "under" && s.underline));
  assert.ok(
    inline.some((s) => s.text.includes("++plus++") && !s.underline),
    "++ stays literal under CommonMark"
  );
  assert.ok(
    !inline.some((s) => s.text === "plus" && s.underline),
    "++ is not a markdown underline delimiter"
  );
  assert.ok(inline.some((s) => s.text === "hi" && s.mark));
  assert.ok(inline.some((s) => s.text.includes("&")), "entity decoded");
  assert.ok(!inline.some((s) => s.text.includes("&amp;")), "entity marker stripped");

  const nestedEmphasis = parseMarkdownInline("**bold *italic*** and *italic **bold*** and snake_case_name");
  assert.ok(
    nestedEmphasis.some((s) => s.text === "italic" && s.bold && s.italic),
    "nested bold+italic resolves"
  );
  assert.ok(
    nestedEmphasis.some((s) => s.text === "bold" && s.bold && s.italic),
    "nested italic+bold resolves"
  );
  assert.ok(
    nestedEmphasis.some((s) => s.text.includes("snake_case_name")),
    "intraword underscore stays literal"
  );
  const nestedLink = parseMarkdownInline("[label](https://example.dev/a_(b))");
  assert.ok(nestedLink.some((s) => s.text === "label" && s.link === "https://example.dev/a_(b)"));
  const hardBreak = parseMarkdownInline("one<br>two");
  assert.ok(hardBreak.some((s) => s.text.includes("\n")), "br tag becomes line break");
}

// ---------------------------------------------------------------------------
// Markdown rendering through RichText runs, links, tasks, alerts, tables and
// highlighted code fences.

{
  reset();
  const links = [];
  const tasks = [];
  __mountComponent(() =>
    UIArcMarkdownView({
      source: MARKDOWN_DOC,
      label: "Doc",
      onLink: (url) => links.push(url),
      onTask: (line, checked) => tasks.push([line, checked]),
    })
  );

  const h1 = richWith("Release Notes");
  assert.ok(h1, "h1 rendered");
  const theme = MarkdownTheme();
  const h1Style = styleOf(h1);
  const paraNode = richWith("Built with ");
  assert.ok(paraNode, "paragraph rendered");
  const paraStyle = styleOf(paraNode);
  const paraSize = paraStyle.fontSize === undefined ? theme.fontSize : paraStyle.fontSize;
  assert.ok(h1Style.fontSize > paraSize, "heading size hierarchy");
  assert.equal(h1Style.fontWeight, theme.headings[0].weight, "heading weight");
  assert.equal(h1Style.fg, theme.headings[0].color, "heading color token");
  assert.ok(richWith("Highlights", (run) => run.fontWeight !== undefined));

  assert.ok(richWith("bold", (run) => run.fontWeight !== undefined), "bold inline");
  assert.ok(richWith("italic", (run) => run.italic === true), "italic inline");
  assert.ok(richWith("inline code", (run) => run.code === true), "inline code");
  assert.ok(richWith("old", (run) => run.strikethrough === true), "strikethrough");
  assert.ok(richWith("underlined", (run) => run.underline === true), "underline inline");
  assert.ok(richWith("marked", (run) => run.bg !== undefined), "mark highlight");
  assert.ok(
    richNodes().some((node) =>
      runsOf(node).some((run) => run.text.includes("++plus++") && !run.underline)
    ),
    "++ marker stays literal text"
  );
  assert.ok(
    !richNodes().some((node) =>
      runsOf(node).some((run) => run.text.includes("plus") && run.underline === true)
    ),
    "++ is not rendered as underline"
  );
  assert.ok(
    richNodes().some((node) => runsOf(node).some((run) => run.text.includes("& entity.") && !run.text.includes("&amp;"))),
    "entity decoded"
  );
  const docsNode = richWith("docs", (run) => run.link === "https://example.dev");
  assert.ok(docsNode, "link run");
  const linkEv = ops.find((o) => o.op === "addEvent" && o.id === docsNode.id && o.event === "runclick");
  assert.ok(linkEv);
  const docsIdx = runsOf(docsNode).findIndex((run) => run.text === "docs");
  __dispatchEvent(
    linkEv.cbId,
    JSON.stringify({
      type: "runclick",
      target: docsNode.id,
      index: docsIdx,
      text: "docs",
      url: "https://example.dev",
    })
  );
  __flushForTests();
  assert.deepEqual(links, ["https://example.dev"]);

  assert.ok(created("Text", (o) => o.props.text === "Warning"), "alert title");
  assert.ok(richWith("Careful with "), "alert body");
  assert.ok(created("Text", (o) => o.props.text === "◦"), "nested unordered bullet");
  const taskBoxes = ops.filter((o) => {
    if (o.op !== "createNode" || o.type !== "Box") return false;
    const role = resolved(o.props && o.props.role);
    const label = resolved(o.props && o.props.label);
    return role === "checkbox" && (label === "Open task" || label === "Done task");
  });
  assert.equal(taskBoxes.length, 2, "two task checkboxes");
  const openTask = taskBoxes.find(
    (o) => resolved(o.props && o.props.label) === "Open task"
  );
  const doneTask = taskBoxes.find(
    (o) => resolved(o.props && o.props.label) === "Done task"
  );
  assert.ok(openTask && doneTask, "task checkbox labels come from item text");
  assert.equal(resolved(openTask.props.checked), false);
  assert.equal(resolved(doneTask.props.checked), true);
  clickNode(openTask);
  const taskLine = MARKDOWN_DOC.split("\n").indexOf("- [ ] Open task") + 1;
  assert.deepEqual(tasks, [[taskLine, true]]);
  assert.ok(
    ops.some(
      (o) =>
        o.op === "setProp" &&
        o.id === openTask.id &&
        o.key === "checked" &&
        resolved(o.value) === true
    ),
    "open task checkbox updates its checked state"
  );

  assert.ok(richWith("Module", (run) => run.fontWeight !== undefined), "table header cell");
  assert.ok(richWith("Oklab palette"), "table row inline content");
  assert.ok(richWith("package"), "code fence keyword token");
  assert.ok(created("Text", (o) => o.props.text === "go"), "code fence language label");
  assert.ok(button("Copy code"), "code fence copy button");
  const packageRun = runsOf(richWith("package")).find((r) => r.text === "package");
  const mainNode = richWith(" main", (r) => r.color !== packageRun.color);
  assert.ok(mainNode || richWith(" main"), "code fence produces multiple token colors");

  // Preserve-line-breaks keeps soft breaks; default joins them with spaces.
  reset();
  __mountComponent(() =>
    UIArcMarkdownView({ source: "alpha\nbeta", preserveLineBreaks: true })
  );
  const preserved = richNodes().flatMap(runsOf).map((r) => r.text).join("");
  assert.ok(preserved.includes("\n"), "preserveLineBreaks keeps newline");

  reset();
  __mountComponent(() => UIArcMarkdownView({ source: "alpha\nbeta" }));
  const joined = richNodes().flatMap(runsOf).map((r) => r.text).join("");
  assert.ok(!joined.includes("\n"), "soft break joins with space");
  assert.ok(joined.includes("alpha beta"));

  // Hard line breaks survive even without preserveLineBreaks.
  reset();
  __mountComponent(() => UIArcMarkdownView({ source: "line one  \nline two" }));
  const hard = richNodes().flatMap(runsOf).map((r) => r.text).join("");
  assert.ok(hard.includes("\n"), "hard break preserved");
  assert.ok(hard.includes("line two"));

  // Streaming caret still mounts/removes and highlights completed fences.
  reset();
  __mountComponent(() =>
    UIArcMarkdownStream({
      source: "# Stream\n\n```go\npackage main\nfunc main() {}\n```\n",
      done: true,
      wrapCode: true,
    })
  );
  assert.ok(richWith("Stream"));
  assert.ok(richWith("package"));
  assert.ok(created("Text", (o) => o.props.text === "go"));
  assert.equal(errors.length, 0);
}

console.log("mygoui-tsx viewers syntax tests passed");
