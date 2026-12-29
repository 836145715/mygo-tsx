// Shared HMR payload serialization for the CLI bootstrap and classic-script
// update builders. Mirrors the module(...) call layout and line-offset
// calculation in compiler/hmr.go so source maps line up on both paths.

export function countNewlines(text) {
  let n = 0;
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) n++;
  return n;
}

export function moduleMetaJSON(m) {
  const components = {};
  for (const key of Object.keys(m.components || {}).sort()) {
    components[key] = m.components[key];
  }
  const obj = { components };
  if (m.deps && m.deps.length > 0) obj.deps = m.deps;
  return JSON.stringify(obj);
}

export function moduleSourceInfoJSON(m, lineOffset) {
  return JSON.stringify({
    sourceName: m.sourceName || m.id,
    lineOffset,
    sourceMap: m.sourceMap || "",
  });
}

export function hmrStylesObjectJS(styles) {
  const parts = [];
  for (const st of styles) {
    const spec = st.spec && st.spec.length > 0 ? st.spec : "null";
    parts.push(`${JSON.stringify(st.site)}:{hash:${JSON.stringify(st.hash)},spec:${spec}}`);
  }
  return "{" + parts.join(",") + "}";
}

// ScriptBuilder tracks the current output line so per-module source-map
// line offsets are computed from the real generated script text.
export class ScriptBuilder {
  constructor() {
    this.parts = [];
    this.line = 1;
  }

  pushRaw(text) {
    this.parts.push(text);
    this.line += countNewlines(text);
  }

  addLine(text) {
    this.pushRaw(text + "\n");
  }

  writeModule(m, receiver, indent) {
    this.pushRaw(
      `${indent}${receiver}.module(${JSON.stringify(m.id)}, ${JSON.stringify(m.hash)}, ${JSON.stringify(m.initHash)}, ${moduleMetaJSON(m)}, function (module, exports, require) {\n`
    );
    const lineOffset = this.line;
    const code = m.code.endsWith("\n") ? m.code : m.code + "\n";
    this.pushRaw(code);
    this.addLine(`${indent}}, ${moduleSourceInfoJSON(m, lineOffset)});`);
  }

  toString() {
    return this.parts.join("");
  }
}
