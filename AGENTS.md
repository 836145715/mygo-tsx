# AGENTS.md — AI 开发规范

本文件约束所有在本仓库工作的 AI 助手与贡献者：在写代码前先读这里，再按任务去读对应文档。

**必读入口（按需）**
- [`docs/notes/CURRENT.md`](docs/notes/CURRENT.md)：当前状态、常用命令、文档链接（先读，避免翻全部历史记录）
- [`docs/02-architecture.md`](docs/02-architecture.md)：分层、边界、协议、线程模型
- [`docs/development.md`](docs/development.md)：目录、构建/热加载流程、本地验证（§4 为 Schema 单一来源与代码生成强制流程）
- [`docs/03-roadmap.md`](docs/03-roadmap.md)：当前主线与规划
- [`docs/notes/README.md`](docs/notes/README.md)：内部记录索引与历史审计摘要（原 `code-organization-audit.md` 等历史记录已移出工作区，可从 git 历史找回）

## 1. 项目定位与硬性原则

mygo-tsx 是面向 MyGo 的**通用 TSX 动态 UI 运行时与工具链**：原生性能 + 开发效率 + 运行时 UI 加载/热加载。

- 桌面运行时保持**纯 Go、零 CGO、无 WebView / 无浏览器内核**（测试用途的 `-race` 除外）。
- 保持分层边界：**Runtime Core**（`protocol/`、`runtime/`、`reconciler/`、`adapter/mygo/`、`registry/`、`packages/core` 等）→ **Official Extensions**（`compiler/`、`bindings/`、`archive/`、`quickstart/`、`devbridge/` 等，按需引入）→ **Examples & Reference Libraries**（`examples/`、`packages/mygoui-tsx/`）。
  - 依赖只能由外层指向核心；核心不得依赖参考组件库/示例应用/具体业务（启动器、AI、插件市场等）。
  - `runtime/` 封装 moejs 类型，不向调用方泄漏；`reconciler`/`protocol` 不依赖 MyGo；MyGo 依赖集中在 `adapter/mygo` 与明确声明的高层便利包（如 `quickstart`）。
  - 编译器等可选能力保持独立、可被发布产物裁剪，不让核心二进制无谓膨胀。
- 样式统一使用**原生语义 props + Token**，不使用 Tailwind / CSS class / 工具类字符串语法。
- JS 只承担声明/低频逻辑；高频交互（拖拽、滚动、IME、逐帧动画、流数据）留在 Go/MyGo 原生侧，禁止 JS 逐帧驱动。
- 不擅自引入依赖或升级锁定版本（MyGo / moejs / esbuild / TypeScript 等），确需变更须给出理由、评估体积与兼容性并更新相关文档/测试。

## 2. 文件组织与拆分规范（重点）

**一个文件只承担一个清晰职责；禁止把组件、样式、数据、状态逻辑、工具函数、测试混成巨型文件。**

### TypeScript / TSX
- 每个组件一个 `.tsx` 文件（`components/button.tsx`、`headless/controls/checkbox.tsx`、`uiarc/button.tsx` 等）；统一通过 `index.ts` barrel 导出。
- Hooks、纯工具、类型、常量、样式/variant 构建器、页面元数据各自成模块；页面组件只做页面组合，不内嵌大段 catalog/API 表/示例数据。
- 示例/页面按 `pages/<组>/<示例>.tsx` 拆，一示例一文件；共享壳层放 `components/`；路由/导航/数据放独立 `catalog.ts` 等模块。
- 不新增"大而全"的 `index.tsx` 实现文件；barrel 文件只做 re-export。
- 类型声明（`.d.ts`）与实现保持同步；运行时导出变化必须同步类型和导出面检查，避免双份手写漂移。能不手写就不手写（生成或校验）。

### Go
- 按职责与领域拆文件：`types.go`、`lifecycle.go`、`bridge.go`、`style.go`、`convert.go`、`render.go` 等；同一包内不要把所有类型/逻辑/解析器/渲染器堆在一个 `.go` 文件。
- 一个函数只做一件事；职责/分支过多的大型 `switch`/`if-else` 链，按领域拆成多个方法、映射表或策略函数。
- 测试与被测实现保持对应文件（`foo_test.go`）；跨功能的大测试文件按主题拆分；公共测试 helper 放内部测试辅助包，避免多份重复。
- 示例的 Go 入口优先用高层 `quickstart` API（约 10–25 行）；测试/自动化/watchdog/菜单等逻辑放 `*_test.go` 或独立文件，不污染主程序。

### 拆分判断原则（不设代码行数硬性上限）
- 不以行数作为拆分标准：文件/函数是否该拆，取决于**职责是否单一、是否混杂无关概念、是否难以阅读/复用/测试**。内聚且清晰的大文件可以保留。
- 出现以下情况应拆分：同一文件混放多个组件/页面/数据/样式/生命周期/工具；函数承担多个阶段或多个领域；重复逻辑出现多份；修改一处会引起无关变化。
- 自动生成文件（完整清单与模式见 §3：`runtime/*_virtual.js`、各生成器输出的 `*.generated.*`、`*_generated.go`、`*_generated_test.go`、`packages/mygoui-tsx` barrels/`index.d.ts`、Gallery `catalog.ts`/页面 `index.ts`、`icons.generated.ts`/`UIArcIconName` union、`host-bindings.d.ts` 等）**禁止手改**，必须改 schema/源后运行对应生成器（`cmd/build-core`、`cmd/bridgegen`、`cmd/componentgen`、`cmd/stylegen`、`cmd/nativegen`、`cmd/iconcodegen`、`cmd/mygotsx-bindings`）并提交同步结果。
- 已有大型遗留文件（历史审计摘要见 `docs/notes/README.md`）不做无关的大爆炸重构；**改到哪就按规范拆哪**，或单独提交纯移动（行为不变）的重构 commit。

## 3. Schema 单一来源与代码生成（强制）

**生成物一律禁止手改；先改 schema/源，再运行对应生成器，schema/源与生成物同提交。** 完整清单、recipes 与计数口径见 [`docs/development.md` §4](docs/development.md)，schema 入口索引见 [`schema/README.md`](schema/README.md)。

| 领域 | 单一来源 | 生成命令 | 生成物（DO NOT EDIT） | 校验 |
| --- | --- | --- | --- | --- |
| Bridge 契约 | `schema/bridge.json` | `go run ./cmd/bridgegen` | `packages/core/src/bridge.d.ts`、`packages/core/test/bridge-stub.generated.mjs`、`reconciler/bridge_contract.generated.go`、`reconciler/bridge_contract.generated_test.go` | `bridgegen -check`；`check-drift` 的 `bridge` |
| 组件/Gallery | `schema/components/*.json` | `go run ./cmd/componentgen`（文档计数 `-update-docs`） | `packages/mygoui-tsx/src/{uiarc,headless,blocks,screens}/index.ts`、`packages/mygoui-tsx/index.d.ts`、`examples/mygoui-tsx-gallery/src/catalog.ts`、`examples/mygoui-tsx-gallery/src/pages/{controls,uiarc,blocks,screens}/index.ts` | `componentgen -check`；`check-drift` 的 `componentgen`/`gallery-catalog` |
| 原生样式 | `schema/native/styles.json` | `go run ./cmd/stylegen` | `adapter/mygo/style_generated.go`、`adapter/mygo/style_generated_test.go`、`packages/core/src/style.generated.d.ts` | `stylegen -check`；`check-drift` 的 `stylegen` |
| props/events/ARIA | `schema/native/{props,events,aria}.json` | `go run ./cmd/nativegen` | `adapter/mygo/{props,events,aria}_generated.go`、`adapter/mygo/{props,events,aria}_generated_test.go`、`packages/core/src/{props,events,aria}.generated.d.ts` | `nativegen -check`；`check-drift` 的 `nativegen` |
| 图标 | `internal/iconcodegen/testdata/lucide-icons.json` + `LUCIDE-LICENSE` + `SourceVersion` | `go run ./cmd/iconcodegen` | `packages/mygoui-tsx/src/uiarc/icons.generated.ts`、`packages/mygoui-tsx/types.d.ts` 的 `UIArcIconName` union | `iconcodegen -check`；`go test ./internal/iconcodegen -count=1` |
| Core 虚拟模块 | `packages/core/src/**` | `go run ./cmd/build-core` | `runtime/core_virtual.js`、`runtime/jsx_runtime_virtual.js`（esbuild bundle，无 banner，按字节校验） | `build-core -check`；`check-drift` 的 `core-virtual` |
| Typed bindings | Go service 包（`// mygotsx:service host:<name>`） | `go run ./cmd/mygotsx-bindings --pkg <pkg> --out <file.d.ts>` | `examples/typed-bindings/src/host-bindings.d.ts`（及调用方生成的 `.d.ts`） | `--check`、`typed-bindings-typecheck`；`check-drift` 的 `typed-bindings` |

**不可协商的规则：**

- 禁止手改任何生成物/生成模式：`*.generated.*`、`*_generated.go`、`*_generated_test.go`、上表所有路径、`packages/mygoui-tsx/src/uiarc/icons.generated.ts`、`packages/mygoui-tsx/types.d.ts` 的 `UIArcIconName` union、`runtime/*_virtual.js`、`host-bindings.d.ts`。`-check`/`check-drift` 失败时不得靠改生成物“修绿”。
- 需要改变生成行为时，改生成器（`internal/bridgegen`、`internal/codegen/componentgen`、`internal/stylegen`、`internal/nativegen`、`internal/iconcodegen`、`internal/corebuild`、`bindinggen`/`cmd/mygotsx-bindings`）或新增/调整手写 custom encoder/handler（`adapter/mygo/style*.go`、`props*.go`、`aria.go`、`renderer*.go` 等），再重新生成；绝不 patch 输出。
- 保留 header：带 banner 的生成物首行必须保留 `Code generated ... DO NOT EDIT.`；`runtime/*_virtual.js` 例外（无 banner，由 `build-core -check` 字节校验）。
- 生成后必须运行对应 `-check` 与 `go run ./cmd/check-drift`（11/11）；`go run ./cmd/verify fast`（12 步）已含 `drift`（check-drift）与 `./internal/iconcodegen` 测试，`full`（9 步去重）含 `drift` 与 `go-test-all`（一次覆盖 iconcodegen/Gallery/TSX 构建等）。
- **合并/并行冲突**：生成物冲突不得手工解决；合并双方 schema/源改动后重新运行全部受影响生成器（不确定时全部生成器都跑），只提交重新生成的结果。生成器/源改动与产物尽量在同一提交。
- 评审时先看 schema/源与生成器/手写扩展，再核对重新生成的产物；生成物 diff 中不应出现无法由 schema/生成器解释的手改。

## 4. 设计模式与可读性 / 可扩展性

**使用设计模式是为了降低耦合与重复，而不是炫技。**

- 优先使用简单、可组合的惯用写法：组合优于继承、小接口（consumer 侧定义）、工厂/注册表（`RegisterWidget/RegisterModule/RegisterService`）、策略/映射表（按类型/领域分发表）、适配器（`adapter/mygo`、`runtime` 封装）、builder/variant 构建器（UIArc 样式共享）、Option 函数（`quickstart`/Engine 配置）。
- 出现以下信号时考虑抽取模式：重复的分支/逻辑出现 3 次以上、需要按类型/平台/主题扩展且不应改动调用方、跨边界协议重复编码、同一资源生命周期在多处手工管理。
- 避免：过度抽象（为一次性逻辑造框架）、隐藏全局状态/单例、布尔参数陷阱（用枚举/选项结构）、god object、循环依赖、复制粘贴实现、无必要的反射/动态魔法（热路径优先直接调用/生成的静态表）。
- 并发/生命周期设计：
  - 每个 Session 独占 JS goroutine（moejs eventloop），JS→UI 只入队不阻塞；UI→JS 只投递；禁止 UI 线程同步等待 JS/Post。
  - 所有 goroutine/定时器/监听/流/图形资源必须有明确取消与清理路径；生命周期状态用显式状态机/原子或互斥保护，并有 `-race` 测试。
  - 边界输入校验集中在入口，错误返回并带上下文；用户/插件输入错误不得 panic；跨语言桥接只用可序列化值/句柄。
- 可维护性：
  - 单一事实来源（组件/Schema/版本/类型/文档计数尽量从一处生成或校验）。
  - 命名直接表达意图；导出 API 必须有文档注释；公开 API 保持向后兼容，行为变更写进文档。
  - 注释解释"为什么/不变量/并发假设"，不复述代码；死代码/未用导出及时删除。
  - 错误信息给出上下文与可操作建议（组件路径、阶段、参数名），优先使用结构化错误类型/错误码。

## 5. 语言/平台约定

- **TS/TSX**：开启严格类型（`strict`），避免 `any`；props 类型完整；响应式读取统一走 core 的 Signal/Memo/getter 约定并处理 `undefined`/默认值恢复；公开 props 使用语义 Token/逻辑像素；JSX 必须能被根 `tsconfig.json`（`jsx: react-jsx` + `jsxImportSource: @mygo-tsx/core`）和 CLI 正确解析（避免 TS2875）。
- **Go**：`gofmt` 格式；`go vet` 干净；错误用 `fmt.Errorf("...: %w", err)` 包装；`context.Context` 传首参；不使用 `panic` 处理可恢复错误；导出 API 注释符合 Go doc 风格；跨平台路径用 `filepath`/`fs.FS`，测试不依赖显示器（真实窗口测试 opt-in，默认 skip）。
- **生成器/绑定**：严格遵循 §3（Schema 单一来源与代码生成强制）；新增 Go 类型/方法需同步生成器与声明；生成器 `-check` 必须通过；限制同步写入文档。
- **示例/文档**：面向用户的文档使用通用产品语言，不写内部评审/防御性语句；示例优先展示推荐用法（快速开始入口），并说明生产预编译取舍。

## 6. 测试、验证与交付

- **Bug 修复先写可复现测试**；异步/输入/时序测试用条件等待/显式同步，禁止固定 `sleep` 碰运气；测试必须确定性、可重复。
- 新增/修改功能至少覆盖：正常路径、错误/边界、清理/生命周期；涉及并发跑 `go test -race`；涉及 UI 加 `ui.NewTester` 无头测试，关键路径再加真实窗口 opt-in smoke 或说明未验证边界。
- 本地验证入口（纯 Go 工具链，详见 `docs/verification.md`）：
  - 快速：`go run ./cmd/verify fast`（12 步，首步 `drift` 即 `check-drift`，并含 `./internal/iconcodegen` 同步测试）
  - 完整：`go run ./cmd/verify full`（9 步去重：漂移检查、类型检查、示例构建、vet/gofmt、CLI 冒烟、`go test ./...` 含 Gallery 无头与 TSX 构建、全量 `-race`；默认 `--jobs=min(4, NumCPU)` 并行独立步骤，可用 `--skip=go-race` 做提交前快速预检）
  - 专项：`go test ./packages/core/test ./packages/mygoui-tsx/test -count=1`、`go run ./cmd/build-core -check`、`go run ./cmd/check-drift`、`go test ./internal/drift/...`、`go tool tsgo -p tsconfig.json`、`go run ./cmd/mygotsx-bindings ... --check`
  - 改动生成代码/类型时先按 §3 重新生成（schema/源 + 生成物同提交），再跑对应 `-check`、`go run ./cmd/check-drift` 与相关测试。
- **CI 仅手动触发（`workflow_dispatch`）**：不要在每次改动后主动运行/等待 GitHub Actions，也不要擅自触发 workflow_dispatch 或发布版本；除非任务明确要求，否则只做本地验证并提交/推送。
- 提交与变更：
  - 小而聚焦的 commit，遵循 Conventional Commits（`feat:`/`fix:`/`docs:`/`refactor:`/`test:`/`chore:`）；重构与行为变更尽量分开提交。
  - 不提交构建产物、二进制、日志、临时/大体积截图证据；不提交/覆盖无关的本地修改（例如个人编辑器配置）。
  - 新增/变更公共 API、行为、构建流程、限制时同步更新 `README.md`、`docs/` 对应指南、`docs/notes/CURRENT.md`（里程碑级）与验证记录。
  - 依赖/版本变更必须更新锁文件、类型/生成物并记录原因。

## 7. 安全与性能红线

- 不可信 TSX 默认无文件系统/网络/进程权限；宿主能力只能通过显式 `RegisterModule` / `RegisterService` / `RegisterWidget` 暴露；HostFunc 必须校验参数与权限，不能把未经验证的原始危险操作（openPath/exec/fetch 等）直接暴露。
- 不削弱 `compiler` 的文件导入限制（只允许传入 `fs.FS`/虚拟模块，禁止读取本地任意路径）、memory/timeout 限制、全局隔离与归档/签名校验；安全回归测试必须保留。
- 不引入 JS 侧高频/逐帧桥接；优化前先测量（基准/`Stats()`/Gallery metrics），优化后给出前后数据并确保行为/内存/延迟不回归；性能预算与实测记录保持在 `docs/testing-and-performance.md`，历史记录摘要见 `docs/notes/README.md`。

## 8. 提交前自检清单

- [ ] 改动范围聚焦，没有顺手改无关文件；没有提交构建产物/无关本地修改
- [ ] 文件/组件/函数已按职责合理拆分，没有新增巨型混杂文件或重复实现
- [ ] 设计模式使用恰当，没有过度抽象/隐藏全局状态/循环依赖；边界层依赖方向正确
- [ ] Go/TS 格式、`go vet`、类型检查、`go run ./cmd/check-drift` 通过；生成物未手改、已从 schema/源重新生成并与 schema/源同提交（§3）
- [ ] 生成器 `-check` 与 `go run ./cmd/verify fast`（12 步，含 `drift`/check-drift）通过；没有手工解决生成物冲突
- [ ] 新行为/修复有确定性回归测试；并发改动通过 `-race`；未验证平台/边界已如实记录
- [ ] 文档/类型/示例/`CURRENT.md` 已同步；没有削弱安全/性能约束
- [ ] 没有运行或触发 CI（除非任务明确要求）
