# Typed Go Service Bindings（Wails 风格）

mygo-tsx 提供类似 Wails 的 **typed Go service bindings**：宿主在 Go 侧写普通 struct 方法（普通参数/返回值/`error`），通过 `Engine.RegisterService` 注册到 Engine 后，TSX 直接：

```ts
import { Add, Divide, Format } from "host:calculator";
```

进行类型化调用；同一条 TSX 产物由 `cmd/mygotsx-bindings` 从 Go 源码自动生成 `.d.ts`，运行时与生成器共用同一套方法命名、JSON tag 与类型映射规则。

> 本功能位于现有 `RegisterModule` / 虚拟模块 / moejs 桥接之上，复用同一套 Session 绑定、随机全局名安装、Resolver 与清理机制；不新增依赖、不改变既有 `RegisterModule` / `RegisterWidget` / `stream` 语义。

## 1. 快速开始

`examples/typed-bindings` 是完整可运行示例：

```sh
# 安装依赖（仅第一次）
npm ci

# 从 Go 源码生成 TS 声明（输出到示例 src/host-bindings.d.ts）
go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts
# 或 npm run generate:typed-bindings

# 构建 TSX 产物
npm run build:typed-bindings
# 或包含在 npm run build:examples 中

# 类型检查（tsconfig 已包含 examples/**/*.d.ts 与 tsx）
npm run typecheck:examples
# 严格校验生成的 .d.ts（skipLibCheck=false；typecheck:examples 默认跳过 .d.ts 内部检查）
npm run typecheck:typed-bindings

# 无头测试（真实 CLI 构建 TSX + ui.NewTester）
CGO_ENABLED=0 go test ./examples/typed-bindings -count=1 -v
```

Go 宿主侧最小用法：

```go
type Calculator struct{ /* 未导出字段不会暴露 */ }

// Add 返回 a+b。
func (c *Calculator) Add(a, b float64) float64 { return a + b }

// Divide 返回 a/b，除零时返回 error。
func (c *Calculator) Divide(a, b float64) (float64, error) {
    if b == 0 {
        return 0, errors.New("division by zero")
    }
    return a / b, nil
}

// Close 是生命周期钩子：不导出给 JS，Session Reload/Close 时自动调用。
func (c *Calculator) Close() error { /* 释放资源 */ return nil }

engine := mygotsx.NewEngine(mygotsx.EngineOptions{})
err := engine.RegisterService("host:calculator", func(sess mygotsx.HostSession) any {
    // 每个 Session 调用一次；Reload 创建新实例，旧实例自动清理。
    sess.OnCleanup(func() { /* 可选：与 OnCleanup 一起清理其他资源 */ })
    return &Calculator{}
})
```

TSX 侧：

```tsx
/// <reference path="./host-bindings.d.ts" />
import { signal, Column, Text, Button } from "@mygo-tsx/core";
import { Add, Divide } from "host:calculator";

export default function App() {
  const msg = signal("ready");
  return (
    <Column>
      <Text>{() => msg.get()}</Text>
      <Button
        onClick={() => {
          msg.set("sum=" + Add(2, 3));
          try {
            Divide(10, 0);
          } catch (e) {
            msg.set("error: " + String((e as any)?.message ?? e));
          }
        }}
      >
        Run
      </Button>
    </Column>
  );
}
```

生成的声明（节选，Go doc 与 `@throws` 合并在同一个 JSDoc 块中）：

```ts
declare module "host:calculator" {
  /**
   * Divide returns a/b or a division-by-zero error.
   *
   * @throws {Error} When the Go method returns a non-nil error.
   */
  export function Divide(a: number, b: number): number;
  /** Add returns a+b. */
  export function Add(a: number, b: number): number;
}
```

## 2. 运行时 API 与生命周期

### 2.1 `Engine.RegisterService`

```go
func (e *Engine) RegisterService(specifier string, factory ServiceFactory) error
// ServiceFactory = func(sess HostSession) any
```

- **factory 每个 Session 调用一次**：每个 `Instance`（以及每次 `Instance.Reload`）都会调用 factory；多实例互不污染。每次 Session 创建会实例化 Engine 中**所有**已注册 service（包括 UI 未 import 的），并在 Session 清理时关闭。factory 返回 `nil`、非 struct 值、nil 指针，或值 struct 缺少指针接收者导出方法时会得到明确错误（见 §2.4）。
- **命名规则**：JS 导出名 = **Go 导出方法名原样**（PascalCase，例如 `Add`、`Divide`），生成器与运行时完全一致。未导出方法（`hidden`）与所有字段均忽略。当前不提供 lowerCamel 配置，避免生成器与运行时命名漂移；如需不同 JS 名字请在 TSX 侧 `import { Add as add } from "host:calculator"` 重命名。
- **同 specifier 冲突**：`RegisterService` 与 `RegisterModule` 共用 specifier 空间。重复注册 service、或同一 specifier 已注册为 module/service 会立即返回错误（错误信息说明冲突类型）；注册 module 遇到已注册 service 同样报错。不同 Engine 的注册表互相隔离。
- **自动绑定校验**：factory 返回实例后立即反射扫描方法；任何不支持签名都会让 `Load` / `Reload` 失败并返回包含 `service "host:xxx"`、`method "Name"` 与原因的错误，不会静默跳过方法。
- **JS 虚拟模块导出**：模块导出为直接函数，参数/返回值按 §3 转换；TSX 通过裸说明符 `import { Method } from "host:xxx"` 调用（`@mygo-tsx/cli` 将裸说明符保留为 external，由运行时解析）。

### 2.2 生命周期与清理

- **实例创建**：`Instance.Load` 和 `Instance.Reload` 生成新 Session 时调用一次 factory。
- **清理**：
  - 若 service 实现 `Close() error` / `Close()` / `Dispose() error` / `Dispose()`，运行时在 Session 关闭或 Reload 时自动调用（优先 `Close`，其次 `Dispose`；清理回调中的 panic 有 recover 保护，`Close`/`Dispose` 返回的 `error` 在清理路径被忽略）。
  - factory 也可调用 `sess.OnCleanup(fn)` 注册额外清理；清理按 Session `OnCleanup` 栈的后进先出顺序执行。
  - **生命周期钩子不导出给 JS**：精确为 `Close()`、`Close() error`、`Dispose()`、`Dispose() error` 的方法不会被绑定为模块导出，避免 JS 提前关闭或重复清理；需要可调用的关闭操作请另命名（例如 `Shutdown`）。其他签名同名方法（例如 `Close(reason string)`）按普通方法绑定。
- **Reload 与清理顺序**：Reload 先为新 Session 预构建 host modules（此时所有 service factory 已重新调用、新实例已创建），再停止并清理旧 Session（旧 service 的 `Close`/`Dispose`/`OnCleanup` 运行），最后挂载新 UI。因此不要假设“旧资源已释放”后新 factory 才执行；如需独占资源交接，请在宿主 factory 中显式协调。若新 service 绑定校验或模块编译失败，旧 Session 保持运行，已创建的新 service 会被清理。旧实例状态不泄漏到新实例。`Instance.Close` 幂等（重复调用返回 `nil`），`Close` 后调用 `Reload` 返回 `ErrClosed`，`Done()` 在 UI 清理排空后关闭。
- **首次清理失败处理**：若 factory 返回的 service 绑定校验失败且实现了清理接口，会在返回错误前尝试清理已创建实例；factory 自身 panic 会转换为明确错误（不会导致 Go 进程 panic）。

### 2.3 同步执行与线程模型

- Service 方法**同步**在所属 Session 的 JS event-loop goroutine 上执行；同一 Session 内调用串行，天然避免同实例并发调用（但多个 Session 若 factory 返回共享对象则共享状态需宿主自行加锁，推荐每 Session 新建实例）。若 factory 对不同 Session 返回同一实例，每个 Session 清理时都会调用其 `Close`/`Dispose`（共 N 次），共享实例需保证清理幂等并自行协调。
- **不支持**：异步/Promise 返回、`context.Context` 参数/取消、长耗时后台任务、取消正在执行的 Go 方法、事件订阅/回调（`onX`）。本次仅同步调用。
- 由于方法是同步的，`ExecTimeout` 的 JS 中断无法抢占已进入的 Go 方法；请保持方法快速返回，耗时任务在 Go 侧自行异步化并配合 `Engine.NewStream()` 数据面或 `RegisterModule`/`RegisterWidget`（见示例 `custom-widget`、`launcher`）。不要在 service 方法内调用 `Instance.Close` / `Instance.Reload`（JS 回调线程会得到 `BridgeError` 或死锁风险）。
- 未来可扩展方向见文末 §6。

### 2.4 安全边界与错误

- **未注册的 `host:*` 不可 import**：与 `RegisterModule` 相同，Resolver 仅在 Engine 注册表中解析说明符；未注册模块在链接期返回 `CompileError`。
- **导出边界**：只绑定 struct 的导出方法；字段永不暴露为 JS 数据；未导出方法/字段忽略。JS 无法访问 Go 对象、指针或函数值本身，只得到经校验/序列化的 JSON 形状值。
- **权限仍由 service 承担**：和宿主模块一致，同一 Engine 所有已注册 specifier 在链接期可见，模块权限边界最终由 service 方法自身的参数/身份校验（例如 `sess.ID()` 或宿主捕获的权限策略）负责；不要依赖“未被 import 就绝对不可调用”。运行时只为实际 import 的模块临时安装随机全局名；虚拟模块顶层捕获并删除该全局，运行时随后将其重置为 `undefined`（该属性名可能仍以 `undefined` 值残留，但已无能力对象），未 import 的模块不会安装全局。
- **JS → Go 校验**：参数数量必须精确匹配（缺失/多余参数报错）；类型不匹配、`null`/`undefined` 用于非 nullable 目标、非整数传给整数参数、超出目标整数范围、超出 JS 安全整数范围、NaN/Inf、数组/对象/未知字段/缺失必填字段等均返回明确错误。Go 侧 service/参数校验、`error` 返回与方法 panic 在 JS 侧都是可 `try/catch` 的异常（`Error.message` 含 `service "..."`、`method "..."` 与原因）；若 JS 侧参数转换阶段就失败（如对象 getter / Proxy trap 抛错），会以桥接异常 `bridge error (<Method>): invalid argument <0-based>: ...` 抛出（可捕获，但不含 `service` 前缀、索引为 0 起始）。`HostFunc`/反射调用 panic 也被 recover 并转换为异常，不会导致 Go 进程 panic。
- **Go `error` 返回**：非 nil `error` 在 JS 侧作为异常抛出（同样带 service/method 上下文），`(T, error)` 出错时不返回 T；`error`-only 方法成功返回 `undefined`（TS `void`）。无返回值方法返回 `undefined`。
- **返回转换**：由运行时安全转换为 JSON 兼容值后经 moejs `FromGo` 写入 JS，不会把 Go 指针/函数/channel 带过桥。

## 3. 类型映射与校验规则

运行时反射（`registry/service.go`）与生成器（`bindinggen`）遵循同一张表：

| Go 类型 | TS 类型 | 运行时参数校验 / 返回值行为 |
| --- | --- | --- |
| `string` | `string` | 只接受 JS string；`null` 拒绝 |
| `bool` | `boolean` | 只接受 JS boolean；`null` 拒绝 |
| `int` / `int8` / `int16` / `int32` / `int64` | `number` | 接受整数 number 或整数值整数；拒绝小数、NaN/Inf、超出目标位宽范围；所有整数参数要求落在 JS 安全整数范围 ±(2^53-1)（`9007199254740991`）；返回值为 Go 整数，JS 侧大整数同样受 number 精度限制 |
| `uint` / `uint8` / `uint16` / `uint32` / `uint64` / `uintptr` | `number` | 同上，且必须非负；范围按目标位宽检查 |
| `float32` / `float64` | `number` | 接受任意有限 number；拒绝 NaN/Inf；`float32` 溢出报错 |
| `[]T`（T 可递归） | `T[]` | 接受 JS 数组；`null`/`undefined` 接受为 nil slice；越界元素校验错误带索引；返回值 nil slice 规范化为 `[]` |
| `map[string]T`（T 可递归） | `Record<string, T>`（模块内存在名为 `Record` 的 DTO 时用等价的 `{ [key: string]: T }`） | 只支持 string key（含底层 string 的命名类型）；接受 JS 普通对象；`null` 接受为 nil map；返回值 nil map 规范化为 `{}` |
| `*T`（单层指针，含底层为 `*T` 的命名类型） | `T \| null` | `null`/`undefined` 接受为 nil 指针；非 nil 递归校验 `T`；返回 nil 指针序列化为 `null`。指针的指针（`**T` 或 `*P` 其中 `P` 为命名指针类型）不支持，明确报错 |
| `time.Time` | `string` | 参数接受 RFC3339 / RFC3339Nano 字符串，也接受 JS `Date`（moejs 导出为 `time.Time`）；返回值格式化为 RFC3339Nano 字符串（保留时区偏移） |
| Go struct（具名、同包） | `interface`（导出在本模块内） | 字段按 `json` tag 映射：`json:"name"` → 属性 `name`；无 tag 用 Go 字段名；`json:"-"` 跳过；未导出字段跳过；嵌套 struct/pointer/slice/map 递归生成并去重（递归 struct 生成自引用 interface） |
| 匿名 struct、其他包具名类型、泛型实例化类型 | — | 明确报错（跨包仅支持 `time.Time`；泛型实例化如 `Box[int]` 不支持；请在绑定包声明本地非泛型 DTO struct） |

### 3.1 struct 字段、json tag 与 `omitempty`

- `json:"name,omitempty"`：
  - TS 属性为可选 `name?: T`；输入可省略该字段（Go 侧保留零值）。
  - 返回值中 Go 零值（`false`/`0`/`""`/空 slice/空 map/nil 指针）会被省略（与 `encoding/json` 的 `omitempty` 语义一致）。
- 无 `omitempty` 的字段：
  - TS 为必填属性；输入必须存在该 key（可为 `null` 仅当类型是 pointer/slice/map），缺失报 `missing required field "..."`。
  - 返回值必输出该 key；nil slice/map 输出 `[]`/`{}`（见上表）。
- 未知输入字段报 `unknown field "..."`；`json` tag 只支持 `omitempty` 选项，`string` 等其他选项明确报错；同一 struct 中重复的 JSON 字段名报错；embedded（匿名）字段不支持（包括未导出的匿名嵌入）并明确报错（请改为具名字段）。
- 命名类型（`type UserID string`、`type Scores map[string]int`、`type MaybeName *string` 等）按底层类型映射为 `string` / `Record<...>` / 数组 / 可空指针等；具名 struct 按结构生成 interface。注意本地定义的 `type MyTime time.Time` 不会自动按 `time.Time` 处理，而是按 struct 字段（通常为空 interface）映射；需要时间类型请直接使用 `time.Time`。
- JSON tag 属性名不是合法 TS 标识符或是 TS 保留字时，生成器在 `.d.ts` 中加引号（例如 `"a-b"`、`"default"`）；运行时按原始字符串键收发。
- 参数名：生成器保留 Go 参数名；空白 `_`、非法/保留字或重名时退化为 `arg1`、`arg2`…（若仍冲突则追加 `_1` 等后缀保证唯一）；不影响运行时。

### 3.2 返回值形态

| Go 方法返回 | TS 声明 | JS 行为 |
| --- | --- | --- |
| 无返回值 | `void` | 返回 `undefined` |
| `error` | `void`（JSDoc `@throws`） | nil error 返回 `undefined`；非 nil 抛出异常 |
| `T` | `T` | 返回编码后的 T |
| `(T, error)` | `T`（JSDoc `@throws`） | nil error 返回 T；非 nil 抛出异常 |

其他返回形态（多个非 error 返回值、第二个返回值不是 `error`、多个 `error`、`(error, error)` 等）在绑定和生成阶段都被拒绝，错误包含 service/method/原因。

### 3.3 不支持类型（明确报错，不生成 `any` 糊弄）

- `chan`、`func`、`interface` / `any`（仅允许末尾 `error` 返回）、`complex64/128`、`unsafe.Pointer`
- 固定长度数组 `[N]T`（请用 `[]T`）
- `map[K]T` 且 K 不是 string
- 指针的指针 `**T`（包括 `*P` 其中 `P` 为命名指针类型）
- 匿名 struct、其他包具名类型（包括 `time.Duration`、`url.URL` 等；仅 `time.Time` 例外）、泛型类型参数与泛型实例化 DTO（如 `Box[int]`）
- 变参方法（`func (s *S) M(args ...T)`）、方法名含非 ASCII 字符（无法作为 JS 导出标识符）
- 结构体字段中的 embedded 匿名嵌入（含未导出匿名嵌入）、不支持的 json tag 选项、重复 json 字段名

错误示例：

```text
registry: service "host:bad": method "WithChan": parameter 1: channel type chan int is not supported
bindings: service "host:bad": method "WithChan": parameter 1: channel type chan int is not supported
```

### 3.4 方法集合与指针/值接收者

- factory 推荐返回 `*T`：绑定 `*T` 的方法集（包含值接收者和指针接收者方法），与生成器一致。
- factory 返回 `T`（值）时仅绑定值接收者方法；若 `*T` 额外拥有指针接收者导出方法（包括指针接收者 `Close`），绑定阶段直接报错提示返回 `*T`，避免生成声明与实际调用不一致。
- 未导出方法（以小写开头）不绑定也不生成；`Close`/`Dispose` 生命周期钩子不导出也不生成（见 §2.2）。

## 4. 类型生成命令 `cmd/mygotsx-bindings`

```sh
go run ./cmd/mygotsx-bindings \
  --pkg ./examples/typed-bindings/bindings \
  --out examples/typed-bindings/src/host-bindings.d.ts
```

参数：

| 参数 | 说明 |
| --- | --- |
| `--pkg <go-package>` | 必填；传给 `go list` 的单个包（相对路径如 `./bindings` 或 `./examples/.../bindings`；匹配多个包的 pattern 如 `./...` 报错） |
| `--out <file.d.ts>` | 必填；输出路径（自动创建父目录） |
| `--check` | 不写入；比较生成结果与现有 `--out` 文件，完全一致退出 0，不一致或文件缺失/不可读退出非 0（便于 dev/CI 门禁） |
| `--bind host:name=Type` | 可选、可重复；手动映射 specifier → 同包 struct 类型（可写 `*Type`）；与源码标记合并，重复 specifier 报错 |

### 4.1 服务发现

推荐在 service struct 的 Go doc 注释中写指令（与 Go doc 一起工作）：

```go
// Calculator performs arithmetic.
//
// mygotsx:service host:calculator
type Calculator struct{}
```

- 指令格式：注释行 `// mygotsx:service <specifier>`（位于类型声明的 doc 注释中，`TypeSpec.Doc` / `GenDecl.Doc` 均可）。
- 也可完全不用标记，用 `--bind host:calculator=Calculator` 显式映射（可重复）。
- 没有任何 service（标记或 `--bind`）时报错，不会生成空文件。

### 4.2 生成内容

- 每个 service 输出一个 `declare module "host:<name>" { ... }`；模块按 specifier 排序，方法按方法名排序，interface 按类型名排序，输出确定性（重复生成字节一致，`--check` 可靠）。
- 方法声明：`export function Method(param: Type, ...): ReturnType;`，名称 = Go 导出方法名原样。
- 相关 struct interface 按需递归收集并在**模块内去重**（同一 module 内多个方法共用的 struct 只生成一次；递归 struct 生成自引用 interface）。每个模块只包含它用到/递归引用的 struct。
- JSON tag → 属性名与运行时一致；`omitempty` → 可选 `?`；pointer → `T | null`（含命名指针类型）；`swagger` 等非 `json` tag 忽略；`json:"-"` 与未导出字段不生成；非标识符/保留字属性名加引号；模块内存在名为 `Record` 的 struct 时 map 类型用等价的 `{ [key: string]: T }` 避免遮蔽全局 `Record`。
- Go doc comment 转为 JSDoc；带 `error` 返回的方法额外附 `@throws {Error} When the Go method returns a non-nil error.`。
- 类型映射见 §3；遇到不支持的 Go 类型/签名直接返回非 0 错误并指出 service、方法、字段路径/类型，**不会降级为 `any`**。
- 实现只使用 Go 标准库：`go list -json`（目标包与 `-deps -export` 导出数据）、`go/parser`、`go/types`、`go/importer.ForCompiler("gc", ...)`、`go/ast`；**未新增任何 Go 模块依赖**（`go.mod` 不变）。

### 4.3 接入 TSX / 类型检查

- 在 entry TSX 顶部加 `/// <reference path="./host-bindings.d.ts" />`（或确保 tsconfig `include` 覆盖该 `.d.ts`，本仓库 `tsconfig.json` 已包含 `examples/**/*.d.ts`）。
- 注意本仓库 `tsconfig.json` 默认 `skipLibCheck: true`（`typecheck:examples` 不会检查 `.d.ts` 内部错误）；可用 `npm run typecheck:typed-bindings`（`tsconfig.typed-bindings.json`，设置 `skipLibCheck: false`）严格校验生成的声明与示例 TSX。
- 生成文件为 ambient module declaration，`import { Method } from "host:calculator"` 与 `import type { Operation, Result } from "host:calculator"` 均可获得类型；`@mygo-tsx/cli`/`compiler/` 将 `host:*` 裸说明符保留为 external，由运行时解析，`import type` 在构建时被剥离。
- `--check` 示例：

```sh
go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check
```

## 5. 示例 `examples/typed-bindings`

- `bindings/bindings.go`（package `bindings`）：
  - `Calculator`（`// mygotsx:service host:calculator`）：`Add`、`Sum`（slice）、`Divide`（error）、`Format`（string/number/bool）、`Describe`（嵌套 struct + slice + options pointer + error）、`Close() error` 生命周期清理。
  - `Store`（`// mygotsx:service host:store`）：`Put` / `Get`（struct + error）、`List`（slice 返回）、`Counts`（map 返回）、`Remove`（bool 返回）、`Clear`（void）、`SessionID`、`Tags`；通过 factory 中的 `sess.OnCleanup` 记录清理。
- `main.go`：`registerServices` 用 `Engine.RegisterService` 按 Session 注册两个 service，`NewEngine` 加载 `dist/ui.js` 并打开窗口（真实窗口与 `counter` 一样需要图形环境）。
- `src/host-bindings.d.ts`：由 `cmd/mygotsx-bindings` 生成并提交；`bindinggen` 测试会检查它与源码保持同步。
- `src/ui.tsx`：直接 `import { Add, Describe, Divide, Format, Sum } from "host:calculator"`、`import { ... } from "host:store"` 与 `import type { Operation, Result, Item }`；展示成功调用、struct/slice/map/bool、错误传播（`try/catch`）、非法参数校验与清理后的状态重置。
- `typed_bindings_test.go`：真实 CLI 构建 TSX + `ui.NewTester` 无头验证：初始成功调用、`Put`/`Describe`/`Remove`/`Clear`、`Divide` error 传播、非法参数异常、两个实例状态隔离、Reload 重置旧 service 并调用 `Close`/`OnCleanup`、Close 清理与计数、实例无错误残留。
- 脚本：`npm run build:typed-bindings`（已纳入 `npm run build:examples`）、`npm run generate:typed-bindings`。

## 6. 限制与后续

当前限制（本次有意不做）：

- 仅同步方法调用；不支持返回 Promise/异步结果、`context.Context` 注入/取消、长耗时任务抢占或批量 RPC。
- 不支持事件订阅/回调（`on*`）、Go 侧主动推送（如需高频/推送请使用 `Engine.NewStream()` + 自定义 Widget / `RegisterModule`）。
- 命名固定为 Go 导出方法名原样，暂无 lowerCamel 配置开关；方法名必须是 ASCII JS 标识符（非 ASCII 导出方法生成器/运行时都明确报错）。
- struct 仅支持同包本地 DTO（`time.Time` 例外）；不支持 embedded 字段、跨包具名类型、匿名 struct、泛型实例化、`encoding/json` 的 `string` tag 选项等。
- 大整数：JS number 精度上限为 ±2^53-1；整数参数超出安全范围明确拒绝，返回值中的大整数仍按 JS number 呈现（可能损失精度）。
- 参数/返回值经 struct/slice/map/pointer 的嵌套深度上限为 64 层（递归数据也受此限制），超出时调用返回明确错误；建议拆分过深的 DTO。
- `time.Time` 仅按 RFC3339Nano 字符串/Date 互通，不做自定义时区/格式转换。
- 生成器一次处理单个 Go 包；不生成 TS wrapper 模块（TSX 直接 `import` 函数即可；类型声明为 ambient `.d.ts`）。
- 每个 Session 会实例化全部已注册 service（即使 UI 未 import），且 Reload 时新 service factory 先于旧 Session 清理执行；资源成本高或独占资源的 service 请在宿主侧协调或延迟分配资源。

后续可考虑（按优先级）：

1. 异步调用与 `context.Context` 传递/取消（Promise 返回，对应 Go goroutine + 回调完成，需定义超时与实例关闭竞态规则）。
2. 事件订阅/服务端推送语义（或明确引导继续使用 `stream` 数据面）。
3. 方法命名策略配置（运行时与生成器共享配置，例如 `lowerCamel`）与生成 TS wrapper。
4. 跨包/别名类型、embedded struct 展平（与 encoding/json 完全一致的标签冲突解决规则）、指针/`null` 更细粒度选项。
5. 生成器配置式服务清单（替代/补充源码指令）与更多编辑器友好输出（barrel、类型导出）。
