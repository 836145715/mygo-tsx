# Phase 5 验证总览 · 状态保持 HMR 与开发体验

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-29 |
| 阶段 | Phase 5（v0.5，M1–M4 全部完成；协议仍 v1，HMR 为开发期 opt-in） |
| 环境 | Windows 11 amd64；Go 1.27.3；moejs `v0.1.1`；MyGo `v1.0.0-beta.17`；esbuild `0.28.2`；Node 23 |
| 关联文档 | [`phase5-hmr-design.md`](./phase5-hmr-design.md)、[`../hot-reload.md`](../hot-reload.md)、[`../03-roadmap.md`](../03-roadmap.md)、[`CURRENT.md`](./CURRENT.md) |

## 里程碑与验证记录

| 里程碑 | 目标 | 落地与验证记录 |
| --- | --- | --- |
| **M1 基础运行时与模块内核** | 同 Session 叶子模块热替换、状态保持/失败回滚、旧 Reload 不回归 | [`phase5-m1-validation.md`](./phase5-m1-validation.md) |
| **M2 状态边界与组件树复用** | 父子组件/节点树复用、state cell、Instance store/Provider、依赖传播 accept/dispose/data | [`phase5-m2-validation.md`](./phase5-m2-validation.md) |
| **M3 样式快刷、source map、DevTools 基础** | 静态内联样式快刷、DevMode source map 反查、opt-in DevTools JSON 快照 | [`phase5-m3-validation.md`](./phase5-m3-validation.md) |
| **M4 工作流、真机与文档发布** | CLI `dev --hmr` 增量链路、DevBridge schema v1 + `Host.Apply` 优先 HotUpdate/回退 Reload、断开重建/多 Instance 隔离、opt-in Windows 真实窗口 HMR smoke 与长稳/内存指标、发布剥离、文档/CHANGELOG 收尾 | [`phase5-m4-validation.md`](./phase5-m4-validation.md) |

## 退出标准对照（路线图 §Phase 5）

1. **模块级更新生效**：`mygo-tsx build --hmr`/`compiler.TransformFSHMR` + `Instance.HotUpdate`/`Session.ApplyHotUpdate` 实现同 Session 替换、未变模块/state cell/未变组件节点状态保持、变更组件选择性重渲、模块增删 dispose/cleanup、依赖传播与 `hot.accept/dispose/data`；失败事务回滚保留旧 UI（M1/M2，`phase5-m1/m2-validation.md`）。
2. **状态边界明确**：Instance store/Provider（`createStore`/`Instance.Store()`，版本/迁移/`resetOn`/宿主读取注入）、可序列化路由状态、顶层 `signal()` state cell、组件本地 signal 重置规则、静态样式快刷与失败/重试语义均有文档与测试（M2/M3，`phase5-m2/m3-validation.md`、`docs/hot-reload.md`、`docs/state-and-persistence.md`）。
3. **样式快刷**：仅内联静态 style literal 变化下发 `__hmr.styles`，只更新绑定节点 style，不重跑组件/不重建节点/保留本地 signal；动态/变量/移除回退组件重渲；非法 spec 事务预检回滚（M3）。
4. **调试与定位**：HMR esbuild source map + 模块行偏移 + VLQ 反查将 DevMode 运行期/工厂/回调错误映射回 TSX `File:Line:Column`（`RuntimeError.Location`/`MappedStack`/错误卡片/`Diagnostics().Location`），Release 不注册/不映射/不泄露；opt-in DevTools JSON 快照提供模块图/组件实例/Reactive 计数/Stats/错误与历史（M3；无原生面板/overlay，属后续方向）。
5. **稳定性**：同 Session HMR 100 轮无头长稳（`nodes=4`、`callbacks=1`、goroutine `3→3`）与 opt-in 真实窗口 20 轮 HMR（工作集 80.9→83.0 MiB、私有 116.4→116.5 MiB）均通过；真机 smoke 覆盖成功 HMR、失败回滚、修复恢复、焦点/滚动/中文文本输入回归与 Clean close（M1–M4）；Windows 实机已验证，macOS/Linux 真实窗口未本地验证。
6. **文档与发布**：`docs/hot-reload.md`、`docs/development.md`、`docs/quickstart.md`、`docs/extensions.md`、`docs/state-and-persistence.md`、`docs/security.md`、`docs/03-roadmap.md`、`README.md`、`CHANGELOG.md`、示例 README 与本文件/各里程碑验证记录已同步；默认/`--release` 发布构建不携带 HMR bootstrap/source map（`--hmr` 仅开发期且与 `--release` 互斥）。

## 构建模式与发布口径

- 默认 `mygo-tsx build`：单文件 ESM，无 HMR bootstrap/`globalThis.__mygo_hmr`/source map/`sourcesContent`。
- `mygo-tsx build --release`：发布构建，额外剥离 `__mygo_devtools_*` 开发期 helper 导出。
- `mygo-tsx build --hmr`：开发期 HMR bootstrap（模块注册表 + HMR kernel + DevMode source map），与 `--release` 互斥。
- 默认 `mygo-tsx dev` 与 `mygo-tsx dev --hmr` 共用单一 schema v1 manifest：默认 `dev` 写 `mode:"reload"` 并走 `Instance.Reload` 流程；`dev --hmr` 写 `mode:"hmr"` 事件（初始 bootstrap 事件 + 增量 update 负载/嵌入 manifest/source map 通知/更新 bootstrap fallback），DevBridge `Host.Apply` 优先 `Instance.HotUpdate`、失败/不支持回退 `Instance.Reload`；Release 运行时（`DevMode:false`）不注册/不映射/不暴露 source map 与 DevTools。

## 验证命令速查

```sh
npm run verify:full                 # 本地完整验证（不触发/不等待 CI）
npm run check:drift && npm run test:drift
CGO_ENABLED=0 go test ./devbridge ./quickstart -count=1 -v
CGO_ENABLED=0 go test . -run 'TestHMR|TestCLIHMR|TestCLIDevHMR|TestCLIReleaseBuild|TestDevTools' -count=1 -v -timeout 240s
MYGO_TSX_PHASE5_M4_METRICS=1 CGO_ENABLED=0 go test . -run TestHMRM4LongRunMetricsOptIn -count=1 -v -timeout 240s
MYGO_TSX_HMR_WINDOW=1 CGO_ENABLED=0 go test ./examples/smoke-window -run TestRealWindowHMRSmoke -count=1 -v -timeout 180s
MYGO_TSX_HMR_WINDOW=1 MYGO_TSX_HMR_METRICS=1 MYGO_TSX_HMR_LONG=20 CGO_ENABLED=0 go test ./examples/smoke-window -run TestRealWindowHMRSmoke -count=1 -v -timeout 240s
```

真实窗口/指标测试默认 opt-in skip；未运行/等待/触发 GitHub Actions CI。2026-12-29 本机 `npm run verify:full` 14/14 PASS（95.89s，含 race）；M4 真机 HMR smoke（4.77s）与 20 轮长稳/内存（5.24s）、无头 100 轮长稳（0.16s）均通过，详见 [`phase5-m4-validation.md`](./phase5-m4-validation.md)。
