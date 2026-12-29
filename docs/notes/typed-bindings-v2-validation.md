# Typed Go Service Bindings v2 验证记录（`context.Context` 异步 Promise）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 日期：2026-12-29
- 分支/工作区：`main`，`D:\mygo-tsx`
- 约束：本地验证，未运行/等待/触发 GitHub Actions CI，未触发 `workflow_dispatch`；未提交构建产物或临时文件；主工作区原有 `package.json` `packageManager` 改动保持未提交。

## 1. 目标与范围

在保持同步方法/现有 API/测试兼容的前提下：

1. `RegisterService` 绑定的导出方法若**第一个参数精确为 `context.Context`**，自动绑定为异步：TSX 调用立即返回 Promise，Go 方法在独立 goroutine 执行，不阻塞 JS 事件循环/UI；结果/错误（含 panic）在所属 Session 的 JS goroutine 安全 settle。
2. 生成器 `cmd/mygotsx-bindings` / `bindinggen` 对异步方法省略 ctx 参数，返回 `Promise<R>` / `Promise<void>`，并同步 JSDoc 与校验边界。
3. 示例、无头测试、严格类型门禁、文档与漂移检查更新；不引入新依赖、不升级 moejs。

不在本次范围：JS function 回调、事件订阅、静态生成派发表/二进制体积、eager 实例化优化、每调用级超时 API。

## 2. 实现方案

### 2.1 运行时（`runtime/script.go`）

- 新增 `runtime.AsyncHostFunc func(ctx context.Context, args []any) (any, error)` 与 `HostModule.AsyncHost map[string]AsyncHostFunc`；`HostFunc` / `RegisterModule` / `RegisterService` 同步语义不变。
- `Script.Start` 为 Session 创建 `callCtx, callCancel := context.WithCancel(context.Background())`；`release()`（`Close`、Start 失败清理）与 `setFailed`（致命超时/内存超限）取消该 context。
- 异步宿主函数在 JS 事件循环 goroutine（`NativeFunc`）上被调用：
  1. 调用 `loop.NewPromise()` 创建 pending Promise（moejs/eventloop 要求只能在 loop goroutine 调用），立即返回给 JS；
  2. 在 loop 上对 JS 实参执行 `Realm.ToGoStrict` 转换；失败则通过 Promise settle 函数 reject `protocol.BridgeError{Op:<Method>, Reason:"invalid argument <0-based>"}`；
  3. 启动独立 goroutine 执行 `AsyncHostFunc(callCtx, goArgs)`；goroutine 内 recover panic 并 reject；
  4. 完成后调用 `eventloop.Loop.NewPromise` 返回的 `settle`（文档保证可从任意 goroutine 调用，首次调用把任务投递回事件循环）；在 settle 回调（loop goroutine）中用 `rt.FromGo` 转换结果并 resolve，或把错误交给 eventloop 通过 `rt.ThrownValue` reject 为 JS `Error`（普通 Go error → `Error(message)`；结构化错误保留其文本）。
- 线程模型：Go 方法 goroutine **不直接接触 moejs Runtime**；结果转换、Promise resolve/reject 及 JS 微任务运行都在 Session 的 event-loop goroutine。`Loop.Terminate` 后 `settle` 为空操作（不向已销毁 Runtime 投递、不 panic）；`Pending` 的 pending promise 随 loop drop 释放。
- 虚拟模块不变：`registry.BuildHostModules` 仍生成 `export function Name(...args) { return host.Name(...args); }`；同步函数返回结果，异步函数返回 Promise。

### 2.2 绑定注册表（`registry/service.go`、`registry/registry.go`）

- `contextType = reflect.TypeOf((*context.Context)(nil)).Elem()`；`bindMethod` 首参 `mt.In(0) == contextType` 即异步（`context.Context` 或类型别名；按类型而非参数名）。
- 异步方法的注入 ctx 不参与 JS 参数校验：参数数量校验为 `len(params)`（不含 ctx）；Go 侧参数/返回值校验复用同一 `validateType` 与 `decodeArgs` / `encodeValue`；调用时把 `reflect.ValueOf(ctx)` 放在 `Call` 参数首位。
- 所有错误格式与同步一致：`service "<specifier>": method "<Name>": ...`；panic 为 `service "<specifier>": method "<Name>": panicked: <value>`；错误与参数编号（`parameter N` / `argument N`）按 **JS 可见参数** 1 起始计数，ctx 不计入。
- 非首参的 `context.Context` 明确报错 `context.Context is only supported as the first parameter of a method`；返回值/字段中的 `context.Context` 报不支持 interface 类型；`type MyCtx context.Context` 不视为 `context.Context`。
- `buildServiceExports` 返回 `(map[string]runtime.HostFunc, map[string]runtime.AsyncHostFunc, error)`；内部 `moduleEntry` 统一返回 `moduleExports{host, async}`；`RegisterModule` 公共 `ModuleFactory` 签名不变，其产物只填充 `host`；`BuildHostModules` 校验所有导出名合法、同步/异步重名冲突报错，并写入 `HostModule{Host, AsyncHost}`。

### 2.3 生成器（`bindinggen/bindinggen.go`）

- `isContextType`：`types.Unalias(t)` 后为 `*types.Named`，包路径 `context`、名 `Context`（首参别名同样识别；本地 `type MyCtx context.Context` 不是 `context.Context`）。
- 首参为 `context.Context`：跳过该参数，可见参数按 1 起始编号并保留参数名/重名回退规则；返回类型统一包一层 `Promise<...>`（无返回值与 error-only → `Promise<void>`，`(T, error)` → `Promise<T>`）。
- JSDoc：同步方法保持 `@throws {Error} When the Go method returns a non-nil error.`；异步方法为 `@throws {Error} When the Go method returns a non-nil error or panics (rejects the returned Promise).`；无 error 返回的异步方法不加 `@throws`。
- 校验：非首参/返回值/DTO 字段出现 `context.Context` 明确报错；变参、不支持类型、返回形态等原有错误保持不变；确定性输出不变。

### 2.4 示例与测试

- `examples/typed-bindings/bindings/bindings.go`：`Calculator` 增加 `FetchGreeting(ctx, name)`（30ms 延迟成功、`name="error"` 返回 Go error、取消返回 ctx error）与 `SlowGreeting(ctx, name, delayMs)`（Reload/Close 取消），`NewCalculatorWithHooks` 允许测试观察取消；异步方法不读写同步方法的 `calls` 字段，避免示例内数据竞争。
- `examples/typed-bindings/src/ui.tsx`：新增 greeting 信号、`Greet`/`Greet Error`/`Slow Greet` 按钮，使用 `Promise.then` 更新 UI/错误。
- `examples/typed-bindings/src/host-bindings.d.ts`：由生成器重新生成并提交。
- `examples/typed-bindings/typed_bindings_test.go`：新增 `TestTypedBindingsAsyncPromiseLifecycle`（成功 resolve、Go error reject、Reload 取消并重置、Close 取消且无错误残留、清理计数）。
- `mygotsx_service_test.go`：新增 `TestRegisterServiceAsyncContextPromises`（Promise 立即返回、与同步方法混用、Go error/panic reject 为 `Error`、`Promise<void>`、Go 参数校验 reject、JS getter 转换失败 reject、多个在途 Promise 独立 settle、Slow 挂起时 JS loop 仍可响应点击、Reload 与 Close 取消在途 ctx）。
- `registry/service_test.go`：异步/同步识别、参数/返回校验、panic/error 格式、别名 `context.Context`、参数名 `ctx` 但非 context 仍同步、取消传播、非首参/返回值 `context.Context` 拒绝。
- `runtime/runtime_test.go`：虚拟模块异步导出 Promise resolve/reject/panic/参数转换失败、并发 settle、Close 取消 context、Close 后迟到 settle 无 panic、20 轮 Close 后 goroutine 无泄漏。
- `bindinggen/bindinggen_test.go`：异步方法/别名/error-only/无返回值/非首参/返回值/DTO 字段/非 context 参数名等生成与报错用例。

## 3. 错误、取消与并发语义

| 项目 | 同步方法 | 异步方法（首参 `context.Context`） |
| --- | --- | --- |
| 调用返回 | 直接返回转换值 | 立即返回 Promise，不阻塞 JS loop |
| 执行位置 | Session JS event-loop goroutine，串行 | 独立 goroutine（每调用一个）；结果在 JS goroutine 转换/settle |
| Go `error` | 抛出 JS 异常（可 `try/catch`） | Promise reject 为 JS `Error`，message 带 `service`/`method` 上下文 |
| panic | 抛出 JS 异常，格式 `service "...": method "...": panicked: ...` | Promise reject，同一错误文本 |
| Go 参数/返回值校验错误 | 抛出 JS 异常 | Promise reject（同一错误文本、可见参数 1 起始编号） |
| JS 参数转换失败（getter/Proxy trap） | 抛出 `bridge error (<Method>): invalid argument <0-based>: ...` | Promise reject 为同样文本的 Error（0 起始索引） |
| 成功/无返回 | 返回值 / `undefined` | resolve 转换值 / `undefined`（`Promise<any>`） |
| 取消 | 不适用 | 注入 ctx 随 `Instance.Close`、`Instance.Reload`（旧 Session 关闭）、Reload 失败/暂存 Session 清理、Session 致命错误取消 |
| 超时 | `ExecTimeout` 约束 JS 同步任务，无法抢占已进入的 Go 方法 | 无每调用级自动超时（可在 Go 内 `context.WithTimeout`）；不阻塞 JS loop；`ExecTimeout` 仍不抢占 Go 方法 |

并发规则：同一 Session 可同时存在多个异步调用，各自 goroutine、各自 Promise；异步方法之间、异步与同步方法、异步方法与 `Close`/`Dispose`/`OnCleanup` 可能并发，共享可变状态由 service 自行同步。取消是协作式的：忽略 ctx 的 Go 方法会运行到返回，届时 settle 在 loop 终止后为空操作；不会操作已销毁 Runtime、不 panic、不长期持有 Runtime 引用。关闭/Reload 后旧 Session 的 Promise 随 Session 销毁丢弃。禁止在 service 方法内调用 `Instance.Close`/`Instance.Reload`（仍为 `BridgeError`）。

## 4. 支持与不支持边界

已支持：

- `func (s *T) M(ctx context.Context, ...) (R, error)` / `(R)` / `error` / 无返回值；ctx 可命名为任意合法参数名；`context.Context` 的类型别名；任意同步方法保持原签名/行为。
- `R` 为既有 JSON 形状支持的全部类型（基础/命名类型、slice、map、pointer、同包 struct、`time.Time`，嵌套深度上限 64）。
- 多 service/模块、`--bind`、多 DTO、`--check`、严格 `typecheck:typed-bindings`（`skipLibCheck:false`）。

明确不支持并报错/记录：

- `context.Context` 非首参、作为返回值、作为 DTO 字段；本地定义 `type MyCtx context.Context`（不等同于标准 `context.Context`）；变参方法；既有不支持类型（chan/func/interface/any、数组、非 string key map、`**T`、匿名/跨包 struct、泛型实例化、embedded、非 ASCII 方法名等）。
- 事件订阅/回调（`onX`）、Go 主动推送、每调用级超时/并发上限 API、强制终止忽略 ctx 的 goroutine、JS function 回调、静态生成派发表/二进制体积优化、lazy/eager 实例化策略（保留既有每 Session 实例化全部 service 的行为）。
- 异步方法共享状态数据竞争由宿主负责；运行时不对 service 实例自动串行化。

## 5. 测试与验证证据

### 5.1 针对性测试

| 命令 | 结果 |
| --- | --- |
| `CGO_ENABLED=0 go test ./runtime ./registry ./bindinggen ./cmd/mygotsx-bindings ./examples/typed-bindings . -count=1 -timeout 180s` | 全部通过（runtime/registry/bindinggen/cmd/examples/root） |
| `CGO_ENABLED=1 go test -race ./runtime ./registry ./bindinggen ./cmd/mygotsx-bindings ./examples/typed-bindings . -count=1 -timeout 300s` | 全部通过，无数据竞争 |
| `CGO_ENABLED=0 go test ./runtime -run TestAsync -count=1 -v` | 通过：`TestAsyncHostModulePromiseLifecycle`、`TestAsyncHostModuleCancelAndLateSettleAfterClose`、`TestAsyncHostModuleCloseReleasesGoroutines` |
| `CGO_ENABLED=0 go test ./registry -run 'TestServiceAsync|TestServiceContextValidation' -count=1 -v` | 通过：异步/同步识别、错误/panic/参数校验、别名 context、取消传播、context 位置校验 |
| `CGO_ENABLED=0 go test ./bindinggen -run TestGenerateAsync -count=1 -v` | 通过：async 签名生成（Promise<void>/Promise<T>、省略 ctx、JSDoc）与 5 类边界报错 |
| `CGO_ENABLED=0 go test ./cmd/mygotsx-bindings -count=1` | 通过（既有 CLI 写/`--check`/`--bind` 行为） |
| `CGO_ENABLED=0 go test . -run TestRegisterServiceAsyncContextPromises -count=1 -v` | 通过（JS Promise resolve/reject/panic/void/校验错误/参数转换失败/并发/loop 响应/Reload+Close 取消） |
| `CGO_ENABLED=0 go test ./examples/typed-bindings -count=1 -v` | 通过 3/3：`TestTypedBindingsHeadless`、`TestTypedBindingsAsyncPromiseLifecycle`、`TestTypedBindingsMultiInstanceReloadIsolation` |
| `CGO_ENABLED=0 go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check` | 通过（`host-bindings.d.ts is up to date`） |

### 5.2 类型检查、构建与漂移检查

| 命令 | 结果 |
| --- | --- |
| `npm run typecheck:examples` | 通过 |
| `npm run typecheck:typed-bindings`（`skipLibCheck: false`） | 通过（覆盖生成的 `Promise<string>` 异步声明与 `ui.tsx`） |
| `npm run build:typed-bindings` | 通过（`dist/ui.js` 42541 bytes，未提交） |
| `npm run build:examples` | 通过：9 个示例全部构建成功（typed-bindings 42541 bytes，protocol 1） |
| `npm run check:drift` | 通过 5/5（core-virtual / typed-bindings / versions 0.4.0 + protocol 1 / gallery-catalog / markdown-links 54 files 0 broken） |
| `npm run test:drift` | 通过 5/5 |

### 5.3 统一本地验证（未运行 CI）

| 命令 | 结果 |
| --- | --- |
| `npm run verify`（fast） | 通过 9/9（14.35s）：typecheck、typed-bindings-typecheck、core-tests、mygoui-tests、drift-tests、bindings-check、go-vet、gofmt、go-core-tests |
| `npm run verify:full` | 通过 13/13（75.96s）：drift、typecheck、typed-bindings-typecheck、core/mygoui-tests、drift-tests、bindings-check、build-examples、go-vet、gofmt、go-test-all（12.14s）、gallery-headless（6.47s）、go-race（49.73s） |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 通过（verify:full 第 11 步，12.14s） |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | 通过（verify:full 第 13 步，49.73s） |
| `go vet ./...` / `gofmt -l .` | 通过 / 无输出 |

说明：`verify:full` 首次运行时既有 root Phase 4 测试 `TestCLIDevGenericBuildNotificationsAndManifestSchema` 偶发超时（等待 `--on-build` marker 15s，而 manifest 已是 generation 1/ok=true），与本次改动无关；该测试独立 `-count=5` 复跑 5/5 通过，随后完整 `verify:full` 复跑 13/13 通过。

## 6. 性能、内存与泄漏观察

- 每次异步调用成本：一个 goroutine + moejs/eventloop pending Promise（loop `holds` 计数）内存上限统计包含未 settle 的 `NewPromise` pending promise（moejs `Loop` 将未 settle 的 `NewPromise` 列为内存预算 root）；settle 后移除。
- 取消/关闭：`Script.Close()` 取消 Session context 并 `Terminate` 事件循环；未 settle 的旁路 Promise 在 `Terminate` 中 drop，settle 为空操作。`TestAsyncHostModuleCloseReleasesGoroutines` 连续 20 次 Start/异步调用/Close，验证所有 ctx 调用取消且 goroutine 数回到基线（允许既有容差 +2）。
- 无临时文件/构建产物提交；`dist/ui.js` 不纳入版本库。

## 7. 遗留与后续

- 原独立验证报告中的其它限制（JS 回调/事件订阅、静态派发表/二进制体积、eager 实例化、`runtime/script.go` 参数转换错误上下文等）仍保留为后续 Backlog；本次未做大范围 core 改动。
- 异步仅识别首参 `context.Context`；每调用级超时、并发上限、指标与事件订阅可在后续版本扩展。
- 取消是协作式；忽略 ctx 的 Go 方法不会被强制终止，需宿主方法配合监听 `ctx.Done()` 或传入下游。
