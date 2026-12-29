# Typed Go Service Bindings（Wails 风格）

mygo-tsx 提供 Wails 风格的 **typed Go service bindings**：宿主用 `Engine.RegisterService` 注册普通 Go struct，TSX 直接 `import { Add, Divide, FetchGreeting } from "host:calculator"` 调用；`cmd/mygotsx-bindings` 生成 ambient `.d.ts`，运行时与生成器共用命名、JSON tag、类型映射与异步规则。

> 位于现有 `RegisterModule` / 虚拟模块 / moejs 桥接之上，复用 Session 绑定、随机全局名、Resolver 与清理；不新增依赖，不改变既有模块/控件/`stream` 语义，同步方法行为不变。扩展点见 [extensions.md](./extensions.md)。

## 1. 快速开始

`examples/typed-bindings` 是完整可运行示例。绑定包与 DTO 需同包声明（不支持跨包/匿名 struct、embedded、channel、func 等）；推荐在类型 Go doc 写 `// mygotsx:service <specifier>`：

```go
package bindings

import (
    "context"
    "errors"
    "time"
)

// Calculator performs arithmetic.
//
// mygotsx:service host:calculator
type Calculator struct{ /* 未导出字段不会暴露 */ }

func (c *Calculator) Add(a, b float64) float64 { return a + b }

// Divide returns a/b or an error when b is zero.
func (c *Calculator) Divide(a, b float64) (float64, error) {
    if b == 0 {
        return 0, errors.New("division by zero")
    }
    return a / b, nil
}

// FetchGreeting 首参为 context.Context，JS 侧接收 Promise 且签名省略 ctx。
func (c *Calculator) FetchGreeting(ctx context.Context, name string) (string, error) {
    select {
    case <-time.After(30 * time.Millisecond):
        return "Hello, " + name + "!", nil
    case <-ctx.Done():
        return "", ctx.Err()
    }
}

// Close 是生命周期钩子：不导出给 JS，在 Reload/Close 时自动调用。
func (c *Calculator) Close() error { return nil }
```

也可不用源码标记，改用 `--bind host:calculator=Calculator` 显式映射。宿主侧注册：

```go
engine := mygotsx.NewEngine(mygotsx.EngineOptions{})
err := engine.RegisterService("host:calculator", func(sess mygotsx.HostSession) any {
    // 每个 Session 调用一次；Reload 创建新实例，旧实例自动清理。
    sess.OnCleanup(func() { /* 可选：清理额外资源 */ })
    return &bindings.Calculator{} // 推荐返回 *T：绑定值+指针接收者方法集
})
```

生成与验证（仓库为 Go-only 工具链，无需 `npm install` / `node_modules`）：

```sh
# 从 Go 源码生成 TS 声明
go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts

# 按需预编译 TSX（示例入口默认启动时编译嵌入式源码）
go run ./cmd/mygotsx build examples/typed-bindings/src/ui.tsx --outfile examples/typed-bindings/dist/ui.js

# 类型检查；严格校验生成的 .d.ts（skipLibCheck=false）
go tool tsgo -p tsconfig.json
go tool tsgo -p tsconfig.typed-bindings.json

# 无头测试（Go CLI 构建 TSX + ui.NewTester）
CGO_ENABLED=0 go test ./examples/typed-bindings -count=1 -v
```

TSX 侧在入口顶部引用声明（或确保 tsconfig `include` 覆盖该 `.d.ts`）：

```tsx
/// <reference path="./host-bindings.d.ts" />
import { signal, Column, Text, Button } from "@mygo-tsx/core";
import { Add, Divide, FetchGreeting } from "host:calculator";

export default function App() {
  const msg = signal("ready");
  return (
    <Column style={{ p: 16, gap: 8, bg: "background" }}>
      <Button
        style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }}
        onClick={() => {
          msg.set("sum=" + Add(2, 3));
          try {
            msg.set("divide=" + Divide(10, 2));
          } catch (e) {
            msg.set("error: " + String((e as any)?.message ?? e));
          }
          FetchGreeting("Ada").then(
            (text) => msg.set(text),
            (e) => msg.set("async error: " + String((e as any)?.message ?? e)),
          );
        }}
      >
        Run
      </Button>
      <Text style={{ fg: "fg" }}>{() => msg.get()}</Text>
    </Column>
  );
}
```

生成的声明节选（Go doc 与 `@throws` 合并在一个 JSDoc 块；异步方法省略 `ctx` 并返回 `Promise<T>`）：

```ts
declare module "host:calculator" {
  export function Add(a: number, b: number): number;
  /** @throws {Error} When the Go method returns a non-nil error. */
  export function Divide(a: number, b: number): number;
  export function FetchGreeting(name: string): Promise<string>;
}
```

## 2. 运行时 API 与生命周期

### 2.1 `Engine.RegisterService`

```go
func (e *Engine) RegisterService(specifier string, factory ServiceFactory) error
// ServiceFactory = func(sess HostSession) any
```

- **factory 每个 Session 调用一次**：每个 `Instance` 及每次 `Instance.Reload` 都调用；Session 创建会实例化 Engine 中**所有**已注册 service（含 UI 未 import 的），清理时关闭。factory 返回 `nil`、非 struct、nil 指针，或值 struct 缺少指针接收者导出方法时报明确错误。
- **命名与冲突**：JS 导出名 = **Go 导出方法名原样**（PascalCase）；未导出方法与所有字段忽略。无 lowerCamel 配置，需要时 `import { Add as add } from "host:calculator"` 重命名。与 `RegisterModule` 共用 specifier 空间，重复或跨类型冲突立即报错；不同 Engine 隔离。
- **自动绑定校验**：factory 返回实例后立即反射扫描；不支持签名会让 `Load`/`Reload` 失败，错误含 `service "host:xxx"`、`method "Name"` 与原因，不静默跳过。首参为 `context.Context` 的方法自动绑定异步（`AsyncHostFunc`），其余同步（`HostFunc`）。
- **虚拟模块导出**：导出为直接函数，参数/返回值按 §3 转换；同步直接返回/抛异常，异步立即返回 Promise。TSX 用裸说明符 `import { Method } from "host:xxx"`（CLI/`compiler/` 保留为 external 由运行时解析；`@mygo-tsx/core` 等是编译器内嵌虚拟模块，不是 npm 包）。

### 2.2 生命周期与清理

- **创建与清理**：`Instance.Load`/`Instance.Reload` 生成新 Session 时调用一次 factory。service 实现 `Close() error`/`Close()`/`Dispose() error`/`Dispose()` 时，Session 关闭或 Reload 自动调用（优先 `Close`，其次 `Dispose`；清理中的 panic 被 recover、返回的 `error` 忽略）；factory 也可用 `sess.OnCleanup(fn)` 注册额外清理，按后进先出执行。绑定校验失败时先尝试清理已创建实例；factory 自身 panic 转为明确错误，不会让 Go 进程 panic。
- **生命周期钩子不导出**：精确为 `Close()`、`Close() error`、`Dispose()`、`Dispose() error` 的方法不导出给 JS，避免提前/重复清理；需要可调用关闭操作请另命名（如 `Shutdown`）。其他签名同名方法（如 `Close(reason string)`）按普通方法绑定。
- **Reload 顺序**：Reload 先预构建新 Session（所有 factory 已重新调用），再停止并清理旧 Session（旧 eventloop 终止、取消异步 ctx，随后旧 `Close`/`Dispose`/`OnCleanup` 执行），最后挂载新 UI；不要假设旧资源已释放后新 factory 才执行，独占资源交接请在宿主 factory 显式协调。新绑定校验/模块编译失败时旧 Session 保持运行、新 service 被清理，旧状态不泄漏。`Instance.Close` 幂等，`Close` 后 `Reload` 返回 `ErrClosed`，`Done()` 在 UI 清理排空后关闭。完整契约见 [hot-reload.md](./hot-reload.md)。

### 2.3 执行模型：同步、异步 Promise 与并发

- **同步方法**：非 `context.Context` 首参的方法在所属 Session 的 JS event-loop goroutine 上同步串行；Go `error`/参数错误/panic 抛 JS 异常（可 `try/catch`）。
- **异步识别**：方法**第一个参数类型精确为 `context.Context`**（含类型别名；按类型而非参数名）时自动异步；该参数由运行时注入，**不占 JS 参数**，TS 签名省略。`context.Context` 出现在非首参、返回值或 DTO 字段中报错；`type MyCtx context.Context` 不等同于 `context.Context`，报错。
- **Promise 语义**：JS 调用立即得到 Promise（`await`/`.then`/`.catch`），不阻塞事件循环与 UI 线程。Go 方法在**独立 goroutine** 执行；结果编码与 Promise settle 在 event-loop goroutine（moejs `eventloop.Loop.NewPromise` 线程安全 settle），不在异步 goroutine 直接操作 Runtime。成功 resolve 转换后的值；Go 非 nil `error`、panic、参数/JS 转换校验失败均 **reject Promise** 为 JS `Error`（`instanceof Error`），不同步 throw。
- **并发**：同一 Session 可有多个异步调用在途，各自 goroutine、各自 Promise 独立 settle；异步方法、同步方法与 `Close`/`Dispose` 清理之间都可能并发。同步方法仍只在 event-loop goroutine 串行；异步方法读写共享可变状态需自行加锁或避免共享。**不要**在 service 方法内调用 `Instance.Close`/`Instance.Reload`（返回 `BridgeError` 或死锁风险）。
- **取消**：Session 内部 context 即首参 `context.Context`；`Instance.Close()`、`Instance.Reload`（旧 Session）、暂存 Session 回滚/清理、Session 进入致命错误态时取消。方法应监听 `ctx.Done()` 或向下游传 ctx；取消是**协作式**的，不强制终止忽略 ctx 的方法。关闭/Reload 后迟到结果安全丢弃（event-loop 已终止，settle 为空操作，不 panic、不泄漏 Runtime 引用）；被取消 Session 的 Promise 随 Session 销毁丢弃。
- **超时与不支持**：无每调用级自动超时 API（Go 内用 `context.WithTimeout`）；`ExecTimeout` 只约束 JS 同步任务（加载/回调等），不会抢占已进入的 Go 方法，CPU 密集工作需 Go 侧自行控制。不支持事件订阅/回调（`onX`）与 Go 主动推送（用 `Engine.NewStream()` 或 `RegisterModule`/`RegisterWidget`）；`ctx` 不向 JS 暴露。

### 2.4 安全边界与错误

- **未注册与导出边界**：Resolver 仅解析 Engine 注册表中的说明符，未注册 `host:*` 在链接期返回 `CompileError`。只绑定 struct 导出方法；字段、未导出方法永不暴露；JS 只得到经校验/序列化的 JSON 形状值，无法访问 Go 对象、指针或函数值。
- **权限由 service 承担**：同一 Engine 所有已注册 specifier 在链接期可见，权限边界最终由 service 的参数/身份校验（如 `sess.ID()` 或宿主策略）负责，不要依赖“未被 import 就不可调用”。运行时只为实际 import 的模块临时安装随机全局名；虚拟模块顶层捕获并删除该全局，运行时随后重置为 `undefined`（属性可能残留 `undefined`，已无能力对象），未 import 的模块不安装全局。
- **JS → Go 校验与错误**：参数数量必须精确匹配（不含注入 ctx），类型/范围/字段约束按 §3 校验，违规明确报错。错误文本含 `service "<specifier>": method "<Name>": ...`；panic 为 `...: panicked: <value>`；JS 参数转换失败（对象 getter/Proxy trap 抛错）为 `bridge error (<Method>): invalid argument <0-based>: ...`（0 起始、无 `service` 前缀），同步抛出、异步 reject。`HostFunc`/反射调用 panic 均被 recover，不让 Go 进程 panic。返回值转换为 JSON 兼容值后经 moejs `FromGo` 写入 JS（异步在 event-loop goroutine 转换并 resolve），不把指针/函数/channel 带过桥；形态见 §3.2。

## 3. 类型映射与校验规则

运行时反射（`registry/service.go`）与生成器（`bindinggen`）遵循同一张表：

| Go 类型 | TS 类型 | 参数校验 / 返回值行为 |
| --- | --- | --- |
| `context.Context`（仅方法首参） | 省略 | 注入 Session context；自动异步（`Promise`）；非首参/返回值/DTO 字段报错 |
| `string` | `string` | 只接受 JS string；`null` 拒绝 |
| `bool` | `boolean` | 只接受 JS boolean；`null` 拒绝 |
| `int` / `int8` / `int16` / `int32` / `int64` | `number` | 接受整数 number；拒绝小数、NaN/Inf、超位宽；须在 JS 安全整数范围 ±(2^53-1)（`9007199254740991`）；返回同样受 number 精度限制 |
| `uint` / `uint8` / `uint16` / `uint32` / `uint64` / `uintptr` | `number` | 同上且非负；按目标位宽检查 |
| `float32` / `float64` | `number` | 接受有限 number；拒绝 NaN/Inf；`float32` 溢出报错 |
| `[]T`（T 递归） | `T[]` | 接受 JS 数组；`null`/`undefined` 为 nil slice；越界元素错误带索引；返回 nil slice 规范化为 `[]` |
| `map[string]T`（T 递归） | `Record<string, T>`（模块内有名为 `Record` 的 DTO 时用 `{ [key: string]: T }`） | 仅 string key（含命名 string 类型）；接受 JS 普通对象；`null` 为 nil map；返回 nil map 规范化为 `{}` |
| `*T`（单层指针，含命名指针类型） | `T \| null` | `null`/`undefined` 为 nil 指针；非 nil 递归校验 `T`；返回 nil 序列化为 `null`；`**T` / `*P` 报错 |
| `time.Time` | `string` | 参数接受 RFC3339/RFC3339Nano 字符串与 JS `Date`（moejs 导出为 `time.Time`）；返回 RFC3339Nano 字符串（保留时区偏移） |
| Go struct（具名、同包） | `interface`（模块内） | 按 `json` tag 映射：`json:"name"` → 属性 `name`；无 tag 用字段名；`json:"-"`/未导出字段跳过；嵌套 struct/pointer/slice/map 递归生成去重（递归 struct 为自引用 interface） |
| 匿名 struct、其他包具名类型、泛型实例化类型 | — | 明确报错（跨包仅 `time.Time`；泛型如 `Box[int]` 不支持；用本地非泛型 DTO） |

### 3.1 struct 字段、json tag 与 `omitempty`

- `json:"name,omitempty"`：TS 为可选 `name?: T`；输入可省略（Go 侧零值）；返回时 Go 零值（`false`/`0`/`""`/空 slice/空 map/nil 指针）省略（同 `encoding/json`）。无 `omitempty`：TS 必填，输入必须存在该 key（仅 pointer/slice/map 可为 `null`），缺失报 `missing required field "..."`；返回必输出该 key，nil slice/map 输出 `[]`/`{}`。
- 未知输入字段报 `unknown field "..."`；`json` tag 仅支持 `omitempty`，`string` 等选项报错；重复 JSON 字段名报错；embedded 匿名嵌入（含未导出）不支持（改具名字段）。
- 命名类型（`type UserID string`、`type MaybeName *string` 等）按底层类型映射；具名 struct 按结构生成 interface。`type MyTime time.Time` 不按 `time.Time` 处理（通常为空 interface），请直接用 `time.Time`；`type MyCtx context.Context` 也不作为异步 ctx。
- JSON 属性名非法 TS 标识符或保留字时生成器加引号（如 `"a-b"`、`"default"`），运行时按原始键收发。参数名保留 Go 参数名（跳过 ctx 后按可见顺序）；`_`、非法/保留字或重名退化为 `arg1`、`arg2`…（仍冲突追加 `_1` 等）。

### 3.2 返回值形态

| Go 方法返回 | 同步 TS | 异步（首参 `context.Context`）TS | JS 行为 |
| --- | --- | --- | --- |
| 无返回值 | `void` | `Promise<void>` | 返回/resolve `undefined` |
| `error` | `void`（`@throws`） | `Promise<void>`（`@throws` 注明 reject） | 同步 nil 返回 `undefined`、非 nil 抛出；异步 nil resolve `undefined`、非 nil reject |
| `T` | `T` | `Promise<T>` | 返回/resolve 编码后的 T |
| `(T, error)` | `T`（`@throws`） | `Promise<T>`（`@throws` 注明 reject） | 同步 nil 返回 T、非 nil 抛出；异步 nil resolve T、非 nil reject |

其他返回形态（多个非 error 返回值、第二返回值非 `error`、多个 `error`、`(error, error)` 等）在绑定和生成阶段均拒绝，错误含 service/method/原因。错误中的参数编号为 **JS 可见参数**的 1 起始序号（注入 ctx 不计入，如 `FetchGreeting(ctx, name)` 的 `name` 为 `parameter 1`/`argument 1`）。

### 3.3 不支持类型（明确报错，不生成 `any`）

`context.Context` 非首参/返回值/struct 字段；`chan`、`func`、`interface`/`any`（仅允许末尾 `error`）、`complex64/128`、`unsafe.Pointer`；固定数组 `[N]T`（用 `[]T`）；非 string key 的 `map[K]T`；`**T`（含 `*P`）；匿名 struct、其他包具名类型（`time.Duration`、`url.URL` 等，仅 `time.Time` 例外）、泛型类型参数与实例化 DTO（如 `Box[int]`）；变参方法、非 ASCII 方法名；struct 的 embedded 匿名嵌入、不支持的 json tag 选项、重复 JSON 字段名。

错误示例（运行时与生成器前缀不同、原因相同）：

```text
registry: service "host:bad": method "WithChan": parameter 1: channel type chan int is not supported
bindings: service "host:bad": method "WithChan": parameter 1: channel type chan int is not supported
```

### 3.4 方法集合与指针/值接收者

- factory 推荐返回 `*T`：绑定 `*T` 方法集（值+指针接收者），与生成器一致。返回 `T`（值）时仅绑定值接收者方法；若 `*T` 额外拥有指针接收者导出方法（含指针接收者 `Close`），绑定阶段直接报错提示返回 `*T`，避免声明与实际不一致。
- 未导出方法不绑定也不生成；`Close`/`Dispose` 生命周期钩子不导出也不生成（见 §2.2）。异步识别只看类型：首参 `context.Context`（含别名）→异步；`ctx string` 仍同步；`type MyCtx context.Context` 按不支持 interface 报错。

## 4. 类型生成命令 `cmd/mygotsx-bindings`

```sh
go run ./cmd/mygotsx-bindings \
  --pkg ./bindings \
  --out src/host-bindings.d.ts
```

仓库示例完整命令见 §1。参数：

| 参数 | 说明 |
| --- | --- |
| `--pkg <go-package>` | 必填；传给 `go list` 的单个包（`./bindings`、`./examples/.../bindings`；`./...` 等多包 pattern 报错） |
| `--out <file.d.ts>` | 必填；输出路径（自动创建父目录） |
| `--check` | 不写入；比较生成结果与现有 `--out`，一致退出 0，不一致或缺失/不可读退出非 0（dev/CI 门禁） |
| `--bind host:name=Type` | 可选、可重复；手动映射 specifier → 同包 struct 类型（可写 `*Type`）；与源码标记合并，重复报错 |

### 4.1 服务发现

- 推荐在 service struct 的 Go doc 写指令 `// mygotsx:service <specifier>`（类型声明 doc 注释中，`TypeSpec.Doc` / `GenDecl.Doc` 均可），与 Go doc 一起工作；也可完全不用标记，用 `--bind host:calculator=Calculator` 显式映射（可重复）。
- 没有任何 service（标记或 `--bind`）时报错，不生成空文件。

### 4.2 生成内容

- 每个 service 输出一个 `declare module "host:<name>" { ... }`；模块按 specifier、方法按方法名、interface 按类型名排序，输出确定（重复生成字节一致，`--check` 可靠）。方法名为 Go 导出名原样；首参 `context.Context` 的方法省略 ctx 参数并返回 `Promise<R>`（无返回值或 error-only 为 `Promise<void>`）。
- 相关 struct interface 按需递归收集并在模块内去重（递归 struct 生成自引用 interface），每个模块只含自己引用的 struct；JSON tag/`omitempty`/pointer/保留字加引号/`Record` 遮蔽处理与 §3 一致，`swagger` 等非 `json` tag 忽略，`json:"-"` 与未导出字段不生成。
- Go doc 转 JSDoc；带 `error` 返回的方法附 `@throws {Error} When the Go method returns a non-nil error.`，异步方法附 `@throws {Error} When the Go method returns a non-nil error or panics (rejects the returned Promise).`。不支持的类型/签名直接非 0 报错并指出 service、方法、字段路径/类型，**不降级为 `any`**。实现只用 Go 标准库（`go list -json`、`go/parser`、`go/types`、`go/importer.ForCompiler("gc", ...)`、`go/ast`），**未新增 Go 模块依赖**（`go.mod` 不变）。

### 4.3 接入 TSX、类型检查与门禁

- 在 entry TSX 顶部加 `/// <reference path="./host-bindings.d.ts" />`（或确保 tsconfig `include` 覆盖该 `.d.ts`，本仓库 `tsconfig.json` 已包含 `examples/**/*.d.ts`）。声明为 ambient module，`import { Method }` 与 `import type { Operation }` 均可获得类型；`import type` 构建时被剥离。
- 本仓库 `tsconfig.json` 默认 `skipLibCheck: true`（普通类型检查不检查 `.d.ts` 内部错误）；严格门禁为 `go tool tsgo -p tsconfig.typed-bindings.json`（`skipLibCheck: false`）。`go run ./cmd/verify fast` / `full` 已包含该严格类型检查与 `--check` 步骤，详见 [verification.md](./verification.md)。
- 生成的 `.d.ts` 应提交并在修改 Go 源码后重新生成；门禁命令 `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check` 只比较不写入，`go run ./cmd/check-drift` 会执行同一检查。

## 5. 示例 `examples/typed-bindings`

- `bindings/bindings.go`（package `bindings`）：`Calculator`（`host:calculator`）含同步 `Add`/`Sum`/`Divide`/`Format`/`Describe`（嵌套 struct + slice + options pointer + error）、异步 `FetchGreeting`（延迟 30ms 成功 / `name="error"` 返回 Go error / 取消返回 ctx error）与 `SlowGreeting`（Reload/Close 可取消）、`Close() error`；`Store`（`host:store`）覆盖 struct/slice/map/bool/void 返回与 `SessionID`/`Tags`，经 `sess.OnCleanup` 清理。
- `main.go` 按 Session 注册两个 service（Calculator 记录清理与取消事件），加载 `dist/ui.js` 并打开窗口；`src/host-bindings.d.ts` 生成并提交（`bindinggen` 测试与 `check-drift` 校验同步）。
- `src/ui.tsx` 直接 import 两个模块与 `import type { Operation, Result, Item }`，展示同步/异步成功与错误（`try/catch`、`Promise.then`）、加载态、非法参数校验与清理后重置；`typed_bindings_test.go` 用 CLI 构建 TSX + `ui.NewTester` 无头验证调用、两实例隔离、Reload/Close 清理与 `Close`/`OnCleanup` 计数、`FetchGreeting` resolve/reject、`SlowGreeting` 取消在途 context。

## 6. 限制与后续

其余限制（有意不做；类型/异步/命名/事件边界见上文）：

- `time.Time` 仅按 RFC3339Nano 字符串/Date 互通，不做自定义时区/格式转换。
- 大整数：整数参数超出 ±2^53-1 拒绝；返回的大整数仍按 JS number 呈现（可能损失精度）。参数/返回值经 struct/slice/map/pointer 的嵌套深度上限 64 层（递归数据同样受限），超出返回明确错误（异步 reject）。
- 生成器一次处理单个 Go 包，不生成 TS wrapper 模块（直接 `import` 函数，声明为 ambient `.d.ts`）；无批量 RPC、无每调用级超时 API（Go 内用 `context.WithTimeout`）。
- 每个 Session 实例化全部已注册 service（即使未被 import），Reload 时新 factory 先于旧 Session 清理执行；资源成本高或独占资源的 service 需在宿主侧协调或延迟分配。异步方法、同步方法与清理可能并发，共享状态需自行同步。

后续（按优先级）：

1. 异步调用级超时/取消选项、并发上限与指标。
2. 事件订阅/服务端推送语义（或引导使用 `stream` 数据面）。
3. 命名策略配置（如 `lowerCamel`）与 TS wrapper 生成。
4. 跨包/别名类型、embedded struct 展平、指针/`null` 细粒度选项。
5. 生成器配置式服务清单与编辑器友好输出。
