# examples/typed-bindings

Typed Go service bindings（Wails 风格）示例：Go 侧普通 struct 方法经 `Engine.RegisterService` 注册为 `host:calculator` / `host:store` 虚拟 JS 模块，TSX 直接 `import { Add, Describe, Divide, FetchGreeting, Format, SlowGreeting, Sum } from "host:calculator"` 调用，并通过 `cmd/mygotsx-bindings` 生成 `src/host-bindings.d.ts` 获得完整类型检查。

## 结构

- `bindings/bindings.go` — 两个 service struct：
  - `Calculator`（`// mygotsx:service host:calculator`）：同步 `Add`/`Sum`/`Divide`(error)/`Format`(string+number+bool)/`Describe`(嵌套 struct+slice+options pointer+error)；异步 `FetchGreeting(ctx, name)`（延迟 30ms 成功、`name="error"` 返回 Go error、取消返回 ctx error）与 `SlowGreeting(ctx, name, delayMs)`（可在 Reload/Close 时取消）；实现 `Close() error` 生命周期清理；`NewCalculatorWithHooks` 供测试观察异步取消。
  - `Store`（`// mygotsx:service host:store`）：`Put`/`Get`(struct+error)/`List`(slice)/`Counts`(map)/`Remove`(bool)/`Clear`(void)/`SessionID`/`Tags`，通过 `sess.OnCleanup` 清理。
- `main.go` + `services.go` — `registerServices` 按 Session 工厂注册 service（Calculator 同时记录清理与异步取消事件）；通过 `quickstart.RunSource` 嵌入编译 `src/ui.tsx` 并打开 MyGo 窗口，`OnEngine` 注册服务（需要图形环境；`MYGO_TSX_UI` 可覆盖为 CLI 预编译产物）。
- `src/host-bindings.d.ts` — 由 `cmd/mygotsx-bindings` 生成并提交（不要手改）；异步方法声明省略 `ctx` 并返回 `Promise<string>`。
- `src/ui.tsx` — 直接类型化调用、展示同步/异步成功结果、Go error 传播（同步 `try/catch` 与异步 `Promise.then` reject）、非法参数异常、SlowGreeting 加载态、列表与错误状态；使用原生语义 props + Token。
- `typed_bindings_test.go` — 真实 Go CLI（`cmd/mygotsx`）构建 TSX + `ui.NewTester` 无头测试（含 Promise resolve/reject 与 Reload/Close 取消在途调用）。

## 命令（Go-only 工具链，无需 npm/Node）

```sh
go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts
go tool tsgo -p tsconfig.json
go tool tsgo -p tsconfig.typed-bindings.json   # skipLibCheck=false 严格校验生成的 .d.ts 与 ui.tsx
CGO_ENABLED=0 go test ./examples/typed-bindings -count=1 -v

# 生成结果与仓库提交的 .d.ts 一致时退出 0
go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check

# 运行窗口：嵌入式源码启动时编译；MYGO_TSX_UI 可覆盖为 Go CLI 预编译产物
CGO_ENABLED=0 go run ./examples/typed-bindings
go run ./cmd/mygotsx build examples/typed-bindings/src/ui.tsx --outfile examples/typed-bindings/dist/ui.js
```

完整规则、类型映射表、异步 Promise/取消语义与后续计划见 [`docs/typed-bindings.md`](../../docs/typed-bindings.md)。
