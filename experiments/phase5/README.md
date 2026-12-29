# Phase 5 HMR 预研 Spike

本目录是 Phase 5 预研的可重复最小 Spike，**不是生产实现**，不修改 `packages/core`、`runtime/`、`reconciler/` 或默认 CLI 产物。

设计与结论见 [`docs/hot-reload.md`](../../docs/hot-reload.md)（历史设计记录摘要见 [`docs/notes/README.md`](../../docs/notes/README.md)）。

## 文件

| 文件 | 作用 |
| --- | --- |
| `moejs_capabilities_test.go` | 直接验证 moejs `v0.1.1` 边界：单 Module 限制、classic script 重复执行、`DisableDynamicCode` 下的 CompileScript/RunScript、Importer `import()`、Promise/NewPromise、栈格式与编译/运行耗时初值 |
| `spike_test.go` | 端到端 Spike：用 esbuild Go API 把真实 TSX 模块转换为 CJS 风格 factory，通过真实 `runtime.Compiler`/`reconciler.Session`/`adapter/mygo`/`ui.NewTester` 在同一个 moejs Runtime 中热更新，验证状态保持、签名重渲染、增删模块、失败回滚、100 轮稳定性与父重渲染限制 |
| `kernel.js` | 实验模块注册表、live getter facade、组件稳定 proxy、事务回滚与统计 |
| `hmr_core_patch.js` | 仅在实验构建时追加到 `runtime.CoreVirtualSource()` 的组件实例/重渲染/cleanup patch，生产 core 源码不变 |

## 运行

```sh
go test ./experiments/phase5 -v -count=1 -timeout 120s
```

本机（Windows 11 amd64，Go 1.27.3，moejs v0.1.1，2026-12-29）实测日志摘要：

- `TestMoejsRuntimeCapabilities`：全部子测试通过；第二次 `Load` 被拒（`runtime already loaded module`）；`DisableDynamicCode=true` 下 `CompileScript` + `RunScript` 正常、`EvalScript` 抛 `EvalError`；`Importer` 可在同 Runtime 求值新的 Module 身份。
- 脚本基准：编译 100 个约 `1.0 KiB` classic script 平均约 `46.6 µs/个`（共 `4.66 ms`）；同一已编译 script 执行 10,000 次平均约 `568 ns/次`（共 `5.68 ms`）；8 MiB 限制下 `Stats` 无 limit hit。
- `TestHotUpdatePreservesStateAndRerendersOnlyChangedComponents`：通过；store 模块只求值 1 次、`count` 状态跨 5 代更新保持（1→2→3→4）；仅变化组件签名重渲染；Banner 模块新增/删除、`__hmr_dispose`、组件 cleanup 和失败回滚均生效；最终节点数 6（初始 6）。
- `TestParentComponentUpdateRemountsChildSubtree`：通过，记录限制——更新 App 使 App 重渲染，未变 `Leaf` 被重挂（render 2），其本地 signal 6→5，store signal 保持 1。
- `TestRepeatedHotUpdatesBounded`：通过；100 轮共约 `201.7 ms`（约 `2.02 ms/轮`，含 esbuild Transform 全部模块、建 script、new Function 与 UI Frame），可用节点/回调数每轮稳定，goroutine `3→3`。

## 限制（诚实边界）

- 生产不能依赖 bootstrap 内的 `new Function`：Spike 借此复用真实 `Session.Script().Call`；生产应新增 Go 侧 `CompileScript` + `RunScript`（moejs 能力测试已验证在 `DisableDynamicCode=true` 下可行）。
- 所有导出函数都被包装为组件 proxy 是简化；生产需 compiler 标记组件导出，保留普通函数/类语义。
- 热更新脚本携带全部模块 factory（按 hash 跳过未变模块）；未实现增量模块清单、依赖图 accept 传播和真实组件分段元数据（`initHash` 用 regex 近似）。
- 父组件重渲染会重挂子树（core 无节点/组件树 diff）；M2 需实现组件实例/子树复用，或明确状态必须提升到 store。
- 失败事务只恢复注册表/proxy 状态，不能撤销失败模块顶层已执行的任意 JS 副作用。
- 样式快刷、source map 反查、DevTools、Instance store、真实窗口跨 HMR 不在本 Spike 验证范围（设计见 `docs/hot-reload.md`）。
