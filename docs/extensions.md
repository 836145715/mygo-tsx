# 扩展机制

mygo-tsx 的 Runtime Core 是微内核：宿主通过 `Engine` 注册表按需注入能力，通过 Engine 级隔离与 Session 级生命周期管理资源。本文覆盖四类扩展点与可选工具包、命名约定与安全边界。完整架构见 [02-architecture.md](./02-architecture.md)，typed service 的完整类型规则见 [typed-bindings.md](./typed-bindings.md)。

## 1. 扩展点总览

| 扩展点 | 注册/创建 | TSX 侧使用 | 主要用途 |
| --- | --- | --- | --- |
| 宿主能力模块 | `Engine.RegisterModule(specifier, factory)` | `import { fn } from "host:..."` | 暴露受控 Go 函数；异步调用、宿主业务能力 |
| Typed Go Service | `Engine.RegisterService(specifier, factory)` | `import { Method } from "host:..."` | 普通 Go struct 方法直接类型化调用（同步或首参 `context.Context` 自动异步 Promise、JSON 形状） |
| 自定义原生控件 | `Engine.RegisterWidget(name, factory)` | `const W = widget("Name"); <W ... />` | 接入 MyGo 原生控件、自定义绘制/输入/高频数据 |
| 高频数据面 | `Engine.NewStream()` | 控件接收整数 `streamId`/`sourceId` | 大流量、低延迟推送，不经过 moejs |
| 内存编译器（可选） | Go 导入 `mygotsx/compiler` | `compiler.TransformTSX` / `TransformFS` / `LoadTSX` | 运行时把 TSX 字符串或 `fs.FS` 源编译加载 |
| 签名归档（可选） | `mygotsx/archive` / `mygopkg` CLI | `FromPackageFile` / `ModuleSource.Archive` | 产物完整性与来源校验基线 |
| 类型绑定生成器（可选） | `go run ./cmd/mygotsx-bindings` | ambient `.d.ts` | 为 typed service 生成声明并与运行时保持一致 |
| 开发期 Dev Bridge（可选） | `mygotsx/devbridge` | 宿主监听 `Event`/manifest 并 `Host.Apply` | 将任意构建器/脚本的构建结果转换为 `Instance.HotUpdate`（优先）或 `Instance.Reload`（Reload 事件/初始 bootstrap/回退） |

## 2. 宿主能力模块：`RegisterModule`

`RegisterModule` 将一段 Go 能力按 specifier 注册为虚拟 JS 模块。factory **每个 Session 调用一次**（每个 Instance、每次 Reload 都会得到独立的绑定对象与清理栈），因此能力默认按实例隔离。

```go
// host 是宿主应用对象（示例）。
host := &Host{ /* 宿主状态/能力 */ }

err := engine.RegisterModule("host:files", func(sess mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
    // Session 关闭或 Reload 时执行（后进先出）
    sess.OnCleanup(func() { /* 释放连接/监听/订阅 */ })
    return map[string]mygotsx.HostFunc{
        "openPath": func(args []any) (any, error) {
            if len(args) != 1 { return nil, fmt.Errorf("openPath expects 1 argument") }
            p, ok := args[0].(string)
            if !ok { return nil, fmt.Errorf("path must be string") }
            if err := host.OpenPath(p); err != nil { return nil, err }
            return map[string]any{"ok": true, "session": sess.ID()}, nil
        },
    }, nil
})
```

约定与行为：

- **函数签名**：`HostFunc = func(args []any) (any, error)`；参数与返回值只使用 JSON 可兼容值（数字/字符串/布尔/数组/对象/`nil`）。Go `error` 会在 JS 侧作为可捕获异常抛出。
- **虚拟模块与权限隔离**：运行时仅在入口模块的静态 import 图实际引用该 specifier 时，临时安装按 Session 随机命名的全局能力对象；虚拟模块顶层捕获并删除该全局后导出受控函数，未 import 的模块不会出现在 `globalThis` 上。模块依赖先于用户入口执行。
- **最终权限边界**：同一 Engine 的已注册 specifier 在链接期对模块可见，因此权限校验必须由 `HostFunc` 自身根据 `sess.ID()`、调用参数、宿主策略完成；不要假设“未被 import 就绝对不可调用”。
- **线程约定**：`HostFunc` 在所属 Session 的 JS 事件循环 goroutine 上同步执行；如需要回到 UI 线程或执行异步工作，使用 UI 调度（自定义控件/流）或宿主异步队列，再从 JS 回调更新界面。不要在 `HostFunc` 中调用 `Instance.Close()`/`Reload()`。
- **未注册说明符**：TSX 中 `import ... from "host:unknown"` 在链接期返回 `CompileError`（未注册模块无法解析）。
- **命名**：specifier 以 `host:name` 等裸说明符形式保留 external；Module 与 Service 共用同一命名空间，同一 specifier 重复或跨类型冲突在注册时报错。

TypeScript 侧需要声明类型（ambient `.d.ts` 或手写 `declare module "host:files"`）：

```ts
declare module "host:files" {
  export function openPath(path: string): { ok: boolean };
}
```

## 3. Typed Go Service：`RegisterService` 与绑定生成器

`RegisterService` 在 `RegisterModule` 之上做反射绑定：把普通 Go struct 的导出方法暴露为 `host:<name>` 模块的函数导出，`cmd/mygotsx-bindings` 生成对应 `.d.ts`。

```go
type Calculator struct{ /* 未导出字段不会暴露 */ }

// Add 返回 a+b。
func (c *Calculator) Add(a, b int) int { return a + b }

// Divide 返回 a/b，除零时返回 error。
func (c *Calculator) Divide(a, b float64) (float64, error) {
    if b == 0 { return 0, errors.New("division by zero") }
    return a / b, nil
}

// FetchGreeting 首参是 context.Context，自动绑定为异步方法（JS 返回 Promise）。
func (c *Calculator) FetchGreeting(ctx context.Context, name string) (string, error) {
    return c.fetch(ctx, name)
}

// Close 是生命周期钩子：不导出，Reload/Close 时自动调用。
func (c *Calculator) Close() error { return nil }

err := engine.RegisterService("host:calculator", func(sess mygotsx.HostSession) any {
    // 每个 Session 调用一次（Reload 创建新实例，旧实例自动清理）
    return &Calculator{}
})
```

TSX：

```tsx
/// <reference path="./host-bindings.d.ts" />
import { Add, Divide, FetchGreeting } from "host:calculator";

export default function App() {
  const greet = (name: string) => {
    FetchGreeting(name).then((text) => { /* 更新 signal */ });
  };
  return <Text>{String(Add(2, 3))}</Text>;
}
```

核心规则（完整类型映射、校验细节与限制见 [typed-bindings.md](./typed-bindings.md)）：

- **命名**：JS 导出名 = Go 导出方法名原样（PascalCase，且必须是 ASCII JS 标识符）；未导出方法与字段忽略；需要 lowerCamel 可在 TSX 中 `import { Add as add }` 重命名。
- **类型形状**：支持 `string`、`bool`、整数/浮点、`[]T`、`map[string]T`、同包 json-tag struct、单层指针 `*T`（含命名指针类型）、`time.Time`，以及无返回值 / `T` / `error` / `(T, error)`。不支持的类型（channel、func、interface/any、数组、非 string key map、`**T`、匿名/跨包具名类型、泛型实例化、embedded（含未导出匿名嵌入）、变参、非 ASCII 方法名等，以及非首参/返回值/DTO 中的 `context.Context`）在 Load/Reload 与生成阶段明确报错，不静默跳过或降级为 `any`。
- **参数校验**：参数数量精确匹配；类型不匹配、越界、非整数传整数参数、`NaN/Inf`、未知/缺失字段等返回明确错误；同步方法抛 JS 异常，异步方法 reject Promise。
- **异步与取消**：方法**首个参数类型为 `context.Context`**（按类型而非参数名；含别名）时自动绑定为异步：TSX 调用立即返回 Promise，Go 方法在独立 goroutine 运行，不阻塞 JS 事件循环；结果/错误/panic 在所属 Session 的 JS goroutine settle——成功 resolve 为转换值，Go `error`/panic/参数校验/JS 参数转换失败 reject 为 JS `Error`。注入的 ctx 省略于 TS 签名；`Instance.Close`/`Reload`（旧 Session）/Session 结束时取消在途调用 ctx，迟到结果安全丢弃；取消是协作式的（方法应监听 `ctx.Done()`）。同步方法保持原同步串行行为；异步调用可并发，共享可变状态需宿主同步。生成器同步省略 `ctx` 参数并把返回类型变为 `Promise<R>`（无返回值/error-only 为 `Promise<void>`）。详见 [typed-bindings.md](./typed-bindings.md) §2.3、§3.2。
- **生命周期**：factory 每 Session 调用一次（会实例化所有已注册 service，包括未 import 的）；实现 `Close() error` / `Close()` / `Dispose() error` / `Dispose()` 的实例在 Session 关闭或 Reload 时自动清理（优先 `Close`，清理中的 panic 被 recover，返回的 `error` 被忽略），这些生命周期钩子不导出给 JS；也可用 `sess.OnCleanup`。Reload 时新 service factory 先于旧 Session 清理执行；取消发生在旧 Session 关闭时，清理可能等待或与异步方法协作退出（详见 [typed-bindings.md](./typed-bindings.md) §2.2–§2.3）。
- **限制**：不支持事件订阅/回调（`onX`）、Go 侧主动推送、每调用级超时 API（可在 Go 内使用 `context.WithTimeout`）、强制抢占忽略 ctx 的 Go 方法；高频/推送/流式场景使用 `RegisterModule` + `Stream` + `RegisterWidget`。
- **冲突与多实例**：specifier 与 Module 共用命名空间；不同 Engine 隔离；推荐 factory 返回 `*T` 且每次新建实例（若 factory 返回共享对象，宿主需自行处理并发与状态隔离）。
- **声明生成**：

```sh
go run ./cmd/mygotsx-bindings \
  --pkg ./examples/typed-bindings/bindings \
  --out examples/typed-bindings/src/host-bindings.d.ts
# 门禁：不写入，校验现有声明与生成结果一致
go run ./cmd/mygotsx-bindings \
  --pkg ./examples/typed-bindings/bindings \
  --out examples/typed-bindings/src/host-bindings.d.ts --check
```

服务可在 struct 注释中声明 `// mygotsx:service host:<name>`，也可用 `--bind host:<name>=Type` 手动映射（可重复）；生成器只处理单个 Go 包，输出确定性 ambient `.d.ts`（模块/方法/interface 排序），不生成 TS wrapper。仓库 Go 命令：生成声明使用上方 `go run ./cmd/mygotsx-bindings ...`；严格类型门禁用 `go tool tsgo -p tsconfig.typed-bindings.json`（`skipLibCheck: false`）；示例构建用 `go run ./cmd/mygotsx build examples/typed-bindings/src/ui.tsx --outfile examples/typed-bindings/dist/ui.js`；`go run ./cmd/check-drift` / `go run ./cmd/verify fast` 会执行 `--check` 与严格类型检查。

## 4. 自定义原生控件：`RegisterWidget`

`RegisterWidget` 注册一个自定义原生控件；工厂在 MyGo view 构建上下文（`ui.Current()` 有效）中被调用，返回一个 builder。TSX 通过 `widget("Name")` 声明标签：

```go
err := engine.RegisterWidget("StreamProbe", func(ctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
    label := ctx.PropSignal("label") // *ui.Signal[any]，在 UI 线程更新
    ctx.OnProp("label", func(v any) { /* 可选：观察属性变化 */ })
    ctx.OnDispose(func() { /* 节点卸载或实例 Close 时清理 */ })

    count := ui.NewSignal(0)
    ok := ctx.SubscribeStream(uint32(ctx.PropInt("streamId")), func(data []byte) {
        // 已在 UI 线程回调，不经过 moejs
        count.Update(func(n int) int { return n + 1 })
    })

    return func() mygotsx.Element {
        if !ok { return ui.Text("no-stream") }
        return ui.Text(func() string {
            return fmt.Sprintf("%v:%d", label.Get(), count.Get())
        })
    }, nil
})
```

TSX：

```tsx
import { widget, signal, Column, Text } from "@mygo-tsx/core";
const StreamProbe = widget("StreamProbe"); // 大小写敏感

export default function App(props: any) {
  const n = signal(0);
  return (
    <Column>
      <Text>{() => String(n.get())}</Text>
      <StreamProbe streamId={props.streamId} label="probe" onPing={(e) => {}} />
    </Column>
  );
}
```

`WidgetContext` 方法：

| 方法 | 说明 |
| --- | --- |
| `NodeID() uint32` | 节点 Handle（只读诊断用途） |
| `Prop(key)` / `PropString(key)` / `PropInt(key)` | 读取当前属性值（含初始 props 与后续 `setProp` 更新） |
| `PropSignal(key) *ui.Signal[any]` | 稳定的 MyGo Signal，可直接绑定到元素属性；JS 更新 prop 时在 UI 线程写入 |
| `OnProp(key, fn)` | 在 UI 线程回调属性更新（注册时也会立即以当前值调用一次） |
| `Emit(event, payload)` | 向 JS 侧触发 `on<Event>` 回调（例如 `Emit("ping", map[string]any{...})` 对应 `onPing`） |
| `OnDispose(fn)` | 注册节点离开树或实例关闭时的清理 |
| `Stream(id)` / `SubscribeStream(id, fn)` | 解析 Engine 持有的整数流句柄并在 UI 线程接收数据；返回是否成功 |

注意：

- 控件 `label` prop 是控件自身数据（`PropSignal`/`Prop`），适配器**不会**再用它覆盖控件返回元素的无障碍名称；需要显式无障碍名称时在返回的 `ui.Element` 上调用 `.Label(...)`。
- Widget 名称大小写敏感；重复注册或空名称报错；注册表按 Engine 隔离。注册同名内置组件可覆盖内置映射（高级用法，需自行保持协议契约）。
- `WidgetFactory` 返回错误时，适配器显示错误卡片；DevMode 下给出更明确的诊断。
- 控件工厂在构建期调用，不要在其中做昂贵阻塞操作；释放资源放 `OnDispose`。

## 5. Stream 数据面

`Engine.NewStream()` 创建 Engine 级高频通道：

```go
stream := engine.NewStream() // ID() 为 uint32，从 1 递增，按 Engine 独立计数
inst, err := engine.Load(ctx, src, mygotsx.MountOptions{
    Props: map[string]any{"streamId": float64(stream.ID())},
})
go func() {
    stream.PushString("progress 50%") // 任意 goroutine 安全
}()
// 不再使用时可由宿主显式 stream.Close()；Instance.Close 不会自动关闭 Engine 级 Stream
```

语义：

- `Stream` 归属创建它的 `Engine`；另一 Engine 注册的 Widget 无法解析该 `streamId`。
- `Push(data []byte)` / `PushString(string)` 复制载荷并同步调用当前订阅者；订阅者 panic 会被 recover；向已关闭流推送为空操作。
- `Subscribe(fn)` 返回幂等取消函数；订阅回调在调用 `Push` 的 goroutine 同步执行，因此 Widget 侧通常使用 `WidgetContext.SubscribeStream` 经 UI 调度器投递到 UI 线程。
- TSX 只传整数 `streamId`/`sourceId`，载荷不经过 moejs、不做 JSON 序列化，也不占用 JS 事件循环。
- 适合终端输出、日志流、分页数据、实时指标等；不要把它当作跨 Engine 或跨进程通道。

## 6. 可选编译器 `compiler/`

宿主需要把运行期 TSX 字符串（编辑器输入、生成式内容）直接编译加载时，可导入可选子包：

```go
import (
    mygotsx "mygotsx"
    "mygotsx/compiler"
)

js, diags, err := compiler.TransformTSX("ui.tsx", tsxSource) // 内存编译，含静态协议头
ins, err := compiler.LoadTSX(ctx, engine, "ui.tsx", tsxSource, mygotsx.MountOptions{})
```

- `TransformTSX(filename, source)` / `TransformTSXContext(ctx, filename, source)`：esbuild Go API 内存打包，`@mygo-tsx/core` 与 jsx-runtime 作为虚拟模块；外部仅保留 `__mygo_bridge` 与宿主模块说明符；返回 `[]byte`、`[]Diagnostic`（File/Line/Column/Text）与错误（首个错误为 `*protocol.CompileError`）。
- **不读本地文件系统**：相对/绝对路径与 `file:`/`http:`/`data:` 等 scheme 导入被明确拒绝为 `CompileError`；源码上限 `MaxTransformSourceBytes = 2 MiB`；支持 `ctx` 取消。
- `TransformFS(ctx, fsys, entry, packages...)`：在传入的 `fs.FS` 内解析 TSX 入口与相对 import（不访问宿主机任意路径），可用 `PackageSource` 打包裸包（如工作区 `mygoui-tsx`）；每文件同样受 2 MiB 上限约束。`mygotsx/quickstart` 的 `RunSource` / `ReloadSource` 基于它实现（见 [quickstart.md](./quickstart.md)）。
- **不影响 Runtime Core**：只有导入 `mygotsx/compiler`（或 `quickstart`、Go CLI `cmd/mygotsx`）才把 esbuild 纳入二进制；Runtime Core、adapter、registry 不依赖 esbuild。
- `LoadTSX` 编译后交给 `Engine.Load`；编译失败不改变 Engine 状态，结构化诊断可回传生成方重试。

## 7. 可选签名归档 `archive/`

`.mygopkg` 是单文件 ESM + 可选 `resources/` 的 ZIP 分发格式，带 Ed25519 签名：

```go
import (
    "crypto/ed25519"
    mygotsx "mygotsx"
    "mygotsx/archive"
)

// 打包/签名（构建工具侧；私钥不进入归档）
pkg, err := archive.Create(archive.CreateMeta{
    ModuleID: "demo.panel", Name: "Demo", Version: "1.0.0", MinEngineVersion: "0.4.0",
}, jsBytes, map[string][]byte{"icons/a.svg": svgBytes})
err = pkg.Sign(privateKey) // ed25519.PrivateKey
err = pkg.WriteFile("demo.mygopkg")

// 宿主加载：信任公钥由宿主显式提供
src, err := mygotsx.FromPackageFile("demo.mygopkg", trustedPublicKeys...)
inst, err := engine.Load(ctx, src, mygotsx.MountOptions{})
```

- 归档 ZIP 包含：`manifest.json`（`formatVersion=1`、协议与引擎版本、`moduleId`/`name`/`version`、固定 `entry="ui.js"`、模块与资源的 SHA-256/大小）、`ui.js`、可选 `resources/...`、`signature.json`（`algorithm="ed25519"`、`keyId`、base64 公钥/签名）。
- 签名覆盖 `mygo-tsx-package-v1\n || manifest.json 原始字节`，使清单及其绑定的所有文件哈希不可篡改；`Verify(trusted...)` / `Open` 要求签名存在、算法为 Ed25519、公钥在宿主传入的信任集合中且签名有效、模块/资源哈希匹配、版本元信息合法、无缺失/额外资源。
- `Read` 额外限制 ZIP 条目数、总解压大小与单文件上限，拒绝目录、符号链接、路径穿越、盘符、重复项与未预期文件；错误统一为 `*archive.Error`，`protocol.CodeOf(err) == "archive"`。
- `ModuleSource.Archive` + `TrustedKeys` 在 `Engine.Load` / `Instance.Reload` 执行前（编译前）校验；`FromArchiveBytes` / `FromPackageFile` 是便捷入口。`Reload` 会重新校验同一归档来源，拒绝篡改并保留旧 Session。
- **不存私钥、不内嵌信任库/证书链/吊销**；信任策略完全由宿主公钥集合决定。`mygopkg` CLI 提供 `pack` / `verify` / `keygen`（支持 PKCS#8/PKIX PEM 或 base64/hex 原始 Ed25519 密钥）：
  ```sh
  go run ./cmd/mygopkg keygen --private private.pem --public public.pem
  go run ./cmd/mygopkg pack --module dist/ui.js --out demo.mygopkg --module-id demo --key private.pem
  go run ./cmd/mygopkg verify --package demo.mygopkg --key public.pem
  ```

## 8. 开发期 Dev Bridge 与状态快照（v0.4）

### 8.1 `mygotsx/devbridge`

`devbridge` 是构建器无关的开发期通知契约与宿主适配包（只依赖标准库与 Runtime Core 公共 API，不依赖 esbuild 或具体 CLI）：

```go
import "mygotsx/devbridge"

host := &devbridge.Host{Instance: inst}          // LoadSource 默认 mygotsx.FromFile
bus := devbridge.NewBus()
unsub := bus.OnBuild(func(ev devbridge.Event) {
    res := host.Apply(ctx, ev)                   // ok=true -> Instance.Reload；ok=false -> CompileError
    _ = res
})
defer unsub()

watcher := &devbridge.FileWatcher{Path: "dist/manifest.json", OnEvent: func(ev devbridge.Event) { _ = bus.Publish(ev) }}
go func() { _ = watcher.Run(ctx) }()
```

- 事件使用单一 schema v1（`schema` 必须为 `1`，不保留旧版本兼容）：`generation`、`ok`、`outfile`、`entry`、`moduleId`、`builtAt`、`error`，以及 `mode`（`reload` 默认 / `hmr`）和 HMR 专用字段 `hmrGeneration`、`updateFile`、`updateManifest`（内嵌 `HMRManifest` JSON）、`sourceMaps`（`module`/`source`/`mapFile` 通知）（校验见 `Event.Validate`/`Decode`/`Encode`/`WriteManifest`）。
- `Bus` 提供 `OnBuild` 回调与 `Subscribe(buffer)` 通道（慢消费者保留最新事件）；`FileWatcher` 轮询 manifest 并忽略半写入/非法 JSON，manifest 被删除（开发服务器断开）后继续监听，重建时重新发出事件。
- `Host.Apply` 区分成功/失败产物：失败事件不触碰 `Instance`，返回 `Result{Err:*protocol.CompileError}`；`mode:"hmr"` 且带 `updateFile` 的成功事件优先读取更新脚本并调用 `Instance.HotUpdate`（成功 `HotUpdated=true`、`HotUpdateResult` 可用），失败或旧产物 capability 不支持时回退 `Instance.Reload(outfile)`（`Fallback=true`、`HotUpdateErr` 保留原错误）；Reload 事件（`mode:"reload"` 或空）或初始 bootstrap 事件直接 `Reload`。可设 `ReloadTimeout`、`LoadScript`、`LoadSource`、`OnResult`。
- `mygotsx dev`（`go run ./cmd/mygotsx dev`，`mode:"reload"`）与 `dev --hmr`（`mode:"hmr"`）共用 schema 1 manifest，是首个接入方（manifest + `--on-build`/`--on-reload` 环境变量）；`quickstart.Options.Dev` 复用同一 Host；其他构建器/脚本可写同 schema manifest 或直接发布 `Event`。完整说明与测试见 [hot-reload.md](./hot-reload.md)。

### 8.2 显式粗粒度开发状态快照/注入

`Instance.EnableDevState(DevStateHooks{ExportHost, ImportHost})` 启用显式宿主状态导出/注入，配合 `@mygo-tsx/core` 的 `defineDevState({ snapshot, restore })`（以及手动 `Instance.ExportDevState` / `RestoreDevState`）在开发期 Reload 后恢复声明过的部分状态；`DisableDevState` 恢复默认重置。该能力只恢复显式声明字段，不承诺模块级 HMR 或自动依赖图；详细边界见 [state-and-persistence.md](./state-and-persistence.md) 与示例 [`examples/dev-state`](../examples/dev-state/README.md)。

## 9. 安全边界与命名约定

### 9.1 安全边界

- 宿主能力**显式暴露**：沙箱默认无文件系统/网络/子进程全局；`RegisterModule`/`RegisterService` 注册的 specifier 才会被 Resolver 解析。
- **最小权限**：`HostFunc` 与服务方法自行校验参数、调用方身份（可用 `HostSession.ID()`）与路径/资源范围；不要在宿主函数中无条件转发任意路径/命令。
- **只传 JSON 形状**：函数/闭包/Go 对象不能作为普通 props 或返回值；数据面高频载荷使用 Stream 的 `[]byte`。
- **不要在 JS 回调中调用 `Close`/`Reload`**，也不要在 UI 线程回调中同步阻塞等待 `Context.Post`；违反者返回 `BridgeError` 或存在死锁风险。
- **内存与超时**：Widget/Module/Service 不能绕过 Session 资源上限；耗时 Go 工作应异步化并通过 Stream/回调回到 UI。
- **归档信任**：`TrustedKeys` 必须由宿主显式提供，空集合拒绝加载；签名只证明完整性与来源，不提供运行时沙箱权限。
- **图形控制**：自定义 `ShaderBox` 源码仅 `EngineOptions.TrustCustomShaders=true` 时编译（≤16 KiB）；优先使用白名单预设与安全 Uniforms。

### 9.2 命名与工程约定

| 项 | 约定 |
| --- | --- |
| 宿主模块 / service specifier | 裸说明符（如 `host:files`、`host:calculator`）；Module 与 Service 共用命名空间，重复/冲突注册报错 |
| typed service JS 导出名 | Go 导出方法名原样（PascalCase）；`Close`/`Dispose` 钩子不导出 |
| Widget 名称 | 大小写敏感的字符串；TSX 侧 `widget("Name")` 必须一致 |
| 流句柄 | `Engine` 内从 1 递增的 uint32；TSX 只传整数 `streamId`/`sourceId` |
| 声明文件 | ambient `declare module "..."`；通过 `/// <reference path="..." />` 或 tsconfig include 引入；修改绑定源码后运行生成器并保持 `--check` 通过 |
| 错误处理 | 宿主函数返回 `error` / 结构化包装；JS 侧用 `try/catch` 捕获并更新界面状态 |
| 归属与版本 | 参考组件库/示例独立版本；Runtime Core 扩展接口不依赖具体组件库 |

更多安全细节见 [security.md](./security.md)；typed service 的类型映射详见 [typed-bindings.md](./typed-bindings.md)。
