# examples/workbench

Phase 2 真实工作台 demo：`Sidebar` + `Tabs` + `List` + `Dialog` + 自定义 Go 控件 `StatusBadge`，全部界面由 TSX 编写，原生映射到 MyGo 组件。

## 运行

```sh
npm run build:workbench
go run ./examples/workbench
```

需要图形显示环境；无头交互测试见 `workbench_test.go`（测试会自动用 `@mygo-tsx/cli` 重新构建到临时文件）：

```sh
CGO_ENABLED=0 go test ./examples/workbench -count=1 -v
```

测试覆盖：初始渲染（Sidebar 选择值、Tabs 面板、List 行、自定义控件文本）→ 点击 Sidebar `Settings` 更新受控值并刷新自定义 `StatusBadge` → 点击 `Activity` 切换 Tab 面板 → 点击 List `Beta` 更新选中键 → 打开/关闭 Dialog → Close 清理。该测试即 Phase 2 退出标准中的“真实工作台界面”验收证据。
