import assert from "node:assert/strict";
import * as core from "../src/index.ts";
import { errors, __resetBridge, __resetStores } from "./bridge-stub.mjs";

const {
  __createHMRKernel,
  __mygo_devtools_set_enabled,
  __mygo_core_metrics,
  __mountComponent,
  jsx,
  Column,
  Text,
  Show,
  For,
  signal,
  effect,
  onCleanup,
  __flushForTests,
} = core;

function expectThrow(fn, pattern, message) {
  let thrown = null;
  try {
    fn();
  } catch (err) {
    thrown = err;
  }
  assert.ok(thrown, message || "expected throw");
  assert.match(String(thrown && thrown.message ? thrown.message : thrown), pattern, message);
}
function metrics() {
  return JSON.parse(__mygo_core_metrics());
}

function mountKernelApp(kernel, modules, entry = "app.tsx") {
  kernel.begin(0, { entry, active: modules.map((m) => m.id) });
  for (const m of modules) {
    kernel.module(m.id, m.hash, m.init, m.meta, m.factory);
  }
  kernel.end();
  const root = kernel.mount(entry, {});
  __flushForTests();
  assert.ok(root > 0, "mount root");
}

function baselineFor(kernel) {
  const stats = JSON.parse(kernel.statsJson());
  const prevHashes = {};
  for (const id of Object.keys(stats.modules || {}).sort()) {
    prevHashes[id] = stats.modules[id].hash;
  }
  return { baseGeneration: stats.generation, prevHashes };
}

export function runP1HardeningTests() {
  // -------------------------------------------------------------------------
  // HMR baseline validation: missing/mismatched baseline and generation
  // jumps are rejected before any delta code/module state is applied.
  {
    __resetBridge();
    __resetStores();
    const kernel = __createHMRKernel(core);
    const meta = { components: {}, deps: [] };
    const factory = function (module, exports, require) {
      require("@mygo-tsx/core");
      module.exports = { value: 1 };
    };
    kernel.begin(0, { entry: "app.tsx", active: ["app.tsx"] });
    kernel.module("app.tsx", "h1", "i1", meta, factory);
    kernel.end();
    const prev = { "app.tsx": "h1" };
    const info = (extra = {}) => ({
      entry: "app.tsx",
      active: ["app.tsx"],
      baseGeneration: 0,
      prevHashes: { ...prev },
      ...extra,
    });

    expectThrow(() => kernel.begin(1, { entry: "app.tsx", active: ["app.tsx"] }), /baseline|baseGeneration|prevHashes/, "missing baseline must fail");
    expectThrow(() => kernel.begin(1, { entry: "app.tsx", active: ["app.tsx"], prevHashes: { ...prev } }), /baseGeneration/, "missing baseGeneration must fail");
    expectThrow(() => kernel.begin(1, { entry: "app.tsx", active: ["app.tsx"], baseGeneration: 0 }), /prevHashes/, "missing prevHashes must fail");
    expectThrow(() => kernel.begin(1, info({ baseGeneration: 1 })), /baseline generation mismatch/, "mismatched baseGeneration must fail");
    expectThrow(() => kernel.begin(1, info({ prevHashes: { "app.tsx": "wrong" } })), /prevHashes baseline mismatch/, "mismatched module hash must fail");
    expectThrow(() => kernel.begin(1, info({ prevHashes: {} })), /prevHashes baseline mismatch/, "mismatched module set must fail");
    expectThrow(() => kernel.begin(2, info()), /jump|skip|must be/, "generation jump/skip must fail");
    assert.equal(JSON.parse(kernel.statsJson()).generation, 0, "failed begins must not advance generation");

    // Matching baseline succeeds and advances generation/module state.
    kernel.begin(1, info());
    kernel.module("app.tsx", "h2", "i1", meta, factory);
    const res = kernel.end();
    assert.equal(res.generation, 1);
    const stats = JSON.parse(kernel.statsJson());
    assert.equal(stats.modules["app.tsx"].hash, "h2");
    assert.equal(stats.generation, 1);

    // Stale baseline (old hash) is rejected after commit.
    expectThrow(() => kernel.begin(2, { entry: "app.tsx", active: ["app.tsx"], baseGeneration: 1, prevHashes: { ...prev } }), /prevHashes baseline mismatch/, "");
    // Skipping generation 3 -> 4 (or 1 -> 3) is rejected.
    expectThrow(() => kernel.begin(3, { entry: "app.tsx", active: ["app.tsx"], baseGeneration: 1, prevHashes: { "app.tsx": "h2" } }), /jump|skip|must be/, "");
  }

  // -------------------------------------------------------------------------
  // Show/For effects inside branches/rows are disposed on replacement, key
  // change and unmount; disposed control effects do not accumulate stale
  // cleanup registrations.
  {
    __resetBridge();
    __resetStores();
    __mygo_devtools_set_enabled(true);
    const base = metrics();
    const on = signal(false);
    const items = signal([]);
    const branchDep = signal(0);
    const rowDep = signal(0);
    const rowA = { k: "a" };
    const rowB = { k: "b" };
    const rowC = { k: "c" };
    let branchCleanups = 0;
    let rowCleanups = 0;
    function Branch() {
      effect(() => {
        branchDep.get();
        onCleanup(() => branchCleanups++);
      });
      return jsx(Text, { children: "branch" });
    }
    function App() {
      return jsx(Column, {
        children: [
          jsx(Show, {
            when: () => on.get(),
            children: jsx(Branch, {}),
            fallback: jsx(Text, { children: "hidden" }),
          }),
          jsx(For, {
            each: () => items.get(),
            key: (item) => item.k,
            children: (item) => {
              effect(() => {
                rowDep.get();
                onCleanup(() => rowCleanups++);
              });
              return jsx(Text, { children: "row-" + item.k });
            },
          }),
        ],
      });
    }
    __mountComponent(App);
    __flushForTests();
    const startE = metrics().activeEffects;
    const startC = metrics().activeCleanups;

    on.set(true);
    __flushForTests();
    assert.equal(metrics().activeEffects, startE + 1, "Show branch effect created");
    on.set(false);
    __flushForTests();
    assert.equal(branchCleanups, 1, "Show branch cleanup ran on replacement");
    assert.equal(metrics().activeEffects, startE, "Show branch effect disposed");

    items.set([rowA, rowB]);
    __flushForTests();
    assert.equal(metrics().activeEffects, startE + 2, "For row effects created");
    assert.equal(metrics().activeCleanups, startC + 4, "For row effect+cleanup registered");

    // Key change for row a -> c disposes the old row effect and mounts c.
    items.set([rowC, rowB]);
    __flushForTests();
    assert.equal(rowCleanups, 1, "row effect disposed on key change");
    assert.equal(metrics().activeEffects, startE + 2, "key change keeps active row effects stable");
    assert.equal(metrics().activeCleanups, startC + 4, "key change does not leak cleanups");

    // Row removal disposes only that row's effect.
    items.set([rowC]);
    __flushForTests();
    assert.equal(rowCleanups, 2, "row effect disposed on removal");
    assert.equal(metrics().activeEffects, startE + 1, "removed row effect gone");
    assert.equal(metrics().activeCleanups, startC + 2, "removed row cleanup gone");

    // Unmount a Show branch containing a For: row effects and the For control
    // effect are disposed; only the still-mounted Show control effect remains.
    __resetBridge();
    const visible = signal(true);
    const list = signal(["x", "y"]);
    let unmountCleanups = 0;
    function App2() {
      return jsx(Column, {
        children: jsx(Show, {
          when: () => visible.get(),
          children: jsx(For, {
            each: () => list.get(),
            key: (item) => item,
            children: (item) => {
              effect(() => {
                onCleanup(() => unmountCleanups++);
              });
              return jsx(Text, { children: "u-" + item });
            },
          }),
        }),
      });
    }
    const beforeMount = metrics();
    __mountComponent(App2);
    __flushForTests();
    const mounted = metrics();
    assert.ok(mounted.activeEffects >= beforeMount.activeEffects + 4, "Show/For/row effects mounted");
    visible.set(false);
    __flushForTests();
    assert.equal(unmountCleanups, 2, "For row effects disposed on branch unmount");
    const afterUnmount = metrics();
    assert.equal(
      afterUnmount.activeEffects,
      beforeMount.activeEffects + 1,
      "only the Show control effect remains after branch unmount"
    );
    assert.equal(
      afterUnmount.activeCleanups,
      beforeMount.activeCleanups + 1,
      "disposed For/row cleanups were released from their owners"
    );
  }

  // -------------------------------------------------------------------------
  // HMR parent updates with Show/For must not leak disposed control effects
  // or cleanup registrations across generations.
  {
    __resetBridge();
    __resetStores();
    __mygo_devtools_set_enabled(true);
    const beforeMount = metrics();
    const kernel = __createHMRKernel(core);
    globalThis.__p1Show = signal(true);
    globalThis.__p1Items = signal(["a", "b"]);
    globalThis.__p1BranchCleanups = 0;
    globalThis.__p1RowCleanups = 0;
    const branchFactory = function (module, exports, require) {
      const c = require("@mygo-tsx/core");
      function Branch() {
        c.effect(() => {
          c.onCleanup(() => globalThis.__p1BranchCleanups++);
        });
        return c.jsx(c.Text, { children: "branch" });
      }
      module.exports = { Branch };
    };
    const appFactory = (version, withShowFor) =>
      function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        const branch = require("./branch");
        function App() {
          const children = [c.jsx(c.Text, { children: version })];
          if (withShowFor) {
            children.push(
              c.jsx(c.Show, {
                when: () => globalThis.__p1Show.get(),
                children: c.jsx(branch.Branch, {}),
                fallback: c.jsx(c.Text, { children: "hidden" }),
              })
            );
            children.push(
              c.jsx(c.For, {
                each: () => globalThis.__p1Items.get(),
                key: (x) => x,
                children: (x) => {
                  c.effect(() => {
                    c.onCleanup(() => globalThis.__p1RowCleanups++);
                  });
                  return c.jsx(c.Text, { children: "row-" + x });
                },
              })
            );
          }
          return c.jsx(c.Column, { children });
        }
        module.exports = { default: App };
      };
    const meta = (v) => ({ components: { default: v }, deps: ["branch.tsx"] });
    mountKernelApp(kernel, [
      {
        id: "branch.tsx",
        hash: "b1",
        init: "bi1",
        meta: { components: { Branch: "br1" }, deps: [] },
        factory: branchFactory,
      },
      { id: "app.tsx", hash: "a1", init: "ai1", meta: meta("app1"), factory: appFactory("v1", true) },
    ]);
    const baseline = metrics();
    assert.ok(baseline.activeEffects > beforeMount.activeEffects, "Show/For effects mounted");

    // Repeated parent HMR updates re-install Show/For control effects; stale
    // disposed effects must not accumulate cleanup registrations.
    for (let gen = 1; gen <= 3; gen++) {
      const nextHash = "a" + (gen + 1);
      const b = baselineFor(kernel);
      assert.equal(b.baseGeneration, gen - 1);
      kernel.begin(gen, {
        entry: "app.tsx",
        active: ["branch.tsx", "app.tsx"],
        ...b,
      });
      kernel.module("app.tsx", nextHash, "ai1", meta("app" + (gen + 1)), appFactory("v" + (gen + 1), true));
      const res = kernel.end();
      __flushForTests();
      assert.equal(res.generation, gen);
      assert.equal(res.renderFailures, 0);
      assert.equal(metrics().activeEffects, baseline.activeEffects, "parent update preserved active effects (gen " + gen + ")");
      assert.equal(metrics().activeCleanups, baseline.activeCleanups, "parent update leaked cleanups (gen " + gen + ")");
    }

    // Branch toggle disposes the branch child effect.
    globalThis.__p1Show.set(false);
    __flushForTests();
    assert.equal(globalThis.__p1BranchCleanups, 1, "Show branch child effect disposed");
    assert.equal(metrics().activeEffects, baseline.activeEffects - 1, "branch effect removed");
    // Row key change/removal disposes old row effects (row a is removed while
    // row b is reused because its item is unchanged).
    const rowCleanupsBefore = globalThis.__p1RowCleanups;
    globalThis.__p1Items.set(["b", "c"]);
    __flushForTests();
    assert.equal(globalThis.__p1RowCleanups, rowCleanupsBefore + 1, "changed row effects disposed");
    // Unmount Show/For through a parent HMR update: all Show/For/row/branch
    // effects are released back to the pre-mount level.
    const b = baselineFor(kernel);
    kernel.begin(4, {
      entry: "app.tsx",
      active: ["branch.tsx", "app.tsx"],
      ...b,
    });
    kernel.module("app.tsx", "a5", "ai1", meta("app5"), appFactory("v5", false));
    kernel.end();
    __flushForTests();
    assert.equal(metrics().activeEffects, beforeMount.activeEffects, "Show/For unmount released all effects");
    assert.equal(metrics().activeCleanups, beforeMount.activeCleanups, "Show/For unmount released all cleanups");
  }

  // -------------------------------------------------------------------------
  // RenderFailures counts failures in plain function components, Show
  // branches and For rows, not only HMR component proxies.
  {
    const runScenario = (kind) => {
      __resetBridge();
      __resetStores();
      const kernel = __createHMRKernel(core);
      globalThis.__p1ForBoom = false;
      const childFactory = function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        function Inner(props) {
          if (props.label === "boom") throw new Error("plain-render-boom");
          return c.jsx(c.Text, { children: "inner-" + props.label });
        }
        function Branch(props) {
          if (props.label === "boom") throw new Error("show-render-boom");
          return c.jsx(c.Text, { children: "branch-" + props.label });
        }
        module.exports = { Inner, Branch };
      };
      const factoryFor = (version) =>
        function (module, exports, require) {
          const c = require("@mygo-tsx/core");
          const child = require("./child");
          function App() {
            if (kind === "plain") {
              return c.jsx(c.Column, { children: c.jsx(child.Inner, { label: version }) });
            }
            if (kind === "show") {
              return c.jsx(c.Column, {
                children: c.jsx(c.Show, {
                  when: true,
                  children: c.jsx(child.Branch, { label: version }),
                  fallback: c.jsx(c.Text, { children: "hidden" }),
                }),
              });
            }
            return c.jsx(c.Column, {
              children: c.jsx(c.For, {
                each: ["a"],
                key: (x) => x,
                children: (x) => {
                  if (globalThis.__p1ForBoom) throw new Error("for-render-boom");
                  return c.jsx(c.Text, { children: version + "-" + x });
                },
              }),
            });
          }
          module.exports = { default: App };
        };
      const metaFor = (version) => ({ components: { default: version }, deps: ["child.tsx"] });
      mountKernelApp(kernel, [
        {
          id: "child.tsx",
          hash: "c1",
          init: "ci1",
          meta: { components: {}, deps: [] },
          factory: childFactory,
        },
        {
          id: "app.tsx",
          hash: "a1",
          init: "ai1",
          meta: metaFor("app1"),
          factory: factoryFor("ok1"),
        },
      ]);
      // Trigger failure during generation 1.
      if (kind === "for") globalThis.__p1ForBoom = true;
      const failingVersion = kind === "for" ? "v2" : "boom";
      kernel.begin(1, {
        entry: "app.tsx",
        active: ["child.tsx", "app.tsx"],
        ...baselineFor(kernel),
      });
      kernel.module(
        "app.tsx",
        "a2",
        "ai1",
        metaFor("app2"),
        factoryFor(failingVersion)
      );
      const failRes = kernel.end();
      __flushForTests();
      assert.equal(
        failRes.renderFailures,
        1,
        kind + " failure must increment RenderFailures: " + JSON.stringify(failRes)
      );
      const expectedMsg = kind === "plain" ? "plain-render-boom" : kind === "show" ? "show-render-boom" : "for-render-boom";
      assert.ok(errors.some((e) => String(e.message).includes(expectedMsg)), kind + " render error must be reported");
      // Fix and recover during generation 2.
      if (kind === "for") globalThis.__p1ForBoom = false;
      kernel.begin(2, {
        entry: "app.tsx",
        active: ["child.tsx", "app.tsx"],
        ...baselineFor(kernel),
      });
      kernel.module(
        "app.tsx",
        "a3",
        "ai1",
        metaFor("app3"),
        factoryFor(kind === "for" ? "v3" : "ok2")
      );
      const okRes = kernel.end();
      __flushForTests();
      assert.equal(
        okRes.renderFailures,
        0,
        kind + " recovery must clear RenderFailures: " + JSON.stringify(okRes)
      );
    };
    runScenario("plain");
    runScenario("show");
    runScenario("for");
  }
}
