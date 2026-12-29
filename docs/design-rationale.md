# 设计取舍与常见问题

本文以问答形式记录 mygo-tsx 的关键技术取舍、边界与理由，并合并了常见问题（FAQ）。当前实现能力与规划见 [01-requirements.md](./01-requirements.md)、[02-architecture.md](./02-architecture.md) 与 [03-roadmap.md](./03-roadmap.md)；使用细节分别链接到各活文档。

## 1. 为什么选择 MyGo + moejs？

- **MyGo 1.0**：纯 Go GPU 自绘 UI，retained + signals 模型，支持原生窗口、输入、IME、SVG、Canvas、动画与无障碍；不引入 CGO 或浏览器内核，适合桌面端小体积、原生体验的要求。
- **moejs**：纯 Go JavaScript 引擎，可在 `CGO_ENABLED=0` 下运行，支持内存上限、执行中断与独立事件循环，适合每 Session 一个沙箱运行时的模型，并且能注入虚拟模块/宿主函数。
- **组合价值**：MyGo 负责原生渲染与输入，moejs 负责界面编排与业务脚本；mygo-tsx 通过 NodeRecord 渲染器把 JS 声明式指令映射到 MyGo 的响应式绑定，两块能力之间用整数 Handle 协议解耦。
- **代价与假设**：MyGo 仍为 beta、moejs 仍为 alpha，因此锁定版本、在 `adapter/mygo` 与 `runtime/` 内集中封装，并用契约测试抵御升级；不启用 moejs JIT。

## 2. 为什么不用 WebView？

- **保持纯 Go 与原生体验**：无浏览器内核、无 CGO、二进制与内存更可控；避免白屏、进程拆分、浏览器与宿主视觉割裂、输入法与焦点兼容问题。
- **原生交互与渲染**：输入法组合、滚动、拖拽、焦点与动画由 MyGo 原生层处理，高频路径不逐事件穿越 JS。
- **代价与不追求**：不能直接使用 Web 生态的 DOM/CSS/前端 UI 库；样式使用原生语义 props + Token，复杂图形通过 `Svg`/`Canvas`/`ShaderBox` 或自定义原生控件实现；不提供浏览器 DOM/CSS 兼容层或 Web 应用迁移兼容。

## 3. 为什么是 Solid 风格响应式，而不是直接使用 SolidJS？

- **目标模型匹配**：MyGo 本身是 retained + signals 架构，属性接受值/Signal/函数绑定并细粒度跟随；直接引入第三方框架运行时需要虚拟 DOM/调度与大量兼容层。
- **轻量自有运行时**：`@mygo-tsx/core` 只保留 `signal`/`memo`/`effect`/`batch`/`onCleanup`、JSX runtime 与组件层；组件函数只执行一次，getter 属性自动订阅，状态变化只发单个属性/子树更新；基于 esbuild automatic JSX，不依赖 Babel。
- **代价**：API 形态与 React 不同（无 `useState`/`useEffect`/VDOM），生态组件不能直接复用；这是有意的取舍。

## 4. 为什么不用 Tailwind / CSS 字符串 / 工具类？

- **运行时没有 CSS 引擎**：MyGo 样式是类型化的 `style.Attr`/Token 属性；引入 CSS 字符串或 class 需要解析器、选择器匹配、级联与大量不可控兼容行为，与原生性能和薄适配目标冲突。
- **直接映射原语**：逻辑像素数值（`p: 12`、`radius: 6`）+ 语义颜色 Token + 交互态属性可直接映射到 MyGo `s.Of`/`s.Dynamic` 与 `s.Palette`，类型可检查、动态值可控、样式可按内容哈希去重。
- **主题体系**：局部主题用 `ThemeProvider` 覆盖原生 `ui.Theme` 派生值；参考组件库在 TS 侧计算 Oklch/hex 调色后输出 hex/hex8，不引入 CSS 表达式。
- **代价**：没有现成 Tailwind 类与任意 CSS 语法；复杂视觉需通过原生 props、主题 Token 或图形组件实现。

## 5. 选 moejs 而非 Goja 的取舍

- **理由**：本项目需要“每 Session 独立事件循环 + 内存上限/中断 + 虚拟模块 Resolver + 原生函数注入”的组合；moejs 提供这些能力且纯 Go、零 CGO，`runtime/` 将 moejs API 隔离在内部，不向公开 API 泄漏类型。Goja 执行效率较好，但围绕它自建这些设施会显著增加包装复杂度。
- **代价与结论**：moejs 仍处于 alpha，存在 API 变化与 bug 风险；因此锁定版本 `v0.1.1`、做事件循环/中断/内存专项测试，并保留后续替换边界。当前以沙箱组合能力与纯 Go 约束优先，而非单纯追求解释器基准性能。

## 6. 为什么 TSX 而不是 JSON UI 或直接写绘图 API？

- **复杂交互表达力**：TSX 支持组件、条件/列表控制流、类型检查与组合复用；JSON UI 难以表达复杂逻辑与自定义组件，直接调用绘图 API 则偏底层、重复劳动多。
- **类型与工具友好**：TypeScript 类型声明 + VS Code 解析 + `go tool tsgo` 类型检查（Go-only 工具链）；Go 编译器内嵌 esbuild Go API 打包产物是可审计的单文件 ESM；生成的 TSX 也便于结构化校验与错误回传。
- **代价**：需要实现 JSX runtime 与响应式运行时，并提供构建工具（Go CLI `cmd/mygotsx`/可选 `compiler/`）；已在 `@mygo-tsx/core`（虚拟模块/`.d.ts` 类型契约，不是 npm 包）与 `compiler/` 中解决。

## 7. 为什么 `Instance.Reload` 默认整 Session 重建？

- **隔离语义简单可靠**：旧 Session 的 Handle 表、JS 闭包、事件循环与原生资源一次性回收，旧 Handle 立即失效，不会出现旧闭包持有失效节点、旧监听串入新版本或原生节点状态不一致的问题。
- **失败安全**：协议元信息/归档/编译/模块构建在关闭旧 Session 前完成，失败时保留旧界面；v0.4 进一步用暂存 Session + 缓冲调度器把新 Session 创建/Mount/状态恢复也纳入回滚范围，失败时丢弃暂存工作并保留旧 Session/UI。
- **状态策略明确**：JS 状态默认重置，宿主状态保留；需要跨重载的数据应放在宿主状态/服务/持久化中，或开发期使用 v0.4 的显式粗粒度快照/注入（`EnableDevState` + `defineDevState`）。
- **细粒度 HMR 是另一层能力**：Phase 5 M1–M4 以 opt-in 方式提供模块注册表/组件 proxy/组件树复用/state cell/Instance store/Provider/accept-dispose 与依赖传播，同时保留默认 `Reload` 作为回退；明确哪些状态保留/重置（组件本地状态随重渲重置，显式状态放 store/Instance store），避免半成品语义误导使用者。详见 [hot-reload.md](./hot-reload.md)。

## 8. 为什么 typed Go Service 默认同步、按需异步？

- **默认执行模型**：普通 service 方法在 Session 的 JS 事件循环 goroutine 上同步执行，与同一 Session 的 JS 调用天然串行，避免重入、互等与死锁，保持可预测的低开销；`ExecTimeout` 仍无法抢占已进入的 Go 方法。
- **显式异步**：首个参数为 `context.Context` 的方法自动异步：TSX 立即拿到 Promise，Go 方法在独立 goroutine 运行，结果经 eventloop 的线程安全 settle 回到 Session JS goroutine；panic/`error`/参数错误 reject 为 JS `Error`。ctx 随 `Instance.Close`/`Reload`/Session 结束协作式取消（不强制终止忽略 ctx 的方法）；共享状态由宿主同步。
- **边界清晰**：只允许可安全映射为 JSON 的类型（基础类型、`[]T`、`map[string]T`、同包 json-tag struct、单层指针、`time.Time`），Go `error` 同步抛异常、异步 reject Promise；不支持签名在 Load/Reload 明确报错。详见 [typed-bindings.md](./typed-bindings.md)。长耗时/推送使用 `RegisterModule`、`Engine.NewStream()` 或 `RegisterWidget`；事件订阅与每调用级超时列为 Backlog。生成器仅处理单个 Go 包、不生成 wrapper，方法名保持导出名原样。

## 9. 为什么 `compiler/` 是可选子包？

- **保持 Runtime Core 精简**：esbuild Go API 会增加约 5–8 MB 二进制；很多宿主只需加载 CLI 预构建产物，不需要运行期编译。
- **按需引入**：需要把 TSX 字符串在内存中编译加载的宿主再导入 `mygotsx/compiler`；Runtime Core、adapter、registry 与 CLI 构建不依赖 esbuild。
- **安全边界**：内存编译不读取本地文件系统，拒绝相对/绝对路径与 `file:`/URL 导入，限制源码大小并支持取消；便于处理不可信输入或生成式 TSX。详见 [security.md](./security.md)。

## 10. 为什么归档默认需要显式信任公钥？为什么不做商店/信任库？

- **最小信任面**：Ed25519 签名验证清单及所有资源哈希，防止篡改；信任策略由宿主显式提供公钥集合，避免运行时内置一个无法由宿主控制的信任库。
- **不越权**：不内置证书链/吊销/分发服务；私钥只保存在构建侧，不进入归档。归档是分发格式与完整性基线，不是完整供应链安全方案。
- **体积与依赖**：仅用 Go 标准库实现 ZIP/SHA-256/Ed25519，无额外依赖；后续密钥轮换/吊销/多入口等作为独立主题评估。

## 11. 为什么没有默认的持久化、路由、DevTools 与状态保持 HMR？

- 这些能力依赖明确的宿主语义与额外契约（存储位置/版本迁移、路由抽象、状态归属、模块依赖图），过早放入 Runtime Core 会扩大核心并固化未经验证的接口。
- 当前策略：Runtime Core 保持最小、宿主负责持久化与业务状态；v0.4 提供通用开发闭环，Phase 5 M1–M4（Unreleased，opt-in）以 Instance store/Provider、可序列化 store 与模块依赖图提供细粒度 HMR、样式快刷、DevMode source map、opt-in DevTools 快照与 CLI/DevBridge 增量链路；正式路由包、通用 Context、storage 包与原生 DevTools 面板仍属 Phase 6/Backlog。详见 [03-roadmap.md](./03-roadmap.md)。

## 12. 为什么参考组件库/示例独立演进？

- Runtime Core 关注协议、渲染适配、扩展接口与平台契约；组件库和示例用于验证真实使用体验、发现样式/无障碍/性能缺口，但它们的页面覆盖、视觉主题与业务功能变化频繁。
- 独立版本与独立归属（参考组件库保留自身 LICENSE/NOTICE）便于分别推进，也让宿主可以选择只使用核心而不依赖任何特定组件库。缺口反馈到平台的能力按通用契约评估后再进入 Runtime Core 或路线图。详见 [notes/README.md](./notes/README.md) 与 [03-roadmap.md](./03-roadmap.md)。

## 13. 常见问题（FAQ）

以下只保留独特问答与边界速记；接入、热重载、扩展、类型与验证细节请直接参考对应活文档。

**Q：支持哪些平台？需要 Node.js / npm 吗？**
A：目标平台 Windows、macOS、Linux（尽力支持），移动端不在当前范围；Windows 已实机验证真实窗口/GPU/IME smoke，macOS/Linux 仅无头回归。构建、类型检查、测试与验证全部由 Go 工具链完成，不需要 Node.js/npm/`node_modules`；`@mygo-tsx/core` 等是虚拟模块 / tsconfig `paths` 说明符，预编译产物是单文件 ESM。

**Q：`Instance.Reload` 会保留界面状态吗？失败时旧界面还在吗？如何跨 Reload 保留数据？**
A：默认不保留：整 Session 重建，JS signal/组件状态/模块变量重置，原生临时状态随节点树重建重置；宿主 Go 状态保留，service/module 在新 Session 重建。提交前任一步骤失败均回滚保留旧 Session 与 UI（`*protocol.ReloadError` 含阶段）；只有成功提交后的运行期错误进入可恢复错误态并显示错误卡片。跨 Reload 数据应放在宿主状态/服务/持久化；开发期可用 `EnableDevState` + `defineDevState` 显式粗粒度快照，或 `createStore`/`Instance.Store()`（同一 Instance 跨 HMR/Reload 保留、Close 清空）；都不是生产持久化。详见 [hot-reload.md](./hot-reload.md) 与 [state-and-persistence.md](./state-and-persistence.md)。

**Q：有路由、storage 包、DevTools 或 source map 吗？**
A：不内置正式路由包、通用 Context 框架或 storage 包；路由/页面栈可用 Instance store + `StoreProvider` 承载。Phase 5 M3/M4（Unreleased，opt-in）提供 HMR 样式快刷、DevMode source map、仅 DevMode 的 DevTools JSON 快照（无原生面板）、CLI `dev --hmr`、HotUpdate/Reload 回退与发布剥离。详见 [03-roadmap.md](./03-roadmap.md) 与 [hot-reload.md](./hot-reload.md)。

**Q：可以用 Tailwind、CSS class 或 `style="..."` 吗？为什么组件和 React 写法不一样？**
A：不可以：样式模型是原生语义 props + Token，没有 DOM/CSS 引擎。mygo-tsx 采用 Solid 风格细粒度响应式：组件函数只执行一次，状态用 `signal`，动态属性用函数 getter 或 `Signal`，没有 `useState`/`useEffect`/VDOM 或 HTML 标签。详见 [AI_COMPONENT_SPEC.md](./AI_COMPONENT_SPEC.md)。

**Q：如何给宿主模块写 TypeScript 类型？自定义控件为什么 `label` 没成为无障碍名称？**
A：手写 ambient `declare module "host:xxx"`；typed service 用 `cmd/mygotsx-bindings` 生成 `.d.ts` 并加 `/// <reference path>`（见 [typed-bindings.md](./typed-bindings.md)）。自定义控件的 `label` prop 是控件自身数据，不覆盖无障碍名称；需要在返回的 `ui.Element` 上调用 `.Label(...)`。


**Q：JS 能读本地文件或访问网络吗？`Image` 支持本地图片吗？`ShaderBox` 可用自定义 shader 吗？**
A：默认不能，沙箱只提供 JS 标准库与宿主显式注册的模块/服务，HostFunc 必须自行校验参数/身份。`Image` 只接受 `data:` URL 或原始 SVG 标记，不读本地路径；`ShaderBox` 默认仅白名单预设，自定义 Kage 需 `TrustCustomShaders = true`（≤16 KiB，有 GPU 负载风险）。归档以宿主显式 `TrustedKeys` 的 Ed25519 签名校验，不内嵌信任库/吊销，私钥不入包。详见 [security.md](./security.md)。

**Q：本地怎么验证？GitHub Actions CI 会自动跑吗？真实窗口测试为什么被 skip？**
A：优先运行 `go run ./cmd/verify fast|full` 与 `go run ./cmd/check-drift`（详见 [verification.md](./verification.md) 与 [development.md](./development.md)）；CI 仅 `workflow_dispatch` 手动触发。真实窗口/GPU/IME smoke 与指标基准默认 opt-in（设置 `MYGO_TSX_*_WINDOW=1` / `MYGO_TSX_*_METRICS=1` 且有桌面环境），无头 `go test ./...` 自动 skip，详见 [testing-and-performance.md](./testing-and-performance.md)。

**Q：参考组件库和示例属于核心吗？**
A：不属于 Runtime Core，它们是独立演进的参考组件库/示例；进度与覆盖范围不阻塞平台主线。详见 [03-roadmap.md](./03-roadmap.md) 与 [notes/README.md](./notes/README.md)。