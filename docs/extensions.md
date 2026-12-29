# 扩展机制

mygo-tsx 的 Runtime Core 是微内核：宿主通过 `Engine` 注册表按需注入能力，通过 Engine 级隔离与 Session 级生命周期管理资源。本文覆盖四类扩展点与可选工具包、完整最小示例、命名约定与安全边界。完整架构见 [02-architecture.md](./02-architecture.md)，typed service 的完整类型规则见 [typed-bindings.md](./typed-bindings.md)。

## 1. 扩展点总览

| 扩展点 | 注册/创建 | TSX 侧使用 | 用途 |
| --- | --- | --- | --- |
| 宿主能力模块 | `Engine.RegisterModule(specifier, factory)` | `import { fn } from "host:..."` | 受控 Go 函数、异步调用 |
| Typed Go Service | `Engine.RegisterService(specifier, factory)` | `import { Method } from "host:..."` | Go struct 方法类型化调用（同步或首参 `context.Context` 异步 Promise） |
| 自定义原生控件 | `Engine.RegisterWidget(name, factory)` | `const W = widget("Name"); <W ... />` | MyGo 原生控件/绘制/输入 |
| 高频数据面 | `Engine.NewStream()` | 控件接收整数 `streamId`/`sourceId` | 大流量推送，不经 moejs |
| 内存编译器（可选） | `mygotsx/compiler` | `TransformTSX`/`TransformFS`/`LoadTSX` | 运行期编译 TSX 字符串或 `fs.FS` |
| 签名归档（可选） | `mygotsx/archive` / `mygopkg` | `FromPackageFile`/`ModuleSource.Archive` | 产物完整性与来源校验 |
| 绑定生成器（可选） | `go run ./cmd/mygotsx-bindings` | ambient `.d.ts` | 生成 typed service 声明 |
| Dev Bridge（可选） | `mygotsx/devbridge` | 监听 `Event`/manifest 并 `Host.Apply` | 构建结果转 `HotUpdate`（优先）或 `Reload` |

## 2. 宿主能力模块：`RegisterModule`

`RegisterModule` 将一段 Go 能力按 specifier 注册为虚拟 JS 模块。factory **每个 Session 调用一次**（每个 Instance、每次 Reload 都得到独立绑定对象与清理栈），能力默认按实例隔离。最小 Go 宿主（宿主状态放 Go 侧，多 Session/goroutine 访问由宿主加锁）：

```go
// 宿主状态放在 Go 侧；多个 Session/goroutine 访问时由宿主加锁。
type notesHost struct {
    mu    sync.Mutex
    notes map[string][]string
}

func registerNotes(engine *mygotsx.Engine, host *notesHost) error {
    return engine.RegisterModule("host:notes", func(sess mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
        owner := sess.ID() // 当前 Instance/Session 标识
        // Session 关闭或 Reload 时按后进先出执行。
        sess.OnCleanup(func() { /* 释放绑定到该 Session 的连接/订阅等 */ })

        return map[string]mygotsx.HostFunc{
            "list": func(args []any) (any, error) {
                if len(args) != 0 {
                    return nil, fmt.Errorf("list expects 0 arguments")
                }
                host.mu.Lock()
                defer host.mu.Unlock()
                out := make([]string, len(host.notes[owner]))
                copy(out, host.notes[owner])
                return out, nil
            },
            "add": func(args []any) (any, error) {
                if len(args) != 1 {
                    return nil, fmt.Errorf("add expects 1 argument")
                }
                title, ok := args[0].(string)
                if !ok || strings.TrimSpace(title) == "" {
                    return nil, fmt.Errorf("title must be a non-empty string")
                }
                // 权限最终边界：在这里根据 sess.ID()/owner、参数与宿主策略校验。
                host.mu.Lock()
                defer host.mu.Unlock()
                host.notes[owner] = append(host.notes[owner], title)
                return map[string]any{"ok": true, "owner": owner, "count": len(host.notes[owner])}, nil
            },
        }, nil
    })
}
```

注册后 `Engine.Load` 才能解析 `import ... from "host:notes"`；未注册 specifier 在链接期返回 `CompileError`。TypeScript 声明（`src/host-notes.d.ts`，仓库根 `tsconfig.json` 已包含 `examples/**/*.d.ts`；其他位置在入口加 `/// <reference path>`）：

```ts
declare module "host:notes" {
  export function list(): string[];
  export function add(title: string): { ok: boolean; owner: string; count: number };
}
```

```tsx
/// <reference path="./host-notes.d.ts" />
import { signal, Column, Row, Text, Button } from "@mygo-tsx/core";
import { add, list } from "host:notes";

export default function App() {
  const notes = signal<string[]>(list());
  const error = signal("");
  const onAdd = () => {
    try {
      add("新笔记");
      notes.set(list()); // 重新读取宿主状态；界面只持有展示用 signal
      error.set("");
    } catch (e) {
      error.set(String((e as any)?.message ?? e));
    }
  };
  return (
    <Column style={{ p: 16, gap: 8, bg: "background" }}>
      <Button style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }} onClick={onAdd}>Add note</Button>
      <Text style={{ fg: "danger" }}>{() => (error.get() ? "error: " + error.get() : "")}</Text>
      <Text style={{ fg: "fg" }}>{() => "count: " + notes.get().length}</Text>
    </Column>
  );
}
```

约定与行为：

- **函数签名**：`HostFunc = func(args []any) (any, error)`；参数/返回值只用 JSON 兼容值（字符串/数字/布尔/数组/对象/`nil`），返回非 nil `error` 在 JS 侧作为可 `catch` 异常抛出。
- **虚拟模块与权限隔离**：仅当入口静态 import 图引用该 specifier 时，为 Session 临时安装随机命名全局对象，虚拟模块顶层捕获并删除后导出受控函数；未 import 的模块不出现在 `globalThis`。同一 Engine 已注册 specifier 在链接期对模块可见，权限最终由 `HostFunc` 根据 `HostSession.ID()`、参数与宿主策略校验，不要依赖“未 import 即不可调用”。
- **线程与命名**：`HostFunc` 在所属 Session 的 JS 事件循环 goroutine 同步执行，共享 Go 数据要加锁；不要在宿主函数中调用 `Instance.Close()`/`Reload()`；耗时/高频推送走宿主异步队列 + Stream/自定义控件。specifier 以 `host:name` 裸说明符保留 external；Module 与 Service 共用命名空间，重复/冲突注册报错；TS 手动 `declare module` 或由生成器生成。
- **与 typed bindings 的选择**：少量动态函数/宿主自由调度用 `RegisterModule`；普通 struct 方法要自动获得 `.d.ts` 类型与 `context.Context` 自动异步时用 [Typed Go Service](./typed-bindings.md)。可运行参考：`examples/launcher/main.go`（`registerHostModule`）。

## 3. Typed Go Service：`RegisterService`

`RegisterService` 在 `RegisterModule` 之上做反射绑定：把普通 Go struct 的导出方法暴露为 `host:<name>` 模块的函数导出，`cmd/mygotsx-bindings` 生成对应 `.d.ts`。完整类型映射、校验细节、异步取消与生成器参数见 [typed-bindings.md](./typed-bindings.md)，本节只给最小示例与要点。

```go
type Calculator struct{ /* 未导出字段不会暴露 */ }

func (c *Calculator) Add(a, b int) int { return a + b }

// FetchGreeting 首参是 context.Context，自动绑定为异步方法（JS 返回 Promise）。
func (c *Calculator) FetchGreeting(ctx context.Context, name string) (string, error) {
    return c.fetch(ctx, name)
}

// Close 是生命周期钩子：不导出，Reload/Close 时自动调用。
func (c *Calculator) Close() error { return nil }

err := engine.RegisterService("host:calculator", func(sess mygotsx.HostSession) any {
    return &Calculator{} // 每个 Session 一次；Reload 创建新实例，旧实例自动清理
})
```

```tsx
/// <reference path="./host-bindings.d.ts" />
import { Add, FetchGreeting } from "host:calculator";
FetchGreeting("demo").then((text) => { /* 更新 signal */ });
const sum = Add(2, 3);
```

要点（完整规则见 [typed-bindings.md](./typed-bindings.md)）：

- **命名与类型**：JS 导出名为 Go 导出方法名原样（PascalCase）；支持常见标量、`[]T`、`map[string]T`、同包 json-tag struct、单层指针、`time.Time` 与 `T`/`error` 返回；不支持类型在 Load/Reload 与生成阶段明确报错，不降级为 `any`。
- **调用与取消**：参数数量/类型精确校验；首参为 `context.Context`（按类型）时自动异步返回 Promise，Go 方法在 goroutine 运行，结果/错误/panic 在 Session 的 JS goroutine settle；`Close`/`Reload`/Session 结束取消在途 ctx（协作式）。
- **生命周期与限制**：factory 每 Session 一次（实例化所有已注册 service）；`Close`/`Dispose` 钩子在 Session 关闭或 Reload 时自动清理且不导出，也可用 `sess.OnCleanup`；不支持事件订阅/Go 主动推送/每调用超时 API；高频推送用 `RegisterModule` + Stream + `RegisterWidget`；specifier 与 Module 共用命名空间。
- **声明生成**：
  ```sh
  go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts
  go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check
  ```
  服务可在 struct 注释声明 `// mygotsx:service host:<name>`，或用 `--bind host:<name>=Type` 映射；生成器只处理单包，输出确定性 ambient `.d.ts`（无 TS wrapper）。严格类型门禁 `go tool tsgo -p tsconfig.typed-bindings.json`；`go run ./cmd/check-drift` 执行 `--check` 与严格检查。

## 4. 自定义原生控件：`RegisterWidget`

`RegisterWidget` 注册自定义原生控件；工厂在 MyGo view 构建上下文（`ui.Current()` 有效）中被调用，返回 builder。TSX 通过 `widget("Name")` 声明标签。完整 `StreamProbe` 示例（结合 Stream 数据面）：

```go
func registerWidgets(engine *mygotsx.Engine) error {
    return engine.RegisterWidget("StreamProbe", func(ctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
        label := ctx.PropSignal("label") // *ui.Signal[any]，JS 更新 prop 时在 UI 线程写入
        count := ui.NewSignal(0)
        last := ui.NewSignal("")

        streamID := uint32(ctx.PropInt("streamId"))
        subscribed := ctx.SubscribeStream(streamID, func(data []byte) {
            // 已在 UI 线程回调；载荷 []byte 不经 JS。
            count.Update(func(n int) int { return n + 1 })
            last.Set(string(data))
        })
        ctx.OnDispose(func() { /* 节点卸载或 Instance.Close 时释放资源/取消订阅 */ })

        return func() mygotsx.Element {
            if !subscribed {
                return ui.Text("probe:no-stream")
            }
            return ui.Text(func() string {
                l, _ := label.Get().(string)
                return fmt.Sprintf("%s:%d:%s", l, count.Get(), last.Get())
            })
        }, nil
    })
}
```

```tsx
import { signal, widget, Column, Row, Text, Button } from "@mygo-tsx/core";

const StreamProbe = widget("StreamProbe"); // 名称必须与 RegisterWidget 大小写一致

export default function App(props: any) {
  const label = signal("probe");
  return (
    <Column style={{ p: 12, gap: 8, bg: "background" }}>
      <Row style={{ gap: 8 }}>
        <Button
          style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }}
          onClick={() => label.set(label.peek() === "probe" ? "renamed" : "probe")}
        >
          Toggle label
        </Button>
        <StreamProbe streamId={props.streamId} label={() => label.get()} />
      </Row>
      <Text style={{ fg: "muted" }}>label: {() => label.get()}</Text>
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
| `Emit(event, payload)` | 向 JS 侧触发 `on<Event>` 回调（如 `Emit("ping", ...)` 对应 `onPing`） |
| `OnDispose(fn)` | 注册节点离开树或实例关闭时的清理 |
| `Stream(id)` / `SubscribeStream(id, fn)` | 解析 Engine 持有的整数流句柄并在 UI 线程接收数据；返回是否成功 |

注意：

- 控件 `label` prop 是控件自身数据，适配器**不会**用它覆盖返回元素的无障碍名称；需要时在 `ui.Element` 上调 `.Label(...)`。
- Widget 名称大小写敏感；重复注册或空名称报错；注册表按 Engine 隔离；注册同名内置组件可覆盖内置映射（高级用法）。工厂在构建期调用，不要做昂贵阻塞操作；释放资源放 `OnDispose`。`WidgetFactory` 返回错误时显示错误卡片，DevMode 提供更明确诊断。
- 可运行示例：`examples/custom-widget/main.go`、`examples/custom-widget/src/ui.tsx`、`examples/launcher/main.go`（`StatusFeed`）。

## 5. Stream 数据面

`Engine.NewStream()` 创建 Engine 级高频通道：

```go
engine := mygotsx.NewEngine(mygotsx.EngineOptions{})
_ = registerWidgets(engine)

stream := engine.NewStream() // Stream 归属 Engine，ID() 为 uint32，Engine 内从 1 递增
inst, err := engine.Load(ctx, src, mygotsx.MountOptions{
    ID:    "probe",
    Props: map[string]any{"streamId": float64(stream.ID())},
})
if err != nil {
    return err
}
defer inst.Close()
defer stream.Close() // Engine 级 Stream 需宿主显式关闭，Instance.Close 不会自动关闭

// Push 可从任意 goroutine 调用；载荷会被复制；向已关闭流推送为空操作。
go func() {
    stream.PushString("tick-1")
}()
```

语义：

- `Stream` 归属创建它的 `Engine`，跨 Engine 流 ID 不互通。`Push`/`PushString` 复制载荷并同步调用当前订阅者，panic 被 recover，向已关闭流推送为空操作。
- `Subscribe(fn)` 返回幂等取消函数；订阅回调在 `Push` 的 goroutine 同步执行，Widget 侧用 `WidgetContext.SubscribeStream` 经 UI 调度器投递到 UI 线程。
- TSX 只传整数 `streamId`/`sourceId`，载荷不经 moejs、不做 JSON 序列化、不占用 JS 事件循环；数据面只传字节，结构化控制消息用 `RegisterModule`/`RegisterService` 或自定义编码。
- 控件工厂随 Session/节点构建；`ctx.OnDispose` 在节点卸载、`Show` 移除或 `Instance.Close()` 时触发；`Instance.Close()` **不会**关闭 Engine 级 Stream，宿主统一 `stream.Close()`。适合终端/日志/进度/实时指标，不跨 Engine 或跨进程。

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

- `TransformTSX`/`TransformTSXContext`：esbuild Go API 内存打包，`@mygo-tsx/core` 与 jsx-runtime 为虚拟模块；外部仅保留 `__mygo_bridge` 与宿主模块说明符；返回 `[]byte`、`[]Diagnostic`（File/Line/Column/Text）与错误（首个为 `*protocol.CompileError`）。
- **不读本地文件系统**：相对/绝对路径与 `file:`/`http:`/`data:` 等 scheme 导入被拒绝为 `CompileError`；源码上限 `MaxTransformSourceBytes = 2 MiB`；支持 `ctx` 取消。
- `TransformFS(ctx, fsys, entry, packages...)`：仅在传入的 `fs.FS` 内解析入口与相对 import，可用 `PackageSource` 打包裸包（如 `mygoui-tsx`），每文件受 2 MiB 约束；`quickstart` 的 `RunSource`/`ReloadSource` 基于它实现（见 [getting-started.md](./getting-started.md)）。
- `TransformFSHMR(ctx, fsys, entry, packages...)`：与 `TransformFS` 同形的 `PackageSource` 支持，把工作区包及其子路径编译为 HMR 模块（`__mygo_pkg__/...` ID 命名空间）并重写 require，使 `--hmr` 产物无需外部包导入即可加载；`BuildHMRUpdate` 在 manifest/脚本中携带 `baseGeneration` 与 `prevHashes` 基线供运行时校验。契约见 [hot-reload.md](./hot-reload.md)。
- **不影响 Runtime Core**：仅导入 `mygotsx/compiler`（或 `quickstart`、`cmd/mygotsx`）才纳入 esbuild；`LoadTSX` 编译后交 `Engine.Load`，编译失败不改变 Engine 状态，诊断可回传重试。

## 7. 可选签名归档 `archive/`

`.mygopkg` 是单文件 ESM + 可选 `resources/` 的 ZIP 分发格式，带 Ed25519 签名：

```go
import (
    "crypto/ed25519"
    mygotsx "mygotsx"
    "mygotsx/archive"
)

pkg, err := archive.Create(archive.CreateMeta{
    ModuleID: "demo.panel", Name: "Demo", Version: "1.0.0", MinEngineVersion: "0.4.0",
}, jsBytes, map[string][]byte{"icons/a.svg": svgBytes})
err = pkg.Sign(privateKey) // ed25519.PrivateKey；私钥不进入归档
err = pkg.WriteFile("demo.mygopkg")

src, err := mygotsx.FromPackageFile("demo.mygopkg", trustedPublicKeys...)
inst, err := engine.Load(ctx, src, mygotsx.MountOptions{})
```

- ZIP 包含 `manifest.json`（`formatVersion=1`、协议/引擎版本、`moduleId`/`name`/`version`、`entry="ui.js"`、模块与资源 SHA-256/大小）、`ui.js`、可选 `resources/...`、`signature.json`（`algorithm="ed25519"`、`keyId`、base64 公钥/签名）。
- 签名覆盖 `mygo-tsx-package-v1\n || manifest.json 原始字节`，使清单及其文件哈希不可篡改；`Verify`/`Open` 要求签名存在、算法为 Ed25519、公钥在宿主信任集合中且签名有效、哈希匹配、版本合法、无缺失/额外资源。`Read` 还限制 ZIP 条目数、解压大小与单文件上限，拒绝目录、符号链接、路径穿越、盘符、重复项与未预期文件；错误统一为 `*archive.Error`，`protocol.CodeOf(err)=="archive"`。
- `ModuleSource.Archive` + `TrustedKeys` 在 `Engine.Load`/`Instance.Reload` 编译前校验；`Reload` 重新校验同一归档来源，拒绝篡改并保留旧 Session。**不存私钥、不内嵌信任库/CA/吊销**，信任完全由宿主公钥集合决定。`mygopkg` 提供 `pack`/`verify`/`keygen`（PKCS#8/PKIX PEM 或 base64/hex 原始 Ed25519 密钥）：
  ```sh
  go run ./cmd/mygopkg keygen --private private.pem --public public.pem
  go run ./cmd/mygopkg pack --module dist/ui.js --out demo.mygopkg --module-id demo --key private.pem
  go run ./cmd/mygopkg verify --package demo.mygopkg --key public.pem
  ```

## 8. 开发期 Dev Bridge 与状态快照（v0.4）

### 8.1 `mygotsx/devbridge`

`devbridge` 是构建器无关的开发期通知契约与宿主适配包（只依赖标准库与 Runtime Core 公共 API）：

```go
import "mygotsx/devbridge"

host := &devbridge.Host{Instance: inst} // LoadSource 默认 mygotsx.FromFile
bus := devbridge.NewBus()
unsub := bus.OnBuild(func(ev devbridge.Event) {
    _ = host.Apply(ctx, ev) // ok=true -> Reload/HotUpdate；ok=false -> CompileError
})
defer unsub()

watcher := &devbridge.FileWatcher{Path: "dist/manifest.json", OnEvent: func(ev devbridge.Event) { _ = bus.Publish(ev) }}
go func() { _ = watcher.Run(ctx) }()
```

- 事件使用单一 schema v1（`schema` 必须为 `1`，无旧版本兼容）：`generation`、`ok`、`outfile`、`entry`、`moduleId`、`builtAt`、`error`，以及 `mode`（`reload` 默认 / `hmr`）和 HMR 字段 `hmrGeneration`、`updateFile`、`updateManifest`（内嵌 `HMRManifest`）、`sourceMaps`（校验见 `Event.Validate`/`Decode`/`Encode`/`WriteManifest`）。
- `Bus` 提供 `OnBuild` 回调与 `Subscribe(buffer)`（慢消费者保留最新事件）；`FileWatcher` 轮询 manifest 并忽略半写入/非法 JSON，manifest 删除后继续监听并在重建时重发。
- `Host.Apply`：失败事件不触碰 `Instance`，返回 `Result{Err:*protocol.CompileError}`；`mode:"hmr"` 且带 `updateFile` 的成功事件优先 `Instance.HotUpdate`（成功 `HotUpdated=true`），失败或旧产物 capability 不支持时回退 `Instance.Reload(outfile)`（`Fallback=true`、`HotUpdateErr` 保留原错误）；Reload/初始 bootstrap 直接 `Reload`；可设 `ReloadTimeout`/`LoadScript`/`LoadSource`/`OnResult`。
- `mygotsx dev`（`mode:"reload"`）与 `dev --hmr`（`mode:"hmr"`）共用 schema 1 manifest（manifest + `--on-build`/`--on-reload` env）；`quickstart.Options.Dev` 复用同一 Host；其他构建器可写同 schema manifest 或发布 `Event`。完整说明见 [hot-reload.md](./hot-reload.md)。

### 8.2 显式粗粒度开发状态快照/注入

`Instance.EnableDevState(DevStateHooks{ExportHost, ImportHost})` 启用显式宿主状态导出/注入，配合 `@mygo-tsx/core` 的 `defineDevState({ snapshot, restore })`（以及手动 `Instance.ExportDevState`/`RestoreDevState`）在开发期 Reload 后恢复声明过的部分状态；`DisableDevState` 恢复默认重置。该能力只恢复显式声明字段，不承诺模块级 HMR 或自动依赖图；详细边界见 [state-and-persistence.md](./state-and-persistence.md) 与示例 `examples/dev-state`。

## 9. 安全边界与命名约定

### 9.1 安全边界

- 宿主能力**显式暴露**：沙箱默认无文件系统/网络/子进程全局；仅已注册 specifier 被 Resolver 解析。
- **最小权限**：`HostFunc`/服务方法自行校验参数、`HostSession.ID()` 与范围；不要无条件转发任意路径/命令。
- **只传 JSON 形状**：函数/闭包/Go 对象不跨桥；高频数据用 Stream `[]byte`。
- **不要在 JS 回调中调用 `Close`/`Reload`**，也不要在 UI 线程回调同步阻塞等待 `Context.Post`（返回 `BridgeError` 或死锁风险）。
- **内存/超时**：Widget/Module/Service 不能绕过 Session 资源上限；耗时 Go 工作异步化并经 Stream/回调回到 UI。
- **归档与图形**：`TrustedKeys` 由宿主显式提供，空集合拒绝加载；自定义 `ShaderBox` 源码仅 `TrustCustomShaders=true` 时编译（≤16 KiB）。

### 9.2 命名与工程约定

| 项 | 约定 |
| --- | --- |
| 宿主模块 / service specifier | 裸说明符（如 `host:files`）；Module 与 Service 共用命名空间，重复/冲突报错 |
| typed service JS 导出名 | Go 导出方法名原样（PascalCase）；`Close`/`Dispose` 不导出 |
| Widget 名称 | 大小写敏感字符串；TSX 侧 `widget("Name")` 必须一致 |
| 流句柄 | `Engine` 内从 1 递增的 uint32；TSX 只传 `streamId`/`sourceId` 整数 |
| 声明文件 | ambient `declare module "..."`；`/// <reference path>` 或 tsconfig include；改绑定源码后重生成并保持 `--check` 通过 |
| 错误处理 | 宿主返回 `error`/结构化包装；JS 侧 `try/catch` 并更新界面 |
| 归属与版本 | 参考组件库/示例独立版本；Runtime Core 扩展接口不依赖具体组件库 |
