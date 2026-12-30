# 本地验证入口与漂移检查

本文是 `go run ./cmd/verify fast|full` 与只读契约检查 `go run ./cmd/check-drift` 的唯一命令参考。仓库完全 Go-only：不需要 `npm install`、`node_modules`、`tsc` 或 Node 脚本。GitHub Actions `ci.yml` 仅手动触发（`workflow_dispatch`），日常与发布前以本地验证为准；**不要运行/等待/触发 CI**。

开发流程、Schema/代码生成强制流程与故障排查见 [development.md](./development.md)（生成域清单与 recipes 在 §4，索引见 [schema/README.md](../schema/README.md)），测试分层与性能口径见 [testing-and-performance.md](./testing-and-performance.md)，文档中心见 [docs/README.md](./README.md)。

## 1. 一条命令：`go run ./cmd/verify`

| 命令 | 模式 | 用途 |
| --- | --- | --- |
| `go run ./cmd/verify` | `fast`（默认） | 日常快速反馈（12 步）；耗时取决于 Go 包缓存与本机 |
| `go run ./cmd/verify fast` | `fast` | 显式快速模式 |
| `go run ./cmd/verify full` | `full` | 发布前完整本地验证（9 步，去重；含 `check-drift`、typed-bindings 门禁、示例构建检查、Go 全量无头含 Gallery 与 TSX 示例构建、`-race`） |
| `go run ./cmd/verify full --skip=go-race` | `full`（不跑 race） | 快速发布前预检：保留全部非 race 检查与全量无头测试，跳过最慢的 `-race` |

验证入口是纯 Go 命令（`cmd/verify` 编排，漂移检查在 `internal/drift`、构建在 `internal/corebuild`），跨平台通过 `os/exec` 运行；任一选中步骤失败即非 0 退出，每步输出 `PASS`/`FAIL`、耗时、失败命令与截断输出摘要。`full` 对每个测试包/检查只运行一次（`go-test-all` 已覆盖的套件不在单独步骤重复执行，`typed-bindings --check` 由 `drift` 覆盖），默认以 `--jobs=min(4, NumCPU)` 并行独立步骤，重型屏障步骤（`go-test-all`、`go-race`、`go-build-examples-tsx`、`go-core-tests`）独占运行。

### 1.1 `fast` 步骤（共 12 步，按执行顺序）

| 步骤名 | 内容 | 备注 |
| --- | --- | --- |
| `drift` | `CGO_ENABLED=0 go run ./cmd/check-drift` | 快速捕获生成物过期/手改（11 项只读漂移检查，见第 2 节）；输出始终显示 |
| `typecheck` | `go tool tsgo -p tsconfig.json` | 示例 + core/mygoui 源码 TSX 类型检查（`tsgo` 由 `go.mod` tool 指令锁定） |
| `typed-bindings-typecheck` | `go tool tsgo -p tsconfig.typed-bindings.json` | `skipLibCheck: false` 严格校验生成 `.d.ts` 与示例 TSX |
| `core-tests` | `go test ./packages/core/test -count=1` | `@mygo-tsx/core` 单测（Go + moejs，`CGO_ENABLED=0`） |
| `mygoui-tests` | `go test ./packages/mygoui-tsx/test -count=1` | 参考组件库 Token/组件单测（Go + moejs） |
| `drift-tests` | `go test ./internal/drift/... -count=1` | 漂移检查自测 |
| `bindings-check` | `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check` | typed-bindings 声明门禁（不写入） |
| `go-vet` | `CGO_ENABLED=0 go vet ./...` | Go 静态检查 |
| `gofmt` | `gofmt -l .` | 期望无输出（直接执行 `gofmt`） |
| `go-build-examples` | `CGO_ENABLED=0 go build ./examples/...` | fresh clone 无需预构建即可编译示例入口 |
| `go-build-examples-tsx` | `CGO_ENABLED=0 go test ./cmd/mygotsx -run ^TestCLIExamplesBuild$ -count=1` | Go CLI 构建全部示例 TSX 入口（含 `examples/smoke-window`）；内部子测试并行构建，并发上限 `min(4, GOMAXPROCS)` |
| `go-core-tests` | `go test . ./protocol ./runtime ./sourcemap ./reconciler ./registry ./bindinggen ./cmd/mygotsx-bindings ./compiler ./quickstart ./internal/iconcodegen -count=1 -timeout 240s` | 核心 Go 包 + `compiler`/`quickstart` + `internal/iconcodegen`（含图标生成物同步测试）；不含 `adapter/...`、`archive`、`devbridge`、`examples/...` |

`fast` 的 `go-build-examples-tsx` 与 `go-core-tests` 是重型屏障步骤，`--jobs>1` 时也会等待此前并行步骤结束后独占运行。

### 1.2 `full` 步骤（共 9 步，去重后）

`full` 不再单独重复运行 `go-test-all` 已覆盖的套件：`core-tests`、`mygoui-tests`、`drift-tests`、`go-build-examples-tsx`（`cmd/mygotsx` 的 `TestCLIExamplesBuild`）与 `gallery-headless` 均只由 `go-test-all` 运行一次；`bindings-check` 与 `drift` 的 `typed-bindings` 子检查完全相同，故由 `drift` 覆盖一次。每个测试包/检查仍全部执行，失败明细在 `go-test-all` 输出中按包/子测试定位。

| 步骤名 | 内容 | 备注 |
| --- | --- | --- |
| `drift` | `CGO_ENABLED=0 go run ./cmd/check-drift` | 见第 2 节，11 项含 `typed-bindings --check`（覆盖原 `bindings-check`）；输出始终显示 |
| `typecheck` / `typed-bindings-typecheck` | 同 `fast` | 类型检查（两个 tsconfig 独立并发） |
| `go-build-examples` | `CGO_ENABLED=0 go build ./examples/...` | 示例 Go 入口编译（不写入仓库） |
| `go-vet` / `gofmt` | 同 `fast` | 静态检查与格式 |
| `mygotsx-smoke` | `CGO_ENABLED=0 go run ./cmd/mygotsx --version` | Go CLI 版本冒烟 |
| `go-test-all` | `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 全部 Go 无头测试（真实窗口/指标测试默认 skip）；一次覆盖 `packages/core/test`、`packages/mygoui-tsx/test`、`internal/drift/...`、`examples/mygoui-tsx-gallery`（原 `gallery-headless`）、`cmd/mygotsx`（含 `TestCLIExamplesBuild`，原 `go-build-examples-tsx`）、`internal/iconcodegen` 等所有包 |
| `go-race` | `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | 全量竞态测试；默认执行、最慢（基线机约 6 分钟）；可用 `--skip=go-race` 跳过并在报告中注明 |

`full` 不包含 `fast` 的 `go-core-tests` 步骤；其覆盖范围由 `go-test-all` 包含。

`full` 结束时打印 opt-in 检查提示（Phase 4/Launcher/Gallery 指标与真实窗口 smoke；`verify` 不会自动设置 `MYGO_TSX_*_METRICS=1` 或 `MYGO_TSX_*_WINDOW=1`，PowerShell 用 `$env:NAME='1'`）。完整 opt-in 命令与口径见 [testing-and-performance.md](./testing-and-performance.md)。

**计时提示**：`go-race` 占 `full` 绝大部分耗时；`verify full --skip=go-race` 适合作为提交前快速预检（仍覆盖全部漂移/类型/构建/无头测试检查），最终发布前再运行完整 `verify full`。`--jobs=N` 只并行独立步骤，`go-test-all` 与 `go-race` 始终独占运行；默认 `--jobs=min(4, NumCPU)`，小机器/内存紧张可用 `--jobs=1` 完全串行。

### 1.3 参数

```sh
go run ./cmd/verify fast --list
go run ./cmd/verify fast --jobs=2
go run ./cmd/verify fast --only=bindings-check,typed-bindings-typecheck,go-vet
go run ./cmd/verify fast --skip=go-core-tests
go run ./cmd/verify full --skip=go-race
go run ./cmd/verify full --skip=go-race --jobs=4
go run ./cmd/verify fast --fail-fast --verbose
```

- `--jobs=<n>`（或 `--jobs <n>`）：独立步骤最大并行数，正整数；默认 `0`=自动 `min(4, NumCPU)`。顺序/汇总始终按步骤选择顺序输出（并行时完成日志可能乱序先后到达，但摘要与失败列表保持确定顺序）；重型步骤（`go-test-all`、`go-race`、`go-build-examples-tsx`、`go-core-tests`）作为屏障独占运行，不与其它步骤并行。
- `--skip=<step,step>`（或 `--skip <step,step>`）：跳过指定步骤；跳过必需步骤时请在提交/报告中注明。
- `--only=<step,step>`（或空格形式）：只运行指定步骤；与 `--skip` 同时给出时先按 `--only` 过滤再跳过。
- `--fail-fast`：首个失败即停止；已启动的并行步骤会完成，不再启动新步骤，摘要列出未运行步骤。
- `--verbose` / `-v`：通过步骤也打印命令输出。
- `--list`：列出当前所选模式的步骤名与命令。
- `--help` / `-h`：打印用法。
- 未知参数、未知步骤、非法 `--jobs`（0/负数/非整数/空）或空列表（如 `--only=`）以退出码 2 报错并列出可用步骤；未选中任何步骤时提示 `no steps selected` 并返回 0。
- 在 PowerShell 直接运行 `go test` 需 `$env:CGO_ENABLED='0'`；`go run ./cmd/verify` 会为子进程设置所需环境变量。

## 2. 契约 / 生成物漂移检查：`go run ./cmd/check-drift`

`go run ./cmd/check-drift` **只读**，不写入 `runtime/*_virtual.js`、示例产物或任何仓库文件；失败时退出码 1 并输出明细，未知参数退出码 2（支持 `--help`/`-h`）。按以下顺序执行 11 项子检查：

| 子检查 | 检查内容 | 失败处理 |
| --- | --- | --- |
| `core-virtual` | 委托 `CGO_ENABLED=0 go run ./cmd/build-core -check`，比较内存打包结果与 `runtime/core_virtual.js` / `runtime/jsx_runtime_virtual.js` | 运行 `go run ./cmd/build-core` 并提交同步结果 |
| `typed-bindings` | 委托 `CGO_ENABLED=0 go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts --check` | 去掉 `--check` 重新生成并提交 |
| `componentgen` | 委托 `internal/codegen/componentgen`（等同 `go run ./cmd/componentgen -check`）：校验 `schema/components/*.json` 单一来源与生成的 `packages/mygoui-tsx` barrel、声明壳/类型拆分、Gallery catalog/页面注册表及文档计数 token 同步，并检查清单覆盖与模块导出 | 运行 `go run ./cmd/componentgen`（文档计数用 `-update-docs`）重新生成并提交 |
| `versions` | 比较引擎/协议版本源：`protocol/protocol.go`（`EngineVersion`/`ProtocolVersion`）、`packages/core/src/meta.ts`（`minEngineVersion`/`protocolVersion`）、`cmd/mygotsx/workspace.go`（`minEngineVer`/`protocolVersion`）、`cmd/mygotsx/run.go`（`--version` 输出）、`cmd/mygotsx/args.go`（meta 注释）；引擎源彼此一致、协议源彼此一致 | 同步所有真实版本定义（不检查 docs/CHANGELOG 叙述） |
| `gallery-catalog` | 解析 `examples/mygoui-tsx-gallery/src/catalog.ts` 的 `HEADLESS_GROUPS`/`UIARC_GROUPS`/`BLOCK_GROUPS`/`SCREEN_GROUPS`/`ICON_GROUPS` 与 `SECTIONS`；通过 esbuild Go transform + moejs 实际求值 `catalog.ts`，校验 `TOTAL_*` 由对应分组 `.reduce()` 派生结果、已实现页面与 `src/pages/controls/*.tsx` 及 `UIARC_MODULE_MAP`（含映射值回退）一致；核对 `docs/notes/CURRENT.md` 的 Headless/UIArc 已实现/总数，以及 `examples/mygoui-tsx-gallery/README.md`、`packages/mygoui-tsx/README.md` 的已实现/总数与各分区组数/总数 | 同步 catalog、页面文件与文档计数 |
| `bridge` | 校验 `schema/bridge.json` 单一来源与生成物 `packages/core/src/bridge.d.ts`、`packages/core/test/bridge-stub.generated.mjs`、`reconciler/bridge_contract.generated.go`、`reconciler/bridge_contract.generated_test.go` 同步，并比对 `runtime/bridge.js` 导出、生成声明/stub/Go contract 接口与 `reconciler/bridge.go` 的 `bridgeHost`/`bridgeAsyncHost` 方法集 | 运行 `go run ./cmd/bridgegen` 重新生成并提交，或同步桥接方法集 |
| `stylegen` | 委托 `internal/stylegen`（等同 `go run ./cmd/stylegen -check`）：校验 `schema/native/styles.json` 单一来源与生成物 `adapter/mygo/style_generated.go`、`adapter/mygo/style_generated_test.go`、`packages/core/src/style.generated.d.ts` 同步，并比对 TS `StyleSpec`/`ConstantStyleSpec` 键、adapter encoder 与 schema 声明的属性/状态/enter-exit 集合 | 运行 `go run ./cmd/stylegen` 重新生成并提交，或同步样式键与 encoder |
| `nativegen` | 委托 `internal/nativegen`（等同 `go run ./cmd/nativegen -check`）：校验 `schema/native/{props,events,aria}.json` 单一来源与生成物 `adapter/mygo/{props,events,aria}_generated.go` 表/测试、`packages/core/src/{props,events,aria}.generated.d.ts` 声明同步，并检查 `packages/core/index.d.ts` 对 `CommonProps`/`EventPayload` 的生成声明接线 | 运行 `go run ./cmd/nativegen` 重新生成并提交，或修正 `index.d.ts` 接线 |
| `export-parity` | 比较源码 barrel 与手写 `.d.ts`：`@mygo-tsx/core`（`src/index.ts` vs `index.d.ts`，允许仅声明类型清单）、`@mygo-tsx/core/jsx-runtime`（允许 `JSX`）、`@mygo-tsx/core/hmr`（`src/hmr/api.ts` vs `hmr.d.ts`，3/3）、`@mygo-tsx/core bridge`（`runtime/bridge.js` vs `src/bridge.d.ts`，37/37）、`mygoui-tsx`；运行时值导出双向比对 | 同步源码导出与 `.d.ts` |
| `decoupling` | 解耦守卫：扫描 `packages/core/src` 非测试 TS/TSX、`adapter/mygo`/`compiler`/`reconciler`/`runtime`/`protocol`/`quickstart`/`registry` 与根包非测试 Go 源码，禁止注释外的 `mygoui` 引用（import/require 路径、标识符、字符串/包路径）；要求 `packages/mygoui-tsx` 非测试 TS/TSX（`src/**` 与根声明）仅引用 `@mygo-tsx/core`（含子路径）与包内相对模块，不引用 Go/adapter 路径或越界相对路径；注释与测试文件/目录不计（无逐文件 allowlist） | 移除核心源码对 `mygoui-tsx` 的依赖，或修正 `mygoui-tsx` 源码导入 |
| `markdown-links` | 扫描根 `README.md` 与 `docs/**/*.md` 的内联/图片/引用式相对链接；跳过代码、外部 scheme、根绝对路径与纯 `#anchor`；去掉 `#anchor`/`?query` 并 URL 解码后按文件相对解析，逐段大小写敏感检查存在性 | 按 `file:line: target -> resolved (reason)` 修复 |

自测：`go test ./internal/drift/... -count=1` 覆盖缺失目标、大小写不一致、锚点/外链/代码块忽略、引用式链接、版本一致性、导出面、解耦守卫、生成物 `Code generated ... DO NOT EDIT` header 与 catalog 辅助函数。

`iconcodegen` 不在上述 11 项子检查中（保持 `check-drift` 计数 11/11）：图标生成物由 `go run ./cmd/iconcodegen -check` 与 `go test ./internal/iconcodegen -count=1`（`TestGeneratedFilesAreUpToDate`）校验；`verify fast` 的 `go-core-tests` 已包含 `./internal/iconcodegen`，`verify full` 的 `go-test-all` 也覆盖。

## 3. 与其他本地命令的关系

`verify` 只是对现有本地命令的统一编排；Schema 单一来源、生成物清单、硬规则与变更 recipes 的统一说明见 [development.md §4](./development.md) 与 [schema/README.md](../schema/README.md)。

- `verify fast` 的 `drift` 步骤运行 `go run ./cmd/check-drift`（11 项），因此生成物过期/手改在快速验证即失败（含 `bridge`/`componentgen`/`stylegen`/`nativegen`/`core-virtual`/`typed-bindings`；`iconcodegen` 由同一轮的 `go-core-tests` 覆盖）；`check-drift` 约 1–5 秒（取决于 Go 构建缓存）。
- 修改 `packages/core/src` 后运行 `go run ./cmd/build-core` 并提交 `runtime/*_virtual.js`；`check-drift` / `build-core -check` 只验证同步。
- 构建单个示例用 `go run ./cmd/mygotsx build <entry> --outfile <out>`（如 `examples/counter`、`examples/dev-state`、`examples/mygoui-tsx-gallery`、`examples/typed-bindings`）。
- 修改 typed-bindings Go 源码后重新运行 `go run ./cmd/mygotsx-bindings --pkg ./examples/typed-bindings/bindings --out examples/typed-bindings/src/host-bindings.d.ts`，再执行 `go tool tsgo -p tsconfig.typed-bindings.json` 与 `go run ./cmd/check-drift`（或 `go run ./cmd/verify fast`）。
- 修改原生样式键或 adapter 样式映射后运行 `go run ./cmd/stylegen` 重新生成 Go 分发表/测试与 TS 声明并提交，再执行 `go run ./cmd/stylegen -check` 与 `go run ./cmd/check-drift`。
- 修改原生 props/events/ARIA schema 或 adapter 属性映射后运行 `go run ./cmd/nativegen` 重新生成 Go 表/测试与 TS 声明并提交，再执行 `go run ./cmd/nativegen -check` 与 `go run ./cmd/check-drift`。
- 修改图标快照或生成逻辑后运行 `go run ./cmd/iconcodegen` 并提交 `packages/mygoui-tsx/src/uiarc/icons.generated.ts` 与 `types.d.ts` 的 `UIArcIconName` union，再执行 `go run ./cmd/iconcodegen -check` 与 `go test ./internal/iconcodegen -count=1`。
- 真实窗口 smoke（`MYGO_TSX_*_WINDOW=1`）与性能/长稳指标（`MYGO_TSX_*_METRICS=1`）保持 opt-in，命令见 [testing-and-performance.md](./testing-and-performance.md) 与各示例 README。
- 新增检查逻辑接入 Go 命令与测试（`cmd/verify`、`cmd/check-drift`、`internal/drift`），保持 `go run ./cmd/verify fast|full`、`go run ./cmd/check-drift` 与 `go test ./internal/drift/...` 通过；不新增 Node/npm 脚本。

## 4. 已知边界

- `fast` 的 Go 范围有意排除 `adapter/...`、`archive`、`devbridge`、`examples/...` 与除 `cmd/mygotsx-bindings` 外的 `cmd/*`（包含 `compiler`/`quickstart`、`internal/iconcodegen` 与 `packages/*/test` JS 单测）；`go-build-examples-tsx` 单独覆盖 `cmd/mygotsx` 示例 TSX 构建测试，其余由 `full` 的 `go test ./...` 覆盖。
- `full` 已去重：不再有独立 `core-tests`/`mygoui-tests`/`drift-tests`/`gallery-headless`/`go-build-examples-tsx`/`bindings-check` 步骤；它们分别由 `go-test-all` 与 `drift` 覆盖，需要单独调试时可分别运行 `go test <pkg> -count=1` 或 `go run ./cmd/mygotsx-bindings ... --check`。汇总中的步骤耗时之和在多线程下可能大于 wall time，两者都在最终行打印。
- `versions` 只覆盖当前仓库真实存在的版本定义；文档正文与 `CHANGELOG.md` 的版本叙述仍由发布流程人工同步。
- `markdown-links` 只校验相对路径存在且大小写精确，不校验页面内 anchor 标题，也不检查外部 URL 可达性。
- `packages/cli` 与 npm 元数据已删除；历史 notes 中的旧命令仅作历史记录。`full` 不含 Node 时代的 `build-examples` 步骤，Go CLI 构建链路由 `cmd/mygotsx`、示例测试及 `go-build-examples` 覆盖。
