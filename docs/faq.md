# 常见问题（FAQ）

以下问答基于当前 v0.4.0 版本（协议 v1）。更完整的背景见 [docs/README.md](./README.md)、[hot-reload.md](./hot-reload.md)、[state-and-persistence.md](./state-and-persistence.md) 与 [security.md](./security.md)。

## 产品与定位

**Q：mygo-tsx 是什么？是某个特定应用的附属吗？**  
A：mygo-tsx 是面向 MyGo 的通用 TSX 动态 UI 运行时与工具链，提供原生 TSX 界面开发、运行时 UI 加载与热加载。它不绑定某一种应用形态；桌面工具、可扩展应用、IDE/工作台面板、AI 辅助生成的界面等都只是典型场景。详见 [01-requirements.md](./01-requirements.md)。

**Q：运行时或构建时需要 Node.js、npm 或 `node_modules` 吗？**
A：都不需要。仓库已完全 Go-only：构建用 Go CLI（`go run ./cmd/mygotsx build|dev`），类型检查用 `go tool tsgo`，测试/验证由 Go 执行；没有 `package.json`/`package-lock.json`/`packages/cli`。`@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime`、`@mygo-tsx/core/hmr` 与 `mygoui-tsx` 是虚拟模块 / tsconfig `paths` 类型别名说明符，不是 npm 包，编译时由 Go 编译器内联虚拟模块或工作区源码。预编译产物是单文件 ESM，运行时由 Go 侧加载，宿主能力由 Go `RegisterModule`/`RegisterService` 提供。

**Q：支持哪些平台？**  
A：目标平台为 Windows、macOS、Linux（尽力支持），移动端不在当前范围。Windows 实机已完成真实窗口/GPU/IME smoke；macOS/Linux 当前只有无头回归，真实窗口需在有桌面环境时验证。

**Q：v0.4 的主要限制是什么？**  
A：`Reload` 仍为整 Session 重建（v0.4 提供暂存回滚/取消/指标、通用 Dev Bridge、错误叠加层增强与显式粗粒度状态快照/注入），默认 JS 状态重置；Phase 5 M1–M4 另提供 opt-in 同 Session HMR（组件树复用/state cell/Instance store/Provider/依赖传播/静态样式快刷/DevMode source map/opt-in DevTools 快照、CLI `dev --hmr`/DevBridge schema v1 优先 HotUpdate/回退 Reload/发布剥离与真实窗口 HMR smoke）与可序列化 store 路由状态；仍无正式路由包、通用 Context、storage 包、原生 DevTools 面板/overlay（Phase 6/Backlog）；typed service 支持同步方法与首参 `context.Context` 异步 Promise（仍不支持事件订阅/回调）；样式只支持原生语义 props + Token；真实窗口验证以 Windows 为主；归档不含信任库/吊销。详见 [README.md](../README.md#当前状态与限制) 与 [03-roadmap.md](./03-roadmap.md)。

## 接入与加载

**Q：如何把界面嵌入 MyGo 窗口？**  
A：整窗用 `Instance.Content()` 作为 `mygo.WindowOptions.Content`；容器内嵌入在 MyGo view 构建上下文（`ui.Current()` 有效）调用 `Instance.Render()`。注意 `Render()` 必须在主线程/view 构建期调用。示例见 [getting-started.md](./getting-started.md)。

**Q：支持哪几种模块来源？**  
A：预编译 ESM：`FromFile` / `FromBytes` / `FromBytesNamed`；内存编译（可选）：`compiler.TransformTSX` / `LoadTSX`；签名归档：`FromPackageFile` / `FromArchiveBytes` 或 `ModuleSource{Archive, TrustedKeys}`。详见 [getting-started.md](./getting-started.md) 与 [extensions.md](./extensions.md)。

**Q：为什么 `import { x } from "host:xxx"` 报 `CompileError`？**  
A：未在宿主 `RegisterModule` / `RegisterService` 注册该 specifier，或拼写不一致。CLI/compiler 会把裸说明符保留为 external，由运行时 Resolver 在链接期解析；未注册说明符无法解析。Module 与 Service 共用命名空间，冲突注册也会报错。

**Q：同一份 `ui.js` 可以加载多个实例吗？**  
A：可以。每个 `Instance` 有独立 Session、JS 状态与 Handle 表，互不影响；共享的只有不可变代码/编译缓存。见 [concepts.md](./concepts.md)。

**Q：如何获取错误与诊断信息？**  
A：`Instance.Err()` 返回结构化错误，`protocol.CodeOf(err)` 分类、`protocol.ReloadStageOf(err)` 返回 Reload 阶段；`Instance.Diagnostics()` 返回状态/错误码/统计/`Reload`/`HotUpdate` 快照与 `Location`（编译位置或 DevMode HMR 映射位置），`Instance.ReloadStatus()` 单独获取 Reload 历史；`Instance.Stats()` 返回节点/样式/回调计数与 `AppliedOps`/`Builds`/`Cleanups`/`Reloads`/`CanvasDraws`/`LiveCanvases`/`LiveShaders` 及 Reload/HMR 计数/世代。开发期开启 `DevMode: true` 获得更严格校验、组件路径与 HMR source map 映射；显式 `EnableDevTools()` 后可查询 `DevToolsSnapshot()`/`DevToolsJSON()`（仅 DevMode，Release 返回 `ErrDevToolsDisabled`）。

## 状态、热重载与持久化

**Q：`Instance.Reload` 会保留界面状态吗？**  
A：默认不会。当前是整 Session 重建，JS 里的 signal/组件状态/模块变量会重置，原生临时状态（滚动/焦点等）随节点树重建重置；宿主 Go 状态保留，service/module 在新 Session 重建。详见 [hot-reload.md](./hot-reload.md) 与 [state-and-persistence.md](./state-and-persistence.md)。

**Q：Reload 失败时旧界面还在吗？**  
A：协议元信息/归档/编译/模块构建错误会保留旧 Session 与当前 UI；v0.4 起新 Session 创建/状态恢复/Mount 失败也会回滚丢弃暂存 Session 并保留旧 Session/UI（返回 `*protocol.ReloadError` 含阶段）。只有成功提交换装后的运行期 JS 错误会使新 Session 进入可恢复错误态并显示错误卡片，可点击“重新加载”或再次 `Reload` 恢复。详见 [hot-reload.md](./hot-reload.md)。

**Q：如何跨 Reload 保留数据？**  
A：把需要保留的数据放在宿主 Go 状态、宿主模块/service 或宿主自己的持久化存储中；重载后新 Session 从宿主读取并初始化界面。v0.4 提供可选的显式粗粒度开发期快照/注入（`EnableDevState` + `defineDevState`，只恢复声明过的宿主/JS 状态）；Phase 5 M2 另提供 Instance store（`createStore`/`Instance.Store()`，同一 Instance 跨 HMR/Reload 保留、Close 清空）与 opt-in 同 Session HMR 状态边界；它们都不是生产持久化或自动快照全场状态。见 [state-and-persistence.md](./state-and-persistence.md)。

**Q：有路由、storage 包、DevTools 或 source map 吗？**  
A：当前不内置正式路由包、通用 Context 框架或 storage 包；路由/页面栈可先用 Instance store + `StoreProvider` 承载可序列化状态。Phase 5 M3 已提供 opt-in HMR 的静态内联样式快刷、DevMode source map（错误栈映射回 TSX 位置，Release 不映射/不泄露）与仅 DevMode 显式启用的 DevTools JSON 快照 API（`EnableDevTools`/`DevToolsSnapshot`/`DevToolsJSON`；无原生面板/overlay）；M4 已提供 CLI `dev --hmr` 增量链路、DevBridge schema v1 `Host.Apply` 优先 HotUpdate/回退 Reload、发布产物剥离（默认/`--release` 不含 HMR bootstrap/source map，`--hmr` 仅开发期）与 opt-in 真实窗口 HMR smoke。文档不会把规划能力写成已支持。

**Q：`mygotsx dev`（`go run ./cmd/mygotsx dev`）如何通知宿主？**
A：成功重建后执行 `--on-reload <command>`（环境变量 `MYGO_TSX_RELOAD_FILE` / `_GENERATION` / `_ENTRY` / `_MODULE_ID` / `_OK` 等），`--on-build <command>` 每次构建成功/失败都执行（`MYGO_TSX_RELOAD_OK=1|0`，失败带 `MYGO_TSX_RELOAD_ERROR`），并更新 `--manifest <path>` 的 `schema:1` JSON（成功含 `generation`/`outfile`/`entry`/`moduleId`/`builtAt`，失败含 `error`/`outfile`/`entry`/`builtAt` 且保留上次产物）。`dev --hmr` 则写 schema v1 HMR manifest（初始 bootstrap 事件、后续 `updateFile`/`updateManifest`/`sourceMaps` 通知、`MYGO_TSX_RELOAD_MODE=hmr` 等回调 env），宿主 `Host.Apply` 优先 `HotUpdate`/失败回退 `Reload`。通用 Dev Bridge `mygotsx/devbridge`（Event 单一 schema v1、Bus、FileWatcher、Host.Apply）已支持，CLI 是首个接入方；自定义构建器可写同 schema manifest 或直接发布事件。

**Q：开发期如何看到更严格的报错？**  
A：设置 `EngineOptions{DevMode: true}`。运行期错误会在实例区域显示原生错误卡片（错误类别、组件路径/属性、编译位置、阶段/栈、Reload 世代与尝试、紧凑最近成功/失败信息与“重新加载”按钮），其他实例不受影响；Release 模式降级为类别与紧凑 Reload 摘要。

## 样式、组件与类型

**Q：可以用 Tailwind、CSS class 或 `style="..."` 吗？**  
A：不可以。样式模型是原生语义 props + Token（逻辑像素数值 + 颜色 Token/hex + 交互态），直接映射到 MyGo 样式属性；没有 DOM/CSS 引擎或工具类解析。详见 [AI_COMPONENT_SPEC.md](./AI_COMPONENT_SPEC.md) 与 [design-rationale.md](./design-rationale.md)。

**Q：为什么组件和 React 写法不一样？**  
A：mygo-tsx 是 Solid 风格细粒度响应式，不是 React：组件函数只执行一次，状态用 `signal`，动态属性用函数 getter 或 `Signal`，没有 `useState`/`useEffect`/VDOM，也没有 HTML 标签。完整组件/写法见 [AI_COMPONENT_SPEC.md](./AI_COMPONENT_SPEC.md)。

**Q：`Input` 受控值和中文输入法如何工作？**  
A：文本输入由 MyGo 原生控件托管，打字与 IME 组合不经过 JS 往返；原生 change 事件异步通知 JS 并携带 revision，JS 写回 signal 后回流原生；旧写回不会覆盖更新的原生输入。快速输入场景请保持 `value` 为 getter/`Signal` 并正确更新 signal。

**Q：如何给宿主模块写 TypeScript 类型？**  
A：手写 ambient `declare module "host:xxx" { ... }`；或对 typed service 用 `cmd/mygotsx-bindings` 生成 `.d.ts` 并在入口 TSX 加 `/// <reference path="./host-bindings.d.ts" />`。详见 [typed-bindings.md](./typed-bindings.md)。

**Q：自定义控件为什么 `label` 没成为无障碍名称？**  
A：自定义控件的 `label` prop 是控件自身数据，适配器不会再用它覆盖控件返回元素的无障碍名称；需要在返回的 `ui.Element` 上调用 `.Label(...)`。

**Q：为什么两个实例注册相同 `Shortcut` 只有一个生效？**  
A：这是 MyGo 当前全局快捷键的限制（同一窗口最后注册的匹配项生效）。可用原生 `List` 等聚焦控件的键盘事件，或条件挂载 `Shortcut` 规避。

## 扩展与后端调用

**Q：怎么调用 Go 方法？**  
A：简单动态能力用 `RegisterModule` 暴露函数（JSON 参数/返回值、可异步）；普通 Go struct 方法用 `RegisterService` 反射绑定（支持 JSON 形状类型、Go `error` 转 JS 异常、首个 `context.Context` 参数自动异步 Promise、`Close`/`Dispose` 自动清理），并用 `mygotsx-bindings` 生成 `.d.ts`。详见 [extensions.md](./extensions.md) 与 [typed-bindings.md](./typed-bindings.md)。

**Q：typed service 支持 Promise / context 吗？事件订阅呢？**  
A：首个参数为 `context.Context` 的方法自动绑定为异步：TSX 调用立即返回 Promise，Go 方法在独立 goroutine 运行，结果/错误（含 Go `error` 与 panic）在 Session JS goroutine settle；`Instance.Close`/`Reload`/Session 结束取消其 ctx（协作式），同步方法保持原同步串行行为。事件订阅/回调仍不支持；高频推送场景请使用 `Engine.NewStream()` 与自定义控件。

**Q：能否让 Go 高频推送数据给界面？**  
A：使用 `engine.NewStream()` 创建 Engine 级流，TSX 只传整数 `streamId`/`sourceId`，Widget 通过 `SubscribeStream` 在 UI 线程接收；载荷为 `[]byte`，不经过 moejs。也可用宿主模块/服务的普通调用。详见 [extensions.md](./extensions.md)。

**Q：自定义控件如何清理资源？**  
A：在 `RegisterWidget` 工厂里用 `ctx.OnDispose(fn)` 注册；节点卸载或实例 Close 时调用。宿主模块/服务用 `HostSession.OnCleanup` 与 `Close`/`Dispose` 钩子清理。Engine 级 Stream 需宿主显式 `Close()`。

## 安全、图形与分发

**Q：JS 能读本地文件或访问网络吗？**  
A：默认不能，沙箱只提供 JS 标准库与宿主显式注册的模块/服务。需要能力时由宿主 `RegisterModule`/`RegisterService` 暴露并自行校验参数/身份；不要依赖“未 import 即不可调用”。详见 [security.md](./security.md)。

**Q：`Image` 能加载本地图片吗？**  
A：当前只接受 `data:` URL 或原始 SVG 标记，不读取本地路径；大图由宿主解码/缩放后通过自定义控件提供。`Svg` 只解析标记字符串，不读取外部文件/网络。

**Q：ShaderBox 可以使用自定义 shader 吗？**  
A：默认只允许白名单预设（`shimmer`/`wave`/`meshGradient`/`blur`）与安全 Uniforms；自定义 Kage 源码仅在宿主设置 `EngineOptions.TrustCustomShaders = true` 时允许（≤16 KiB），且存在 GPU 负载风险，只应对可信作者开启。

**Q：`.mygopkg` 归档如何信任与校验？**  
A：Ed25519 签名覆盖清单及所有资源哈希；宿主显式提供 `TrustedKeys` / 公钥集合，空集合、缺签名、篡改、不受信任公钥、非法路径等会在 JS 执行前被拒绝（错误码 `archive`）。不内嵌信任库/证书链/吊销，私钥不入包。详见 [extensions.md](./extensions.md) 与 [security.md](./security.md)。

## 开发与验证

**Q：本地怎么验证？要跑 CI 吗？**  
A：优先运行统一入口 `go run ./cmd/verify fast` 或 `go run ./cmd/verify full` 与只读检查 `go run ./cmd/check-drift`（自测 `go test ./internal/drift/... -count=1`），也可按 [development.md](./development.md) / [verification.md](./verification.md) 单独运行 `go test ./packages/core/test ./packages/mygoui-tsx/test -count=1`、`go tool tsgo -p tsconfig.json`、`go tool tsgo -p tsconfig.typed-bindings.json`、`go run ./cmd/mygotsx build ...`、`gofmt`/`go vet`、`CGO_ENABLED=0 go test ./...` 与 `-race`。GitHub Actions CI 仅 `workflow_dispatch` 手动触发，不随 push/PR 自动运行；不要触发/等待 CI。

**Q：真实窗口测试为什么被 skip？**  
A：真实窗口/GPU/IME smoke 与指标基准默认 opt-in，需要桌面显示环境并设置对应 `MYGO_TSX_*_WINDOW=1` / `MYGO_TSX_*_METRICS=1`；无头 `go test ./...` 会自动 skip，不影响功能回归。详见 [testing-and-performance.md](./testing-and-performance.md)。

**Q：修改 `packages/core/src` 后示例为什么还是旧行为？**  
A：运行时内嵌的 `runtime/core_virtual.js` 需要由 `go run ./cmd/build-core` 从 core 源码同步；修改 core 后先运行该命令（可用 `go run ./cmd/build-core -check` 校验）再测试/构建。

**Q：打开示例 TSX 时 VS Code 报 `TS2875` 怎么办？**  
A：确认使用仓库根 `tsconfig.json`（已设置 `jsx: react-jsx`、`jsxImportSource: @mygo-tsx/core` 与 `paths` 映射到 core 的 `.d.ts`）；宿主模块需要 ambient `.d.ts` 与 `/// <reference path>`。详见 [development.md](./development.md)。

**Q：参考组件库和示例属于核心吗？**  
A：不属于 Runtime Core。它们是独立演进的参考组件库/示例，用于验证与展示平台能力；其进度与覆盖范围不阻塞平台 Phase 4/5。详见 [03-roadmap.md](./03-roadmap.md) 与根 [README.md](../README.md)。
