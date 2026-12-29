# 本地验证入口与漂移检查

本文说明统一的本地验证命令 `npm run verify` / `npm run verify:full` 与只读契约检查 `npm run check:drift`。GitHub Actions `ci.yml` 仅支持手动触发（`workflow_dispatch`），日常开发与发布前以本地验证为准；**不要运行/等待/触发 CI**。

逐项命令细节与故障排查仍见 [development.md](./development.md)，测试分层与性能口径见 [testing-and-performance.md](./testing-and-performance.md)，返回文档中心见 [docs/README.md](./README.md)。

## 1. 一条命令：`npm run verify`

| 命令 | 模式 | 用途 |
| --- | --- | --- |
| `npm run verify` | `fast`（默认） | 日常快速反馈；约十几秒到约一分钟（取决于 Go 包缓存与本机） |
| `npm run verify:full` | `full` | 发布前完整本地验证（含 `check:drift`、typed-bindings 门禁、`build:examples`、Go 全量无头、Gallery 无头与 `-race`） |
| `node scripts/verify.mjs <fast\|full> [选项]` | 任意 | 直接调用脚本并传参 |

脚本只使用 Node 标准库与已安装依赖（无新增依赖），通过 `child_process` 设置环境变量，不依赖 shell 专属语法，Windows / macOS 行为一致。任一必需步骤失败即非 0 退出；每步输出 `PASS`/`FAIL`、耗时、失败命令与输出摘要。

### 1.1 `fast` 步骤

| 步骤名 | 内容 | 备注 |
| --- | --- | --- |
| `typecheck` | `tsc -p tsconfig.json` | 等价 `npm run typecheck:examples`（示例 + core/mygoui 源码） |
| `typed-bindings-typecheck` | `tsc -p tsconfig.typed-bindings.json` | 等价 `npm run typecheck:typed-bindings`（`skipLibCheck: false` 严格校验生成 `.d.ts` 与示例 TSX） |
| `core-tests` | `node scripts/test-core.mjs` | `@mygo-tsx/core` 响应式/组件单测 |
| `mygoui-tests` | `node scripts/test-mygoui.mjs` | 参考组件库 Token/组件行为单测 |
| `drift-tests` | `node --test scripts/check-drift.test.mjs` | 漂移检查辅助函数自测 |
| `bindings-check` | `go run ./cmd/mygotsx-bindings ... --check` | typed-bindings 生成声明门禁（不写入） |
| `go-vet` | `go vet ./...` | `CGO_ENABLED=0` |
| `gofmt` | `gofmt -l .` | 期望无输出 |
| `go-build-examples` | `CGO_ENABLED=0 go build ./examples/...` | 验证 fresh clone 无需先 `npm run build:examples` 即可编译示例入口（嵌入式 TSX 源码） |
| `go-core-tests` | `go test . ./protocol ./runtime ./reconciler ./registry ./bindinggen ./cmd/mygotsx-bindings ./compiler ./quickstart -count=1 -timeout 240s` | 核心 Go 包（含公开 API 根包）+ `compiler`/`quickstart`；不覆盖 `adapter/...`、`archive`、`examples/...`（由 `full` 覆盖） |

### 1.2 `full` 步骤

| 步骤名 | 内容 | 备注 |
| --- | --- | --- |
| `drift` | `node scripts/check-drift.mjs` | 见第 2 节（含虚拟模块同步、绑定声明、版本、文档计数、相对链接） |
| `typecheck` / `typed-bindings-typecheck` / `core-tests` / `mygoui-tests` / `drift-tests` / `bindings-check` | 同 `fast` | — |
| `go-build-examples` | `CGO_ENABLED=0 go build ./examples/...` | 在 `build:examples` 之前验证 fresh clone 示例入口可编译 |
| `build-examples` | `npm run build:examples` | 构建全部参考示例产物（含 `dev-state`、Gallery、typed-bindings） |
| `go-vet` / `gofmt` | 同 `fast` | — |
| `go-test-all` | `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 全部 Go 无头测试（真实窗口/指标测试默认 skip） |
| `gallery-headless` | `CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -timeout 300s` | Gallery 无头测试单独显式步骤 |
| `go-race` | `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | 较慢；可用 `--skip=go-race` 单独跳过并在报告中注明 |

`full` 结束时打印 opt-in 指标/真实窗口 smoke 提示（脚本不会自动设置 `MYGO_TSX_*_METRICS=1` 或 `MYGO_TSX_*_WINDOW=1`），包括 Phase 4 混合 Reload 指标与 Launcher/Gallery 指标、真实窗口 smoke 命令。

### 1.3 参数

```sh
node scripts/verify.mjs fast --list
node scripts/verify.mjs fast --only=bindings-check,typed-bindings-typecheck,go-vet
node scripts/verify.mjs fast --skip=go-core-tests
node scripts/verify.mjs full --skip=go-race,gallery-headless
node scripts/verify.mjs fast --fail-fast --verbose
```

- `--skip=<step,step>`：跳过指定步骤（步骤名见 `--list`）；跳过必需步骤时请在提交/报告中注明。
- `--only=<step,step>`：只运行指定步骤。
- `--fail-fast`：首个失败即停止。
- `--verbose`：通过步骤也打印命令输出。
- `--list`：列出当前模式步骤与命令。
- 未知模式或步骤名会以退出码 2 报错并列出可用步骤。

> 提示：在 PowerShell 中直接运行 `go test` 需要 `$env:CGO_ENABLED='0'`；使用 `verify.mjs` 时环境变量由脚本为子进程设置，无需手动切换。

## 2. 契约 / 生成物漂移检查：`npm run check:drift`

`node scripts/check-drift.mjs`（`npm run check:drift`）**只读**，不写入或重写 `runtime/*_virtual.js`、示例产物或任何仓库文件；失败时非 0 退出并输出明细。子检查：

| 子检查 | 检查内容 | 失败提示/处理 |
| --- | --- | --- |
| `core-virtual` | 用与 `scripts/build-core.mjs` 相同配置在内存中打包 `packages/core/src/{index,jsx-runtime}.ts`，与 `runtime/core_virtual.js` / `runtime/jsx_runtime_virtual.js` 字节比较 | 不一致时运行 `npm run build:core` 并提交同步结果 |
| `typed-bindings` | 运行 `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check` | 不一致时运行 `npm run generate:typed-bindings` 并提交 `.d.ts` |
| `versions` | 动态读取并比较当前引擎版本：根 `package.json`、`packages/core/package.json`、`packages/cli/package.json`、`protocol/protocol.go` 的 `EngineVersion`、`packages/cli/src/constants.mjs` 的 `MIN_ENGINE_VERSION` 与 `packages/cli/src/cli.mjs` 的 `--version` 输出、`packages/core/src/meta.ts` 的 `__mygo_tsx_meta__.minEngineVersion`、`package-lock.json` 根版本；协议版本：`protocol.ProtocolVersion`、CLI `PROTOCOL_VERSION`（`packages/cli/src/constants.mjs`）、core `__mygo_tsx_meta__.protocolVersion`；另校验 `packages/mygoui-tsx/package.json` 版本是合法 semver（独立版本，不要求与核心相等） | 脚本不写死版本号；升级时同步所有位置，或如实修正检查 |
| `gallery-catalog` | 读取并求值 `examples/mygoui-tsx-gallery/src/catalog.ts` 的结构化计数；校验 `TOTAL_*` 导出、Headless 已实现页面与 `src/pages/controls/*.tsx` 文件集合一致、UIArc 已实现页面映射到存在的页面模块；再核对 `docs/notes/CURRENT.md`、`examples/mygoui-tsx-gallery/README.md`、`packages/mygoui-tsx/README.md` 中记录的已实现/总数与分组/总数 | 同步目录实现标记、页面文件与文档数字 |
| `markdown-links` | 扫描 `README.md` 与 `docs/**/*.md` 的相对 Markdown 链接（跳过围栏/行内代码、外链、scheme、纯 anchor），解析相对路径并做存在性与大小写敏感检查 | 按 `file:line: target -> resolved` 明细修复链接 |

自测：`npm run test:drift`（或 `node --test scripts/check-drift.test.mjs`）用临时目录覆盖缺失目标、大小写不一致、锚点/外链/代码块忽略、引用式链接与版本一致性辅助函数。

## 3. 与既有命令的关系

`verify` 只是对现有本地命令的统一编排，没有替代它们：

- 修改 `packages/core/src` 后仍应运行 `npm run build:core` 并提交 `runtime/*_virtual.js`；`check:drift` 只验证是否已同步。
- 只构建单个示例仍可用 `npm run build:example` / `build:dev-state` / `build:gallery` / `build:typed-bindings` 等。
- `typed-bindings` 声明改动的本地门禁为 `npm run generate:typed-bindings` 后运行 `npm run typecheck:typed-bindings` 与 `npm run check:drift`（或 `npm run verify`，其已包含 `--check` 与严格类型检查）。
- 真实窗口 smoke（`MYGO_TSX_*_WINDOW=1`）与性能/长稳指标（`MYGO_TSX_*_METRICS=1`）保持 opt-in，命令见 [testing-and-performance.md](./testing-and-performance.md) 与各示例 README。
- 新增验证/检查脚本在提交前应保持 `npm run verify`、`npm run check:drift` 与 `npm run test:drift` 全部通过。

## 4. 已知边界

- `fast` 的 Go 范围有意排除 `adapter/...`、`archive` 与 `examples/...`（但包含 `compiler` 与 `quickstart` 以覆盖 quickstart/TransformFS）；其余在 `full` 的 `go test ./...` 中覆盖。
- `gallery-headless` 与 `go-test-all` 都会覆盖 Gallery 包，`full` 保留显式 Gallery 步骤以便在摘要中单独看到结果；可用 `--skip=gallery-headless` 避免重复。
- 版本检查只覆盖当前仓库真实存在的版本定义；文档正文中的版本叙述与 `CHANGELOG.md` 仍由发布流程人工同步。
- Markdown 检查只校验相对路径目标存在（含大小写），不校验页面内 anchor 标题是否存在，也不检查外部 URL 可达性。
