# mygo-tsx

基于 MyGo 1.0（纯 Go GPU 自绘 UI）与 moejs（纯 Go JS 沙箱引擎）的跨平台原生 TSX 动态 UI 运行时与开发工具链。

目标：为 Go 桌面应用（类 uTools 启动器、模块化工作台、热更新插件宿主、AI 生成界面）提供无 WebView、零 CGO、支持 TSX 编写与热加载的动态原生界面能力。

## 核心原则

- 零浏览器内核、零 CGO
- 细粒度响应式直驱（无 Virtual DOM Diff）
- 控制面与数据面分离（高频交互、IME、大列表留在 Go 宿主侧）
- Session 级 Handle 表隔离与内存回收
- 微内核 + 可插拔注册表

## 目录规划

- `runtime/` — moejs 沙箱运行时封装
- `reconciler/` — Session 级 Handle 表与 UI 变更指令
- `adapter/mygo/` — MyGo 1.0 渲染适配
- `registry/` — 宿主扩展注册表
- `packages/@mygo-tsx/core` — TSX jsx-runtime、Signal 原语与类型契约
- `packages/@mygo-tsx/cli` — esbuild 编译与开发期热重载
- `docs/` — 架构与设计文档

## 状态

项目初始化中，架构 RFC v0.1 待落盘到 `docs/ARCHITECTURE.md`。
