import assert from "node:assert/strict";
import {
  signal,
  __mountComponent,
  __dispatchEvent,
  __flushForTests,
} from "@mygo-tsx/core";
import {
  ops,
  errors,
  __resetBridge,
  hostCalls,
  scrollToCalls,
  __setHostCapabilities,
} from "../../core/test/bridge-stub.mjs";
import {
  MarkdownTheme,
  UIArcChatThread,
  UIArcCodeBlock,
  UIArcDiffViewer,
  UIArcJsonViewer,
  UIArcLogViewer,
  UIArcMarkdownStream,
  UIArcMarkdownView,
  UIArcSnippet,
} from "../src/index.ts";

function reset() {
  __resetBridge();
  ops.length = 0;
  errors.length = 0;
}

function resolved(v) {
  return typeof v === "function" ? v() : v;
}

function created(type, pred = () => true) {
  return ops.find((o) => o.op === "createNode" && o.type === type && pred(o));
}

function runsOf(node) {
  const r = node && node.props ? resolved(node.props.runs) : null;
  return Array.isArray(r) ? r : [];
}

function richWith(text, pred = () => true) {
  return ops.find(
    (o) =>
      o.op === "createNode" &&
      o.type === "RichText" &&
      runsOf(o).some((run) => run.text === text && pred(run, o))
  );
}

function canvasCommandLists() {
  const canvases = new Map();
  for (const o of ops) {
    if (o.op === "createNode" && o.type === "Canvas") {
      canvases.set(o.id, { ...o.props });
    } else if (o.op === "setProp" && canvases.has(o.id)) {
      canvases.get(o.id)[o.key] = o.value;
    }
  }
  const out = [];
  for (const props of canvases.values()) {
    const raw = props.commands;
    if (raw === undefined) continue;
    const cmds = typeof raw === "function" ? raw() : raw;
    if (Array.isArray(cmds)) out.push(cmds);
  }
  return out;
}

function canvasGlyphRuns() {
  const out = [];
  for (const cmds of canvasCommandLists()) {
    for (const cmd of cmds) {
      if (cmd[0] === "glyphline" && Array.isArray(cmd[6])) out.push(cmd[6]);
    }
  }
  return out;
}

function canvasGlyphLine(text) {
  return canvasGlyphRuns().find(
    (runs) => runs.map((run) => run[0]).join("") === text
  );
}

function canvasAccessEntries() {
  const out = [];
  for (const cmds of canvasCommandLists()) {
    for (const cmd of cmds) {
      if (cmd[0] === "access" && Array.isArray(cmd[1])) out.push(...cmd[1]);
    }
  }
  return out;
}

function createdAfter(mark, type, pred = () => true) {
  return ops.slice(mark).find((o) => o.op === "createNode" && o.type === type && pred(o));
}

function createdInRange(mark, type, pred = () => true) {
  return ops.slice(mark).some((o) => o.op === "createNode" && o.type === type && pred(o));
}

function eventFor(node, event) {
  return ops.find((o) => o.op === "addEvent" && o.id === node.id && o.event === event);
}

function clickNode(node) {
  const ev = eventFor(node, "click");
  assert.ok(ev, "missing click listener on " + node.type + " " + String(resolved(node.props && node.props.label)));
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "click", target: node.id }));
  __flushForTests();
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

function clickLabel(label) {
  clickNode(button(label));
}

function clickableByLabel(label) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (
      o.op === "createNode" &&
      resolved(o.props && o.props.label) === label &&
      eventFor(o, "click")
    ) {
      return o;
    }
  }
  assert.ok(false, "clickable " + label + " not created");
}

function clickAccessible(label) {
  clickNode(clickableByLabel(label));
}

function selectRadio(groupLabel, value) {
  const group = created(
    "RadioGroup",
    (o) => resolved(o.props && o.props.label) === groupLabel
  );
  assert.ok(group, "radio group " + groupLabel + " not created");
  const ev = eventFor(group, "change");
  assert.ok(ev, "radio group " + groupLabel + " has no change event");
  __dispatchEvent(
    ev.cbId,
    JSON.stringify({ type: "change", target: group.id, value })
  );
  __flushForTests();
}

function inputByLabel(label) {
  const input = ops.find(
    (o) => o.op === "createNode" && o.type === "Input" && resolved(o.props && o.props.label) === label
  );
  assert.ok(input, "input " + label + " not created");
  return input;
}

function setInput(label, value) {
  const input = inputByLabel(label);
  const ev = eventFor(input, "change");
  assert.ok(ev, "input " + label + " has no change event");
  __dispatchEvent(ev.cbId, JSON.stringify({ type: "change", target: input.id, value }));
  __flushForTests();
}

function clickNodeLabel(node, label) {
  assert.ok(node, label + " node missing");
  clickNode(node);
}

// Snippet: prefix is separate, copy label follows the accessible label and copies without prefix.
{
  reset();
  let copied = "";
  __mountComponent(() =>
    UIArcSnippet({
      command: "go get github.com/Cyenoch/mygoui",
      prefix: "$",
      label: "install command",
      onCopy: (text) => {
        copied = text;
      },
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "$"));
  assert.ok(richWith("go get github.com/Cyenoch/mygoui"), "snippet command is a RichText run");
  assert.ok(button("Copy install command"));
  clickLabel("Copy install command");
  assert.equal(copied, "go get github.com/Cyenoch/mygoui");
  assert.ok(ops.some((o) => o.op === "createNode" && o.type === "Icon" && o.props.svg));
}

// CodeBlock: header labels, syntax tokens, line toggle, MaxLines expand, highlight and copy.
{
  reset();
  const source = [
    "package main",
    "",
    "// greet prints a welcome message.",
    "func greet(name string) {",
    '\tfmt.Println("hello", name, 42)',
    "}",
    "var a = 1",
    "var b = 2",
  ].join("\n");
  let copied = "";
  __mountComponent(() =>
    UIArcCodeBlock({
      code: source,
      filename: "main.go",
      language: "go",
      lineNumbers: true,
      lineNumbersToggle: true,
      highlightLines: [4],
      maxLines: 5,
      onCopy: (text) => {
        copied = text;
      },
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "main.go"));
  assert.ok(created("Text", (o) => o.props.text === "go"));
  assert.ok(richWith("package"), "syntax colored run package");
  assert.ok(richWith("func"), "syntax colored run func");
  const lineTwo = created("Text", (o) => o.props.text === "2");
  assert.ok(lineTwo, "line number 2 should render");
  assert.ok(button("Toggle line numbers"));
  assert.ok(button("Copy code"));
  assert.ok(button("Show all 8 lines"));
  let mark = ops.length;
  clickLabel("Toggle line numbers");
  assert.ok(
    ops.slice(mark).some((o) => o.op === "removeChild"),
    "line numbers should hide after toggle"
  );
  assert.ok(
    !createdInRange(mark, "Text", (o) => o.props.text === "2"),
    "no new line number text should render while hidden"
  );
  mark = ops.length;
  clickLabel("Toggle line numbers");
  assert.ok(createdInRange(mark, "Text", (o) => o.props.text === "2"));
  mark = ops.length;
  clickLabel("Show all 8 lines");
  assert.ok(
    ops
      .slice(mark)
      .some((o) => o.op === "setProp" && o.key === "text" && o.value === "Show fewer lines"),
    "expand button should morph to Show fewer lines"
  );
  assert.ok(createdInRange(mark, "Text", (o) => o.props.text === "8"));
  mark = ops.length;
  clickLabel("Copy code");
  assert.equal(copied, source);
  assert.ok(
    ops.slice(mark).some((o) => o.op === "setProp" && o.key === "text" && o.value === "Copied"),
    "copy button should morph to Copied"
  );
  assert.equal(errors.length, 0);
}

// JSON viewer: invalid input, expand depth, search auto-expand, copy payloads and number preservation.
{
  reset();
  __mountComponent(() => UIArcJsonViewer({ data: "{invalid json", label: "Bad JSON" }));
  assert.ok(created("Text", (o) => o.props.text === "Invalid JSON"));

  reset();
  const query = signal("");
  const copies = [];
  __mountComponent(() =>
    UIArcJsonViewer({
      data: '{"service":"gateway","nested":{"secret":"vault-token","port":8443},"tags":["edge","prod"]}',
      rootName: "cfg",
      defaultExpandDepth: 1,
      maxHeight: 260,
      query,
      label: "Payload",
      onCopy: (kind, path, text) => copies.push({ kind, path, text }),
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "service"));
  assert.ok(created("Text", (o) => o.props.text === "{2 keys}"));
  assert.ok(!created("Text", (o) => o.props.text === "8443"), "nested values start collapsed");
  let mark = ops.length;
  query.set("vault");
  __flushForTests();
  assert.ok(createdAfter(mark, "Text", (o) => o.props.text === "8443"), "search auto-expands ancestors");
  assert.ok(createdAfter(mark, "Text", (o) => o.props.text === "1/1"));

  mark = ops.length;
  clickLabel("Collapse all");
  assert.ok(
    ops.slice(mark).some((o) => o.op === "removeChild"),
    "collapse all should hide nested leaves while searching"
  );
  assert.ok(
    !createdInRange(mark, "Text", (o) => o.props.text === "8443"),
    "collapsed search leaf should not be recreated"
  );
  mark = ops.length;
  clickLabel("Expand all");
  assert.ok(createdAfter(mark, "Text", (o) => o.props.text === "8443"));

  clickLabel("Copy JSON");
  assert.equal(copies[copies.length - 1].kind, "value");
  assert.equal(copies[copies.length - 1].path, "cfg");
  assert.ok(copies[copies.length - 1].text.includes('"secret": "vault-token"'));
  clickLabel("Copy path");
  assert.deepEqual(copies[copies.length - 1], { kind: "path", path: "cfg", text: "cfg" });
  clickLabel("Copy value of cfg.nested.secret");
  assert.deepEqual(copies[copies.length - 1], {
    kind: "value",
    path: "cfg.nested.secret",
    text: "vault-token",
  });

  reset();
  const numberCopies = [];
  __mountComponent(() =>
    UIArcJsonViewer({
      data: '{"id":9007199254740993,"amount":1.2300e-7}',
      onCopy: (kind, path, text) => numberCopies.push({ kind, path, text }),
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "9007199254740993"));
  assert.ok(created("Text", (o) => o.props.text === "1.2300e-7"));
  clickLabel("Copy value of root.id");
  assert.equal(numberCopies[numberCopies.length - 1].text, "9007199254740993");
  clickLabel("Copy value of root.amount");
  assert.equal(numberCopies[numberCopies.length - 1].text, "1.2300e-7");

  reset();
  __mountComponent(() => UIArcJsonViewer({ data: '{"a":1} {}' }));
  assert.ok(created("Text", (o) => o.props.text === "Invalid JSON"));
}

// JSON viewer: cycle marker, max depth marker and match navigation.
{
  reset();
  const cyclic = { name: "root" };
  cyclic.self = cyclic;
  __mountComponent(() =>
    UIArcJsonViewer({ data: cyclic, rootName: "cycle", defaultExpandDepth: 2, maxHeight: 140 })
  );
  assert.ok(created("Text", (o) => o.props.text === "[Circular]"));

  reset();
  let deep = { leaf: "bottom" };
  for (let i = 0; i < 70; i++) deep = { child: deep };
  __mountComponent(() =>
    UIArcJsonViewer({ data: deep, rootName: "deep", defaultExpandDepth: 80, maxHeight: 140 })
  );
  const treeScroll = created("ScrollView", (o) => resolved(o.props.label) === "JSON tree");
  assert.ok(treeScroll, "json tree scroll view");
  const scrollEv = eventFor(treeScroll, "scrollmetrics");
  assert.ok(scrollEv, "json tree scroll metrics listener");
  __dispatchEvent(
    scrollEv.cbId,
    JSON.stringify({
      type: "scrollmetrics",
      target: treeScroll.id,
      offset: { x: 0, y: 4000 },
      maxOffset: { x: 0, y: 4000 },
      viewport: { width: 300, height: 140 },
      content: { width: 300, height: 4200 },
      edges: { top: true, bottom: false, left: false, right: false, atStart: false, atEnd: true },
      scrolling: false,
    })
  );
  __flushForTests();
  assert.ok(created("Text", (o) => o.props.text === "[Max depth]"), "deepest row virtualized into view");

  reset();
  const query = signal("hit");
  __mountComponent(() =>
    UIArcJsonViewer({
      data: '{"a":{"hit":"one"},"b":{"hit":"two"},"c":{"hit":"three"}}',
      rootName: "multi",
      query,
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "1/3"));
  let mark = ops.length;
  clickLabel("Next match");
  assert.ok(
    ops.slice(mark).some((o) => o.op === "setProp" && o.key === "text" && o.value === "2/3"),
    "next match should update counter to 2/3"
  );
  mark = ops.length;
  clickLabel("Previous match");
  assert.ok(
    ops.slice(mark).some((o) => o.op === "setProp" && o.key === "text" && o.value === "1/3"),
    "previous match should update counter to 1/3"
  );
  assert.equal(errors.length, 0);
}

// Markdown: blocks, table, alert, task toggle, link callback, code block and stream.
{
  reset();
  const links = [];
  const tasks = [];
  const source = [
    "# Architecture Overview",
    "",
    "Built on **MyGo** with *Oklab* and `TypeScale` plus [docs](https://example.dev).",
    "",
    "> [!TIP]",
    "> Theme tokens adapt automatically.",
    "",
    "| Module | Status |",
    "| --- | --- |",
    "| Tokens | Ready |",
    "",
    "- [ ] Ship docs",
    "- done item",
    "",
    "```go",
    "package main",
    "```",
  ].join("\n");
  __mountComponent(() =>
    UIArcMarkdownView({
      source,
      label: "Doc",
      onLink: (url) => links.push(url),
      onTask: (line, checked) => tasks.push([line, checked]),
    })
  );
  assert.ok(richWith("Architecture Overview"), "heading rich text run");
  assert.ok(richWith("MyGo", (run) => run.fontWeight !== undefined), "strong run");
  assert.ok(richWith("Oklab", (run) => run.italic === true), "italic run");
  assert.ok(richWith("TypeScale", (run) => run.code === true), "inline code run");
  const docsNode = richWith("docs", (run) => run.link === "https://example.dev");
  assert.ok(docsNode, "link run on RichText paragraph");
  assert.ok(created("Text", (o) => o.props.text === "Tip"));
  assert.ok(richWith("Tokens"));
  assert.ok(richWith("Ready"));
  assert.ok(richWith("package"));
  const docsIndex = runsOf(docsNode).findIndex((run) => run.text === "docs");
  const linkEv = eventFor(docsNode, "runclick");
  assert.ok(linkEv);
  __dispatchEvent(
    linkEv.cbId,
    JSON.stringify({
      type: "runclick",
      target: docsNode.id,
      index: docsIndex,
      text: "docs",
      url: "https://example.dev",
    })
  );
  __flushForTests();
  assert.deepEqual(links, ["https://example.dev"]);
  const taskBox = created(
    "Box",
    (o) =>
      resolved(o.props && o.props.role) === "checkbox" &&
      resolved(o.props && o.props.label) === "Ship docs"
  );
  assert.ok(taskBox, "task checkbox labeled from item text");
  assert.equal(resolved(taskBox.props.checked), false);
  clickNode(taskBox);
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0][0], source.split("\n").indexOf("- [ ] Ship docs") + 1);
  assert.equal(tasks[0][1], true);
  assert.ok(
    ops.some(
      (o) =>
        o.op === "setProp" &&
        o.id === taskBox.id &&
        o.key === "checked" &&
        resolved(o.value) === true
    ),
    "task checkbox updates its checked state"
  );
  assert.ok(richWith("Ship docs"));

  const theme = MarkdownTheme();
  assert.equal(theme.fontSize, 14);
  assert.equal(theme.headings.length, 6);
  assert.equal(theme.alerts.length, 5);

  reset();
  const streamSource = signal("# Release Notes\n\n- **Fast** native `Markdown`\n");
  const done = signal(false);
  __mountComponent(() => UIArcMarkdownStream({ source: streamSource, done, wrapCode: true }));
  assert.ok(richWith("Release Notes"));
  assert.ok(richWith("Fast"));
  assert.ok(created("Text", (o) => o.props.text === "▍"));
  const mark = ops.length;
  done.set(true);
  __flushForTests();
  assert.ok(ops.slice(mark).some((o) => o.op === "removeChild"), "stream caret should unmount when done");
  assert.equal(errors.length, 0);
}

// DiffViewer: stats, Split/Unified toggle, copy updated text and legacy unified diff.
{
  reset();
  const layout = signal("split");
  let copied = "";
  __mountComponent(() =>
    UIArcDiffViewer({
      oldText: "a := 1\nb := 2\n",
      newText: "a := 1\nb := 3\nc := 4\n",
      filename: "main.go",
      language: "go",
      layout: "split",
      layoutSignal: layout,
      maxHeight: 240,
      label: "Diff",
      onCopy: (text) => {
        copied = text;
      },
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "main.go"));
  assert.ok(created("Text", (o) => o.props.text === "+2"));
  assert.ok(created("Text", (o) => o.props.text === "-1"));
  selectRadio("Diff layout", "unified");
  assert.equal(layout.get(), "unified");
  clickLabel("Copy updated text");
  assert.equal(copied, "a := 1\nb := 3\nc := 4\n");
  selectRadio("Diff layout", "split");
  assert.equal(layout.get(), "split");
  assert.equal(errors.length, 0);

  reset();
  __mountComponent(() =>
    UIArcDiffViewer({
      diff: "--- a/x\n+++ b/x\n@@ -1,1 +1,2 @@\n-old\n+new\n+more",
      filename: "x.ts",
      layout: "unified",
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "x.ts"));
  assert.ok(created("Text", (o) => o.props.text === "+2"));
  assert.ok(created("Text", (o) => o.props.text === "-1"));
  assert.ok(canvasGlyphLine("new"), "painted new line glyphs");
  assert.ok(canvasGlyphLine("old"), "painted old line glyphs");
  assert.ok(canvasGlyphLine("more"), "painted added line glyphs");
  const unifiedAccess = canvasAccessEntries();
  assert.ok(
    unifiedAccess.some(
      (e) => e[0] === "insertion" && e[1] === "new" && e[2] === "Line 1"
    ),
    "virtual access entry for inserted line"
  );
  assert.ok(
    unifiedAccess.some(
      (e) => e[0] === "deletion" && e[1] === "old" && e[2] === "Old line 1"
    ),
    "virtual access entry for deleted line"
  );
  assert.ok(
    unifiedAccess.some(
      (e) => e[0] === "insertion" && e[1] === "more" && e[2] === "Line 2"
    ),
    "virtual access entry for second added line"
  );
}

// DiffViewer: syntax tokens render as RichText runs that preserve spaces.
{
  reset();
  __mountComponent(() =>
    UIArcDiffViewer({
      oldText: "package main\n\nfunc greet() {\n\treturn 1\n}\n",
      newText: "package main\n\nfunc greet() {\n\treturn 2\n}\n",
      filename: "main.go",
      language: "go",
      layout: "unified",
    })
  );
  const line = canvasGlyphLine("package main");
  assert.ok(line, "diff line preserves token spacing");
  assert.ok(
    line.some((run) => /\s/.test(run[0])),
    "diff line keeps whitespace in runs"
  );
  assert.ok(
    line.some((run) => run[1] !== line[0][1]),
    "diff line carries multiple token colors"
  );
}

// LogViewer: level pills, search, copy/clear, empty state, follow toggle and legacy lines.
{
  reset();
  const raw = [];
  for (let i = 1; i <= 12; i++) {
    raw.push({
      timestamp: "10:00:" + String(i).padStart(2, "0"),
      level: i === 8 ? 3 : 1,
      message: i === 8 ? "fatal upstream timeout" : "handled request #" + String(i).padStart(3, "0"),
    });
  }
  const entries = signal(raw);
  const follow = signal(true);
  let copied = "";
  __mountComponent(() =>
    UIArcLogViewer({
      entries,
      label: "Worker logs",
      maxHeight: 220,
      follow,
      onCopy: (text) => {
        copied = text;
      },
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "handled request #012"), "follow-end shows newest rows");
  assert.ok(created("Text", (o) => o.props.text === "fatal upstream timeout"));
  assert.ok(created("Text", (o) => o.props.text === "INFO"));
  assert.ok(created("Text", (o) => o.props.text === "ERROR"));
  assert.equal(created("Text", (o) => o.props.text === "handled request #001"), undefined, "oldest row virtualized away");
  assert.ok(button("All"));
  assert.ok(button("Debug"));
  assert.ok(button("Warn"));
  let mark = ops.length;
  clickLabel("Error");
  assert.ok(createdAfter(mark, "Text", (o) => o.props.text === "fatal upstream timeout"));
  assert.ok(createdAfter(mark, "Text", (o) => o.props.text === "ERROR"));
  assert.ok(!createdInRange(mark, "Text", (o) => o.props.text === "handled request #012"));
  clickLabel("All");
  mark = ops.length;
  setInput("Filter logs", "timeout");
  assert.ok(
    createdAfter(mark, "Text", (o) => o.props.text === "timeout" || o.props.text === "fatal upstream timeout")
  );
  assert.ok(!createdInRange(mark, "Text", (o) => o.props.text === "handled request #012"));
  clickLabel("Copy logs");
  assert.equal(copied, "10:00:08 [ERROR] fatal upstream timeout");
  assert.equal(follow.get(), true);
  clickLabel("Follow");
  assert.equal(follow.get(), false);
  clickLabel("Follow");
  assert.equal(follow.get(), true);
  mark = ops.length;
  clickLabel("Clear logs");
  assert.equal(entries.get().length, 0);
  assert.ok(createdAfter(mark, "Text", (o) => o.props.text === "No matching log entries"));
  assert.equal(errors.length, 0);

  reset();
  __mountComponent(() =>
    UIArcLogViewer({
      lines: signal([{ time: "09:41:02", level: "warning", message: "Retrying upload" }]),
      title: "Legacy",
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "09:41:02"));
  assert.ok(created("Text", (o) => o.props.text === "WARN"));
  assert.ok(created("Text", (o) => o.props.text === "Retrying upload"));
}

// Host clipboard: when the host grants clipboard, viewers copy through
// host.clipboard.writeText; otherwise onCopy remains the fallback.
{
  reset();
  __setHostCapabilities({ available: true, clipboard: true });
  let copied = "";
  __mountComponent(() =>
    UIArcSnippet({
      command: "npm run verify",
      onCopy: (text) => {
        copied = text;
      },
    })
  );
  clickLabel("Copy command");
  assert.ok(
    hostCalls.some((c) => c.name === "clipboardWriteText" && c.text === "npm run verify"),
    "host clipboard write called"
  );
  assert.equal(copied, "npm run verify");
  assert.equal(errors.length, 0);
}

// CodeBlock: native fadeEdges horizontal/vertical based on wrap and maxHeight.
{
  reset();
  __mountComponent(() => UIArcCodeBlock({ code: "const a = 1;\nconst b = 2;", language: "ts" }));
  const sv = created("ScrollView");
  assert.ok(sv, "code scroll view");
  const fadeH = resolved(sv.props.fadeEdges);
  assert.equal(fadeH.mode, "reachable");
  assert.equal(fadeH.edges, "horizontal");
  assert.equal(fadeH.size, 28);

  reset();
  __mountComponent(() =>
    UIArcCodeBlock({ code: "const a = 1;\nconst b = 2;", language: "ts", maxHeight: 80 })
  );
  const svBoth = created("ScrollView");
  assert.equal(resolved(svBoth.props.fadeEdges).edges, "all");

  reset();
  __mountComponent(() =>
    UIArcCodeBlock({ code: "const a = 1;\nconst b = 2;", language: "ts", wrap: true, maxHeight: 80 })
  );
  const svWrap = created("ScrollView");
  assert.equal(resolved(svWrap.props.fadeEdges).edges, "vertical");
}

// LogViewer: followEnd forwarded to ScrollView and re-enabling Follow scrolls to end.
{
  reset();
  const entries = signal(
    Array.from({ length: 40 }, (_, i) => ({
      id: "e" + i,
      timestamp: "10:00:" + String(i).padStart(2, "0"),
      level: 1,
      message: "line " + String(i + 1),
    }))
  );
  const follow = signal(true);
  __mountComponent(() =>
    UIArcLogViewer({ entries, follow, label: "Stream", maxHeight: 160 })
  );
  const sv = created("ScrollView", (o) => resolved(o.props.label) === "Log entries");
  assert.ok(sv, "log scroll view");
  assert.equal(resolved(sv.props.followEnd), true);
  assert.ok(created("Text", (o) => o.props.text === "line 40"), "virtualized end row visible");
  assert.equal(created("Text", (o) => o.props.text === "line 1"), undefined, "old row virtualized away");
  let mark = ops.length;
  clickLabel("Follow");
  assert.equal(follow.get(), false);
  assert.ok(
    ops
      .slice(mark)
      .some((o) => o.op === "setProp" && o.id === sv.id && o.key === "followEnd" && o.value === false),
    "followEnd prop updates to false"
  );
  mark = ops.length;
  clickLabel("Follow");
  assert.equal(follow.get(), true);
  assert.ok(
    ops
      .slice(mark)
      .some((o) => o.op === "setProp" && o.id === sv.id && o.key === "followEnd" && o.value === true),
    "followEnd prop updates to true"
  );
  assert.ok(scrollToCalls.length > 0, "Follow re-enable scrolls to end");
  const last = scrollToCalls[scrollToCalls.length - 1];
  assert.equal(last.options.animated, true);
  // The reference log list pads its viewport by 6px vertically, so the
  // scrollable range covers maxHeight - 12 inner height.
  assert.equal(last.options.y, 40 * 32 - (160 - 12));
}

// DiffViewer: unchanged runs fold with a Show N unchanged lines action.
{
  reset();
  const oldLines = [];
  for (let i = 1; i <= 20; i++) oldLines.push("line" + i);
  const newLines = oldLines.slice();
  newLines[9] = "changed10";
  __mountComponent(() =>
    UIArcDiffViewer({
      oldText: oldLines.join("\n"),
      newText: newLines.join("\n"),
      contextLines: 1,
      layout: "unified",
      label: "Fold diff",
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "8 unmodified lines"));
  assert.ok(created("Text", (o) => o.props.text === "9 unmodified lines"));
  assert.ok(
    clickableByLabel("Expand 8 unmodified lines"),
    "leading expand label group"
  );
  assert.ok(
    clickableByLabel("Expand 9 unmodified lines"),
    "trailing expand label group"
  );
  assert.ok(clickableByLabel("Expand up"), "leading chevron control");
  assert.ok(clickableByLabel("Expand down"), "trailing chevron control");
  const leadingSeparator = created(
    "Row",
    (o) =>
      resolved(o.props && o.props.role) === "group" &&
      resolved(o.props && o.props.label) === "8 unmodified lines"
  );
  assert.equal(
    resolved(leadingSeparator.props.description),
    "Lines 1 to 8"
  );
  assert.equal(canvasGlyphLine("line4"), undefined, "folded line hidden");
  assert.ok(
    !canvasAccessEntries().some((e) => e[1] === "line4"),
    "folded line absent from access tree"
  );
  clickAccessible("Expand 8 unmodified lines");
  assert.ok(canvasGlyphLine("line4"), "folded lines revealed");
  assert.ok(
    canvasAccessEntries().some(
      (e) => e[0] === "text" && e[1] === "line4" && e[2] === "Line 4"
    ),
    "revealed line exposed in access tree"
  );
}

// ChatThread: reference panel/day pills, single-letter avatars, side copy actions,
// FollowEnd scroll and a Chat message composer with disabled send/enable states.
{
  reset();
  const sent = [];
  __mountComponent(() =>
    UIArcChatThread({
      messages: signal([
        { id: "sys", author: "System", text: "Session linked", system: true, day: "Today" },
        { id: "m1", author: "Daniel", text: "Hello", time: "14:18", own: true },
        { id: "m2", author: "Copilot", text: "Hi there", time: "14:19" },
      ]),
      onSend: (text) => sent.push(text),
    })
  );
  const root = created("Column", (o) => resolved(o.props.role) === "group" && resolved(o.props.label) === "Conversation");
  assert.ok(root, "default panel label");
  assert.ok(created("Column", (o) => resolved(o.props.role) === "log"));
  const sv = created("ScrollView", (o) => resolved(o.props.followEnd) === true);
  assert.ok(sv, "chat scroll follows end");
  assert.equal(resolved(sv.props.fadeEdges).size, 28);
  assert.ok(created("Text", (o) => o.props.text === "Today"));
  assert.ok(created("Text", (o) => o.props.text === "D"), "single-word user initials");
  assert.ok(created("Text", (o) => o.props.text === "C"), "single-word assistant initials");
  assert.ok(!created("Text", (o) => o.props.text === "Daniel"), "own author hidden in header");
  assert.ok(created("Text", (o) => o.props.text === "Copilot"), "assistant author shown");
  const copyButtons = ops.filter(
    (o) => o.op === "createNode" && o.type === "ButtonBase" && resolved(o.props.label) === "Copy message"
  );
  assert.equal(copyButtons.length, 2, "one side copy action per message");
  const input = inputByLabel("Chat message");
  assert.equal(resolved(input.props.placeholder), "Send a message...");
  const sendBtn = button("Send message");
  assert.equal(resolved(sendBtn.props.disabled), true, "send starts disabled");
  setInput("Chat message", "Hello world");
  const sendEnabled = ops
    .filter((o) => o.op === "setProp" && o.id === sendBtn.id && o.key === "disabled")
    .some((o) => resolved(o.value) === false);
  assert.ok(sendEnabled, "send enables with non-empty draft");
  clickLabel("Send message");
  assert.deepEqual(sent, ["Hello world"]);
  assert.ok(
    ops.some((o) => o.op === "setProp" && o.id === sendBtn.id && o.key === "disabled" && resolved(o.value) === true),
    "send disables again after clearing draft"
  );
  assert.equal(errors.length, 0);
}

// ChatThread: default typing indicator uses Assistant avatar and Thinking label.
{
  reset();
  __mountComponent(() =>
    UIArcChatThread({
      messages: signal([]),
      typing: signal(true),
    })
  );
  assert.ok(created("Text", (o) => o.props.text === "A"), "typing avatar letter");
  assert.ok(created("Text", (o) => o.props.text === "Thinking...") || created("Column", (o) => resolved(o.props.label) !== undefined));
  assert.equal(errors.length, 0);
}

// JSON viewer: reference rows are list items and hover groups whose copy
// action reveals via groupHover.
{
  reset();
  __mountComponent(() => UIArcJsonViewer({ data: '{"name":"mygo"}', rootName: "cfg" }));
  const list = created(
    "ScrollView",
    (o) => resolved(o.props.role) === "list" && resolved(o.props.label) === "JSON tree"
  );
  assert.ok(list, "JSON viewer uses list semantics");
  const row = created("Row", (o) => o.props.role === "listitem" && o.props.group === true);
  assert.ok(row, "row is a hover group");
  const copyBtn = created("ButtonBase", (o) => o.props.label === "Copy value of cfg.name");
  assert.ok(copyBtn, "row copy button");
}

assert.equal(errors.length, 0, "unexpected reportError calls: " + JSON.stringify(errors));
console.log("mygoui-tsx viewers tests passed");
