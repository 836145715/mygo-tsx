# Typed Go Service Bindings 验证记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 日期：2026-12-29
- 分支：`836145715/typed-bindings`（worktree 开发；已合并入 `main`，合并与冲突解决见 [`merge-typed-bindings.md`](./merge-typed-bindings.md)；未触发 GitHub Actions CI / `workflow_dispatch`）
- 使用说明/类型映射/生成器/限制：[`docs/typed-bindings.md`](../typed-bindings.md)
- 后续独立验证与边界修复（命名指针、`Record` 遮蔽、参数名冲突、非 ASCII 方法名、生命周期文档、严格类型门禁等）见 [`typed-bindings-independent-verification.md`](./typed-bindings-independent-verification.md)；本记录中早期实现描述已按修复后行为以独立验证记录为准。

## 1. 实现摘要

### 运行时（`Engine.RegisterService`）

- `registry/service.go`
  - 反射扫描 factory 返回的 struct 指针/值：只绑定导出方法（未导出方法忽略；字段永不暴露）；`Close`/`Dispose` 精确生命周期形态不导出。
  - 静态签名校验：基础类型（string/bool/有符号与无符号整数/浮点）、`[]T`、`map[string]T`（string key）、单层指针 `*T`、`time.Time`、同包 json-tag struct（递归嵌套）、无返回值 / `T` / `(T, error)` / `error`；不支持类型/返回形态/变参/embedded/重复 json 字段/非法 json tag 选项/指针的指针/数组/跨包 struct 等给出包含 `service "..."`、`method "..."`、字段/参数路径与原因的错误。
  - 参数解码与校验：参数数量精确匹配；基础类型/数组/对象类型检查；`null`/`undefined` 仅允许 nullable（pointer/slice/map，struct 内非 nullable 字段明确拒绝）；整数拒绝小数、NaN/Inf、超出目标位宽、超出 JS 安全整数 ±(2^53-1)；float32 溢出拒绝；未知 struct 字段/缺失必填字段拒绝；map/struct 字段名按 `json` tag（与生成器一致），仅支持 `omitempty` 选项。
  - 返回值编码：自定义递归编码遵循 json tag/`json:"-"`/未导出字段/`omitempty`；nil slice → `[]`、nil map → `{}`、nil pointer → `null`、`time.Time` → RFC3339Nano 字符串；`float32`/命名类型兼容。
  - 错误/panic 处理：Go 返回的 `error` 包装为含 service/method 上下文的异常（经现有 moejs `NativeFunc` 返回错误，JS 可 `try/catch`）；方法 panic 与无效调用均 recover 为错误，不导致 Go 进程 panic。
  - 生命周期：factory 每 Session 调用一次（Load/Reload）；成功绑定后通过 `sess.OnCleanup` 注册 service `Close()/Dispose()`（优先 Close，覆盖 `error`/无返回两种形态）；factory 自身 panic 与校验失败清理；返回值为 struct 且 `*T` 有额外指针接收者方法时拒绝（提示返回 `*T`），保证生成器（按 `*T` 方法集）与运行期绑定一致。
- `registry/registry.go`
  - `moduleEntry` 增加 `kind`（`module`/`service`）；新增 `Registry.RegisterService`（复用 `BuildHostModules`/虚拟模块生成/随机全局名注入，不重复造桥）。
  - 同 specifier 冲突：重复 service、service↔module 双向冲突都在注册时明确报错；不同 Engine 隔离。
  - 服务 factory 错误在 `BuildHostModules` 中直接以 `registry: service "...": ...` 呈现，外层 `Load`/`Reload` 返回结构化 `RuntimeError`（`phase=module`）。
- `mygotsx.go`
  - 公开 `Engine.RegisterService(specifier string, factory ServiceFactory) error` 与 `ServiceFactory` 别名；复用 `HostSession.OnCleanup`/`Install` 清理链路。

### 生成器（`cmd/mygotsx-bindings` + `bindinggen`）

- `bindinggen/bindinggen.go`：仅标准库 `go list -json` / `go list -deps -export -e -json`、`go/parser`、`go/types`、`go/importer.ForCompiler("gc", ...)`、`go/ast`；**未新增 Go 依赖**（`go.mod`/`go.sum` 未改）。
  - 服务发现：类型 doc 注释 `// mygotsx:service host:<name>` 或 `--bind host:<name>=Type`；重复 specifier、缺失类型、非 struct、重复 marker 报错；无服务报错。
  - 输出：每个 service 一个 `declare module "host:<name>"`；方法按名排序、interface 按类型名排序、模块按 specifier 排序（输出确定性）；struct interface 递归收集、模块内去重、自引用递归合法；JSON tag→属性名（非法标识符用引号）、`omitempty`→可选属性、pointer→`| null`、`[]T`、`map[string]T`→`Record<string, T>`（模块内存在名为 `Record` 的 DTO 时改用等价 `{ [key: string]: T }` 避免遮蔽，见独立验证记录 #3）、`time.Time`→`string`；Go doc→JSDoc + 错误返回附 `@throws`。
  - 不支持类型（channel/func/interface/array/map 非 string key/指针的指针/匿名 struct/跨包 struct/embedded/不支持 tag 选项/重复字段/变参/多非错误返回/无方法/type-check 错误等）返回非 0 错误并指出方法/字段与原因，不生成 `any`。
  - `--check`：不写入，与现有 `--out` 字节比较；一致退出 0，漂移/缺失/不可读退出 1。
- `cmd/mygotsx-bindings/main.go`：`--pkg` / `--out` / `--check` / 可重复 `--bind`；用法错误退出 2，生成/检查失败退出 1；退出码可测试（`run(args, stdout, stderr) int`）。

### 示例与脚本

- `examples/typed-bindings/`：`bindings/bindings.go`（`Calculator` + `Close`，`Store` + `OnCleanup`）、`main.go`、`src/host-bindings.d.ts`（生成并提交）、`src/ui.tsx`（直接 `import { ... } from "host:calculator" / "host:store"`，类型化调用、struct/slice/map/bool/error/非法参数/列表显示）、`typed_bindings_test.go`（真实 CLI 构建 TSX + `ui.NewTester` 无头验证成功/错误/多实例隔离/Reload/Close 清理）、`README.md`。
- `package.json`：新增 `build:typed-bindings` 并纳入 `build:examples`；新增 `generate:typed-bindings`；后续独立验证新增 `typecheck:typed-bindings`（`skipLibCheck: false` 严格类型门禁，见独立验证记录）；`typecheck:examples` 通过既有 `examples/**/*.d.ts` / `*.tsx` include 覆盖该示例。

## 2. 本地验证命令与结果

均在当前 worktree / `main` 本地执行；未运行/等待 GitHub Actions CI，未触发 `workflow_dispatch`。合并入 `main` 后的全量本地复验结果见 [`merge-typed-bindings.md`](./merge-typed-bindings.md)。

| 命令 | 结果 |
| --- | --- |
| `npm ci` | 通过（added 7 packages；node_modules 不提交） |
| `npm run test:core` | 通过（`core tests passed`） |
| `npm run test:mygoui` | 通过（theme tests + component tests passed） |
| `npm run typecheck:examples` | 通过（`tsc -p tsconfig.json` 无错误，包含 `examples/typed-bindings/src/ui.tsx` 与生成的 `host-bindings.d.ts`） |
| `npm run build:examples` | 通过（counter/workbench/custom-widget/smoke-window/launcher/visuals/mygoui-tsx-gallery/typed-bindings 全部构建；typed-bindings `ui.js` 33056 bytes） |
| `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check` | 通过（`is up to date`） |
| `npm run build:core` + `git diff --exit-code runtime/core_virtual.js runtime/jsx_runtime_virtual.js` | 通过（无同步漂移；未改 core 源码） |
| `go vet ./...` | 通过 |
| `gofmt -l .` | 无输出（clean） |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 通过（全部包，含 `bindinggen`、`cmd/mygotsx-bindings`、`registry`、根包、`examples/typed-bindings`；首次并行全量运行时既有 `TestCLIDevWatchRebuildNotifyManifest` 出现一次瞬态超时，单独重跑与随后全量重跑均通过） |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | 通过（最终全量重跑全部包通过；首次并行全量运行时既有 `TestGalleryHeadless` 出现一次临时目录写入瞬态失败，单独重跑与随后全量重跑均通过，与本次改动无关） |

### 新增测试覆盖

- `registry/service_test.go`（运行期反射绑定单元测试，不经过 moejs）：
  - 正常映射：基础类型、`[]T`、`map[string]T`、嵌套 json-tag struct、pointer、`time.Time`（字符串与 `time.Time` 两种输入）、递归 struct、nil slice/map 规范化、error/void/`(T,error)` 返回。
  - 校验失败：参数数量（缺失/多余）、字符串/数字/布尔类型错误、`null`、非整数、安全整数越界、int8/uint8/float32 位宽、NaN/Inf、未知字段、缺失必填字段、`json:"-"` 不泄露、`omitempty` 省略。
  - 错误传播与 panic recover；未导出方法/字段忽略；生命周期 `Close`/`Dispose` 不导出并清理；factory 每 Session 创建独立实例、清理互不影响；`Close()`/`Dispose() error`/`Dispose()` 生命周期形态；值 struct 方法集与指针接收者方法拒绝。
  - 不支持签名表驱动：nil/non-struct/nil pointer/无导出方法/变参/多返回值/第二个非 error/多个 error/channel/interface/function/array/map 非 string key/指针的指针/struct 内 channel/embedded 字段/不支持 tag 选项/重复 json 字段（动态 `reflect.StructOf`，规避 `go vet` 对静态 fixture 的报错）。
  - specifier 冲突（service 重复、service↔module 双向）、空 specifier、nil factory、factory panic 转错误。
- `mygotsx_service_test.go`（根包集成，经 compiler.LoadTSX + moejs 真实桥接）：
  - `RegisterService` 注册的 `host:calc` 被 TSX `import { Add, Fail, Who } from "host:calc"` 直接调用；Go `error` 与非法参数（`Add("bad",1)`）在 JS 中均可 `try/catch` 捕获且消息含 service/method/原因；实例 Close 触发 `Close` 清理。
  - 不支持签名 service 在 `Load` 时报错（含 service/method/参数/interface 原因）。
- `bindinggen/bindinggen_test.go`：
  - `testdata/basic` golden 文件（`want.d.ts`，含 2 个 service、嵌套 struct、递归 Node、slice/map/pointer/time.Time/omitempty/json:"-"/未导出字段/JSDoc/`@throws`/生命周期排除）且两次生成一致。
  - 示例声明 `examples/typed-bindings/src/host-bindings.d.ts` 与生成结果同步检查。
  - `--bind` 映射无 marker 包（`testdata/manual`）、额外 binding、重复 specifier、非法 `--bind`、缺失类型、无服务报错。
  - 动态临时 Go 包表驱动错误：channel/interface/func/array/map key/pointer-pointer/匿名 struct/跨包 struct (net/url)/embedded/tag `string` 选项/重复 json 字段/变参/多非错误返回/缺 trailing error/chan 返回/无导出方法/非 struct marker/重复 marker/type-check 错误，均断言错误包含方法名与原因。
- `cmd/mygotsx-bindings/main_test.go`：CLI 写入嵌套目录、与 golden 一致、`--check` 成功不改写、漂移/缺失非 0、`--bind`、用法错误退出码、坏包错误。
- `examples/typed-bindings/typed_bindings_test.go`：真实 CLI 构建 TSX 产物 + `ui.NewTester` 无头验证：
  - 初始 `Add`/`Sum`/`Format`/`SessionID` 结果；`Describe`（struct+slice+options）成功；`Put`/`List`/`Counts` 展示与列表行；`Divide(10,0)` error 在 UI 显示且可捕获；`Add("bad" as any,1)` 参数校验异常显示；`Remove` bool 返回、`Clear` void 返回与空列表 fallback。
  - 两个实例并排挂载（Props 区分 name）：`Put` 状态互不污染；Reload A 后 A 状态重置、旧 Calculator Close 与 Store OnCleanup 各 +1、B 状态与清理计数不变；Reload 后的 A 可继续 `Put`；Close A/B 后清理计数分别达到 2（A：reload+close）/1（B），`Done` 完成、实例 `Err()` 为 nil。

## 3. 实现决策与一致性说明

- **方法命名固定为 Go 导出方法名原样**（PascalCase），运行时与生成器共用该规则；未加 lowerCamel 配置，避免两边漂移（TSX 可 `import { Add as add }` 别名）。
- **生命周期钩子不导出**：`Close()/Close() error/Dispose()/Dispose() error` 只由 Session 清理链路调用，防止 JS 提前关闭/重复清理；其他同名签名按普通方法绑定。
- **指针/值方法集**：生成器按 `*T` 方法集生成；运行时允许值 struct（仅值接收者方法），但若 `*T` 拥有额外导出方法则报错要求返回 `*T`，避免类型声明出现不可调用函数。
- **自定义递归编解码**：运行时不依赖默认 JSON 反射序列化细节，而是按同一 json tag/`omitempty` 规则显式解码/编码；因此 nil slice/map 输出规范化为 `[]`/`{}`（TS 类型不为可空）、struct 字段必填/可选与生成器一致、非法输入在调用 Go 方法前拒绝。
- **未发现既有 runtime/registry 缺陷**：本次未改动 `runtime/`、`reconciler/`、`adapter/`、`compiler/`、`packages/core` 实现；仅扩展 `registry` 模块表项 `kind` 与冲突信息，并复用既有 `HostModule` 虚拟模块/Resolver/会话清理。既有全部 Go/Node 测试通过。

## 4. 限制与后续

限制详见 [`docs/typed-bindings.md`](../typed-bindings.md) §6，摘要：

- 仅同步调用；不支持 Promise/async、`context.Context` 取消、长耗时 Go 方法抢占、事件订阅/回调（耗时/推送继续使用 `RegisterModule` 或 `Stream`）。
- 不支持 `encoding/json` 自定义 `MarshalJSON`/跨包 struct/embedded 展平/泛型；大整数返回值受 JS number 精度限制。
- 生成器一次处理单个 Go 包，不生成 TS wrapper；ambient `.d.ts` 直接 import。
- 命名暂不可配置（固定导出名原样）。

后续建议：`Promise` + `context` 取消（需定义 Reload/Close 竞态规则）、事件订阅/推送、命名策略配置与 wrapper 生成、跨包/embedded struct 支持、生成器配置式服务清单。
