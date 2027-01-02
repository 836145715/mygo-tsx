// Self-contained line-oriented syntax tokenizer for UIArc CodeBlock,
// MarkdownView fences and DiffViewer. Mirrors the Oklab token palette used by
// the reference uiarc syntax theme; no native/core changes are required.

import { oklch, type Tokens } from "../theme";

export type SyntaxTokenKind =
  | "plain"
  | "comment"
  | "string"
  | "regexp"
  | "number"
  | "constant"
  | "escape"
  | "keyword"
  | "operator"
  | "type"
  | "tag"
  | "function"
  | "meta"
  | "property"
  | "attribute"
  | "variable"
  | "punctuation"
  | "link"
  | "inserted"
  | "deleted"
  | "invalid"
  | "heading"
  | "strong"
  | "emphasis";

export interface SyntaxToken {
  text: string;
  kind: SyntaxTokenKind;
}

export interface CodeLine {
  number: number;
  text: string;
  tokens: SyntaxToken[];
}

export interface ResolvedLanguage {
  id: string;
  display: string;
}

interface LanguageProfile {
  id: string;
  keywords: Set<string>;
  constants: Set<string>;
  types: Set<string>;
  builtins?: Set<string>;
  lineComments: string[];
  blockComment?: [string, string];
  caseInsensitive?: boolean;
  tripleQuotes?: boolean;
  rawBacktick?: boolean;
  sqlStrings?: boolean;
  markup?: boolean;
  css?: boolean;
  yaml?: boolean;
  json?: boolean;
  markdown?: boolean;
  shell?: boolean;
  python?: boolean;
  hashComment?: boolean;
  hyphenWords?: boolean;
  /** Capitalized identifiers are TokenType (mygo lexer capitalTypes). */
  capitalTypes?: boolean;
  /** Contextual type names after type/class/... keywords (non-mygo heuristic). */
  keywordTypeNames?: boolean;
  /** ':' is a TokenOperator (mygo cOperators) rather than punctuation. */
  colonOperator?: boolean;
}

const words = (s: string) => new Set(s.trim().split(/\s+/).filter(Boolean));

const C_KEYWORDS = words(
  "if else for while do switch case default break continue return goto try catch finally throw new delete typeof instanceof in of as async await yield import export from extends implements interface class struct enum type const let var func fn function package using namespace public private protected internal static final abstract override virtual extern volatile constexpr template typename auto mut pub crate mod use where match loop select defer go chan map range fallthrough"
);
const C_CONSTANTS = words(
  "true false null nil undefined none NaN Infinity iota NULL TRUE FALSE"
);
const C_BLOCK: [string, string] = ["/*", "*/"];

const PROFILES: Record<string, LanguageProfile> = {
  go: {
    id: "go",
    keywords: words(
      "break default func interface select case defer go map struct chan else goto package switch const fallthrough if range type continue for import return var"
    ),
    constants: words("true false nil iota"),
    types: words(
      "bool byte complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string uint uint8 uint16 uint32 uint64 uintptr any comparable"
    ),
    builtins: words(
      "append cap clear close complex copy delete imag len make max min new panic print println real recover"
    ),
    lineComments: ["//"],
    blockComment: C_BLOCK,
    rawBacktick: true,
    capitalTypes: false,
    keywordTypeNames: false,
    colonOperator: true,
  },
  ts: {
    id: "ts",
    keywords: C_KEYWORDS,
    constants: C_CONSTANTS,
    types: words(
      "any void boolean number string object symbol unknown never bigint undefined type interface class enum namespace declare readonly keyof infer asserts is satisfies as Array Record Promise Map Set Date RegExp Error Readonly Partial Required Pick Omit"
    ),
    builtins: words(
      "console JSON Math Promise Array Object String Number Boolean Map Set WeakMap WeakSet Date Error RegExp Reflect Proxy BigInt Symbol parseInt parseFloat setTimeout clearTimeout setInterval clearInterval fetch structuredClone document window globalThis process require module exports"
    ),
    lineComments: ["//"],
    blockComment: C_BLOCK,
    rawBacktick: true,
  },
  python: {
    id: "python",
    keywords: words(
      "and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case"
    ),
    constants: words("True False None NotImplemented Ellipsis self cls"),
    types: words(
      "int float complex str bytes bytearray list tuple dict set frozenset bool object type range slice memoryview"
    ),
    builtins: words(
      "print len range enumerate zip map filter sum min max abs all any sorted reversed open input isinstance issubclass hasattr getattr setattr super property staticmethod classmethod repr str int float bool list dict set tuple"
    ),
    lineComments: ["#"],
    tripleQuotes: true,
    hashComment: true,
    python: true,
  },
  rust: {
    id: "rust",
    keywords: words(
      "as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while"
    ),
    constants: words("true false None Some Ok Err"),
    types: words(
      "i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str String Vec Option Result Box Rc Arc"
    ),
    lineComments: ["//"],
    blockComment: C_BLOCK,
    rawBacktick: false,
  },
  java: {
    id: "java",
    keywords: words(
      "abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while var record sealed permits yield"
    ),
    constants: words("true false null"),
    types: words("byte short int long float double boolean char void String Object List Map Set Integer Long Boolean"),
    lineComments: ["//"],
    blockComment: C_BLOCK,
  },
  sql: {
    id: "sql",
    keywords: words(
      "select from where insert into values update set delete create alter drop table index view join inner left right outer full on group by order having limit offset union all distinct as and or not null is in like between exists case when then else end primary key foreign references default unique check constraint asc desc top returning conflict do nothing if begin commit rollback transaction cascade restrict"
    ),
    constants: words("null true false"),
    types: words("int integer bigint smallint text varchar char boolean date timestamp numeric decimal real float double blob"),
    builtins: words("count sum avg min max coalesce cast now upper lower trim length substring concat"),
    lineComments: ["--"],
    blockComment: C_BLOCK,
    caseInsensitive: true,
    sqlStrings: true,
  },
  shell: {
    id: "shell",
    keywords: words(
      "if then else elif fi for while until do done case esac function in select time coproc return exit export local readonly declare typeset unset shift source alias break continue"
    ),
    constants: words("true false"),
    types: words(""),
    builtins: words(
      "echo cd pwd ls cp mv rm rmdir mkdir touch cat head tail grep egrep fgrep sed awk find xargs sort uniq wc cut tr tee chmod chown chgrp ln readlink printf test set env which command type hash umask ulimit eval exec trap wait jobs bg fg kill ps top curl wget git go npm pnpm yarn node python python3 docker podman make sudo apt brew tar unzip zip ssh scp rsync jq yq bash sh zsh source"
    ),
    lineComments: ["#"],
    hashComment: true,
    shell: true,
    hyphenWords: true,
  },
  yaml: {
    id: "yaml",
    keywords: words("true false null yes no on off"),
    constants: words("true false null yes no on off ~"),
    types: words(""),
    lineComments: ["#"],
    hashComment: true,
    yaml: true,
    hyphenWords: true,
  },
  json: {
    id: "json",
    keywords: words(""),
    constants: words("true false null"),
    types: words(""),
    lineComments: [],
    json: true,
  },
  css: {
    id: "css",
    keywords: words(
      "important media import supports keyframes font-face layer container page charset"
    ),
    constants: words("inherit initial unset revert auto none"),
    types: words(""),
    builtins: words("var calc rgba rgb hsl url linear-gradient radial-gradient min max clamp"),
    lineComments: [],
    blockComment: C_BLOCK,
    css: true,
    hyphenWords: true,
  },
  html: {
    id: "html",
    keywords: words(""),
    constants: words("true false"),
    types: words(""),
    lineComments: [],
    blockComment: ["<!--", "-->"],
    markup: true,
  },
  markdown: {
    id: "markdown",
    keywords: words(""),
    constants: words(""),
    types: words(""),
    lineComments: [],
    markdown: true,
  },
  plain: {
    id: "plain",
    keywords: words(""),
    constants: words(""),
    types: words(""),
    lineComments: [],
  },
};

const ALIASES: Record<string, string> = {
  go: "go",
  golang: "go",
  ts: "ts",
  tsx: "ts",
  typescript: "ts",
  js: "ts",
  jsx: "ts",
  javascript: "ts",
  mjs: "ts",
  cjs: "ts",
  node: "ts",
  json: "json",
  jsonc: "json",
  json5: "json",
  yaml: "yaml",
  yml: "yaml",
  py: "python",
  py3: "python",
  python: "python",
  python3: "python",
  rs: "rust",
  rust: "rust",
  java: "java",
  kt: "java",
  kotlin: "java",
  cs: "java",
  csharp: "java",
  "c#": "java",
  c: "java",
  h: "java",
  cc: "java",
  cpp: "java",
  "c++": "java",
  cxx: "java",
  hpp: "java",
  sql: "sql",
  postgres: "sql",
  postgresql: "sql",
  mysql: "sql",
  sqlite: "sql",
  sh: "shell",
  bash: "shell",
  zsh: "shell",
  shell: "shell",
  shellscript: "shell",
  console: "shell",
  fish: "shell",
  css: "css",
  scss: "css",
  sass: "css",
  less: "css",
  html: "html",
  htm: "html",
  xml: "html",
  svg: "html",
  vue: "html",
  md: "markdown",
  markdown: "markdown",
  text: "plain",
  txt: "plain",
  plain: "plain",
  log: "plain",
};

const EXTENSIONS: Record<string, string> = {
  go: "go",
  ts: "ts",
  tsx: "ts",
  js: "ts",
  jsx: "ts",
  mjs: "ts",
  cjs: "ts",
  json: "json",
  jsonc: "json",
  yaml: "yaml",
  yml: "yaml",
  py: "python",
  rs: "rust",
  java: "java",
  kt: "java",
  cs: "java",
  c: "java",
  h: "java",
  cc: "java",
  cpp: "java",
  hpp: "java",
  sql: "sql",
  sh: "shell",
  bash: "shell",
  zsh: "shell",
  css: "css",
  scss: "css",
  less: "css",
  html: "html",
  htm: "html",
  xml: "html",
  svg: "html",
  vue: "html",
  md: "markdown",
  markdown: "markdown",
  txt: "plain",
  text: "plain",
  log: "plain",
};

const CANONICAL_DISPLAY: Record<string, string> = {
  go: "go",
  ts: "typescript",
  json: "json",
  yaml: "yaml",
  python: "python",
  rust: "rust",
  java: "java",
  sql: "sql",
  shell: "shell",
  css: "css",
  html: "html",
  markdown: "markdown",
  plain: "text",
};

function normalizeLang(raw: string): string | undefined {
  const key = raw.trim().toLowerCase().replace(/^\./, "");
  if (!key) return undefined;
  return ALIASES[key];
}

/** Resolve language id plus display label from explicit language/filename. */
export function resolveCodeLanguage(language: string, filename: string): ResolvedLanguage {
  const raw = language.trim();
  const displayRaw = raw.toLowerCase().replace(/^\./, "");
  if (raw) {
    const id = normalizeLang(raw);
    if (id) return { id, display: displayRaw };
  }
  if (filename) {
    const dot = filename.lastIndexOf(".");
    const ext = dot >= 0 ? filename.slice(dot + 1).toLowerCase() : "";
    const id = ext ? EXTENSIONS[ext] : undefined;
    if (id) {
      return { id, display: displayRaw || CANONICAL_DISPLAY[id] || id };
    }
  }
  return { id: "plain", display: displayRaw };
}

interface LexState {
  mode: "none" | "block" | "string" | "markupTag" | "jsxTag";
  end: string;
  kind: SyntaxTokenKind;
}

const FRESH_STATE: LexState = { mode: "none", end: "", kind: "plain" };

function isIdentStart(ch: string): boolean {
  if (!ch) return false;
  const c = ch.charCodeAt(0);
  return (
    (c >= 65 && c <= 90) ||
    (c >= 97 && c <= 122) ||
    c === 95 ||
    c === 36 ||
    c > 127
  );
}

function isIdentPart(ch: string): boolean {
  if (!ch) return false;
  const c = ch.charCodeAt(0);
  return isIdentStart(ch) || (c >= 48 && c <= 57);
}

function isDigit(ch: string): boolean {
  if (!ch) return false;
  const c = ch.charCodeAt(0);
  return c >= 48 && c <= 57;
}

function isSpace(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\r";
}

function nextNonSpace(line: string, from: number): string {
  let i = from;
  while (i < line.length && isSpace(line[i])) i++;
  return i < line.length ? line[i] : "";
}

function prevNonSpace(line: string, from: number): string {
  let i = from;
  while (i >= 0 && isSpace(line[i])) i--;
  return i >= 0 ? line[i] : "";
}

function pushToken(out: SyntaxToken[], text: string, kind: SyntaxTokenKind): void {
  if (!text) return;
  const last = out[out.length - 1];
  if (last && last.kind === kind) {
    last.text += text;
    return;
  }
  out.push({ text, kind });
}

function emitString(
  line: string,
  start: number,
  quote: string,
  out: SyntaxToken[],
  state: LexState,
  options: { raw?: boolean; multiline?: boolean; kind?: SyntaxTokenKind; sql?: boolean }
): number {
  const kind = options.kind || "string";
  const raw = Boolean(options.raw);
  let i = start + quote.length;
  let chunkStart = start;
  while (i < line.length) {
    if (options.sql && line[i] === "'" && line[i + 1] === "'") {
      i += 2;
      continue;
    }
    if (line.startsWith(quote, i)) {
      const end = i + quote.length;
      pushToken(out, line.slice(chunkStart, end), kind);
      return end;
    }
    if (!raw && line[i] === "\\") {
      if (i > chunkStart) pushToken(out, line.slice(chunkStart, i), kind);
      const next = i + 1 < line.length ? line[i + 1] : "";
      let escEnd = i + 2;
      if (next === "u" && i + 5 < line.length) escEnd = i + 6;
      else if (next === "x" && i + 3 < line.length) escEnd = i + 4;
      pushToken(out, line.slice(i, Math.min(escEnd, line.length)), "escape");
      i = Math.min(escEnd, line.length);
      chunkStart = i;
      continue;
    }
    i++;
  }
  if (chunkStart < line.length) pushToken(out, line.slice(chunkStart), kind);
  if (options.multiline) {
    state.mode = "string";
    state.end = quote;
    state.kind = kind;
  }
  return line.length;
}

function scanNumber(line: string, start: number): number {
  let i = start;
  if (line[i] === "-" || line[i] === "+") i++;
  if (line[i] === "0" && i + 1 < line.length) {
    const c = line[i + 1].toLowerCase();
    if (c === "x" || c === "b" || c === "o") {
      i += 2;
      while (i < line.length && /[0-9a-fA-F_]/.test(line[i])) i++;
      return i;
    }
  }
  while (i < line.length && (isDigit(line[i]) || line[i] === "_")) i++;
  if (line[i] === "." && (isDigit(line[i + 1] || "") || i > start)) {
    i++;
    while (i < line.length && (isDigit(line[i]) || line[i] === "_")) i++;
  }
  if (line[i] === "e" || line[i] === "E") {
    let j = i + 1;
    if (line[j] === "+" || line[j] === "-") j++;
    if (isDigit(line[j] || "")) {
      i = j + 1;
      while (i < line.length && (isDigit(line[i]) || line[i] === "_")) i++;
    }
  }
  while (i < line.length && /[a-zA-Z%]/.test(line[i])) i++;
  return i;
}

function isYamlMarkerStart(line: string, i: number): boolean {
  if (line[i] !== "-" && line[i] !== "+" && line[i] !== "*") return false;
  if (i > 0 && !isSpace(line[i - 1])) return false;
  return i + 1 >= line.length || isSpace(line[i + 1]);
}

function findBraceEnd(line: string, start: number): number {
  let depth = 1;
  for (let i = start; i < line.length; i++) {
    const ch = line[i];
    if (ch === "\\") {
      i++;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      i++;
      while (i < line.length) {
        if (line[i] === "\\") {
          i += 2;
          continue;
        }
        if (line[i] === quote) break;
        i++;
      }
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function scanJsxTag(
  line: string,
  start: number,
  out: SyntaxToken[],
  state: LexState,
  inBody: boolean
): number {
  let i = start;
  state.mode = "none";
  if (!inBody) {
    pushToken(out, "<", "punctuation");
    i++;
    if (line[i] === "/") {
      pushToken(out, "/", "punctuation");
      i++;
    }
    if (isIdentStart(line[i] || "")) {
      let j = i + 1;
      while (j < line.length && (isIdentPart(line[j]) || line[j] === "-" || line[j] === "." || line[j] === ":")) j++;
      pushToken(out, line.slice(i, j), "tag");
      i = j;
    }
  }
  while (i < line.length) {
    const ch = line[i];
    if (isSpace(ch)) {
      let j = i + 1;
      while (j < line.length && isSpace(line[j])) j++;
      pushToken(out, line.slice(i, j), "plain");
      i = j;
      continue;
    }
    if (ch === ">") {
      pushToken(out, ch, "punctuation");
      i++;
      return i;
    }
    if (ch === "/" && line[i + 1] === ">") {
      pushToken(out, "/>", "punctuation");
      i += 2;
      return i;
    }
    if (ch === "=") {
      pushToken(out, ch, "operator");
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      i = emitString(line, i, ch, out, state, {});
      continue;
    }
    if (ch === "{") {
      const end = findBraceEnd(line, i + 1);
      if (end >= 0) {
        pushToken(out, "{", "punctuation");
        const inner = line.slice(i + 1, end);
        if (inner) {
          const innerState: LexState = { mode: "none", end: "", kind: "plain" };
          tokenizeGenericLine(inner, PROFILES.ts, innerState, out);
        }
        pushToken(out, "}", "punctuation");
        i = end + 1;
        continue;
      }
    }
    if (isIdentStart(ch) || ch === "-" || ch === ":") {
      let j = i + 1;
      while (j < line.length && (isIdentPart(line[j]) || line[j] === "-" || line[j] === ":" || line[j] === ".")) j++;
      pushToken(out, line.slice(i, j), "attribute");
      i = j;
      continue;
    }
    pushToken(out, ch, "plain");
    i++;
  }
  state.mode = "jsxTag";
  return i;
}

function classifyWord(
  word: string,
  profile: LanguageProfile,
  line: string,
  end: number,
  prevChar: string,
  prevWord: string
): SyntaxTokenKind {
  const probe = profile.caseInsensitive ? word.toLowerCase() : word;
  if (profile.constants.has(probe)) return "constant";
  if (profile.keywords.has(probe)) return "keyword";
  if (profile.types.has(probe)) return "type";
  if (profile.builtins && profile.builtins.has(probe)) return "function";
  if (profile.markup) return "attribute";
  if (profile.css) {
    if (nextNonSpace(line, end) === ":") return "property";
    return "plain";
  }
  if (profile.yaml) {
    if (nextNonSpace(line, end) === ":") return "property";
    return "plain";
  }
  if (profile.shell) {
    if (nextNonSpace(line, end) === "=") return "variable";
    return "plain";
  }
  const next = nextNonSpace(line, end);
  if (next === "(") return "function";
  if (
    profile.keywordTypeNames !== false &&
    (prevWord === "type" ||
      prevWord === "class" ||
      prevWord === "interface" ||
      prevWord === "struct" ||
      prevWord === "enum" ||
      prevWord === "trait" ||
      prevWord === "def" ||
      prevWord === "func" ||
      prevWord === "function" ||
      prevWord === "const" ||
      prevWord === "let" ||
      prevWord === "var")
  ) {
    return "type";
  }
  if (prevChar === ".") return "property";
  if (next === ":" && (profile.id === "ts" || profile.id === "yaml")) return "property";
  if (
    word.length > 0 &&
    word[0] >= "A" &&
    word[0] <= "Z" &&
    !profile.shell &&
    profile.capitalTypes !== false
  ) {
    return "type";
  }
  return "plain";
}

function tokenizeGenericLine(
  line: string,
  profile: LanguageProfile,
  state: LexState,
  out: SyntaxToken[]
): void {
  let i = 0;
  // Continue multi-line block comments / strings / JSX tags from the previous line.
  if (state.mode === "jsxTag") {
    i = scanJsxTag(line, 0, out, state, true);
    if (state.mode === "jsxTag") return;
  } else if (state.mode !== "none") {
    const idx = line.indexOf(state.end);
    if (idx < 0) {
      pushToken(out, line, state.kind);
      return;
    }
    const end = idx + state.end.length;
    pushToken(out, line.slice(0, end), state.kind);
    state.mode = "none";
    state.end = "";
    state.kind = "plain";
    i = end;
  }

  let prevWord = "";
  let prevCharAll = "";
  let commandStart = true;
  while (i < line.length) {
    const ch = line[i];
    if (isSpace(ch)) {
      let j = i + 1;
      while (j < line.length && isSpace(line[j])) j++;
      pushToken(out, line.slice(i, j), "plain");
      i = j;
      continue;
    }

    if (profile.shell && ch === "$") {
      const next = line[i + 1] || "";
      if (next === "(") {
        pushToken(out, "$(", "punctuation");
        i += 2;
        commandStart = true;
        prevCharAll = "(";
        continue;
      }
      const m = /^\$(?:\{[^}]*\}|[A-Za-z_][A-Za-z0-9_]*|[0-9]+|[?@#*!$-])/.exec(line.slice(i));
      if (m) {
        pushToken(out, m[0], "variable");
        i += m[0].length;
        commandStart = false;
        prevCharAll = "a";
        continue;
      }
    }

    if (profile.python && ch === "@" && commandStart) {
      const m = /^@[A-Za-z_][A-Za-z0-9_.]*/.exec(line.slice(i));
      if (m) {
        pushToken(out, m[0], "meta");
        i += m[0].length;
        commandStart = false;
        prevCharAll = "a";
        continue;
      }
    }

    if (profile.css && ch === "@") {
      const m = /^@[A-Za-z-]+/.exec(line.slice(i));
      if (m) {
        pushToken(out, m[0], "meta");
        i += m[0].length;
        commandStart = false;
        prevCharAll = "a";
        continue;
      }
    }

    if (profile.yaml && isYamlMarkerStart(line, i)) {
      pushToken(out, ch, "punctuation");
      i++;
      commandStart = false;
      prevCharAll = ch;
      continue;
    }

    // Line comments.
    let lineComment: string | undefined;
    for (const marker of profile.lineComments) {
      if (line.startsWith(marker, i)) {
        // shell/python comments only start at a word boundary, not inside $# etc.
        if ((profile.hashComment || profile.shell) && marker === "#" && i > 0) {
          const prev = line[i - 1];
          if (!isSpace(prev) && !";|&()".includes(prev)) continue;
        }
        lineComment = marker;
        break;
      }
    }
    if (lineComment) {
      pushToken(out, line.slice(i), "comment");
      return;
    }

    // Block comments.
    if (profile.blockComment && line.startsWith(profile.blockComment[0], i)) {
      const [open, close] = profile.blockComment;
      const idx = line.indexOf(close, i + open.length);
      if (idx < 0) {
        pushToken(out, line.slice(i), "comment");
        state.mode = "block";
        state.end = close;
        state.kind = "comment";
        return;
      }
      const end = idx + close.length;
      pushToken(out, line.slice(i, end), "comment");
      i = end;
      prevCharAll = "/";
      commandStart = false;
      continue;
    }

    // Python triple-quoted strings.
    if (profile.tripleQuotes) {
      if (line.startsWith('"""', i) || line.startsWith("'''", i)) {
        const quote = line.slice(i, i + 3);
        i = emitString(line, i, quote, out, state, { multiline: true });
        prevCharAll = quote[0];
        commandStart = false;
        continue;
      }
    }

    // Strings.
    if (ch === '"' || ch === "'") {
      const multiline = false;
      const sql = Boolean(profile.sqlStrings && ch === "'");
      const raw = Boolean(profile.shell && ch === "'");
      i = emitString(line, i, ch, out, state, { raw, multiline, sql });
      prevCharAll = ch;
      commandStart = false;
      continue;
    }
    if (ch === "`") {
      const raw = Boolean(profile.rawBacktick);
      i = emitString(line, i, "`", out, state, { raw, multiline: true });
      prevCharAll = "`";
      commandStart = false;
      continue;
    }

    // Regex literals for TS/JS (simple heuristic: after operator/start).
    const regexPrev = i > 0 ? prevNonSpace(line, i - 1) : "";
    if (ch === "/" && profile.id === "ts" && (regexPrev === "" || "=(:,!&|?{};[]".includes(regexPrev))) {
      let j = i + 1;
      let inClass = false;
      let closed = false;
      while (j < line.length) {
        const c = line[j];
        if (c === "\\") {
          j += 2;
          continue;
        }
        if (c === "[") inClass = true;
        else if (c === "]") inClass = false;
        else if (c === "/" && !inClass) {
          closed = true;
          j++;
          break;
        }
        j++;
      }
      if (closed) {
        while (j < line.length && /[a-z]/i.test(line[j])) j++;
        pushToken(out, line.slice(i, j), "regexp");
        i = j;
        commandStart = false;
        prevCharAll = "/";
        continue;
      }
    }

    // Numbers (including CSS units / hex colors).
    if (isDigit(ch) || (ch === "-" && isDigit(line[i + 1] || "") && !isIdentPart(prevCharAll) && (profile.yaml || profile.css || profile.json || !profile.shell)) || (ch === "." && isDigit(line[i + 1] || ""))) {
      const prev = i > 0 ? line[i - 1] : "";
      if (!isIdentPart(prev) || ((profile.yaml || profile.css) && (prev === ":" || isSpace(prev)))) {
        const end = scanNumber(line, i);
        pushToken(out, line.slice(i, end), "number");
        i = end;
        commandStart = false;
        prevCharAll = "0";
        continue;
      }
    }
    if (ch === "#" && (profile.css || profile.markup) && /^#[0-9a-fA-F]{3,8}\b/.test(line.slice(i))) {
      const m = /^#[0-9a-fA-F]{3,8}\b/.exec(line.slice(i))!;
      pushToken(out, m[0], "constant");
      i += m[0].length;
      commandStart = false;
      prevCharAll = "f";
      continue;
    }

    // YAML anchors/aliases and block scalar markers.
    if (profile.yaml && (ch === "&" || ch === "*") && isIdentStart(line[i + 1] || "")) {
      let j = i + 1;
      while (j < line.length && (isIdentPart(line[j]) || line[j] === "-")) j++;
      pushToken(out, line.slice(i, j), "constant");
      i = j;
      commandStart = false;
      prevCharAll = "a";
      continue;
    }
    if (profile.yaml && (ch === "|" || ch === ">") && (nextNonSpace(line, i + 1) === "" || line[i + 1] === "-" || line[i + 1] === "+")) {
      pushToken(out, line.slice(i), "meta");
      return;
    }

    // Identifiers / keywords.
    const hyphenStart = Boolean(
      profile.css && ch === "-" && (isIdentStart(line[i + 1] || "") || line[i + 1] === "-")
    );
    if (isIdentStart(ch) || hyphenStart) {
      let j = i + 1;
      while (j < line.length && (isIdentPart(line[j]) || (profile.hyphenWords && line[j] === "-" && isIdentPart(line[j + 1] || "")))) j++;
      const word = line.slice(i, j);
      const prevChar = prevNonSpace(line, i - 1);
      let kind = classifyWord(word, profile, line, j, prevChar, prevWord);
      if (profile.shell && kind === "plain" && commandStart) kind = "function";
      pushToken(out, word, kind);
      prevWord = word;
      prevCharAll = word[word.length - 1] || "";
      commandStart = false;
      i = j;
      continue;
    }

    // Shell flags.
    if (profile.shell && ch === "-" && (isIdentStart(line[i + 1] || "") || line[i + 1] === "-")) {
      let j = i + 1;
      while (j < line.length && (isIdentPart(line[j]) || line[j] === "-" || line[j] === "=")) j++;
      pushToken(out, line.slice(i, j), "attribute");
      i = j;
      prevCharAll = "a";
      commandStart = false;
      continue;
    }

    // JSX/TSX tags (<Tag attr="v">, </Tag>, <Tag />).
    if (profile.id === "ts" && ch === "<") {
      const next = line[i + 1] || "";
      const jsxClose = next === "/" && isIdentStart(line[i + 2] || "");
      const jsxOpen =
        isIdentStart(next) &&
        (i === 0 ||
          (!isIdentPart(prevCharAll) && prevCharAll !== ")" && prevCharAll !== "]" && prevCharAll !== ".") ||
          ["return", "yield", "case", "default", "else"].includes(prevWord));
      if (jsxClose || jsxOpen) {
        i = scanJsxTag(line, i, out, state, false);
        prevWord = "";
        prevCharAll = ">";
        commandStart = false;
        continue;
      }
    }

    // Punctuation / operators.
    if ("()[]{},.;".includes(ch)) {
      pushToken(out, ch, "punctuation");
      i++;
      prevCharAll = ch;
      if (ch === "{" || ch === "(" || ch === ";") commandStart = Boolean(profile.shell);
      continue;
    }
    if (ch === ":") {
      pushToken(out, ch, profile.colonOperator ? "operator" : "punctuation");
      i++;
      prevCharAll = ch;
      continue;
    }
    if (profile.markup && (ch === "<" || ch === ">" || ch === "/" || ch === "=")) {
      pushToken(out, ch, "punctuation");
      i++;
      prevCharAll = ch;
      continue;
    }
    if ("+-*/%=<>!&|^~?@".includes(ch)) {
      pushToken(out, ch, "operator");
      if (profile.shell && (ch === "|" || ch === "&" || ch === ";" || ch === "(")) commandStart = true;
      i++;
      prevCharAll = ch;
      continue;
    }
    pushToken(out, ch, "plain");
    i++;
    prevCharAll = ch;
  }
}

function tokenizeJsonLine(line: string, out: SyntaxToken[]): void {
  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (isSpace(ch)) {
      let j = i + 1;
      while (j < line.length && isSpace(line[j])) j++;
      pushToken(out, line.slice(i, j), "plain");
      i = j;
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      let closed = false;
      while (j < line.length) {
        if (line[j] === "\\") {
          j += 2;
          continue;
        }
        if (line[j] === '"') {
          j++;
          closed = true;
          break;
        }
        j++;
      }
      const after = nextNonSpace(line, j);
      const isKey = after === ":" && closed;
      let k = i;
      let chunkStart = i;
      while (k < j) {
        if (line[k] === "\\") {
          if (k > chunkStart) pushToken(out, line.slice(chunkStart, k), isKey ? "property" : "string");
          const escEnd = Math.min(k + 2, j);
          pushToken(out, line.slice(k, escEnd), "escape");
          k = escEnd;
          chunkStart = k;
          continue;
        }
        k++;
      }
      if (chunkStart < j) pushToken(out, line.slice(chunkStart, j), isKey ? "property" : "string");
      i = j;
      continue;
    }
    if (isDigit(ch) || (ch === "-" && isDigit(line[i + 1] || ""))) {
      const end = scanNumber(line, i);
      pushToken(out, line.slice(i, end), "number");
      i = end;
      continue;
    }
    if (isIdentStart(ch)) {
      let j = i + 1;
      while (j < line.length && isIdentPart(line[j])) j++;
      const word = line.slice(i, j);
      pushToken(out, word, word === "true" || word === "false" || word === "null" ? "constant" : "plain");
      i = j;
      continue;
    }
    pushToken(out, ch, "punctuation");
    i++;
  }
}

function tokenizeMarkupLine(line: string, state: LexState, out: SyntaxToken[]): void {
  let i = 0;
  if (state.mode === "block") {
    const idx = line.indexOf(state.end);
    if (idx < 0) {
      pushToken(out, line, "comment");
      return;
    }
    const end = idx + state.end.length;
    pushToken(out, line.slice(0, end), "comment");
    state.mode = "none";
    state.end = "";
    state.kind = "plain";
    i = end;
  }
  let inTag = state.mode === "markupTag";
  state.mode = "none";
  let afterTagStart = false;
  let expectValue = false;
  if (inTag) {
    // A line continuing inside a tag: assume attributes until `>`.
    afterTagStart = false;
  }
  while (i < line.length) {
    const ch = line[i];
    if (inTag) {
      if (isSpace(ch)) {
        let j = i + 1;
        while (j < line.length && isSpace(line[j])) j++;
        pushToken(out, line.slice(i, j), "plain");
        i = j;
        continue;
      }
      if (ch === ">" ) {
        pushToken(out, ch, "punctuation");
        i++;
        inTag = false;
        afterTagStart = false;
        expectValue = false;
        continue;
      }
      if (ch === "/") {
        pushToken(out, ch, "punctuation");
        i++;
        continue;
      }
      if (ch === "=") {
        pushToken(out, ch, "operator");
        i++;
        expectValue = true;
        afterTagStart = false;
        continue;
      }
      if (ch === '"' || ch === "'") {
        i = emitString(line, i, ch, out, state, {});
        expectValue = false;
        afterTagStart = false;
        continue;
      }
      if (isIdentStart(ch) || ch === "-" || ch === ":") {
        let j = i + 1;
        while (j < line.length && (isIdentPart(line[j]) || line[j] === "-" || line[j] === ":" || line[j] === ".")) j++;
        const word = line.slice(i, j);
        let kind: SyntaxTokenKind;
        if (afterTagStart && !expectValue) {
          kind = "tag";
          afterTagStart = false;
        } else if (expectValue) {
          kind = "string";
          expectValue = false;
        } else {
          kind = "attribute";
        }
        pushToken(out, word, kind);
        i = j;
        continue;
      }
      pushToken(out, ch, "plain");
      i++;
      continue;
    }

    // Outside a tag.
    if (line.startsWith("<!--", i)) {
      const idx = line.indexOf("-->", i + 4);
      if (idx < 0) {
        pushToken(out, line.slice(i), "comment");
        state.mode = "block";
        state.end = "-->";
        state.kind = "comment";
        return;
      }
      const end = idx + 3;
      pushToken(out, line.slice(i, end), "comment");
      i = end;
      continue;
    }
    if (ch === "<") {
      const next = line[i + 1] || "";
      if (next === "!" || next === "?") {
        const idx = line.indexOf(">", i + 1);
        if (idx < 0) {
          pushToken(out, line.slice(i), "meta");
          i = line.length;
          continue;
        }
        pushToken(out, line.slice(i, idx + 1), "meta");
        i = idx + 1;
        continue;
      }
      if (next === "/" || isIdentStart(next)) {
        pushToken(out, "<", "punctuation");
        i++;
        if (line[i] === "/") {
          let j = i + 1;
          while (j < line.length && isSpace(line[j])) j++;
          pushToken(out, line.slice(i, j), "punctuation");
          i = j;
        } else {
          let j = i;
          while (j < line.length && isSpace(line[j])) j++;
          pushToken(out, line.slice(i, j), "plain");
          i = j;
        }
        inTag = true;
        afterTagStart = true;
        expectValue = false;
        continue;
      }
    }
    if (ch === "&") {
      const m = /^&(?:#[0-9]+|#x[0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]+);/.exec(line.slice(i));
      if (m) {
        pushToken(out, m[0], "escape");
        i += m[0].length;
        continue;
      }
    }
    pushToken(out, ch, "plain");
    i++;
  }
  if (inTag) {
    state.mode = "markupTag";
  }
}

function tokenizeMarkdownLine(line: string, out: SyntaxToken[]): void {
  if (/^\s{0,3}#{1,6}(?:\s|$)/.test(line)) {
    pushToken(out, line, "heading");
    return;
  }
  if (/^\s{0,3}(?:`{3,}|~{3,})/.test(line)) {
    pushToken(out, line, "meta");
    return;
  }
  if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
    pushToken(out, line, "punctuation");
    return;
  }
  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (i === 0) {
      const quote = /^(\s{0,3})(>)/.exec(line);
      if (quote) {
        pushToken(out, quote[1], "plain");
        pushToken(out, ">", "punctuation");
        i = quote[0].length;
        continue;
      }
      const marker = /^(\s*)([-*+]|\d+[.)])(\s+)/.exec(line);
      if (marker) {
        pushToken(out, marker[1], "plain");
        pushToken(out, marker[2], "punctuation");
        pushToken(out, marker[3], "plain");
        i = marker[0].length;
        continue;
      }
    }
    if (ch === "`") {
      let run = 1;
      while (line[i + run] === "`") run++;
      const marker = "`".repeat(run);
      const end = line.indexOf(marker, i + run);
      if (end > i) {
        pushToken(out, line.slice(i, end + run), "string");
        i = end + run;
        continue;
      }
    }
    if (ch === "!" && line[i + 1] === "[") {
      const close = line.indexOf("]", i + 2);
      if (close > 0 && line[close + 1] === "(") {
        const paren = line.indexOf(")", close + 2);
        if (paren > 0) {
          pushToken(out, line.slice(i, close + 1), "link");
          pushToken(out, line.slice(close + 1, paren + 1), "string");
          i = paren + 1;
          continue;
        }
      }
    }
    if (ch === "[") {
      const close = line.indexOf("](", i + 1);
      if (close > 0) {
        const paren = line.indexOf(")", close + 2);
        if (paren > 0) {
          pushToken(out, line.slice(i, close + 1), "link");
          pushToken(out, line.slice(close + 1, paren + 1), "string");
          i = paren + 1;
          continue;
        }
      }
    }
    if (ch === "<") {
      const m = /^<((?:https?|mailto):[^>\s]+)>/i.exec(line.slice(i));
      if (m) {
        pushToken(out, m[0], "link");
        i += m[0].length;
        continue;
      }
      const tag = /^<\/?[A-Za-z][^>]*>/.exec(line.slice(i));
      if (tag) {
        pushToken(out, tag[0], "meta");
        i += tag[0].length;
        continue;
      }
    }
    if (line.startsWith("**", i) || line.startsWith("__", i)) {
      const marker = line.slice(i, i + 2);
      const end = line.indexOf(marker, i + 2);
      if (end > i) {
        pushToken(out, line.slice(i, end + 2), "strong");
        i = end + 2;
        continue;
      }
    }
    if (line.startsWith("~~", i)) {
      const end = line.indexOf("~~", i + 2);
      if (end > i) {
        pushToken(out, line.slice(i, end + 2), "deleted");
        i = end + 2;
        continue;
      }
    }
    if (line.startsWith("==", i)) {
      const end = line.indexOf("==", i + 2);
      if (end > i) {
        pushToken(out, line.slice(i, end + 2), "constant");
        i = end + 2;
        continue;
      }
    }
    if ((ch === "*" || ch === "_") && line[i + 1] !== ch && line[i + 1] !== " ") {
      const end = line.indexOf(ch, i + 1);
      if (end > i + 1 && line[end - 1] !== " ") {
        pushToken(out, line.slice(i, end + 1), "emphasis");
        i = end + 1;
        continue;
      }
    }
    pushToken(out, ch, "plain");
    i++;
  }
}

function tokenizeLine(
  line: string,
  profile: LanguageProfile,
  state: LexState
): SyntaxToken[] {
  const out: SyntaxToken[] = [];
  if (line === "") return out;
  if (profile.id === "plain") {
    out.push({ text: line, kind: "plain" });
    return out;
  }
  if (profile.markdown) {
    tokenizeMarkdownLine(line, out);
    return out;
  }
  if (profile.json) {
    tokenizeJsonLine(line, out);
    return out;
  }
  if (profile.markup) {
    tokenizeMarkupLine(line, state, out);
    return out;
  }
  tokenizeGenericLine(line, profile, state, out);
  return out;
}

/** Split source into numbered lines (reference trimming + tab expansion). */
export function tokenizeCodeLines(
  source: string,
  language: string,
  filename = ""
): CodeLine[] {
  const resolved = resolveCodeLanguage(language, filename);
  const profile = PROFILES[resolved.id] || PROFILES.plain;
  const normalized = source.replace(/\r\n/g, "\n");
  const withoutLeading = normalized.startsWith("\n") ? normalized.slice(1) : normalized;
  const trimmed = withoutLeading.replace(/[ \t\r\n]+$/, "");
  const rawLines = trimmed.split("\n");
  const lines: CodeLine[] = [];
  const state: LexState = { ...FRESH_STATE };
  for (let i = 0; i < rawLines.length; i++) {
    // Keep tabs verbatim (mygoui codeBlock relies on MyGo TabSize(4) spans).
    const text = rawLines[i];
    lines.push({
      number: i + 1,
      text,
      tokens: tokenizeLine(text, profile, state),
    });
  }
  return lines;
}

/** Reference Oklab syntax token palette. */
export function syntaxTokenColor(
  kind: SyntaxTokenKind,
  t: Tokens
): { fg: string; italic?: boolean; bold?: boolean } {
  switch (kind) {
    case "comment":
      return { fg: t.textMuted, italic: true };
    case "string":
    case "regexp":
      return { fg: t.dark ? oklch(0.77, 0.15, 150) : oklch(0.46, 0.13, 150) };
    case "number":
    case "constant":
    case "escape":
      return { fg: t.dark ? oklch(0.8, 0.14, 75) : oklch(0.5, 0.14, 55) };
    case "keyword":
    case "operator":
      return { fg: t.dark ? oklch(0.78, 0.16, 285) : oklch(0.48, 0.15, 285) };
    case "type":
    case "tag":
      return { fg: t.dark ? oklch(0.79, 0.13, 230) : oklch(0.46, 0.13, 230) };
    case "function":
    case "meta":
      return { fg: t.dark ? oklch(0.8, 0.13, 25) : oklch(0.43, 0.12, 25) };
    case "property":
    case "attribute":
    case "variable":
      return { fg: t.dark ? oklch(0.79, 0.12, 85) : oklch(0.44, 0.12, 85) };
    case "link":
      return { fg: t.dark ? oklch(0.79, 0.1, 236) : oklch(0.46, 0.11, 236) };
    case "punctuation":
      return { fg: t.textSecondary };
    case "inserted":
      return { fg: t.success };
    case "deleted":
    case "invalid":
      return { fg: t.danger };
    case "heading":
    case "strong":
      return { fg: t.foreground, bold: true };
    case "emphasis":
      return { fg: t.foreground, italic: true };
    default:
      return { fg: t.foreground };
  }
}
