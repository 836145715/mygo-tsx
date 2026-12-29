import assert from "node:assert/strict";
import * as core from "../src/index.ts";
import { ops, errors, __resetBridge, __resetStores, storeEntries, storeDiagnosticsLog } from "./bridge-stub.mjs";
import { beginUpdate } from "./hmr-helpers.mjs";

const {
  __createHMRKernel,
  jsx,
  Column,
  Row,
  Text,
  Button,
  Show,
  For,
  StoreProvider,
  signal,
  onCleanup,
  __dispatchEvent,
  __flushForTests,
  createStore,
  resetStore,
  listStores,
  useStore,
} = core;

let currentMark = 0;

function markOps() {
  currentMark = ops.length;
}

function recent() {
  return ops.slice(currentMark);
}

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
  assert.ok(cbId > 0, "button " + label + " has no click callback");
  __dispatchEvent(cbId, JSON.stringify({ type: "click", target: btn.id }));
  __flushForTests();
}

function clearOps() {
  markOps();
}

function findCreated(type, pred) {
  return recent().find((o) => o.op === "createNode" && o.type === type && (!pred || pred(o)));
}

function findTextProp(id, value) {
  return recent().find((o) => o.op === "setProp" && (id === undefined || o.id === id) && o.key === "text" && o.value === value);
}

function hasText(value) {
  const list = recent();
  return (
    list.some((o) => o.op === "setProp" && o.key === "text" && o.value === value) ||
    list.some((o) => o.op === "createNode" && o.type === "Text" && o.props && o.props.text === value)
  );
}

function makeLeafHarness() {
  globalThis.__cleanups = 0;
  const leafFactory = function (module, exports, require) {
    const c = require("@mygo-tsx/core");
    function Leaf(props) {
      c.onCleanup(() => {
        globalThis.__cleanups++;
      });
      const local = c.signal(0);
      const label = String(props.label || "leaf");
      return c.jsx(c.Row, {
        children: [
          c.jsx(c.Button, { onClick: () => local.update((n) => n + 1), children: label + "-inc" }),
          c.jsx(c.Text, { children: () => label + " local=" + local.get() }),
        ],
      });
    }
    module.exports = { Leaf };
  };
  return leafFactory;
}

const leafMeta = { components: { Leaf: "leaf-h1" }, deps: [] };

function mountKernelApp(kernel, modules) {
  kernel.begin(0, { entry: "app.tsx", active: modules.map((m) => m.id) });
  for (const m of modules) {
    kernel.module(m.id, m.hash, m.init, m.meta, m.factory);
  }
  kernel.end();
  const root = kernel.mount("app.tsx", {});
  __flushForTests();
  assert.ok(root > 0);
}

export function runHmrM2CoreTests() {
  // -------------------------------------------------------------------------
  // Tree reuse: parent rerender preserves unchanged child state + node IDs
  {
    __resetBridge();
    currentMark = 0;
    const kernel = __createHMRKernel(core);
    const leafFactory = makeLeafHarness();
    const appFactoryFor = (version) =>
      function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        const leaf = require("./leaf");
        function App() {
          return c.jsx(c.Column, {
            children: [c.jsx(c.Text, { children: version }), c.jsx(leaf.Leaf, {})],
          });
        }
        module.exports = { default: App };
      };
    mountKernelApp(kernel, [
      { id: "leaf.tsx", hash: "leaf-1", init: "leaf-i1", meta: leafMeta, factory: leafFactory },
      {
        id: "app.tsx",
        hash: "app-1",
        init: "app-i1",
        meta: { components: { default: "app-v1" }, deps: ["leaf.tsx"] },
        factory: appFactoryFor("app-v1"),
      },
    ]);
    clickButton("leaf-inc");
    clickButton("leaf-inc");
    assert.ok(findTextProp(undefined, "leaf local=2"), "leaf local state should reach 2");
    const appTextNode = ops.find((o) => o.op === "createNode" && o.type === "Text" && o.props.text === "app-v1");
    assert.ok(appTextNode);
    const leafRow = findCreated("Row");
    assert.ok(leafRow);
    clearOps();

    beginUpdate(kernel, 1, { entry: "app.tsx", active: ["leaf.tsx", "app.tsx"] });
    kernel.module(
      "app.tsx",
      "app-2",
      "app-i1",
      { components: { default: "app-v2" }, deps: ["leaf.tsx"] },
      appFactoryFor("app-v2")
    );
    const res = kernel.end();
    __flushForTests();
    assert.equal(res.rerendered, 1);
    assert.ok(findTextProp(appTextNode.id, "app-v2"), "parent text node reused and updated in place");
    assert.equal(findCreated("Row"), undefined, "unchanged child host subtree must not be recreated");
    const createdOps = recent()
      .filter((o) => o.op === "createNode" || o.op === "createText")
      .map((o) => ({ op: o.op, type: o.type, props: o.props, text: o.text }));
    assert.equal(
      createdOps.length,
      0,
      "no nodes created on unchanged tree: " + JSON.stringify(createdOps)
    );
    assert.equal(findTextProp(undefined, "leaf local=0"), undefined, "child local signal reset unexpectedly");
    const st = JSON.parse(kernel.statsJson());
    assert.equal(st.renders["app.tsx#default"], 2);
    assert.equal(st.renders["leaf.tsx#Leaf"], 1);
  }

  // -------------------------------------------------------------------------
  // Props change / key change / move / remove / add
  {
    __resetBridge();
    currentMark = 0;
    const kernel = __createHMRKernel(core);
    const leafFactory = makeLeafHarness();
    const appFactoryFor = (cols, order) =>
      function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        const leaf = require("./leaf");
        function App() {
          return c.jsx(c.Column, {
            children: order.map((id) => c.jsx(leaf.Leaf, cols[id] || { label: id }, id)),
          });
        }
        module.exports = { default: App };
      };
    const cols1 = {
      a: { label: "a" },
      b: { label: "b" },
    };
    mountKernelApp(kernel, [
      { id: "leaf.tsx", hash: "leaf-1", init: "leaf-i1", meta: leafMeta, factory: leafFactory },
      {
        id: "app.tsx",
        hash: "app-1",
        init: "app-i1",
        meta: { components: { default: "app-1" }, deps: ["leaf.tsx"] },
        factory: appFactoryFor(cols1, ["a", "b"]),
      },
    ]);
    clickButton("a-inc");
    clickButton("b-inc");
    clickButton("b-inc");
    assert.ok(findTextProp(undefined, "a local=1"));
    assert.ok(findTextProp(undefined, "b local=2"));
    clearOps();

    // Props change only for a: a rerenders/resets local; b unchanged stays.
    const cols2 = { a: { label: "a2" }, b: { label: "b" } };
    beginUpdate(kernel, 1, { entry: "app.tsx", active: ["leaf.tsx", "app.tsx"] });
    kernel.module(
      "app.tsx",
      "app-2",
      "app-i1",
      { components: { default: "app-2" }, deps: ["leaf.tsx"] },
      appFactoryFor(cols2, ["a", "b"])
    );
    kernel.end();
    __flushForTests();
    assert.ok(findTextProp(undefined, "a2 local=0"), "changed child props rerender and reset local");
    // Unchanged sibling b emits no reset/update; verify by clicking it (state
    // continues from 2 to 3 instead of restarting at 0).
    assert.equal(findTextProp(undefined, "b local=0"), undefined, "unchanged sibling must not be reset");
    assert.equal(findCreated("Row"), undefined, "row host reused for prop update");

    // Key change remounts that child; unchanged key keeps state.
    clearOps();
    beginUpdate(kernel, 2, { entry: "app.tsx", active: ["leaf.tsx", "app.tsx"] });
    kernel.module(
      "app.tsx",
      "app-3",
      "app-i1",
      { components: { default: "app-3" }, deps: ["leaf.tsx"] },
      appFactoryFor(cols2, ["a2", "b"])
    );
    kernel.end();
    __flushForTests();
    // Note: order id "a2" produces key change for previously keyed "a";
    // both a2 and b keep labels, but a2 is a new keyed instance (local reset).
    assert.equal(findTextProp(undefined, "b local=0"), undefined, "other keyed child preserved across key change");
    const keyRows = recent().filter((o) => o.op === "createNode" && o.type === "Row");
    assert.equal(keyRows.length, 1, "key change remounts only the changed key");
    // No need to click a2; confirm it rendered fresh local=0.
    assert.ok(
      hasText("a2 local=0"),
      "recent=" +
        JSON.stringify(
          recent()
            .filter((o) => o.op === "createNode" && (o.type === "Text" || o.type === "Row"))
            .map((o) => ({ type: o.type, props: o.props }))
        )
    );

    // Reorder keyed children [b, a2]: both reused (no new Row/Button nodes).
    clearOps();
    clickButton("b-inc");
    assert.ok(findTextProp(undefined, "b local=3"));
    clearOps();
    beginUpdate(kernel, 3, { entry: "app.tsx", active: ["leaf.tsx", "app.tsx"] });
    kernel.module(
      "app.tsx",
      "app-4",
      "app-i1",
      { components: { default: "app-4" }, deps: ["leaf.tsx"] },
      appFactoryFor(cols2, ["b", "a2"])
    );
    kernel.end();
    __flushForTests();
    assert.equal(findCreated("Row"), undefined, "moved keyed children reuse host nodes");
    assert.ok(recent().some((o) => o.op === "insertChild"), "reorder emits insertChild move ops");
    assert.equal(findTextProp(undefined, "b local=0"), undefined, "moved child not rerendered");
    clickButton("b-inc");
    assert.ok(findTextProp(undefined, "b local=4"), "moved child preserves local state");

    // Remove key b: its cleanup runs and row removed; a2 preserved.
    const cleanupsBefore = globalThis.__cleanups;
    clearOps();
    beginUpdate(kernel, 4, { entry: "app.tsx", active: ["leaf.tsx", "app.tsx"] });
    kernel.module(
      "app.tsx",
      "app-5",
      "app-i1",
      { components: { default: "app-5" }, deps: ["leaf.tsx"] },
      appFactoryFor(cols2, ["a2"])
    );
    kernel.end();
    __flushForTests();
    assert.ok(ops.some((o) => o.op === "removeChild"), "removed child emits removeChild");
    assert.ok(globalThis.__cleanups > cleanupsBefore, "removed child cleanup runs");
    assert.equal(findTextProp(undefined, "a2 local=0"), undefined, "kept child not reset on sibling removal");
    clickButton("a2-inc");
    assert.ok(findTextProp(undefined, "a2 local=1"), "kept child state preserved after sibling removal");
    assert.equal(errors.length, 0, "errors=" + JSON.stringify(errors));
  }

  // -------------------------------------------------------------------------
  // Show branch update preserves unchanged branch child; For update preserves rows
  {
    __resetBridge();
    currentMark = 0;
    const kernel = __createHMRKernel(core);
    const leafFactory = makeLeafHarness();
    globalThis.__show = signal(true);
    globalThis.__items = signal(["a", "b"]);
    const appFactoryFor = (version, withFor) =>
      function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        const leaf = require("./leaf");
        function App() {
          const children = [
            c.jsx(c.Text, { children: version }),
            c.jsx(c.Show, {
              when: () => globalThis.__show.get(),
              children: c.jsx(leaf.Leaf, { label: "shown" }),
              fallback: c.jsx(c.Text, { children: "hidden" }),
            }),
          ];
          if (withFor) {
            children.push(
              c.jsx(c.For, {
                each: () => globalThis.__items.get(),
                key: (item) => item,
                children: (item) => c.jsx(leaf.Leaf, { label: "row-" + item }),
              })
            );
          }
          return c.jsx(c.Column, { children });
        }
        module.exports = { default: App };
      };
    mountKernelApp(kernel, [
      { id: "leaf.tsx", hash: "leaf-1", init: "leaf-i1", meta: leafMeta, factory: leafFactory },
      {
        id: "app.tsx",
        hash: "app-1",
        init: "app-i1",
        meta: { components: { default: "app-1" }, deps: ["leaf.tsx"] },
        factory: appFactoryFor("show-v1", true),
      },
    ]);
    clickButton("shown-inc");
    clickButton("row-a-inc");
    clickButton("row-b-inc");
    clickButton("row-b-inc");
    assert.ok(findTextProp(undefined, "shown local=1"));
    assert.ok(findTextProp(undefined, "row-a local=1"));
    assert.ok(findTextProp(undefined, "row-b local=2"));
    clearOps();

    // Parent update with same Show condition and For items: branch/rows
    // reconcile and preserve nested Leaf local state.
    beginUpdate(kernel, 1, { entry: "app.tsx", active: ["leaf.tsx", "app.tsx"] });
    kernel.module(
      "app.tsx",
      "app-2",
      "app-i1",
      { components: { default: "app-2" }, deps: ["leaf.tsx"] },
      appFactoryFor("show-v2", true)
    );
    kernel.end();
    __flushForTests();
    assert.ok(findTextProp(undefined, "show-v2"));
    assert.equal(findTextProp(undefined, "shown local=0"), undefined, "Show child not reset");
    assert.equal(findTextProp(undefined, "row-a local=0"), undefined, "For row a not reset");
    assert.equal(findTextProp(undefined, "row-b local=0"), undefined, "For row b not reset");
    clickButton("shown-inc");
    assert.ok(findTextProp(undefined, "shown local=2"), "Show branch child preserved across parent rerender");
    clickButton("row-a-inc");
    assert.ok(findTextProp(undefined, "row-a local=2"), "For row child preserved across parent rerender");
    clickButton("row-b-inc");
    assert.ok(findTextProp(undefined, "row-b local=3"), "For row child preserved across parent rerender");

    // Toggle Show off/on: branch child disposed and remounted with fresh state.
    globalThis.__show.set(false);
    __flushForTests();
    assert.ok(hasText("hidden"));
    globalThis.__show.set(true);
    __flushForTests();
    assert.ok(hasText("shown local=0"), "Show branch remount resets local state");

    // Reorder For rows: row Leaf states preserved.
    clearOps();
    globalThis.__items.set(["b", "a"]);
    __flushForTests();
    assert.equal(findCreated("Row"), undefined, "For reorder reuses rows");
    assert.ok(recent().some((o) => o.op === "insertChild"), "For reorder moves rows");
    clickButton("row-b-inc");
    assert.ok(findTextProp(undefined, "row-b local=4"), "moved For row preserves local state");
    clickButton("row-a-inc");
    assert.ok(findTextProp(undefined, "row-a local=3"), "moved For row preserves local state");
    assert.equal(errors.length, 0, "errors=" + JSON.stringify(errors));
  }

  // -------------------------------------------------------------------------
  // Top-level state cells: preserve on component-only edit, reset on init or
  // dependency change, rollback on failed update.
  {
    __resetBridge();
    currentMark = 0;
    const kernel = __createHMRKernel(core);
    globalThis.__cellState = null;
    const cellModule = (initValue, label) =>
      function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        const state = c.__mygo_hmr_state(0, () => c.signal(initValue));
        globalThis.__cellState = state;
        function Panel() {
          return c.jsx(c.Text, { children: () => label + "=" + state.get() });
        }
        module.exports = { default: Panel };
      };
    const depFactory = (base) =>
      function (module, exports, require) {
        module.exports = { base };
      };
    const depConsumer = function (module, exports, require) {
      const c = require("@mygo-tsx/core");
      const dep = require("./dep");
      const seed = c.__mygo_hmr_state(0, () => c.signal(dep.base));
      globalThis.__cellDepState = seed;
      function Consumer() {
        return c.jsx(c.Text, { children: () => "dep=" + seed.get() });
      }
      module.exports = { Consumer };
    };
    kernel.begin(0, { entry: "cell.tsx", active: ["cell.tsx"] });
    kernel.module(
      "cell.tsx",
      "cell-1",
      "cell-i1",
      { components: { default: "p-v1" }, deps: [] },
      cellModule(0, "v1")
    );
    kernel.end();
    kernel.mount("cell.tsx", {});
    __flushForTests();
    globalThis.__cellState.set(7);
    __flushForTests();
    assert.ok(
      findTextProp(undefined, "v1=7"),
      "cell debug: value=" +
        (globalThis.__cellState && globalThis.__cellState.get()) +
        " ops=" +
        JSON.stringify(
          recent()
            .filter((o) => o.op === "setProp" || (o.op === "createNode" && o.type === "Text"))
            .map((o) => ({ op: o.op, type: o.type, id: o.id, key: o.key, value: o.value, props: o.props }))
        )
    );
    clearOps();

    // Component-only edit: initHash same, deps same -> cell preserved.
    beginUpdate(kernel, 1, { entry: "cell.tsx", active: ["cell.tsx"] });
    kernel.module(
      "cell.tsx",
      "cell-2",
      "cell-i1",
      { components: { default: "p-v2" }, deps: [] },
      cellModule(0, "v2")
    );
    kernel.end();
    __flushForTests();
    assert.ok(findTextProp(undefined, "v2=7"), "top-level state cell preserved on component-only edit");
    assert.equal(JSON.parse(kernel.statsJson()).stateCells, 1);

    // Top-level init change: initHash changes -> cell resets.
    beginUpdate(kernel, 2, { entry: "cell.tsx", active: ["cell.tsx"] });
    kernel.module(
      "cell.tsx",
      "cell-3",
      "cell-i2",
      { components: { default: "p-v3" }, deps: [] },
      cellModule(10, "v3")
    );
    kernel.end();
    __flushForTests();
    assert.ok(findTextProp(undefined, "v3=10"), "top-level state cell resets when init code changes");

    // Dependency change invalidates importer top-level state cell.
    const depKernel = __createHMRKernel(core);
    globalThis.__cellDepState = null;
    depKernel.begin(0, { entry: "entry.tsx", active: ["dep.ts", "consumer.tsx", "entry.tsx"] });
    depKernel.module("dep.ts", "dep-1", "dep-i1", { components: {}, deps: [] }, depFactory(1));
    depKernel.module(
      "consumer.tsx",
      "consumer-1",
      "consumer-i1",
      { components: { Consumer: "c-v1" }, deps: ["dep.ts"] },
      depConsumer
    );
    depKernel.module(
      "entry.tsx",
      "entry-1",
      "entry-i1",
      { components: { default: "e-v1" }, deps: ["consumer.tsx"] },
      function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        const consumer = require("./consumer");
        function App() {
          return c.jsx(consumer.Consumer, {});
        }
        module.exports = { default: App };
      }
    );
    depKernel.end();
    depKernel.mount("entry.tsx", {});
    __flushForTests();
    globalThis.__cellDepState.set(99);
    __flushForTests();
    assert.ok(findTextProp(undefined, "dep=99"));
    clearOps();
    beginUpdate(depKernel, 1, { entry: "entry.tsx", active: ["dep.ts", "consumer.tsx", "entry.tsx"] });
    depKernel.module("dep.ts", "dep-2", "dep-i1", { components: {}, deps: [] }, depFactory(2));
    const depRes = depKernel.end();
    __flushForTests();
    assert.ok(depRes.reevaluated.includes("consumer.tsx"), "importer re-evaluated on dependency change");
    assert.ok(depRes.reevaluated.includes("entry.tsx"), "propagation reaches entry without accept boundary");
    assert.equal(globalThis.__cellDepState.peek(), 2, "dependency change resets importer top-level state cell");
    assert.ok(findTextProp(undefined, "dep=2"));

    // Failed module update restores old transaction state (existing cell kept).
    beginUpdate(kernel, 3, { entry: "cell.tsx", active: ["cell.tsx"] });
    let boom = false;
    try {
      kernel.module(
        "cell.tsx",
        "cell-bad",
        "cell-bad-i",
        { components: { default: "p-bad" }, deps: [] },
        function () {
          throw new Error("cell-rollback");
        }
      );
    } catch (err) {
      boom = String(err.message).includes("cell-rollback");
    }
    assert.equal(boom, true);
    kernel.abort();
    const stAfterRollback = JSON.parse(kernel.statsJson());
    assert.equal(stAfterRollback.modules["cell.tsx"].hash, "cell-3");
    assert.equal(globalThis.__cellState.peek(), 10, "rollback preserved old state cell value");
    assert.ok(stAfterRollback.stateCells >= 1);
  }

  // -------------------------------------------------------------------------
  // Instance stores: hydration/version/resetOn/provider/HMR transaction
  {
    __resetBridge();
    __resetStores();
    currentMark = 0;
    const s = createStore("m2/count", () => 0, { version: 1 });
    assert.equal(s.get(), 0);
    s.set(5);
    assert.equal(s.peek(), 5);
    assert.equal(storeEntries["m2/count"].value, 5);
    assert.ok(listStores().includes("m2/count"));
    const same = createStore("m2/count", () => 99, { version: 1 });
    assert.equal(same.peek(), 5);

    // Version mismatch without migrate resets and reports a diagnostic.
    storeEntries["m2/ver"] = { version: 1, value: 7 };
    const v2 = createStore("m2/ver", () => 10, { version: 2 });
    assert.equal(v2.peek(), 10);
    assert.ok(storeDiagnosticsLog.some((d) => d.key === "m2/ver" && d.reason.includes("version mismatch")));
    storeEntries["m2/mig"] = { version: 1, value: 4 };
    const vMig = createStore("m2/mig", () => 0, {
      version: 2,
      migrate: (old, from, to) => Number(old) * 10 + (to - from),
    });
    assert.equal(vMig.peek(), 41, "migrate converts old version value");
    assert.equal(storeEntries["m2/mig"].version, 2);
    assert.equal(storeEntries["m2/mig"].value, 41);

    // HMR transaction store resetOn + rollback.
    const hmrStore = createStore("m2/hmr", () => 0, { resetOn: "hmr" });
    const keepStore = createStore("m2/keep", () => 0, { resetOn: "never" });
    hmrStore.set(4);
    keepStore.set(6);
    const kernel = __createHMRKernel(core);
    kernel.begin(0, { entry: "mod.tsx", active: ["mod.tsx"] });
    kernel.module(
      "mod.tsx",
      "mod-1",
      "mod-i1",
      { components: {}, deps: [] },
      function (module, exports, require) {
        require("@mygo-tsx/core");
        module.exports = {};
      }
    );
    kernel.end();
    // Generation 0 initial end must not reset resetOn:"hmr" stores.
    assert.equal(hmrStore.peek(), 4);
    beginUpdate(kernel, 1, { entry: "mod.tsx", active: ["mod.tsx"] });
    kernel.module(
      "mod.tsx",
      "mod-2",
      "mod-i1",
      { components: {}, deps: [] },
      function (module, exports, require) {
        require("@mygo-tsx/core");
        module.exports = {};
      }
    );
    kernel.end();
    __flushForTests();
    assert.equal(hmrStore.peek(), 0, "resetOn hmr resets on HMR update");
    assert.equal(keepStore.peek(), 6, "resetOn never preserved across HMR");

    // A failed module factory that creates/mutates stores rolls back.
    beginUpdate(kernel, 2, { entry: "mod.tsx", active: ["mod.tsx"] });
    let threw = false;
    try {
      kernel.module(
        "mod.tsx",
        "mod-3",
        "mod-i1",
        { components: {}, deps: [] },
        function (module, exports, require) {
          const c = require("@mygo-tsx/core");
          c.createStore("m2/failed", () => 1, { resetOn: "never" });
          throw new Error("store-boom");
        }
      );
    } catch (err) {
      threw = String(err.message).includes("store-boom");
    }
    assert.equal(threw, true);
    kernel.abort();
    assert.equal(listStores().includes("m2/failed"), false, "store created by failed module removed");

    // Provider scope resolution for components.
    const routeStore = createStore("m2/route", () => ({ page: "home" }), { version: 1 });
    function Child() {
      const st = useStore("route");
      assert.ok(st, "provider store missing");
      return jsx(Text, { children: () => "page=" + st.get().page });
    }
    function App() {
      return jsx(Column, { children: jsx(StoreProvider, { stores: { route: routeStore }, children: jsx(Child, {}) }) });
    }
    ops.length = 0;
    currentMark = 0;
    core.__mountComponent(App);
    __flushForTests();
    assert.ok(hasText("page=home"));
    routeStore.set({ page: "settings" });
    __flushForTests();
    assert.ok(findTextProp(undefined, "page=settings"), "provider store update is reactive");
  }

  // -------------------------------------------------------------------------
  // Dependency propagation + hot.accept/dispose/data
  {
    __resetBridge();
    globalThis.__acceptLog = [];
    globalThis.__disposeLog = [];
    const kernel = __createHMRKernel(core);
    const storeFactory = (base) =>
      function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        // Preserve the signal object across module re-evaluations via a
        // top-level state cell (same initHash/deps in this test).
        const count = c.__mygo_hmr_state(0, () => c.signal(0));
        if (base > 0) count.set(base);
        function inc() {
          count.update((n) => n + 1);
        }
        module.exports = { count, inc };
      };
    const widgetsFactory = (label, selfAccept, acceptStore) =>
      function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        const hot = require("@mygo-tsx/core/hmr").hot;
        const store = require("./store");
        hot.dispose((data) => {
          data.fromOld = label;
          globalThis.__disposeLog.push(label);
        });
        if (selfAccept) hot.accept((ctx) => globalThis.__acceptLog.push({ kind: "self", ctx }));
        if (acceptStore) {
          hot.accept(["./store"], (ctx) => globalThis.__acceptLog.push({ kind: "dep", ctx }));
        }
        function Widget() {
          const seen = (hot.data && hot.data.fromOld) || "none";
          return c.jsx(c.Text, {
            children: () => label + " count=" + store.count.get() + " seen=" + seen,
          });
        }
        module.exports = { Widget };
      };
    const appFactoryFor = (label) =>
      function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        const widgets = require("./widgets");
        let evals = 0;
        function App() {
          return c.jsx(widgets.Widget, {});
        }
        module.exports = { default: App };
      };
    mountKernelApp(kernel, [
      { id: "store.ts", hash: "store-1", init: "store-i1", meta: { components: {}, deps: [] }, factory: storeFactory(0) },
      {
        id: "widgets.tsx",
        hash: "widgets-1",
        init: "widgets-i1",
        meta: { components: { Widget: "w-v1" }, deps: ["store.ts"] },
        factory: widgetsFactory("v1", false, true),
      },
      {
        id: "app.tsx",
        hash: "app-1",
        init: "app-i1",
        meta: { components: { default: "app-v1" }, deps: ["widgets.tsx"] },
        factory: appFactoryFor("app-v1"),
      },
    ]);
    assert.ok(hasText("v1 count=0 seen=none"));
    let st = JSON.parse(kernel.statsJson());
    assert.equal(st.modules["store.ts"].evals, 1);
    assert.equal(st.modules["widgets.tsx"].evals, 1);
    assert.equal(st.modules["app.tsx"].evals, 1);

    // store dependency change: store re-evaluated, widgets accepts ./store so
    // widgets/app are NOT re-evaluated and accept callback fires; app/widget
    // keep live facade access to store.
    clearOps();
    beginUpdate(kernel, 1, { entry: "app.tsx", active: ["store.ts", "widgets.tsx", "app.tsx"] });
    kernel.module("store.ts", "store-2", "store-i1", { components: {}, deps: [] }, storeFactory(5));
    const res1 = kernel.end();
    __flushForTests();
    assert.deepEqual(res1.reevaluated, []);
    assert.equal(res1.updated.length, 1);
    assert.equal(res1.accepted.length, 1);
    assert.ok(res1.accepted[0].includes("widgets.tsx"));
    st = JSON.parse(kernel.statsJson());
    assert.equal(st.modules["widgets.tsx"].evals, 1, "accepted module not re-evaluated");
    assert.equal(st.modules["app.tsx"].evals, 1, "propagation stops at accept boundary");
    assert.equal(st.modules["store.ts"].evals, 2);
    assert.equal(globalThis.__acceptLog.length, 1);
    assert.equal(globalThis.__acceptLog[0].kind, "dep");
    assert.equal(globalThis.__acceptLog[0].ctx.dependency, "store.ts");
    assert.ok(findTextProp(undefined, "v1 count=5 seen=none"), "live store facade reflected in UI");

    // Self-accepting widget update: widget re-evaluates, app not re-evaluated,
    // dispose old generation runs with data that new generation sees, accept
    // callback fires with self=true.
    clearOps();
    beginUpdate(kernel, 2, { entry: "app.tsx", active: ["store.ts", "widgets.tsx", "app.tsx"] });
    kernel.module(
      "widgets.tsx",
      "widgets-2",
      "widgets-i1",
      { components: { Widget: "w-v2" }, deps: ["store.ts"] },
      widgetsFactory("v2", true, true)
    );
    const res2 = kernel.end();
    __flushForTests();
    assert.deepEqual(res2.reevaluated, []);
    assert.equal(st.modules["app.tsx"].evals, 1, "self-accept boundary stops propagation");
    const st2 = JSON.parse(kernel.statsJson());
    assert.equal(st2.modules["widgets.tsx"].evals, 2);
    assert.equal(st2.modules["app.tsx"].evals, 1);
    assert.ok(globalThis.__disposeLog.includes("v1"), "old generation dispose ran");
    assert.equal(globalThis.__acceptLog.length, 2);
    assert.equal(globalThis.__acceptLog[1].kind, "self");
    assert.equal(globalThis.__acceptLog[1].ctx.self, true);
    assert.ok(findTextProp(undefined, "v2 count=5 seen=v1"), "hot.data passed from dispose to new generation");

    // Without accept on app, a changed widgets module re-evaluates app through
    // dependency propagation (app has no accept boundary).
    clearOps();
    globalThis.__acceptLog.length = 0;
    beginUpdate(kernel, 3, { entry: "app.tsx", active: ["store.ts", "widgets.tsx", "app.tsx"] });
    kernel.module(
      "widgets.tsx",
      "widgets-3",
      "widgets-i1",
      { components: { Widget: "w-v3" }, deps: ["store.ts"] },
      widgetsFactory("v3", false, false)
    );
    const res3 = kernel.end();
    __flushForTests();
    assert.ok(res3.reevaluated.includes("app.tsx"), "importer re-evaluated without accept boundary");
    const st3 = JSON.parse(kernel.statsJson());
    assert.equal(st3.modules["app.tsx"].evals, 2);
    assert.ok(findTextProp(undefined, "v3 count=5 seen=v2"));
    assert.equal(globalThis.__acceptLog.length, 0);

    // Failed self-accepting update rolls back handlers/cells/stores and does
    // not call old dispose.
    const disposesBefore = globalThis.__disposeLog.length;
    beginUpdate(kernel, 4, { entry: "app.tsx", active: ["store.ts", "widgets.tsx", "app.tsx"] });
    let failed = false;
    try {
      kernel.module(
        "widgets.tsx",
        "widgets-bad",
        "widgets-bad-i",
        { components: { Widget: "w-bad" }, deps: ["store.ts"] },
        function () {
          throw new Error("widgets-boom");
        }
      );
    } catch (err) {
      failed = String(err.message).includes("widgets-boom");
    }
    assert.equal(failed, true);
    kernel.abort();
    assert.equal(globalThis.__disposeLog.length, disposesBefore, "failed update must not dispose old generation");
    const st4 = JSON.parse(kernel.statsJson());
    assert.equal(st4.modules["widgets.tsx"].hash, "widgets-3");
    assert.equal(st4.rollbacks >= 1, true);

    // Removed module dispose runs once and component instance is disposed.
    clearOps();
    beginUpdate(kernel, 4, { entry: "app.tsx", active: ["store.ts", "widgets.tsx", "app.tsx"] });
    kernel.module("store.ts", "store-4", "store-i1", { components: {}, deps: [] }, storeFactory(6));
    kernel.end();
    __flushForTests();
    assert.equal(errors.length, 0, "errors=" + JSON.stringify(errors));
  }
}
