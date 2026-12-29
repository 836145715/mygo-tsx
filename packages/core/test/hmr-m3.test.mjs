import assert from "node:assert/strict";
import * as core from "../src/index.ts";
import { ops, __resetBridge } from "./bridge-stub.mjs";
import { beginUpdate } from "./hmr-helpers.mjs";

const { __createHMRKernel, jsx, Box, Button, Column, Text, __dispatchEvent, __flushForTests } = core;

function clickButton(label) {
  let btn = null;
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "createNode" && o.type === "Button" && o.props && o.props.text === label) {
      btn = o;
      break;
    }
  }
  assert.ok(btn, "button " + label + " not created");
  let cbId = 0;
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "addEvent" && o.id === btn.id && o.event === "click") {
      cbId = o.cbId;
      break;
    }
  }
  assert.ok(cbId > 0, "button has no click callback");
  __dispatchEvent(cbId, JSON.stringify({ type: "click", target: btn.id }));
  __flushForTests();
}

function styleSpecFor(id) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i];
    if (o.op === "registerStyles" && o.styles && o.styles[String(id)]) {
      return o.styles[String(id)];
    }
  }
  return null;
}

export function runHmrM3CoreTests() {
  {
    __resetBridge();
    const kernel = __createHMRKernel(core);
    const makeFactory = () =>
      function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        function App() {
          const local = c.signal(0);
          return c.jsx(c.Column, {
            children: [
              c.jsx(c.Button, { onClick: () => local.update((n) => n + 1), children: "Inc" }),
              c.jsx(c.Text, { children: () => "local=" + local.get() }),
              c.jsx(c.Box, { style: c.__mygo_hmr_style("app.tsx#App#style0"), children: "styled" }),
            ],
          });
        }
        module.exports = { default: App };
      };
    const meta = { components: { default: "app-c1" }, deps: [] };
    kernel.begin(0, { entry: "app.tsx", active: ["app.tsx"] });
    kernel.styles({
      "app.tsx#App#style0": { hash: "s1", spec: { w: 100, bg: "surface" } },
    });
    kernel.module("app.tsx", "app-h1", "app-i1", meta, makeFactory());
    kernel.end();
    assert.ok(kernel.mount("app.tsx", {}) > 0);
    __flushForTests();

    const boxCreate = ops.find((o) => o.op === "createNode" && o.type === "Box" && o.props && o.props.style);
    assert.ok(boxCreate, "styled Box node created");
    const boxId = boxCreate.id;
    const initialStyleId = boxCreate.props.style;
    assert.ok(initialStyleId > 0, "initial style id assigned");
    let initialSpec = styleSpecFor(initialStyleId);
    assert.equal(initialSpec.w, 100);
    assert.equal(initialSpec.bg, "surface");
    let stats = JSON.parse(kernel.statsJson());
    assert.equal(stats.renders["app.tsx#default"], 1);
    assert.equal(stats.styles["app.tsx#App#style0"].boundNodes, 1);

    clickButton("Inc");
    assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "local=1"), "local signal 1");

    // Style-only update: no module call, no component rerender, only the bound
    // node's style prop changes to the new interned style ID.
    const mark = ops.length;
    beginUpdate(kernel, 1, { entry: "app.tsx", active: ["app.tsx"] });
    kernel.styles({
      "app.tsx#App#style0": { hash: "s2", spec: { w: 200, bg: "accent" } },
    });
    const res = kernel.end();
    __flushForTests();
    const recent = ops.slice(mark);
    assert.equal(res.updated.length, 0);
    assert.equal(res.rerendered, 0);
    assert.deepEqual(res.styles, ["app.tsx#App#style0"]);
    assert.ok(!recent.some((o) => o.op === "removeChild" || o.op === "createNode"), "no node rebuild");
    const styleSet = recent.filter((o) => o.op === "setProp" && o.id === boxId && o.key === "style");
    assert.equal(styleSet.length, 1, "one style prop update");
    const newStyleId = styleSet[0].value;
    assert.ok(newStyleId !== initialStyleId && newStyleId > 0);
    const newSpec = styleSpecFor(newStyleId);
    assert.equal(newSpec.w, 200);
    assert.equal(newSpec.bg, "accent");
    stats = JSON.parse(kernel.statsJson());
    assert.equal(stats.renders["app.tsx#default"], 1, "component not rerendered");
    assert.equal(stats.history[stats.history.length - 1].ok, true);
    assert.deepEqual(stats.history[stats.history.length - 1].styles, ["app.tsx#App#style0"]);

    // Local component signal survives the style fast refresh.
    clickButton("Inc");
    assert.ok(ops.some((o) => o.op === "setProp" && o.key === "text" && o.value === "local=2"), "local signal preserved");

    // Removing the style definition (null spec) clears only the bound node style.
    const mark2 = ops.length;
    beginUpdate(kernel, 2, { entry: "app.tsx", active: ["app.tsx"] });
    kernel.styles({ "app.tsx#App#style0": { hash: "s3", spec: null } });
    kernel.end();
    __flushForTests();
    const recent2 = ops.slice(mark2);
    assert.ok(!recent2.some((o) => o.op === "createNode"), "removal no rebuild");
    assert.ok(
      recent2.some((o) => o.op === "setProp" && o.id === boxId && o.key === "style" && o.value === 0),
      "style cleared to 0"
    );

    // Failed update: staged style change + throwing module factory must abort
    // without applying the style or half-updating nodes.
    const mark3 = ops.length;
    let failed = false;
    try {
      beginUpdate(kernel, 3, { entry: "app.tsx", active: ["app.tsx"] });
      kernel.styles({ "app.tsx#App#style0": { hash: "s4", spec: { w: 999 } } });
      kernel.module("app.tsx", "app-h2", "app-i1", meta, function () {
        throw new Error("style-txn-boom");
      });
      kernel.end();
    } catch (_) {
      failed = true;
      kernel.abort();
    }
    assert.ok(failed, "update threw");
    assert.equal(ops.slice(mark3).length, 0, "no ops after rollback");
    stats = JSON.parse(kernel.statsJson());
    assert.equal(stats.generation, 2, "generation unchanged after rollback");
    assert.equal(stats.rollbacks, 1);
    const lastHist = stats.history[stats.history.length - 1];
    assert.equal(lastHist.ok, false);
    assert.equal(lastHist.rolledBack, true);

    // A later valid update recovers and applies styles.
    const mark4 = ops.length;
    beginUpdate(kernel, 3, { entry: "app.tsx", active: ["app.tsx"] });
    kernel.styles({ "app.tsx#App#style0": { hash: "s5", spec: { w: 300 } } });
    kernel.end();
    __flushForTests();
    const recent4 = ops.slice(mark4);
    const set4 = recent4.find((o) => o.op === "setProp" && o.id === boxId && o.key === "style");
    assert.ok(set4 && set4.value > 0, "recovered style applied");
    assert.equal(styleSpecFor(set4.value).w, 300);

    // DevTools stats expose instance signature and props summary.
    stats = JSON.parse(kernel.statsJson());
    const inst = stats.instances.filter((x) => x.id === "app.tsx#default").pop();
    assert.ok(inst, "instance entry");
    assert.ok(inst.signature.includes("app-c1"), "signature was " + inst.signature);
    assert.ok(inst.props.keys.length === 0);
    assert.ok(stats.history.length >= 4);
  }
}
