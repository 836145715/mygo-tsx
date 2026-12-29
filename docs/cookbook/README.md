# 开发 Cookbook

这组短文档按“我要做什么”组织，给出**与当前 v0.4.0 实现一致**的最小可用配方、真实示例/API 入口和限制说明。它们不是完整规范；完整说明请回到 [文档中心](../README.md)，本地验证入口见 [verification.md](../verification.md)。

约定的阅读方式：先复制“最小可用示例”，再按“限制与注意”核对能力边界；Phase 5 M1–M4 为已落地的 **opt-in** HMR 能力（随 `CHANGELOG.md` `[Unreleased]` 记录，仍属 v0.4.0 版本线），Phase 6 方向不会写成已支持。

## 按场景查找

| 场景 | 配方 | 主要参考 |
| --- | --- | --- |
| 用几行 Go 启动一个嵌入式 TSX 窗口 | [高层入口 quickstart](./quickstart-window.md) | [`docs/quickstart.md`](../quickstart.md) |
| 向 TSX 暴露受控 Go 函数、做参数/身份校验与清理 | [宿主模块（RegisterModule）](./host-modules.md) | [`examples/launcher`](../../examples/launcher/main.go) |
| 把普通 Go struct 的同步方法类型化暴露给 TSX | [Typed Go Service Bindings](./typed-bindings.md) | [`docs/typed-bindings.md`](../typed-bindings.md) |
| 接入自定义原生控件并用 Stream 直推高频数据 | [自定义控件与 Stream](./custom-widget-streams.md) | [`examples/custom-widget`](../../examples/custom-widget/main.go) |
| 同一 Instance 内共享状态、页面卸载/Reload 行为、跨 Instance 共享 | [状态共享](./state-sharing.md) | [`docs/state-and-persistence.md`](../state-and-persistence.md) |
| 当前 `Instance.Reload` 与 Go CLI `mygotsx dev` 的开发闭环 | [热重载](./hot-reload.md) | [`docs/hot-reload.md`](../hot-reload.md) |
| 语义 props/Token、ThemeProvider/Appearance、状态样式与动画 | [样式与主题](./styling-theming.md) | [`docs/AI_COMPONENT_SPEC.md`](../AI_COMPONENT_SPEC.md) |
| `ui.NewTester` 无头集成测试、真实窗口 smoke 与本地验证 | [测试](./testing.md) | [`examples/counter`](../../examples/counter/counter_test.go) |
| 结构化错误、DevMode/Release、诊断快照、错误卡片与重载 | [错误与诊断](./errors-diagnostics.md) | [`protocol/errors.go`](../../protocol/errors.go) |

## 相关主文档

- [快速开始](../getting-started.md) · [高层入口 quickstart](../quickstart.md) · [核心概念](../concepts.md) · [扩展机制](../extensions.md)
- [热重载与开发工作流](../hot-reload.md) · [状态与持久化](../state-and-persistence.md)
- [开发指南](../development.md) · [本地验证入口](../verification.md) · [测试与性能](../testing-and-performance.md)
- [安全模型](../security.md) · [常见问题](../faq.md) · [AI 组件规范](../AI_COMPONENT_SPEC.md)

## 当前版本边界（速记）

- `Reload` 是整 Session 重建：JS signal/模块级变量默认重置；宿主 Go 状态保留，module/service 每 Session 重新创建。
- 当前版本（v0.4.0，协议 v1）已支持整 Session 重建的 `Reload` 失败回滚/取消/指标、通用 Dev Bridge（schema v1）与 CLI `--on-build`/`--on-reload` 通知、开发错误叠加层增强、显式粗粒度状态快照/注入（`EnableDevState` + `defineDevState`）、Phase 5 M1–M4 opt-in 同 Session HMR（组件树复用/state cell/Instance store/Provider/依赖传播/可序列化路由状态/静态样式快刷/DevMode source map/opt-in DevTools JSON 快照/CLI `dev --hmr`/DevBridge HotUpdate/发布剥离/真实窗口 smoke）与 `go run ./cmd/verify` / `go run ./cmd/check-drift` 本地验证（全 Go-only 工具链，无 npm/Node）；没有正式路由包、通用 Context、storage 包、原生 DevTools 面板/overlay；这些在 Backlog 规划。
- typed service 默认支持同步 JSON 形状方法；首个参数为 `context.Context` 的方法自动异步返回 Promise 并在 Reload/Close 时取消；仍不支持事件订阅。
- 样式只用原生语义 props + Token（逻辑像素 + 颜色 Token/hex），不使用 Tailwind/CSS class/CSS 字符串。
- 真实窗口 smoke 与性能指标是 opt-in；不运行/不等待 CI。
