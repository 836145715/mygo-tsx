# 宿主模块（RegisterModule）

适用于：把受控 Go 函数以 `host:xxx` 虚拟模块暴露给 TSX；函数参数/返回值只传 JSON 兼容值，可配合宿主状态或异步队列。

完整规则见 [extensions.md](../extensions.md) 第 2、8 节与 [security.md](../security.md)；需要把普通 Go struct 方法直接类型化暴露时用 [typed-bindings.md](./typed-bindings.md)。

## 1. 最小 Go 宿主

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

注册后 `Engine.Load` 才能解析 `import ... from "host:notes"`；未注册 specifier 会在链接期返回 `CompileError`。

## 2. TypeScript 声明与 TSX 使用

`src/host-notes.d.ts`（仓库根 `tsconfig.json` 已包含 `examples/**/*.d.ts`；其他位置可在入口加 `/// <reference path>`）：

```ts
declare module "host:notes" {
  export function list(): string[];
  export function add(title: string): { ok: boolean; owner: string; count: number };
}
```

`src/ui.tsx`：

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
      <Row style={{ gap: 8 }}>
        <Button style={{ bg: "accent", fg: "accentText", p: 8, radius: 6 }} onClick={onAdd}>
          Add note
        </Button>
      </Row>
      <Text style={{ fg: "danger" }}>{() => (error.get() ? "error: " + error.get() : "")}</Text>
      <Text style={{ fg: "fg" }}>{() => "count: " + notes.get().length}</Text>
    </Column>
  );
}
```

## 3. 行为与限制

- **按 Session 构建**：module factory 每个 Session 调用一次（每个 Instance、每次 `Reload` 都会重新调用；Reload 先预构建新 Session 调用新 factory，再清理旧 Session），`sess.OnCleanup` 在 `Reload`/`Close` 时执行；需要跨 Reload 保留的数据放在宿主 Go 结构体，而不是闭包局部变量。
- **JSON 形状**：参数/返回值只用字符串、数字、布尔、数组、对象、`nil`；Go 函数/指针/对象不会跨桥。返回非 nil `error` 在 JS 侧作为可 `catch` 异常抛出。
- **权限边界**：同一 Engine 已注册的 specifier 在链接期都可见，不要依赖“未被 import 即不可调用”；必须在 `HostFunc` 内做参数、身份（例如 `HostSession.ID()`）与范围校验。不要无条件转发任意路径、命令或 URL。
- **线程/重入**：`HostFunc` 在所属 Session 的 JS 事件循环 goroutine 上同步执行；共享 Go 数据要加锁。不要在宿主函数中调用 `Instance.Close()` / `Instance.Reload()`；耗时或高频推送走宿主异步队列 + [自定义控件与 Stream](./custom-widget-streams.md) 或宿主自身调度。
- **命名**：Module 与 Service 共用 specifier 命名空间，重复或跨类型冲突在注册时报错；`host:add` 等裸说明符由 CLI/compiler 保留为 external。
- **与 typed bindings 的选择**：只需要少量动态函数/宿主自由调度时用 `RegisterModule`；普通 struct 方法想自动获得 `.d.ts` 类型（含首参 `context.Context` 自动异步 Promise 与取消）时用 [Typed Go Service Bindings](./typed-bindings.md)。

真实可运行参考：[`examples/launcher/main.go`](../../examples/launcher/main.go)（`registerHostModule`）与 [`examples/launcher/src/host-launcher.d.ts`](../../examples/launcher/src/host-launcher.d.ts)；状态归属与跨 Instance 共享见 [state-sharing.md](./state-sharing.md)。
