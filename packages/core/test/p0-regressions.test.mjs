import assert from "node:assert/strict";
import * as core from "../src/index.ts";
import {
  ops,
  errors,
  __resetBridge,
  __resetStores,
  storeEntries,
  storeDiagnosticsLog,
} from "./bridge-stub.mjs";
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
  __flushForTests,
  createStore,
  resetStore,
  listStores,
  __mygo_store_apply,
} = core;

function makeHarness() {
  let mark = 0;
  const markOps = () => {
    mark = ops.length;
  };
  const recent = () => ops.slice(mark);
  const click = (label) => {
    let button = null;
    for (let i = ops.length - 1; i >= 0; i--) {
      const op = ops[i];
      if (op.op === "createNode" && op.type === "Button" && op.props && op.props.text === label) {
        button = op;
        break;
      }
    }
    assert.ok(button, "button " + label + " not created");
    let cbId = 0;
    for (let i = ops.length - 1; i >= 0; i--) {
      const op = ops[i];
      if (op.op === "addEvent" && op.id === button.id && op.event === "click") {
        cbId = op.cbId;
        break;
      }
    }
    assert.ok(cbId > 0, "button " + label + " has no click callback");
    core.__dispatchEvent(cbId, JSON.stringify({ type: "click", target: button.id }));
    __flushForTests();
  };
  const hasText = (value) =>
    recent().some(
      (op) =>
        (op.op === "setProp" && op.key === "text" && op.value === value) ||
        (op.op === "createNode" && op.type === "Text" && op.props && op.props.text === value)
    );
  const allHasText = (value) =>
    ops.some(
      (op) =>
        (op.op === "setProp" && op.key === "text" && op.value === value) ||
        (op.op === "createNode" && op.type === "Text" && op.props && op.props.text === value)
    );
  return { markOps, recent, click, hasText, allHasText };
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

export function runP0RegressionTests() {
  // -------------------------------------------------------------------------
  // Kernel post-commit isolation: a store resetOn hmr initializer throwing
  // must be reported, not escape end() after the commit point, and must not
  // skip other post-commit work.
  {
    __resetBridge();
    __resetStores();
    const h = makeHarness();
    let calls = 0;
    const bad = createStore(
      "p0/hmr-reset-bad",
      () => {
        calls++;
        if (calls > 1) throw new Error("hmr-reset-boom");
        return 0;
      },
      { resetOn: "hmr" }
    );
    const good = createStore("p0/hmr-reset-good", () => 0, { resetOn: "hmr" });
    good.set(5);
    const kernel = __createHMRKernel(core);
    const modFactory = function (module, exports, require) {
      const c = require("@mygo-tsx/core");
      function App() {
        return c.jsx(c.Column, { children: c.jsx(c.Text, { children: "p0-post-commit" }) });
      }
      module.exports = { default: App };
    };
    mountKernelApp(kernel, [
      {
        id: "app.tsx",
        hash: "app-1",
        init: "app-i1",
        meta: { components: {}, deps: [] },
        factory: modFactory,
      },
    ]);
    h.markOps();
    beginUpdate(kernel, 1, { entry: "app.tsx", active: ["app.tsx"] });
    kernel.module(
      "app.tsx",
      "app-2",
      "app-i1",
      { components: {}, deps: [] },
      modFactory
    );
    let result = null;
    assert.doesNotThrow(() => {
      result = kernel.end();
    }, "post-commit store initializer error escaped end()");
    __flushForTests();
    assert.equal(result.generation, 1);
    assert.equal(good.peek(), 0, "later resetOn hmr store was not reset after failure");
    assert.equal(bad.peek(), 0);
    assert.ok(
      storeDiagnosticsLog.some(
        (d) => d.key === "p0/hmr-reset-bad" && d.reason.includes("initializer")
      ),
      "missing store reset diagnostic: " + JSON.stringify(storeDiagnosticsLog)
    );
    const stats = JSON.parse(kernel.statsJson());
    assert.equal(stats.generation, 1);
    assert.equal(stats.updates, 1);
    assert.equal(errors.length > 0, true, "post-commit error must be reported");
  }

  // -------------------------------------------------------------------------
  // resetOn:"hmr" delete wins over a store write queued during the HMR
  // transaction: the delete must not be overwritten by syncing the reset
  // initial value back to the host store.
  {
    __resetBridge();
    __resetStores();
    const h = makeHarness();
    const dirty = createStore("p0/hmr-reset-dirty", () => 0, { resetOn: "hmr" });
    dirty.set(5);
    const kernel = __createHMRKernel(core);
    const appFactory = (version, touch) =>
      function (module, exports, require) {
        if (touch) dirty.set(9);
        const c = require("@mygo-tsx/core");
        function App() {
          return c.jsx(c.Column, { children: c.jsx(c.Text, { children: version }) });
        }
        module.exports = { default: App };
      };
    mountKernelApp(kernel, [
      {
        id: "app.tsx",
        hash: "app-1",
        init: "app-i1",
        meta: { components: {}, deps: [] },
        factory: appFactory("dirty-v1", false),
      },
    ]);
    h.markOps();
    beginUpdate(kernel, 1, { entry: "app.tsx", active: ["app.tsx"] });
    kernel.module(
      "app.tsx",
      "app-2",
      "app-i1",
      { components: {}, deps: [] },
      appFactory("dirty-v2", true)
    );
    kernel.end();
    __flushForTests();
    assert.equal(dirty.peek(), 0, "resetOn hmr store was not reset");
    assert.equal(
      storeEntries["p0/hmr-reset-dirty"],
      undefined,
      "resetOn hmr store delete was resurrected by queued transaction sync"
    );
  }

  // -------------------------------------------------------------------------
  // Cross-module state cell reset bumps importer component signatures so the
  // importer rerenders and binds the new cell instead of showing stale data.
  {
    __resetBridge();
    __resetStores();
    const h = makeHarness();
    const kernel = __createHMRKernel(core);
    const depFactory = (init) =>
      function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        const cell = c.__mygo_hmr_state(0, () => c.signal(init));
        module.exports = { cell };
      };
    const consumerFactory = function (module, exports, require) {
      const c = require("@mygo-tsx/core");
      const dep = require("./dep");
      function Consumer() {
        return c.jsx(c.Text, { children: () => "p0-cell=" + dep.cell.get() });
      }
      module.exports = { Consumer };
    };
    const appFactory = function (module, exports, require) {
      const c = require("@mygo-tsx/core");
      const consumer = require("./consumer");
      function App() {
        return c.jsx(c.Column, { children: c.jsx(consumer.Consumer, {}) });
      }
      module.exports = { default: App };
    };
    mountKernelApp(kernel, [
      {
        id: "dep.ts",
        hash: "dep-1",
        init: "dep-i1",
        meta: { components: {}, deps: [] },
        factory: depFactory(1),
      },
      {
        id: "consumer.tsx",
        hash: "consumer-1",
        init: "consumer-i1",
        meta: { components: { Consumer: "c-v1" }, deps: ["dep.ts"] },
        factory: consumerFactory,
      },
      {
        id: "app.tsx",
        hash: "app-1",
        init: "app-i1",
        meta: { components: { default: "a-v1" }, deps: ["consumer.tsx"] },
        factory: appFactory,
      },
    ]);
    assert.ok(h.allHasText("p0-cell=1"));
    h.markOps();
    beginUpdate(kernel, 1, { entry: "app.tsx", active: ["dep.ts", "consumer.tsx", "app.tsx"] });
    kernel.module(
      "dep.ts",
      "dep-2",
      "dep-i2",
      { components: {}, deps: [] },
      depFactory(5)
    );
    const res = kernel.end();
    __flushForTests();
    assert.ok(res.reevaluated.includes("consumer.tsx"));
    assert.ok(
      h.hasText("p0-cell=5"),
      "importer did not rerender after cross-module state cell reset; recent=" +
        JSON.stringify(h.recent())
    );
  }

  // -------------------------------------------------------------------------
  // StoreProvider caches one store handle per key and keeps subtree local
  // state across parent HMR rerenders.
  {
    __resetBridge();
    __resetStores();
    const h = makeHarness();
    const first = createStore("p0/store-same", () => 0);
    const second = createStore("p0/store-same", () => 9);
    assert.strictEqual(first, second, "createStore must return one cached handle per key");

    const kernel = __createHMRKernel(core);
    const childFactory = function (module, exports, require) {
      const c = require("@mygo-tsx/core");
      function Child() {
        const local = c.signal(0);
        return c.jsx(c.Row, {
          children: [
            c.jsx(c.Button, {
              onClick: () => local.update((n) => n + 1),
              children: "ProvInc",
            }),
            c.jsx(c.Text, { children: () => "p0-prov local=" + local.get() }),
          ],
        });
      }
      module.exports = { Child };
    };
    const appFactory = (version) =>
      function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        const child = require("./child");
        const providerStore = c.createStore("p0/provider", () => ({ n: 0 }), { version: 1 });
        function App() {
          return c.jsx(c.Column, {
            children: [
              c.jsx(c.Text, { children: version }),
              c.jsx(c.StoreProvider, {
                store: providerStore,
                children: c.jsx(child.Child, {}),
              }),
            ],
          });
        }
        module.exports = { default: App };
      };
    mountKernelApp(kernel, [
      {
        id: "child.tsx",
        hash: "child-1",
        init: "child-i1",
        meta: { components: { Child: "child-v1" }, deps: [] },
        factory: childFactory,
      },
      {
        id: "app.tsx",
        hash: "app-1",
        init: "app-i1",
        meta: { components: { default: "app-v1" }, deps: ["child.tsx"] },
        factory: appFactory("p0-app-v1"),
      },
    ]);
    h.click("ProvInc");
    assert.ok(h.hasText("p0-prov local=1"));
    h.markOps();
    beginUpdate(kernel, 1, { entry: "app.tsx", active: ["child.tsx", "app.tsx"] });
    kernel.module(
      "app.tsx",
      "app-2",
      "app-i1",
      { components: { default: "app-v2" }, deps: ["child.tsx"] },
      appFactory("p0-app-v2")
    );
    kernel.end();
    __flushForTests();
    assert.ok(h.hasText("p0-app-v2"));
    assert.equal(
      h.hasText("p0-prov local=0"),
      false,
      "Provider subtree remounted and lost local state"
    );
    h.click("ProvInc");
    assert.ok(h.hasText("p0-prov local=2"), "Provider child local state was not preserved");
  }

  // -------------------------------------------------------------------------
  // JS reset semantics: resetStore resets in memory and removes the persisted
  // entry instead of writing the initial value back to the host store.
  {
    __resetBridge();
    __resetStores();
    const store = createStore("p0/reset-delete", () => 0);
    store.set(4);
    assert.equal(storeEntries["p0/reset-delete"].value, 4);
    assert.equal(resetStore("p0/reset-delete"), true);
    assert.equal(store.peek(), 0);
    assert.equal(
      storeEntries["p0/reset-delete"],
      undefined,
      "resetStore resurrected deleted store entry as initial"
    );
    store.set(2);
    assert.equal(storeEntries["p0/reset-delete"].value, 2);
    __mygo_store_apply("p0/reset-delete", JSON.stringify({ deleted: true }));
    assert.equal(store.peek(), 0);
    assert.equal(
      storeEntries["p0/reset-delete"],
      undefined,
      "deleted store apply hook resurrected entry as initial"
    );
    assert.ok(listStores().includes("p0/reset-delete"));
  }

  // -------------------------------------------------------------------------
  // Reconcile exceptions: Show with a throwing when callback must keep the old
  // branch/effect alive and drop the failed round's queued ops (no orphan).
  {
    __resetBridge();
    __resetStores();
    const h = makeHarness();
    const kernel = __createHMRKernel(core);
    globalThis.__p0Show = signal(true);
    const appFactory = (version, bad) =>
      function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        function App() {
          const children = [c.jsx(c.Text, { children: version })];
          if (bad) children.push(c.jsx(c.Text, { children: "SHOW-ORPHAN" }));
          children.push(
            c.jsx(c.Show, {
              when: bad ? () => {
                throw new Error("p0-show-boom");
              } : () => globalThis.__p0Show.get(),
              children: c.jsx(c.Text, { children: "SHOWN" }),
              fallback: c.jsx(c.Text, { children: "HIDDEN" }),
            })
          );
          return c.jsx(c.Column, { children });
        }
        module.exports = { default: App };
      };
    mountKernelApp(kernel, [
      {
        id: "app.tsx",
        hash: "app-1",
        init: "app-i1",
        meta: { components: { default: "app-v1" }, deps: [] },
        factory: appFactory("p0-show-v1", false),
      },
    ]);
    assert.ok(h.allHasText("SHOWN"));
    h.markOps();
    beginUpdate(kernel, 1, { entry: "app.tsx", active: ["app.tsx"] });
    kernel.module(
      "app.tsx",
      "app-2",
      "app-i1",
      { components: { default: "app-v2" }, deps: [] },
      appFactory("p0-show-v2", true)
    );
    kernel.end();
    __flushForTests();
    assert.equal(
      h.hasText("SHOW-ORPHAN"),
      false,
      "failed reconcile flushed orphan node ops: " + JSON.stringify(h.recent())
    );
    h.markOps();
    globalThis.__p0Show.set(false);
    __flushForTests();
    assert.ok(
      h.hasText("HIDDEN"),
      "Show effect was permanently broken by reconcile exception"
    );
    assert.ok(errors.length > 0, "reconcile error not reported");
  }

  // -------------------------------------------------------------------------
  // Reconcile exceptions: For with a throwing key callback keeps the old
  // effect alive, recovers on the next valid update, and drops orphan ops.
  {
    __resetBridge();
    __resetStores();
    const h = makeHarness();
    const kernel = __createHMRKernel(core);
    globalThis.__p0Items = signal(["a"]);
    const appFactory = (version, bad) =>
      function (module, exports, require) {
        const c = require("@mygo-tsx/core");
        function App() {
          const children = [c.jsx(c.Text, { children: version })];
          if (bad) children.push(c.jsx(c.Text, { children: "FOR-ORPHAN" }));
          children.push(
            c.jsx(c.For, {
              each: () => globalThis.__p0Items.get(),
              key: bad
                ? () => {
                    throw new Error("p0-for-key-boom");
                  }
                : (item) => item,
              children: (item) => c.jsx(c.Text, { children: "p0-item-" + item }),
            })
          );
          return c.jsx(c.Column, { children });
        }
        module.exports = { default: App };
      };
    mountKernelApp(kernel, [
      {
        id: "app.tsx",
        hash: "app-1",
        init: "app-i1",
        meta: { components: { default: "app-v1" }, deps: [] },
        factory: appFactory("p0-for-v1", false),
      },
    ]);
    assert.ok(h.allHasText("p0-item-a"));
    h.markOps();
    beginUpdate(kernel, 1, { entry: "app.tsx", active: ["app.tsx"] });
    kernel.module(
      "app.tsx",
      "app-2",
      "app-i1",
      { components: { default: "app-v2" }, deps: [] },
      appFactory("p0-for-v2", true)
    );
    kernel.end();
    __flushForTests();
    assert.equal(
      h.hasText("FOR-ORPHAN"),
      false,
      "failed For reconcile flushed orphan node ops: " + JSON.stringify(h.recent())
    );
    h.markOps();
    globalThis.__p0Items.set(["a", "b"]);
    __flushForTests();
    assert.ok(
      h.hasText("p0-item-b"),
      "For effect was permanently broken by reconcile exception"
    );
  }
}
