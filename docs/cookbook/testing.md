# 测试

适用于：给 TSX 界面写无头集成测试（真实 CLI 构建 + `ui.NewTester`）、按需运行 Gallery/真实窗口 smoke，以及选择合适的本地验证命令。

测试分层、性能口径与 opt-in 开关见 [testing-and-performance.md](../testing-and-performance.md)；统一验证入口见 [verification.md](../verification.md)；开发命令集合见 [development.md](../development.md)。

## 1. 无头集成测试（推荐日常回归）

`ui.NewTester(view, w, h)` 在 CPU 渲染器中构建界面；用真实 Go CLI（`go run ./cmd/mygotsx build` / `cmd/mygotsx` 构建函数）构建 TSX 产物，再通过 `Engine.Load` 加载，用 `Click`/`Focus`/`Type`/`Frame`/`Advance` 驱动并断言文本、无障碍树与像素。参考实现：[`examples/counter/counter_test.go`](../../examples/counter/counter_test.go)、[`examples/typed-bindings/typed_bindings_test.go`](../../examples/typed-bindings/typed_bindings_test.go)。

最小示例（放在 `examples/counter` 或你自己的 `_test.go` 中；`repoRoot` 可换成你的仓库定位）：

```go
package main

import (
    "context"
    "os/exec"
    "path/filepath"
    "runtime"
    "testing"
    "time"

    "github.com/egoist/mygo/ui"
    mygotsx "mygotsx"
)

func repoRoot(t *testing.T) string {
    t.Helper()
    _, file, _, ok := runtime.Caller(0)
    if !ok {
        t.Fatal("cannot locate test file")
    }
    return filepath.Clean(filepath.Join(filepath.Dir(file), "..", ".."))
}

func TestCounterHeadless(t *testing.T) {
    root := repoRoot(t)
    out := filepath.Join(t.TempDir(), "ui.js")
    // Use the Go toolchain to run the Go CLI; no Node/npm required.
    cmd := exec.Command("go", "run", "./cmd/mygotsx", "build",
        filepath.Join(root, "examples", "counter", "src", "ui.tsx"),
        "--outfile", out,
    )
    cmd.Dir = root
    if output, err := cmd.CombinedOutput(); err != nil {
        t.Fatalf("Go CLI build failed: %v\n%s", err, output)
    }

    src, err := mygotsx.FromFile(out)
    if err != nil {
        t.Fatal(err)
    }
    eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
    ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "counter-test"})
    if err != nil {
        t.Fatal(err)
    }

    tt := ui.NewTester(func() { ins.Render() }, 520, 480)
    defer tt.Close()

    wait := func(what string, cond func() bool) {
        t.Helper()
        deadline := time.Now().Add(3 * time.Second)
        for {
            tt.Frame()
            if cond() {
                return
            }
            if err := ins.Err(); err != nil {
                t.Fatalf("waiting for %s: instance error: %v", what, err)
            }
            if time.Now().After(deadline) {
                t.Fatalf("timed out waiting for %s; texts=%q", what, tt.Texts())
            }
            time.Sleep(5 * time.Millisecond)
        }
    }

    wait("initial render", func() bool {
        return tt.HasExactText("mygo-tsx Counter") && tt.HasExactText("Count: 0")
    })

    if err := tt.Click("Increment"); err != nil {
        t.Fatal(err)
    }
    wait("increment", func() bool { return tt.HasExactText("Count: 1") })

    if err := ins.Close(); err != nil {
        t.Fatal(err)
    }
    tt.Frame() // 驱动 UI 清理排空
    select {
    case <-ins.Done():
    case <-time.After(2 * time.Second):
        t.Fatal("Done timeout")
    }
    if ins.Err() != nil {
        t.Fatalf("unexpected instance error: %v", ins.Err())
    }
}
```

要点：

- 每次 `Engine.Load` 需要独立的 `Instance`；`ui.NewTester` 的 view 回调里调用 `ins.Render()`，驱动交互后调用 `tt.Frame()`（或循环等待至条件成立）。
- `tt.Click(label)` / `tt.Focus(label)` 使用可访问名称；`tt.Type(text)` 输入；`tt.Advance(d)` 推进动画；`tt.Resize(w, h)` 改变尺寸。`Close()` 后记得 `tt.Frame()` 再等 `ins.Done()`。
- 仓库内示例共用 `mygotsx/internal/testwait`（`Wait`/`ClickAndWait`/`WaitFrames`/`WaitClose`）；外部项目复制上面的 `wait` 循环即可。
- 测试失败时查看 `ins.Err()` 与 `tt.Texts()`；错误分类见 [errors-diagnostics.md](./errors-diagnostics.md)。

## 2. Gallery / 真实窗口 opt-in smoke

```sh
# Gallery 无头（默认运行，不需要显示器）
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -v -timeout 300s

# 只跑 Gallery 主无头回归
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run '^TestGalleryHeadless$' -count=1 -v

# 真实窗口 GPU/交互/Reload/IME smoke（需要桌面会话；默认 skip）
MYGO_TSX_SMOKE_WINDOW=1 go test ./examples/smoke-window -run TestRealWindowSmoke -count=1 -v -timeout 180s
MYGO_TSX_GALLERY_WINDOW=1 CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestRealWindowGallery -count=1 -v -timeout 120s

# Phase 4 混合 Reload 长稳/指标（opt-in；默认全量仍跑 30 轮无泄漏断言）
MYGO_TSX_PHASE4_METRICS=1 CGO_ENABLED=0 go test . -run 'TestPhase4MetricsOptIn|TestPhase4MixedReloadStability' -count=1 -v -timeout 240s
```

PowerShell 用 `$env:MYGO_TSX_SMOKE_WINDOW='1'` 等设置环境变量；真实窗口 smoke 与性能指标默认 `t.Skip`，`go test ./...` 不会挂起。性能/长稳指标（`MYGO_TSX_*_METRICS=1`）的开关与口径见 [testing-and-performance.md](../testing-and-performance.md) 与各示例 README。

## 3. 本地验证入口

```sh
go run ./cmd/verify fast   # typecheck、typed-bindings 严格类型检查、core/mygoui 单测、漂移自测、bindings --check、go vet、gofmt、Go 核心包
go run ./cmd/verify full   # 发布前：含 check-drift、示例构建检查（dev-state/Gallery/typed-bindings）、go test ./...、Gallery、-race（可 --skip=go-race）
go run ./cmd/check-drift   # 只读契约/生成物/文档链接/版本/文档计数检查
go test ./internal/drift/... -count=1  # 漂移检查辅助函数自测
go tool tsgo -p tsconfig.typed-bindings.json  # 生成 .d.ts 的 skipLibCheck=false 严格类型门禁
go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts  # 修改绑定 Go 源码后重新生成声明
```

`fast` 默认不运行示例构建检查、各示例无头/真实窗口测试、`adapter`/`compiler`/`archive` 与 `-race`；`full` 覆盖这些无头项与 `check-drift`。逐步骤说明与 `--skip`/`--only`/`--fail-fast`/`--list` 用法见 [verification.md](../verification.md)。**不要运行/等待/触发 GitHub Actions CI**（`ci.yml` 仅手动触发）。

## 4. 限制

- 无头 `ui.NewTester` 不覆盖真实窗口主循环、GPU 合成、OS 输入法/焦点行为与系统级资源；这些必须用真实窗口 opt-in smoke 在有桌面环境验证（当前以 Windows 实机为主，macOS/Linux 需补充）。
- 指标结果依赖机器与负载；基线数字与测量口径见 [testing-and-performance.md](../testing-and-performance.md)，不要用单次无头计时替代真实 GPU 帧观测。
- 真实窗口/指标测试依赖环境变量与桌面环境，默认跳过是预期行为；缺少对应环境时在交付记录中注明未验证。
