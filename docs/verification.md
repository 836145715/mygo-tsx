# 本地验证入口与漂移检查

本文说明统一的本地验证命令 `go run ./cmd/verify fast|full` 与只读契约检查 `go run ./cmd/check-drift`。仓库已完全 Go-only：不需要 `npm install`、`node_modules`、`tsc` 或 Node 脚本。GitHub Actions `ci.yml` 仅支持手动触发（`workflow_dispatch`），日常开发与发布前以本地验证为准；**不要运行/等待/触发 CI**。

逐项命令细节与故障排查仍见 [development.md](./development.md)，测试分层与性能口径见 [testing-and-performance.md](./testing-and-performance.md)，返回文档中心见 [docs/README.md](./README.md)。

## 1. 一条命令：`go run ./cmd/verify`

| 命令 | 模式 | 用途 |
| --- | --- | --- |
| `go run ./cmd/verify` | `fast`（默认） | 日常快速反馈；约十几秒到约一分钟（取决于 Go 包缓存与本机） |
| `go run ./cmd/verify fast` | `fast` | 显式快速模式 |
| `go run ./cmd/verify full` | `full` | 发布前完整本地验证（含 `check-drift`、typed-bindings 门禁、示例构建检查、Go 全量无头、Gallery 无头与 `-race`） |

验证入口是纯 Go 命令（`cmd/verify` 编排，漂移检查与构建辅助位于 `internal/drift`、`internal/corebuild`），不依赖 Node、shell 专属语法或 npm；任一必需步骤失败即非 0 退出；每步输出 `PASS`/`FAIL`、耗时、失败命令与输出摘要。

### 1.1 `fast` 步骤

| 步骤名 | 内容 | 备注 |
| --- | --- | --- |
| `typecheck` | `go tool tsgo -p tsconfig.json` | 示例 + core/mygoui 源码 TSX 类型检查（`tsgo` 由 `go.mod` tool 指令锁定） |
| `typed-bindings-typecheck` | `go tool tsgo -p tsconfig.typed-bindings.json` | `skipLibCheck: false` 严格校验生成 `.d.ts` 与示例 TSX |
| `core-tests` | `go test ./packages/core/test -count=1` | `@mygo-tsx/core` 响应式/组件单测（Go + moejs，无 Node） |
| `mygoui-tests` | `go test ./packages/mygoui-tsx/test -count=1` | 参考组件库 Token/组件行为单测（Go + moejs，无 Node） |
| `drift-tests` | `go test ./internal/drift/... -count=1` | 漂移检查辅助函数自测 |
| `bindings-check` | `go run ./cmd/mygotsx-bindings ... --check` | typed-bindings 生成声明门禁（不写入） |
| `go-vet` | `go vet ./...` | `CGO_ENABLED=0` |
| `gofmt` | `gofmt -l .` | 期望无输出 |
| `go-build-examples` | `CGO_ENABLED=0 go build ./examples/...` | 验证 fresh clone 无需预构建即可编译示例入口（嵌入式 TSX 源码） |
| `go-core-tests` | `go test . ./protocol ./runtime ./sourcemap ./reconciler ./registry ./bindinggen ./cmd/mygotsx-bindings ./compiler ./quickstart -count=1 -timeout 240s` | 核心 Go 包（含公开 API 根包与 `sourcemap`）+ `compiler`/`quickstart`；不覆盖 `adapter/...`、`archive`、`examples/...`（由 `full` 覆盖） |

### 1.2 `full` 步骤

| 步骤名 | 内容 | 备注 |
| --- | --- | --- |
| `drift` | `CGO_ENABLED=0 go run ./cmd/check-drift` | 见第 2 节（含虚拟模块同步、绑定声明、版本、文档计数、相对链接） |
| `typecheck` | `go tool tsgo -p tsconfig.json` | 同 `fast` |
| `typed-bindings-typecheck` | `go tool tsgo -p tsconfig.typed-bindings.json` | 同 `fast` |
| `core-tests` / `mygoui-tests` | `go test ./packages/core/test -count=1` / `go test ./packages/mygoui-tsx/test -count=1` | 同 `fast` |
| `drift-tests` | `go test ./internal/drift/... -count=1` | 同 `fast` |
| `bindings-check` | `go run ./cmd/mygotsx-bindings ... --check` | 同 `fast` |
| `go-build-examples` | `CGO_ENABLED=0 go build ./examples/...` | 验证 fresh clone 示例入口可编译 |
| `go-vet` / `gofmt` | 同 `fast` | `CGO_ENABLED=0 go vet ./...` / `gofmt -l .` 必须为空 |
| `mygotsx-smoke` | `CGO_ENABLED=0 go run ./cmd/mygotsx --version` | Go CLI 版本冒烟（预期输出 `0.4.0`） |
| `go-test-all` | `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 全部 Go 无头测试（含 `packages/*/test` 的 JS 单测、真实窗口/指标测试默认 skip） |
| `gallery-headless` | `CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -timeout 300s` | Gallery 无头测试单独显式步骤 |
| `go-race` | `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | 较慢；可用 `--skip=go-race` 单独跳过并在报告中注明 |

`full` 结束时打印 opt-in 指标/真实窗口 smoke 提示（`verify` 不会自动设置 `MYGO_TSX_*_METRICS=1` 或 `MYGO_TSX_*_WINDOW=1`），包括 Phase 4 混合 Reload 指标与 Launcher/Gallery 指标、真实窗口 smoke 命令。

### 1.3 参数

```sh
go run ./cmd/verify fast --list
go run ./cmd/verify fast --only=bindings-check,typed-bindings-typecheck,go-vet
go run ./cmd/verify fast --skip=go-core-tests
go run ./cmd/verify full --skip=go-race,gallery-headless
go run ./cmd/verify fast --fail-fast --verbose
```

- `--skip=<step,step>`：跳过指定步骤（步骤名见 `--list`）；跳过必需步骤时请在提交/报告中注明。
- `--only=<step,step>`：只运行指定步骤。
- `--fail-fast`：首个失败即停止。
- `--verbose`：通过步骤也打印命令输出。
- `--list`：列出当前模式步骤与命令。
- 未知模式或步骤名会以退出码 2 报错并列出可用步骤。

> 提示：在 PowerShell 中直接运行 `go test` 需要 `$env:CGO_ENABLED='0'`；使用 `go run ./cmd/verify` 时环境变量由验证命令为子进程设置，无需手动切换。

## 2. 契约 / 生成物漂移检查：`go run ./cmd/check-drift`

`go run ./cmd/check-drift` **只读**，不写入或重写 `runtime/*_virtual.js`、示例产物或任何仓库文件；失败时非 0 退出并输出明细。子检查：

| 子检查 | 检查内容 | 失败提示/处理 |
| --- | --- | --- |
| `core-virtual` | 按与 `cmd/build-core` 相同配置在内存中打包 `packages/core/src/{index,jsx-runtime}.ts`，与 `runtime/core_virtual.js` / `runtime/jsx_runtime_virtual.js` 字节比较（也等价于 `go run ./cmd/build-core -check`） | 不一致时运行 `go run ./cmd/build-core` 并提交同步结果 |
| `typed-bindings` | 运行 `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check` | 不一致时重新运行生成命令（不带 `--check`）并提交 `.d.ts` |
| `versions` | 动态读取并比较当前引擎版本：`protocol/protocol.go` 的 `EngineVersion`、`cmd/mygotsx` 的 `--version` 输出、`packages/core/src/meta.ts` 的 `__mygo_tsx_meta__.minEngineVersion` 等 Go/core 源定义；协议版本：`protocol.ProtocolVersion`、`packages/core/src/meta.ts` 的 `__mygo_tsx_meta__.protocolVersion` 等。npm 元数据（`package.json` / `package-lock.json`）已删除，不再参与版本检查 | 工具不写死版本号；升级时同步所有真实版本定义，或如实修正检查 |
| `export-parity` / `gallery-catalog` | 校验组件库导出面/类型声明一致性与 `examples/mygoui-tsx-gallery/src/catalog.ts` 的结构化计数（`TOTAL_*`、Headless/UIArc 页面集合与 `src/pages/controls/*.tsx` 文件集合一致），并核对 `docs/notes/CURRENT.md`、`examples/mygoui-tsx-gallery/README.md`、`packages/mygoui-tsx/README.md` 中记录的已实现/总数 | 同步目录实现标记、页面文件与文档数字 |
| `markdown-links` | 扫描 `README.md` 与 `docs/**/*.md` 的相对 Markdown 链接（跳过围栏/行内代码、外链、scheme、纯 anchor），解析相对路径并做存在性与大小写敏感检查 | 按 `file:line: target -> resolved` 明细修复链接 |

自测：`go test ./internal/drift/... -count=1` 覆盖缺失目标、大小写不一致、锚点/外链/代码块忽略、引用式链接与版本一致性辅助函数。

## 3. 与既有命令的关系

`verify` 只是对现有本地命令的统一编排，没有替代它们：

- 修改 `packages/core/src` 后仍应运行 `go run ./cmd/build-core` 并提交 `runtime/*_virtual.js`；`check-drift` / `build-core -check` 只验证是否已同步。
- 构建单个示例可用 `go run ./cmd/mygotsx build <entry> --outfile <out>`（例如 `examples/counter`、`examples/dev-state`、`examples/mygoui-tsx-gallery`、`examples/typed-bindings`）。
- `typed-bindings` 声明改动的本地门禁为重新运行 `go run ./cmd/mygotsx-bindings ...` 后执行 `go tool tsgo -p tsconfig.typed-bindings.json` 与 `go run ./cmd/check-drift`（或 `go run ./cmd/verify fast`，其已包含 `--check` 与严格类型检查）。
- 真实窗口 smoke（`MYGO_TSX_*_WINDOW=1`）与性能/长稳指标（`MYGO_TSX_*_METRICS=1`）保持 opt-in，命令见 [testing-and-performance.md](./testing-and-performance.md) 与各示例 README。
- 新增验证/检查逻辑应接入 Go 命令与测试（`cmd/verify`、`cmd/check-drift`、`internal/drift`），保持 `go run ./cmd/verify fast|full`、`go run ./cmd/check-drift` 与 `go test ./internal/drift/...` 全部通过；不再新增 Node/npm 脚本。

## 4. 已知边界

- `fast` 的 Go 范围有意排除 `adapter/...`、`archive` 与 `examples/...`（但包含 `compiler` 与 `quickstart` 以覆盖 quickstart/TransformFS，以及 `packages/core/test`、`packages/mygoui-tsx/test` 的 JS 单测）；其余在 `full` 的 `go test ./...` 中覆盖。
- `gallery-headless` 与 `go-test-all` 都会覆盖 Gallery 包，`full` 保留显式 Gallery 步骤以便在摘要中单独看到结果；可用 `--skip=gallery-headless` 避免重复。
- 版本检查只覆盖当前仓库真实存在的版本定义；文档正文中的版本叙述与 `CHANGELOG.md` 仍由发布流程人工同步。
- Markdown 检查只校验相对路径目标存在（含大小写），不校验页面内 anchor 标题是否存在，也不检查外部 URL 可达性。
- `packages/cli` 与 npm 元数据（`package.json` / `package-lock.json`）已删除；Node 时代的 `scripts/*.mjs` / `package.json` 命令已被 Go 命令取代，历史 notes 中出现的旧命令仅作历史记录。
- `full` 不再包含 Node 时代的 `build-examples` 步骤；Go CLI 构建链路由 `cmd/mygotsx`、示例 Go 测试及 `go-build-examples` 覆盖（`go test ./...` / `go-race` 会实际调用 Go CLI 构建 TSX）。
