# mygo-tsx

基于 MyGo 1.0（纯 Go GPU 自绘 UI）与 moejs（纯 Go JS 沙箱引擎）的跨平台原生 TSX 动态 UI 运行时与开发工具链。

目标：为 Go 桌面应用（类 uTools 启动器、模块化工作台、热更新插件宿主、AI 生成界面）提供无 WebView、零 CGO、支持 TSX 编写与热加载的动态原生界面能力。

## 核心原则

- 零浏览器内核、零 CGO
- 细粒度响应式直驱（无 Virtual DOM Diff）
- 控制面与数据面分离（高频交互、IME、大列表留在 Go 宿主侧）
- Session 级 Handle 表隔离与内存回收
- 微内核 + 可插拔注册表

## 文档

- [需求规格说明书（SRS）](./docs/01-requirements.md)
- [架构设计说明书（SAD）](./docs/02-architecture.md)
- [实施路线图与验收计划](./docs/03-roadmap.md)
- [Phase 0 依赖锁定](./docs/notes/dependencies.md)
- [MyGo API 核对](./docs/notes/mygo-api-check.md)
- [Phase 0 技术验证记录](./docs/notes/phase0-validation.md)

## 目录规划

- `protocol/` — 桥接协议常量、指令与错误类型
- `runtime/` — moejs 沙箱运行时封装
- `reconciler/` — Session 级 Handle 表与 UI 变更指令
- `adapter/mygo/` — MyGo 1.0 渲染适配（唯一依赖 MyGo 的 Go 包）
- `registry/` — 宿主扩展注册表
- `compiler/` — 可选子包：esbuild Go API 内存 TSX 编译
- `packages/core` — `@mygo-tsx/core`：TSX jsx-runtime、Signal 原语与类型契约
- `packages/cli` — `@mygo-tsx/cli`：esbuild 编译与开发期热重载
- `docs/` — 需求、架构与路线图

## 状态

Phase 0（技术验证与契约确认）已完成：核心依赖锁定 MyGo `v1.0.0-beta.17`、moejs `v0.1.1`、esbuild `0.28.2` 草案；最小实验与基准位于 `experiments/phase0/`，结论与遗留风险见 [docs/notes/phase0-validation.md](./docs/notes/phase0-validation.md)；架构文档已按真实 MyGo/moejs API 与线程模型修正。下一步进入 Phase 1（最小闭环）。
