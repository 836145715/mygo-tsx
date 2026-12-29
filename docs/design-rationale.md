# 设计取舍与技术选型

本文以问答形式记录 mygo-tsx 的关键技术取舍、边界与理由，面向希望理解设计动机或评估集成方式的开发者。当前实现能力与规划见 [01-requirements.md](./01-requirements.md)、[02-architecture.md](./02-architecture.md) 与 [03-roadmap.md](./03-roadmap.md)。

## 1. 为什么选择 MyGo + moejs？

- **MyGo 1.0**：纯 Go GPU 自绘 UI，retained + signals 模型，支持原生窗口、输入、IME、SVG、Canvas、动画与无障碍；不引入 CGO 或浏览器内核，适合桌面端小体积、原生体验的要求。
- **moejs**：纯 Go JavaScript 引擎，可在 `CGO_ENABLED=0` 下运行，支持内存上限、执行中断与独立事件循环，适合每 Session 一个沙箱运行时的模型，并且能注入虚拟模块/宿主函数。
- **组合价值**：MyGo 负责原生渲染与输入，moejs 负责界面编排与业务脚本；mygo-tsx 通过 NodeRecord 渲染器把 JS 声明式指令映射到 MyGo 的响应式绑定，两块能力之间用整数 Handle 协议解耦。
- **代价与假设**：MyGo 仍为 beta、moejs 仍为 alpha，因此锁定版本、在 `adapter/mygo` 与 `runtime/` 内集中封装，并用契约测试抵御升级；不启用 moejs JIT。

## 2. 为什么不用 WebView？

- **保持纯 Go 与原生体验**：无浏览器内核、无 CGO、二进制与内存更可控；避免白屏、进程拆分、浏览器与宿主视觉割裂、输入法与焦点兼容问题。
- **原生交互与渲染**：输入法组合、滚动、拖拽、焦点与动画由 MyGo 原生层处理，高频路径不逐事件穿越 JS。
- **代价**：不能直接使用 Web 生态的 DOM/CSS/前端 UI 库；样式使用原生语义 props + Token，复杂图形通过 `Svg`/`Canvas`/`ShaderBox` 或自定义原生控件实现。
- **不追求**：浏览器 DOM/CSS 兼容层或 Web 应用迁移兼容；这属于非目标。

## 3. 为什么是 Solid 风格响应式，而不是直接使用 SolidJS？

- **目标模型匹配**：MyGo 本身就是 retained + signals 架构，属性接受值/Signal/函数绑定并细粒度跟随。直接引入第三方框架运行时需要虚拟 DOM/调度与大量兼容层，反而增加体积与行为不确定性。
- **轻量自有运行时**：`@mygo-tsx/core` 只保留 `signal`/`memo`/`effect`/`batch`/`onCleanup`、JSX runtime 与组件层；组件函数只执行一次，getter 属性自动订阅，状态变化只发单个属性/子树更新。
- **工具链简化**：基于 esbuild 的 automatic JSX + 函数 getter 约定即可工作，不依赖 Babel 编译转换；类型由 `.d.ts` 提供。
- **代价**：API 形态与 React 不同（无 `useState`/`useEffect`/VDOM），生态组件不能直接复用；这是有意的取舍。

## 4. 为什么不用 Tailwind / CSS 字符串 / 工具类？

- **运行时没有 CSS 引擎**：MyGo 样式是类型化的 `style.Attr`/Token 属性；引入 CSS 字符串或 class 需要解析器、选择器匹配、级联与大量不可控兼容行为，与原生性能和薄适配目标冲突。
- **直接映射原语**：逻辑像素数值（`p: 12`、`radius: 6`）+ 语义颜色 Token + 交互态属性可直接映射到 MyGo `s.Of`/`s.Dynamic` 与 `s.Palette`，类型可检查、动态值可控、样式可按内容哈希去重。
- **主题体系**：局部主题用 `ThemeProvider` 覆盖原生 `ui.Theme` 派生值；参考组件库在 TS 侧计算 Oklch/hex 调色后输出 hex/hex8，不引入 CSS 表达式。
- **代价**：没有现成 Tailwind 类与任意 CSS 语法；复杂视觉需通过原生 props、主题 Token 或图形组件实现。

## 5. 选 moejs 而非 Goja 的取舍

- **Goja 的特点**：成熟的纯 Go ECMAScript 运行时，执行效率较好，但本项目需要与“每 Session 独立事件循环 + 内存上限/中断 + 虚拟模块 Resolver + 原生函数注入”组合使用；直接围绕 Goja 自建这些设施会显著增加运行时包装复杂度。
- **选择 moejs 的理由**：提供事件循环、`MemoryLimit`/中断、`Link`/Resolver 与 native function 封装等组合能力，与纯 Go、零 CGO 的目标一致；`runtime/` 将 moejs API 隔离在内部，不向公开 API 泄漏 moejs 类型。
- **代价**：moejs 仍处于 alpha，存在 API 变化与 bug 风险；因此锁定版本 `v0.1.1`、做事件循环/中断/内存专项测试，并保留后续替换运行时的边界。
- **结论**：当前选择以“可用的沙箱组合能力与纯 Go 约束”优先，而非单纯追求解释器基准性能；升级与替换需通过同样的契约测试。

## 6. 为什么 TSX 而不是 JSON UI 或直接写绘图 API？

- **复杂交互表达力**：TSX 支持组件、条件/列表控制流、类型检查与组合复用；JSON UI 难以表达复杂逻辑与自定义组件，直接调用绘图 API 则偏底层、重复劳动多。
- **类型与工具友好**：TypeScript 类型声明 + VS Code 解析 + `go tool tsgo` 类型检查（无需 npm）；Go 编译器内嵌 esbuild Go API 打包产物是可审计的单文件 ESM；生成的 TSX 也便于结构化校验与错误回传。
- **代价**：需要实现 JSX runtime 与响应式运行时，并提供构建工具（Go CLI `cmd/mygotsx`/可选 `compiler/`）；已在 `@mygo-tsx/core`（虚拟模块/`.d.ts` 类型契约，不是 npm 包）与 `compiler/` 中解决，仓库保持纯 Go 工具链。

## 7. 为什么 `Instance.Reload` 默认整 Session 重建？

- **隔离语义简单可靠**：旧 Session 的 Handle 表、JS 闭包、事件循环与原生资源一次性回收，旧 Handle 立即失效，不会出现旧闭包持有失效节点、旧监听串入新版本或原生节点状态不一致的问题。
- **失败安全**：协议元信息/归档/编译/模块构建在关闭旧 Session 前完成，失败时保留旧界面；v0.4 进一步用暂存 Session + 缓冲调度器把新 Session 创建/Mount/状态恢复也纳入回滚范围，失败时丢弃暂存工作并保留旧 Session/UI。
- **状态策略明确**：JS 状态默认重置，宿主状态保留；需要跨重载的数据应放在宿主状态/服务/持久化中，或开发期使用 v0.4 的显式粗粒度快照/注入（`EnableDevState` + `defineDevState`）。
- **细粒度 HMR 是另一层能力**：Phase 5 M1/M2 以 opt-in 方式提供模块注册表/组件 proxy/组件树复用/state cell/Instance store/Provider/accept-dispose 与依赖传播，同时保留默认 `Reload` 作为回退；明确哪些状态保留/重置（组件本地状态随重渲重置，显式状态放 store/Instance store），避免半成品语义误导使用者。

## 8. 为什么 typed Go Service 默认同步、按需异步？

- **默认执行模型**：普通 service 方法在 Session 的 JS 事件循环 goroutine 上同步执行，与同一 Session 的 JS 调用天然串行，避免重入、互等与死锁，保持可预测的低开销；`ExecTimeout` 仍无法抢占已进入的 Go 方法。
- **显式异步**：首个参数为 `context.Context` 的方法自动异步：TSX 立即拿到 Promise，Go 方法在独立 goroutine 运行，结果经 eventloop 的线程安全 settle 回到 Session JS goroutine；panic/`error`/参数错误 reject 为 JS `Error`。ctx 随 `Instance.Close`/`Reload`/Session 结束取消，但取消是协作式的，不强制终止忽略 ctx 的 Go 方法；异步方法可与同步方法/清理并发，共享状态由宿主同步。
- **边界清晰**：只允许可安全映射为 JSON 的类型（基础类型、`[]T`、`map[string]T`、同包 json-tag struct、单层指针、`time.Time`），Go `error` 在同步方法抛异常、在异步方法 reject Promise；运行时与生成器共用映射表与 `context.Context` 首参识别，不支持签名在 Load/Reload 明确报错而不是静默跳过。
- **长耗时/推送怎么办**：继续使用 `RegisterModule`（自由函数/异步宿主调度）、`Engine.NewStream()` 高频数据面与 `RegisterWidget` 原生控件；事件订阅/回调与每调用级超时列为后续 Backlog。
- **代价**：生成器仅处理单个 Go 包、不生成 wrapper；方法名固定 Go 导出名原样（可在 TS 侧重命名）。

## 9. 为什么 `compiler/` 是可选子包？

- **保持 Runtime Core 精简**：esbuild Go API 会增加约 5–8 MB 二进制；很多宿主只需加载 CLI 预构建产物，不需要运行期编译。
- **按需引入**：需要把 TSX 字符串在内存中编译加载的宿主再导入 `mygotsx/compiler`；Runtime Core、adapter、registry 与 CLI 构建不依赖 esbuild。
- **安全边界**：内存编译不读取本地文件系统，拒绝相对/绝对路径与 `file:`/URL 导入，限制源码大小并支持取消；便于处理不可信输入或生成式 TSX。

## 10. 为什么归档默认需要显式信任公钥？为什么不做商店/信任库？

- **最小信任面**：Ed25519 签名验证清单及所有资源哈希，防止篡改；信任策略由宿主显式提供公钥集合，避免运行时内置一个无法由宿主控制的信任库。
- **不越权**：不内置证书链/吊销/分发服务；私钥只保存在构建侧，不进入归档。归档是分发格式与完整性基线，不是完整供应链安全方案。
- **体积与依赖**：仅用 Go 标准库实现 ZIP/SHA-256/Ed25519，无额外依赖；后续密钥轮换/吊销/多入口等作为独立主题评估。

## 11. 为什么没有默认的持久化、路由、DevTools 与状态保持 HMR？

- 这些能力依赖明确的宿主语义与额外契约（存储位置/版本迁移、路由抽象、状态归属、模块依赖图），过早放入 Runtime Core 会扩大核心并固化未经验证的接口。
- 当前策略：Runtime Core 保持最小、由宿主负责持久化与业务状态；v0.4 已完成通用开发闭环（Dev Bridge、暂存回滚、错误叠加层、显式粗粒度状态快照/注入与指标），Phase 5 M1–M4 已基于 Instance store/Provider、可序列化 store 路由状态与模块注册表/依赖图提供 opt-in 细粒度 HMR、静态样式快刷、DevMode source map、opt-in DevTools 快照、CLI `dev --hmr` 增量链路、DevBridge schema v1 `Host.Apply` 优先 HotUpdate/回退 Reload、发布剥离与真实窗口 smoke；正式路由包、通用 Context、storage 包与原生 DevTools 面板/overlay 仍属 Backlog 规划。详见 [03-roadmap.md](./03-roadmap.md)。

## 12. 为什么参考组件库/示例独立演进？

- Runtime Core 关注协议、渲染适配、扩展接口与平台契约；组件库和示例用于验证真实使用体验、发现样式/无障碍/性能缺口，但它们的页面覆盖、视觉主题与业务功能变化频繁。
- 独立版本与独立归属（参考组件库保留自身 LICENSE/NOTICE）便于分别推进，也让宿主可以选择只使用核心而不依赖任何特定组件库。缺口反馈到平台的能力按通用契约评估后再进入 Runtime Core 或路线图。
