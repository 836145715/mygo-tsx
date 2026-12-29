# Typed Go Service Bindings 独立验证记录

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 日期：2026-12-29
- 分支：`836145715/binding-verify`（独立 worktree：`C:\Users\admin\orca\workspaces\mygo-tsx\binding-verify`，基线 `69c3f6d` main；已合并入 `main` 并在 v0.4.0 基线上复验，见 [`merge-dx-binding-verify.md`](./merge-dx-binding-verify.md)）
- 修复提交：`a0ff351` `fix(bindings): align generator and runtime edge-case handling`（本报告随后以 docs 提交落库）
- 参考：[`docs/typed-bindings.md`](../typed-bindings.md)、[`docs/extensions.md`](../extensions.md)、[`typed-bindings-validation.md`](./typed-bindings-validation.md)、[`merge-typed-bindings.md`](./merge-typed-bindings.md)
- 约束：仅在当前 worktree 工作；未修改主工作区；未运行/等待/触发 GitHub Actions CI 或 `workflow_dispatch`。

## 1. 验证环境

| 组件 | 版本 |
| --- | --- |
| OS | Windows（amd64） |
| Go | `go1.27.3 windows/amd64` |
| Node / npm | Node `v23.11.1` / npm `10.9.2` |
| TypeScript | `7.1.2` |
| esbuild | `0.28.2` |
| 仓库依赖 | `npm ci`（7 packages，无漏洞） |

验证方式是独立构造场景与对抗输入，而不是只复跑既有测试；新增回归均保留在仓库中。

## 2. 发现的问题与处理

### 已修复

| # | 严重度 | 问题 | 位置（修复后行号） | 修复/回归 |
| --- | --- | --- | --- | --- |
| 1 | 中 | **运行时与生成器的 DTO 边界不一致**：运行时曾接受匿名 struct、跨包具名类型（`url.URL`、`time.Duration` 等）、泛型实例化 DTO（`Box[int]`）；且未导出匿名嵌入字段在 anonymous 检查前被跳过，外层字段被静默丢弃，而生成器会拒绝/报错。 | `registry/service.go:289-302`、`:354-360`；`bindinggen/bindinggen.go:498-506` | 运行时按服务所在包校验具名类型、拒绝匿名 struct/泛型实例化，并把 embedded 检查提前到未导出跳过之前，和生成器统一；新增 `TestServiceUnsupportedSignatures` 用例与 `unexported-embedded-field`/`generic-dto` 生成器用例。提交 `a0ff351`。 |
| 2 | 中 | **命名指针类型不一致**：生成器拒绝 `type MaybeText *string`，但运行时可绑定；反过来生成器的 `**T` 检查只识别未命名指针，`*MaybeText` / `type PP *MaybeText` 会被生成声明而运行时拒绝。 | `bindinggen/bindinggen.go:393-404`、`:436`；`registry/service.go:440` | 生成器按底层 `*T` 映射单层命名指针、用 `isPointerType` 检查 `*P`/命名指针链；运行时解码转换为精确命名指针类型。新增 `TestServiceNamedPointerTypes`、生成器 adversarial shapes 与 `named-pointer-to-pointer`/`defined-pointer-to-pointer` 用例。提交 `a0ff351`。 |
| 3 | 中 | **`Record` DTO 遮蔽 TS 全局类型**：模块内 struct 名为 `Record` 且签名使用 `map[string]T` 时生成 `Record<string, T>`，被同模块 `interface Record` 遮蔽，严格 `tsc` 报 `TS2315: Type 'Record' is not generic`；仓库原 `tsconfig.json` 的 `skipLibCheck: true` 会掩盖此类 `.d.ts` 内部错误。 | `bindinggen/bindinggen.go:342`、`:482`；`tsconfig.typed-bindings.json`；`package.json` | 模块内存在 `Record` 类型时 map 改用等价 `{ [key: string]: T }`；新增 `npm run typecheck:typed-bindings`（`skipLibCheck: false`，仅覆盖 typed-bindings 示例、生成声明与 core 类型）并在文档/README 记录。提交 `a0ff351`。 |
| 4 | 中 | **生成参数名冲突**：重复 `_` 会生成重复参数名 `_`（严格 TS `TS2300`）；保留字回退名 `argN` 还会与真实的 Go 参数名（如 `arg1`/`arg2`）冲突。 | `bindinggen/bindinggen.go:656`、`:732` | 空白 `_`、保留字、非法名与重名统一回退为 `arg1`、`arg2`…，冲突时追加 `_1` 后缀保证唯一。新增 adversarial shapes 生成用例并严格 `tsc` 验证。提交 `a0ff351`。 |
| 5 | 中 | **非 ASCII 方法名只在运行时报错**：如 `Café` 生成器会输出看似合法的 TS，运行时 `jsIdent` 却以通用 module 错误拒绝，且生成器与运行时错误口径不一致。 | `bindinggen/bindinggen.go:643`；`registry/registry.go:287` | 生成器先校验 ASCII JS 导出标识符并指出 service/method；运行时 service 错误也明确为 `service "...": export "..." is not a valid JS identifier`。新增生成器 `non-ascii-method` 与运行时回归用例。提交 `a0ff351`。 |
| 6 | 低 | **多包 pattern 静默取第一个包**：`--pkg ./...` 时生成器只解码 `go list -json` 的首个包，忽略其余包。 | `bindinggen/bindinggen.go:151` | `loadGoListTarget` 检测到第二个 package 对象即报 `matched multiple packages`；新增临时多包模块用例。提交 `a0ff351`。 |
| 7 | 中 | **生命周期文档与实现不一致**：①文档称 Reload 先清理旧 Session 再调用新 factory，实际先预构建新 host modules（新 factory 已调用）再清理旧 Session；②文档称 `Close` 后再次调用返回错误，实际 `Instance.Close` 幂等返回 `nil`；③文档未写清理中的 `Close`/`Dispose` error 被忽略、panic 被 recover；也未写明所有已注册 service 每 Session 都会实例化（含未 import）。 | `docs/typed-bindings.md:116-134`、`docs/extensions.md:98-100`；`mygotsx_service_test.go` | 按实际行为修正文档，并新增 `TestServiceReloadEagerFactoryBeforeOldCleanup` 锁定顺序：Load `create` → Reload `create, close`（新 factory 先于旧清理）→ Close 再 `close`。未改动 core `Reload` 顺序（Phase 4 冲突风险，见 §4）。提交 `a0ff351`。 |
| 8 | 低 | **specifier 未转义破坏生成 JS 字符串**：含单引号/换行的 specifier（宿主配置）拼入虚拟模块 `new Error('...')` 会提前闭合或注入换行；已改为 `strconv.Quote` 生成 JS 字符串字面量。 | `registry/registry.go:297` | 新增 `TestServiceSpecifierEscapedInVirtualModule`（`host:quo'te\n// injected` 不破坏字面量）。提交 `a0ff351`。 |
| 9 | 低 | **panic 错误格式不一致**：`method "Panic" panicked: ...` 缺少 method 后的冒号，与其他错误 `method "Name": reason` 不一致。 | `registry/service.go:249` | 改为 `method %q: panicked: %v`，更新 root 集成断言。提交 `a0ff351`。 |
| 10 | 低 | **文档声称所有错误含 service/method**：JS 参数在进入 Go 前转换失败（对象 getter 抛错）实际抛出 `bridge error (EchoProfile): invalid argument 0: Error: getter-boom`，不含 service 前缀且索引 0 起始。 | 文档 `docs/typed-bindings.md:146`；行为来源 `runtime/script.go:152`（core，未改） | 文档如实区分 Go 校验错误与 JS 转换阶段 BridgeError；root 集成测试覆盖 getter 抛错可捕获、进程不崩。未改 core（见 §4）。提交 `a0ff351`。 |

### 记录但未修复的限制/行为

| # | 严重度 | 说明 | 位置/状态 |
| --- | --- | --- | --- |
| 11 | 低 | 导入模块的随机 host 全局会被虚拟模块顶层 `delete`，但 `runtime/script.go` 的防御性 `SetGlobal(name, Undefined())` 又留下值为 `undefined` 的同名属性（无能力对象、不可调用）；未 import 的模块不安装全局。 | `runtime/script.go:261-263`；已在文档 §2.4 说明；root 测试断言 `leaked=none`（无 live 能力）且 `unusedInstalled=no`（未注册/未 import 的 service 未安装）。 |
| 12 | 低 | 本地命名时间包装 `type MyTime time.Time` 在生成器和运行时都按空 struct interface 处理（丢弃字段），不会自动按 `time.Time` 映射。 | 两端口径一致但反直觉；已在文档 §3.1 明确限制，建议直接用 `time.Time`。 |
| 13 | 低 | 运行时嵌套值上限 `maxServiceDepth=64`，超过时参数解码/返回编码返回明确错误；生成器本身不对超大静态嵌套深度做拒绝（仍会生成声明，运行时深层数据才报错）。 | `registry/service.go:28`；已补文档 §6，并新增 `TestServiceNestingDepthLimit` 覆盖深输入拒绝后浅输入仍正常。 |
| 14 | 中 | JS 转换阶段错误缺少 specifier/service 上下文的根因在 `runtime/script.go` `wrapHostFuncs`（`BridgeError{Op: key, Reason: "invalid argument %d"}`），同样影响 `RegisterModule`；完整修复需要改 core 运行时错误语义与测试，本次未动。 | `runtime/script.go:152`（另见 `:408`、`:481`）；建议后续统一为包含 specifier/method 与 1-based 参数索引。 |
| 15 | 信息 | `RegisterService` 会为每个 Session 实例化全部已注册 service（即使 UI 未 import），且 Reload 时新 factory 先于旧 Session 清理。 | 已写入文档 §2.1/§2.2/§6；如需独占资源交接，宿主工厂需自行协调；若要懒实例化需改 core 生命周期。 |

## 3. 验证矩阵与结果

### 3.1 生成器

| 场景 | 结果 |
| --- | --- |
| 从零运行 `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out <temp>/host-bindings.d.ts` 与提交的 `examples/typed-bindings/src/host-bindings.d.ts` SHA256 比对 | 通过（字节一致） |
| `--check` 对提交文件 | 通过（`is up to date`） |
| `--check` 在追加 `// tampered` 后 | 按预期退出 `1`，输出指出 out of date，不改写文件 |
| 多 service / 多文件包（DTO 分文件）/ 嵌套 struct / 递归 struct / slice / map / 指针 / `omitempty` / json tag `default`、`a-b` / 未导出与 `json:"-"` / 文档注释 / `Close` 排除 | 通过（`testdata/basic` + `TestGenerateAdversarialShapes` + `TestGenerateMultiFilePackage`） |
| 命名指针 `type MaybeText *string`、`Record` 同名 DTO + map、重复 `_` 与保留字参数命名 | 通过；临时包生成 `.d.ts` 后用 `tsc --strict --skipLibCheck false` 校验退出 0 |
| 不支持类型/签名（chan/func/interface/array/非 string map/`**T`/命名指针链/匿名或跨包 struct/泛型实例化/embedded 含未导出/非法 tag/重复 json 字段/变参/多返回/缺 trailing error/无导出方法/非 struct marker/重复 marker/type error/非 ASCII 方法） | 全部明确报错；CLI 对坏包退出 `1` 且不生成输出文件 |
| `--pkg ./...` 多包 pattern | 按预期报 `matched multiple packages`（修复前静默取首包） |
| 重复生成确定性与 `--check` 可靠性 | 通过（多次生成字节一致） |

### 3.2 运行时绑定

| 场景 | 结果 |
| --- | --- |
| 正常类型往返（基础/命名类型/slice/map/指针/`time.Time`/递归 struct/nil slice→`[]`/nil map→`{}`/nil 指针→`null`/`omitempty`） | 通过（既有单元 + 新增命名指针/嵌套深度/并发用例） |
| JS 实际桥接边界（root `TestRegisterServiceEdgeInputsAndPanicRecovery`）：`NaN`、`Infinity`、`9007199254740991` 通过、`9007199254740992` 拒绝、`1.5` 拒绝、`null` 拒绝、20,000 字符 string、JS `Date` 与 RFC3339 字符串、method panic 转可捕获异常且后续调用正常 | 通过 |
| Go error → JS 异常、非法参数 `try/catch`、void/`error`-only 返回 `undefined` | 通过（原有 + 新测试） |
| 多实例隔离 / Reload 状态重置 / Close 清理次数 / `OnCleanup` 与 `Close`/`Dispose` | 通过（既有示例集成测试 + 新增 Reload 顺序测试） |
| 生命周期与冲突（同 specifier 重复、service↔module、factory panic、值结构指针方法集、清理校验失败） | 通过（既有 `registry`/root 测试复跑） |
| 未 import 模块能力与全局残留：导入 `host:edge`，另注册未 import 的 `host:unused`；结果无 live `__mygo_host_*` 能力、未 import 未安装全局 | 通过（修复后测试） |
| 原型/安全：原型链上的必填字段不可见（`missing required field "id"`）；自有可枚举 `__proto__` 被拒绝（`unknown field "__proto__"`）；对象 getter 抛错可捕获且不崩进程 | 通过 |
| 并发：直接并发调用 HostFunc（32 goroutines × 100 次、共享对象由宿主 mutex 保护）在 `go test -race` 下无竞态；错误 arity 仍报明确错误 | 通过 |

### 3.3 编译/类型/示例/全量测试

| 命令 | 结果 |
| --- | --- |
| `npm ci` | 通过（added 7 packages） |
| `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check` | 通过 |
| `npm run typecheck:examples` | 通过 |
| `npm run typecheck:typed-bindings`（`skipLibCheck:false`） | 通过 |
| `npm run build:typed-bindings` | 通过（`dist/ui.js` 39790 bytes） |
| `npm run build:examples` | 通过（合并前基线：counter/workbench/custom-widget/smoke-window/launcher/visuals/mygoui-tsx-gallery/typed-bindings 8 个示例全部构建成功；gallery 401578 bytes、typed-bindings 39790 bytes）。合并 v0.4.0 后复验为 9 个示例（新增 `examples/dev-state`）全部构建成功：dev-state 36726 bytes、gallery 402487 bytes、typed-bindings 40699 bytes，见 [`merge-dx-binding-verify.md`](./merge-dx-binding-verify.md) §3 |
| `CGO_ENABLED=0 go test ./bindinggen ./cmd/mygotsx-bindings ./registry ./examples/typed-bindings . -count=1` | 全部通过 |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 240s` | 全部包通过（含根包、registry、runtime、compiler、全部 examples） |
| `CGO_ENABLED=1 go test -race ./bindinggen ./cmd/mygotsx-bindings ./registry ./examples/typed-bindings . -count=1` | 全部通过，无 race |
| `npm run test:core` / `npm run test:mygoui` | 均通过 |
| `go vet ./bindinggen ./cmd/mygotsx-bindings ./registry ./examples/typed-bindings .` / `gofmt -l .` | 通过 / 无输出 |
| 真实窗口（opt-in） | 未运行（无桌面/未要求；无头 `ui.NewTester` 已覆盖真实 CLI 构建产物） |

## 4. 未修复限制与说明

- 未改动 `runtime/` core：Reload 先预构建新 host modules 的顺序、JS 参数转换 BridgeError 缺少 service 上下文的修复都涉及 Phase 4 可能改动的 core 文件，本次按任务要求避免大范围重构 core，改为修正文档 + 增加行为锁定/边界测试并在此记录，建议后续单独立项：
  1. `runtime/script.go` `wrapHostFuncs` 的 `invalid argument` BridgeError 增加 specifier/方法上下文并统一 1-based 索引；
  2. 导入模块的 host 全局在 Load 后真正删除属性（而非 `SetGlobal(..., Undefined())` 重新创建）；
  3. 如需要 lazy service 实例化或旧清理先于新 factory，再调整 core Session/Reload 生命周期。
- 生成的 `.d.ts` 在严格 TS 下已通过；`tsconfig.json` 仍保留 `skipLibCheck: true` 以兼容既有仓库检查，新增专门 `typecheck:typed-bindings` 门禁避免遮蔽。
- 既有功能限制（同步调用、无 Promise/context/事件订阅、不支持 embedded/跨包 struct/泛型实例化等）见 [`docs/typed-bindings.md`](../typed-bindings.md) §6，本次一并补齐了命名指针、非 ASCII 方法名、嵌套深度、共享/预构建生命周期等遗漏说明。

## 5. 易用性建议

1. **JS 转换错误上下文**：把 getter/Proxy 等参数转换错误的 `bridge error (<Method>): invalid argument 0` 统一成含 `service`/`method` 与 1-based 参数索引的消息，与 Go 侧校验错误一致，降低排查成本。
2. **懒实例化或按需资源初始化**：目前每个 Session 会实例化 Engine 中全部 service（即使页面未 import），占用重资源或需要独占锁的 service 会受 Reload 预构建顺序影响；可考虑按实际 import 的 specifier 延迟 factory，或在文档中更醒目地提示 factory 先于旧清理执行的交接模式。
3. **共享实例清理提示**：若 factory 对不同 Session 返回同一指针，当前每个 Session 都会调用其 `Close`/`Dispose`（共 N 次）；已在文档 §2.3 补充“共享实例须保证清理幂等并自行协调”的提示，后续可考虑在运行时检测同一指针跨 Session 复用并给警告。
4. **生成器可观测性/门禁**：保留新增的 `typecheck:typed-bindings` 作为改动生成声明后的固定本地检查；生成器遇到未使用 service 或非 ASCII 方法时错误已较清晰，可继续在错误中附带修复建议（例如“改用本地非泛型 DTO”）。
5. **`type MyTime time.Time`**：可在生成器/运行时直接报错提示“命名时间包装不支持，请用 time.Time”，避免生成空 interface。
