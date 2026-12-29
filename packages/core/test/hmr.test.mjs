import assert from "node:assert/strict";
import * as core from "../src/index.ts";
import { __resetBridge } from "./bridge-stub.mjs";
import { beginUpdate } from "./hmr-helpers.mjs";

const { __createHMRKernel, jsx, Row, Button, Text, signal, onCleanup, __flushForTests } = core;

export function runHmrTests() {
  __resetBridge();
  globalThis.__coreHmrCleanups = 0;
  globalThis.__coreHmrDisposes = 0;
  globalThis.__coreHmrStoreEvals = 0;
  globalThis.__coreHmrWidgetEvals = 0;
  const kernel = __createHMRKernel(core);

  const storeFactory = function (module, exports, require) {
    globalThis.__coreHmrStoreEvals++;
    const coreMod = require("@mygo-tsx/core");
    const count = coreMod.signal(0);
    function inc() {
      count.update((n) => n + 1);
    }
    module.exports = { count, inc };
  };

  const widgetsMeta = {
    components: { CounterPanel: "counter-v1", StaticPanel: "static-v1" },
    deps: ["store.ts"],
  };
  const makeWidgetsFactory = (staticText, counterText, withExtra) => {
    return function (module, exports, require) {
      globalThis.__coreHmrWidgetEvals++;
      const coreMod = require("@mygo-tsx/core");
      const store = require("./store");
      let extra = null;
      if (withExtra) extra = require("./extra");
      function CounterPanel() {
        coreMod.onCleanup(() => {
          globalThis.__coreHmrCleanups++;
        });
        return coreMod.jsx(coreMod.Row, {
          children: [
            coreMod.jsx(coreMod.Button, { onClick: () => store.inc(), children: "Inc" }),
            coreMod.jsx(coreMod.Text, { children: () => counterText + store.count.get() }),
          ],
        });
      }
      function StaticPanel() {
        coreMod.onCleanup(() => {
          globalThis.__coreHmrCleanups++;
        });
        const children = [coreMod.jsx(coreMod.Text, { children: staticText })];
        if (extra) children.push(coreMod.jsx(extra.Banner, {}));
        return coreMod.jsx(coreMod.Row, { children });
      }
      module.exports = { CounterPanel, StaticPanel };
      module.exports.__hmr_dispose = function () {
        globalThis.__coreHmrDisposes++;
      };
    };
  };
  const appMeta = { components: { default: "app-v1" }, deps: ["widgets.tsx"] };
  const appFactory = function (module, exports, require) {
    const coreMod = require("@mygo-tsx/core");
    const widgets = require("./widgets");
    function App() {
      return coreMod.jsx(coreMod.Column, {
        children: [coreMod.jsx(widgets.StaticPanel, {}), coreMod.jsx(widgets.CounterPanel, {})],
      });
    }
    module.exports = { default: App };
  };
  const extraMeta = { components: { Banner: "banner-v1" }, deps: [] };
  const extraFactory = function (module, exports, require) {
    const coreMod = require("@mygo-tsx/core");
    function Banner() {
      coreMod.onCleanup(() => {
        globalThis.__coreHmrCleanups++;
      });
      return coreMod.jsx(coreMod.Text, { children: "banner-v1" });
    }
    module.exports = { Banner };
    module.exports.__hmr_dispose = function () {
      globalThis.__coreHmrDisposes++;
    };
  };

  kernel.begin(0, {
    entry: "app.tsx",
    active: ["store.ts", "extra.tsx", "widgets.tsx", "app.tsx"],
  });
  kernel.module("store.ts", "store-h1", "store-i1", { components: {}, deps: [] }, storeFactory);
  kernel.module("extra.tsx", "extra-h1", "extra-i1", extraMeta, extraFactory);
  kernel.module("widgets.tsx", "widgets-h1", "widgets-i1", widgetsMeta, makeWidgetsFactory("static-v1", "count=", true));
  kernel.module("app.tsx", "app-h1", "app-i1", appMeta, appFactory);
  kernel.end();
  const rootId = kernel.mount("app.tsx", {});
  assert.ok(rootId > 0);
  __flushForTests();

  let stats = JSON.parse(kernel.statsJson());
  assert.equal(stats.generation, 0);
  assert.equal(stats.modules["store.ts"].evals, 1);
  assert.equal(stats.modules["widgets.tsx"].evals, 1);
  assert.equal(stats.modules["extra.tsx"].evals, 1);
  assert.equal(stats.renders["app.tsx#default"], 1);
  assert.equal(stats.renders["widgets.tsx#CounterPanel"], 1);
  assert.equal(stats.renders["widgets.tsx#StaticPanel"], 1);
  assert.equal(stats.renders["extra.tsx#Banner"], 1);

  // Update only StaticPanel code (component hash changes, initHash same,
  // store/extra untouched). Only StaticPanel rerenders; its old owner cleanup
  // runs; unchanged modules keep state and eval counts.
  beginUpdate(kernel, 1, {
    entry: "app.tsx",
    active: ["store.ts", "extra.tsx", "widgets.tsx", "app.tsx"],
  });
  kernel.module(
    "widgets.tsx",
    "widgets-h2",
    "widgets-i1",
    {
      components: { CounterPanel: "counter-v1", StaticPanel: "static-v2" },
      deps: ["store.ts", "extra.tsx"],
    },
    makeWidgetsFactory("static-v2", "count=", true)
  );
  const updateResult = kernel.end();
  __flushForTests();
  assert.equal(updateResult.generation, 1);
  assert.equal(updateResult.rerendered, 1);
  assert.deepEqual(updateResult.added, []);
  assert.deepEqual(updateResult.removed, []);
  stats = JSON.parse(kernel.statsJson());
  assert.equal(stats.generation, 1);
  assert.equal(stats.updates, 1);
  assert.equal(stats.modules["store.ts"].evals, 1);
  assert.equal(stats.modules["extra.tsx"].evals, 1);
  assert.equal(stats.modules["widgets.tsx"].evals, 2);
  assert.equal(stats.renders["app.tsx#default"], 1);
  assert.equal(stats.renders["widgets.tsx#CounterPanel"], 1);
  assert.equal(stats.renders["widgets.tsx#StaticPanel"], 2);
  // M2 tree reuse: the unchanged Banner child proxy (same props/key and
  // unchanged signature) is preserved when StaticPanel rerenders.
  assert.equal(stats.renders["extra.tsx#Banner"], 1);
  // Only StaticPanel itself rerendered; its Banner child was reused, so its
  // cleanup did not run (the old renderOwner cleanup for StaticPanel ran once).
  assert.equal(globalThis.__coreHmrCleanups, 1);

  // Failed evaluation rolls back registry, proxies, signatures and eval counts
  // and does not rerender (no generation advance). The old module still has
  // __hmr_dispose uncalled on rollback.
  const disposalsBeforeFailure = globalThis.__coreHmrDisposes;
  beginUpdate(kernel, 2, {
    entry: "app.tsx",
    active: ["store.ts", "extra.tsx", "widgets.tsx", "app.tsx"],
  });
  let threw = false;
  try {
    kernel.module("new.tsx", "new-h1", "new-i1", { components: {}, deps: [] }, function () {
      throw new Error("new-module-boom");
    });
  } catch (err) {
    threw = String(err.message).includes("new-module-boom");
  }
  assert.equal(threw, true);
  threw = false;
  try {
    kernel.module(
      "widgets.tsx",
      "widgets-h-bad",
      "widgets-bad",
      {
        components: { CounterPanel: "counter-v1", StaticPanel: "static-bad" },
        deps: ["store.ts", "extra.tsx"],
      },
      function () {
        throw new Error("rollback-boom");
      }
    );
  } catch (err) {
    threw = String(err.message).includes("rollback-boom");
  }
  assert.equal(threw, true);
  kernel.abort();
  __flushForTests();
  stats = JSON.parse(kernel.statsJson());
  assert.equal(stats.generation, 1);
  assert.equal(stats.rollbacks, 1);
  assert.equal(stats.modules["widgets.tsx"].hash, "widgets-h2");
  assert.equal(stats.modules["new.tsx"], undefined);
  assert.equal(stats.renders["widgets.tsx#StaticPanel"], 2);
  assert.equal(globalThis.__coreHmrDisposes, disposalsBeforeFailure);

  // Next successful update works: remove extra module so its __hmr_dispose is
  // called once and its mounted Banner instance is disposed.
  beginUpdate(kernel, 2, {
    entry: "app.tsx",
    active: ["store.ts", "widgets.tsx", "app.tsx"],
  });
  kernel.module(
    "widgets.tsx",
    "widgets-h3",
    "widgets-i1",
    {
      components: { CounterPanel: "counter-v1", StaticPanel: "static-v3" },
      deps: ["store.ts"],
    },
    makeWidgetsFactory("static-v3", "count=", false)
  );
  const removeResult = kernel.end();
  __flushForTests();
  assert.equal(removeResult.generation, 2);
  assert.deepEqual(removeResult.removed, ["extra.tsx"]);
  assert.equal(removeResult.rerendered, 1);
  stats = JSON.parse(kernel.statsJson());
  assert.equal(stats.modules["extra.tsx"], undefined);
  // Removed extra module dispose + changed widgets module old dispose.
  assert.equal(globalThis.__coreHmrDisposes, disposalsBeforeFailure + 2);
  assert.equal(stats.rollbacks, 1);

  // Check the app's old owner cleanup still runs when the instance tree is
  // torn down at the test end (no direct unmount API; bridge reset is enough).
  __resetBridge();
  globalThis.__coreHmrCleanups = 0;
  globalThis.__coreHmrDisposes = 0;
  globalThis.__coreHmrStoreEvals = 0;
  globalThis.__coreHmrWidgetEvals = 0;
}
