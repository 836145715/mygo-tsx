# examples/visuals

Phase 3 视觉增强示例：一个真实 MyGo 窗口，UI 由 TSX 编写并动态加载，展示：

- 声明式动画：`enter`/`exit`（`s.Enter`/`s.Exit`）、`animate` spring/couleur 过渡、`matchId` 共享元素过渡；
- `Svg`：原生解析并渲染 SVG 标记；
- `Canvas`：紧凑绘图命令数组 + `ui.NewCanvas` 离屏缓存（仅命令变更时重绘）；
- `ShaderBox`：受控预设 `shimmer` / `wave` / `meshGradient` / `blur` + 安全 Uniforms，Go 侧注入 `Time` 并限帧重绘。

## 构建与运行

嵌入式 TSX 源码在启动时编译；`OnReady` 配置 Visuals 菜单，watchdog 仍由 `MYGO_TSX_VISUALS_TIMEOUT_MS` 控制（默认 60s）。`MYGO_TSX_UI` 可覆盖为 Go CLI（`go run ./cmd/mygotsx build`）预编译产物：

```sh
CGO_ENABLED=0 go run ./examples/visuals
```

Windows PowerShell: `$env:CGO_ENABLED='0'`。

## 测试

```sh
# 无头交互/像素/缓存测试（自动用 Go CLI cmd/mygotsx 构建 TSX，ui.NewTester 驱动）
CGO_ENABLED=0 go test ./examples/visuals -count=1 -v

# 真实窗口 GPU 截图 + 点击交互 + 干净退出（需要桌面显示环境，opt-in）
$env:MYGO_TSX_VISUALS_WINDOW='1'
CGO_ENABLED=0 go test ./examples/visuals -run TestRealWindowVisuals -count=1 -v -timeout 120s
```

无显示环境时真实窗口测试自动 skip；无声明的无头边界与验证结果见
[`docs/notes/phase3-validation.md`](../../docs/notes/phase3-validation.md)。
