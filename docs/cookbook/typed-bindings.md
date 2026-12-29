# Typed Go Service Bindings

适用于：把普通 Go struct 的导出方法暴露为 `host:<name>` 模块，并由 `cmd/mygotsx-bindings` 生成 ambient `.d.ts` 供 TSX 类型化调用。方法默认同步；**首个参数为 `context.Context`** 的方法自动绑定为异步 Promise。

完整类型映射/限制见 [typed-bindings.md](../typed-bindings.md)，扩展点总览见 [extensions.md](../extensions.md) 第 3 节；可运行示例在 [`examples/typed-bindings`](../../examples/typed-bindings/main.go)。

## 1. Go 绑定包

独立 Go 包 `bindings/calc.go`（同包声明 DTO；不要使用跨包/匿名 struct、embedded、channel、func 等不支持类型）：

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
type Calculator struct{}

// Add returns a+b.
func (c *Calculator) Add(a, b float64) float64 { return a + b }

// Divide returns a/b or an error when b is zero.
func (c *Calculator) Divide(a, b float64) (float64, error) {
    if b == 0 {
        return 0, errors.New("division by zero")
    }
    return a / b, nil
}

// FetchGreeting has a leading context.Context, so JS receives a Promise and
// the ctx argument is omitted from the TypeScript signature.
func (c *Calculator) FetchGreeting(ctx context.Context, name string) (string, error) {
    select {
    case <-time.After(30 * time.Millisecond):
        return "Hello, " + name + "!", nil
    case <-ctx.Done():
        return "", ctx.Err()
    }
}

// Close is a lifecycle hook: it is not exported to JS and runs on Reload/Close.
func (c *Calculator) Close() error { return nil }
```

也可以不用注释标记，生成时用 `--bind host:calculator=Calculator` 显式映射。

## 2. 注册到 Engine

```go
engine := mygotsx.NewEngine(mygotsx.EngineOptions{})
err := engine.RegisterService("host:calculator", func(sess mygotsx.HostSession) any {
    // 每个 Session（每个 Instance / 每次 Reload）调用一次。
    sess.OnCleanup(func() { /* 可选：清理额外资源 */ })
    return &bindings.Calculator{} // 推荐返回 *T：绑定 *T 的方法集（值+指针接收者）
})
```

`RegisterService` 与 `RegisterModule` 共用 specifier 命名空间；重复或冲突注册立即报错。factory 每个 Session 调用一次（会实例化所有已注册 service，包括未被 import 的）；返回非 struct、nil 指针，或方法签名含不支持类型时，`Load`/`Reload` 返回明确错误而不是跳过。Reload 时新 Session 预构建会先调用新 factory，随后旧 Session 关闭、取消其异步 context 并清理。

## 3. 生成声明并提交

```sh
go run ./cmd/mygotsx-bindings \
  --pkg ./bindings \
  --out src/host-bindings.d.ts

# 门禁：不写入，只比较生成结果与现有文件（CI/本地可用）
go run ./cmd/mygotsx-bindings \
  --pkg ./bindings \
  --out src/host-bindings.d.ts --check
```

仓库 Go 命令：示例声明生成等价于 `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts`；示例产物构建为 `go run ./cmd/mygotsx build examples/typed-bindings/src/ui.tsx --outfile examples/typed-bindings/dist/ui.js`；漂移检查 `go run ./cmd/check-drift` 会运行上面的 `--check`，`go run ./cmd/verify fast` / `full` 还包含严格类型门禁 `go tool tsgo -p tsconfig.typed-bindings.json`（`skipLibCheck: false`）。生成的 `.d.ts` 应提交到源码库，修改绑定 Go 源码后重新生成。异步方法在声明中省略 ctx 参数并生成 `Promise<T>`（无返回值/error-only 为 `Promise<void>`）。

## 4. TSX 类型化调用

入口 TSX 顶部引用生成的声明（本仓库 `tsconfig.json` 已包含 `examples/**/*.d.ts`）：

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

生成文件为 `declare module "host:calculator" { ... }`；方法名保持 Go 导出方法名原样（PascalCase），需要 lowerCamel 可在 TSX 中 `import { Add as add } from "host:calculator"`。

## 5. 限制与注意

- **同步与异步**：普通方法仍同步串行执行；首个参数为 `context.Context`（按类型识别，含别名，参数名任意）的方法自动异步：JS 调用立即返回 Promise，Go 方法在独立 goroutine 运行，不阻塞 JS 事件循环/UI 线程；多个异步调用可并发。结果在所属 Session 的 JS goroutine 安全 settle；全部异步绑定错误（Go `error`、panic、Go 侧参数校验、JS 参数转换失败）都 reject Promise 为 JS `Error`。**异步方法不与同步方法/清理串行**，共享可变状态需自行加锁。
- **取消**：`Instance.Close`、`Reload`（旧 Session）与 Session 结束会取消在途调用的 `context.Context`；取消是协作式的，方法需监听 `ctx.Done()` 或向下传递 ctx；迟到结果在 loop 终止后安全丢弃。无每调用级超时 API（可在 Go 内使用 `context.WithTimeout`）；`ExecTimeout` 不会抢占 Go 方法。事件订阅/回调仍不支持；推送/流式场景使用 [宿主模块](./host-modules.md) + [自定义控件与 Stream](./custom-widget-streams.md)。
- **类型范围**：`string`/`bool`/整数/浮点/`[]T`/`map[string]T`/同包 json-tag struct/单层指针/`time.Time`，返回 `void`、`T`、`error` 或 `(T, error)`；不支持类型在绑定/生成阶段明确报错，不降级为 `any`。struct 仅支持同包本地 DTO；`context.Context` 只能作为方法首参。
- **生命周期**：factory 每 Session 调用一次（会实例化全部已注册 service，含未 import）；实现 `Close() error` / `Close()` / `Dispose() error` / `Dispose()` 的实例在 Session 关闭或 Reload 时自动清理，这些生命周期钩子不导出给 JS；也可用 `sess.OnCleanup`。Reload 先预构建新 Session（新 factory 已调用）再关闭旧 Session（取消旧异步 context）并清理。
- **错误**：同步方法 Go `error`/参数校验失败在 JS 侧是可 `catch` 异常；异步方法对应 Promise rejection。Go 校验错误 message 含 `service`/`method` 上下文；JS 参数转换阶段失败为 `bridge error (<Method>): invalid argument <0-based>`（同步抛出、异步 reject）。详见 [typed-bindings.md](../typed-bindings.md) §2.4。不要在 service 方法中调用 `Instance.Close()` / `Instance.Reload()`。
- **示例参考**：[`examples/typed-bindings/src/ui.tsx`](../../examples/typed-bindings/src/ui.tsx)、[`examples/typed-bindings/src/host-bindings.d.ts`](../../examples/typed-bindings/src/host-bindings.d.ts)、[`examples/typed-bindings/bindings/bindings.go`](../../examples/typed-bindings/bindings/bindings.go)。状态共享与重载后重置见 [state-sharing.md](./state-sharing.md)。
