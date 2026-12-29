# 代码质量审查修复轮次 1（High H-1~H-5、M-1/M-2、文档/CI）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 对应审查报告：[`code-quality-review.md`](./code-quality-review.md)（2026-12-28）
- 代码提交：`acd0b47`（H-1/H-2/H-3/M-1/M-2）、`a91b094`（H-4/H-5）、`cfc98e3`（H-1 定向回归与测试 import 修复）、`6c42ead`（M-2 overlay hidden/disabled）；本记录与文档/CURRENT/README 更新随后续文档提交推送。
- 验证方式：仅本地验证与 `git push origin main`；**未运行/未等待/未触发 GitHub Actions CI**。工作区原有 `package.json` 的 `packageManager` 改动未纳入任何提交。

## 1. High 修复

### H-1 受控输入 late writeback 丢字 / 受控拒绝写回失效

**方案（core + adapter 版本/时序区分）**

- `packages/core/src/index.ts`
  - `HostNode.lastNativeSeq` 记录收到的最新原生 change revision；`change` 事件 payload 读取 `nativeSeq`。
  - 受控 prop 写回把 `rev` 作为 bridge 第 4 参数发送；无 revision（初始/外部写入）为 0。
  - `change` 回调后读取受控 prop getter：若返回值等于原生事件值，只更新 `mirror` 抑制冗余 echo（不发送 `setProp`）；若拒绝/变换（即使写回相同旧 signal 值导致 signal 不更新、无 effect 调度），立即 `force` 发送权威值写回；`node.mirror` 不再简单删除等待 effect。
  - `StyleSpec` 动态 getter 与受控 prop getter 返回 `undefined` 时发送重置语义（style 统一发 0）。
- `runtime/bridge.js`、`protocol/op.go`、`reconciler/session.go`：`setProp(id,key,value,rev?)` 支持可选 revision，`protocol.Op` 增加 `rev,omitempty`，向后兼容既有 3 参数调用。
- `adapter/mygo/adapter.go`
  - `NodeRecord.nativeSeq` 在原生用户编辑时单调递增；`dispatchEvent` payload 带 `nativeSeq`。
  - `applyPropRev` 对受控 props（`value/checked/selected/index/open/size`）丢弃 `rev != 0 && rev < rec.nativeSeq` 的迟到旧写回；`rev == nativeSeq` 或 `0`（外部更新）照常应用。
  - `resetProp` 支持 `null` 重置标记（`disabled/hidden/checked/open/... -> false`，文本/字符串 -> `""`，`style -> styleID 0`，Slider/Progress 数值 -> 0 等）。
- `adapter/mygo/renderer.go`：Input/TextArea 的原生 `OnChange` 以及 `watchNative`（Select/List/Table/Tree/Combobox/RadioGroup/Slider/Tabs/Popover/Dialog/Checkbox/Toggle/Switch/Split/Progress）在真实用户编辑时递增 revision 并随 change payload 发出；输入 IME 组合中间值不进入受控回写，仅在 MyGo commit/提交后同步。

**行为与边界**

- 快速连打/退格时受控模型接受原生值时不再发送旧 echo 写回，原生文本顺序不被旧 `setProp` 回滚。
- 受控拒绝（signal 保持旧值）在回调后显式强制写回；受控变换（如大写）发送变换值；外部 JS 更新照常写穿到原生输入。
- 保留 revision 0 为外部/初始写入；同一原生编辑之后到达的旧 revision 写回被 UI 适配器丢弃。

**回归测试证据**

- Node：`packages/core/test/core.test.mjs` 新增受控拒绝写回/变换（含 `nativeSeq`/`rev` 断言）与冗余 echo 抑制；`adapter/mygo/adapter_test.go::TestApplyPropRevisionDropsStaleControlledWrite` 验证旧 revision 丢弃、当前 revision 生效、rev 0 外部写入与 `null` 重置。
- Go：`code_quality_fixes_test.go::TestControlledRejectRestoresNativeControl`（Input/Checkbox 拒绝后原生值恢复）、`TestControlledFastTypingOrder`（快速输入+三连退格、MyGo IME `Compose`/`Type` 提交、外部 signal 写穿）。
- 稳定性：`CGO_ENABLED=0 go test ./examples/launcher -run TestLauncherHeadlessMultiInstanceInteractions -count=50 -timeout 300s` **50/50 通过**（耗时 14.435s；修复前报告 `-count=20` 出现 2/20 失败），`CGO_ENABLED=1 go test -race ./... -count=1` 全绿。

### H-2 `UIArcButton` 把 Signal 当 truthy（含 Reactive 读取审计）

- `packages/mygoui-tsx/src/uiarc/button.tsx`：`loading`/`disabled` 改为 `boolOf(readReactive(...))`，同时支持普通值/getter/Signal；`isTextLikeChild` 识别 signal-like 文本 children。
- `packages/mygoui-tsx/src/utils.ts`：`toTextGetter` 支持 Signal/getter/数组；`propText` 因此对 `UIArcButton` 等 Signal 文本生效。
- 审计结果：`headless/utils.ts::readReactive/boolOf/strOf` 已统一支持 Signal/getter/值；其余 `Boolean(props.x)` 命中处（`uiarc/alert-dialog.tsx` destructive、`components/kbd.tsx` subtle、`components/badge.tsx` outline/pill/dot、`headless/pickers/listbox.tsx` multiple、`password-field`/`hooks` 的默认值）都是静态布尔 props（类型不是 Reactive），无同类 Signal truthy 误判；`headless/overlays/*` 事件中的 `Boolean(e.value)` 是原生事件值转换，正确。已修显著同类问题：`UIArcButton` 与 Signal 文本读取。

**回归测试**：`packages/mygoui-tsx/test/components.test.mjs` 新增 UIArcButton Signal `loading`/`disabled`（初始不 disabled、loading Signal 挂载 Spinner、关闭后移除/disabled 更新）及 Signal `text` 更新。`npm run test:mygoui` 通过（theme + components 两套）。

### H-3 `StyleSpec` 字段级 getter 被静默丢弃

**方案：实现字段级动态绑定（与 `.d.ts`/文档一致）**

- `packages/core/src/index.ts` 新增 `hasStyleFieldGetters`/`resolveStyleSpec`：在唯一动态 style effect 内求值顶层字段 getter（读取的信号被 effect 订阅），`undefined` 字段从 spec 中省略；支持 `style={{ h: () => ... }}`、`style={() => ({...})}` 及 Signal `/ getter` 形式；`internStyle` 内容哈希去重，避免重复值重复注册。
- 动态 style effect 每次发送最新 style ID（包含 0），`style={() => undefined}` 或字段全部省略时清除旧样式；`initial.style = 0` 为合法初始值。
- `adapter/mygo/adapter.go` `applyProp` style 接受 handle 0 并更新 `styleID`；`resetProp("style")` 清 0。
- `packages/core/index.d.ts` `CommonProps.style` 文档明确顶层字段 getter 语义与 undefined 行为；`mygoui-tsx` 的 `mergeStyle` 生成 getter 仍由 core 字段解析覆盖（如 UIArc props.style 中 getter 字段）。

**回归测试**：`core.test.mjs` StyleSpec 字段 getter 初始/更新（`w: ()=>wide.get()?123:45`、`gap: ()=>7`）及 undefined 清除；Go `code_quality_fixes_test.go::TestDynamicDefaultsClearAndStyleFieldGetters` 验证真实 MyGo 布局高度从 20 变 60 及动态 style 清除。

### H-4 Host module / bridge 全局能力表可被未使用代码捕获

**方案：按链接期实际 import 注入 + 每 Session 随机全局名 + 顶层捕获删除**

- `runtime/compiler.go`：`Module.required` 由 `reachableSpecifiers` 从入口 `m.Requests()` 沿虚拟模块静态 import 图 BFS 计算；`Module.requires(spec)` 供脚本判断。
- `runtime/script.go`：`setupGlobalsAndLoad` 只为 `required` 中的 `__mygo_bridge` / 宿主 module 调用 `rt.SetGlobal`；未 import 模块（即使已在 `SessionOptions.Modules`）不会出现在 `globalThis`。导入模块作为入口依赖先求值，其虚拟源码顶层捕获并 `delete` 自身全局，早于用户入口 body；Load 后再防御性清成 `undefined`。
- `registry/registry.go`：`BuildHostModules` 为每个模块会话生成 `crypto/rand` 随机全局属性名（`__mygo_host_<24 hex>`，失败回退原子序号），生成虚拟模块源码与 `HostModule.Global` 使用同一随机名。
- 文档：README、`docs/AI_COMPONENT_SPEC.md`、`docs/02-architecture.md` 记录权限模型与剩余边界。

**剩余边界（明确记录）**：同一 Engine 已注册的模块 specifier 在链接期对任意模块仍可见/可 import；`ModuleFactory` 仍会为 Session 按注册表实例化所有已注册模块（供 `OnCleanup` 生命周期语义），因此模块权限最终必须由 `HostFunc` 按 Session/调用方身份校验。本次消除了“未 import 即挂在 globalThis 可被抓取”的暴露面，不能替代 HostFunc 授权。

**安全回归测试**

- `runtime/runtime_test.go::TestUnimportedHostGlobalsAreAbsent`：未 import 的 BridgeHost 与 Modules 全局均 `undefined`，`Object.getOwnPropertyNames(globalThis)` 无 `__mygo/__host/__unused` 键，宿主函数未被调用。
- `runtime/runtime_test.go::TestImportedHostGlobalsHiddenDuringEntryEvaluation`：导入模块入口 body 顶层 `typeof globalThis.__host_hidden === "undefined"`，宿主函数仍可调用。
- `host_security_test.go::TestUnimportedHostModuleNotExposedToEntry`：Engine 注册未 import 的 `host:unused`，TSX 入口扫描 globalThis 无能力键/无 `LEAKED`，core 引入的 `__mygo_host` 在入口 body 也已 undefined。

### H-5 `compiler.TransformTSX` 可读取本地文件

- `compiler/compiler.go`：`OnResolve` 在 esbuild 默认文件系统解析之前拦截相对路径（`./`/`../`）、POSIX/Windows 绝对路径、UNC、盘符与 `file:`/`http:`/`https:`/`data:` scheme，返回清晰 `CompileError`（仅允许 `@mygo-tsx/core`、`@mygo-tsx/core/jsx-runtime` 与留作 external 的裸宿主说明符）；最后一个 catch-all 也拒绝剩余 dot 前缀等非允许 specifier；移除用户文件/入口的 `ResolveDir`，esbuild 不再从磁盘解析任何文件。
- 新增 `MaxTransformSourceBytes = 2 MiB` 上限与 `TransformTSXContext(ctx, ...)`（使用 `api.Context` + `Cancel` 响应 ctx，`LoadTSX` 使用它；`TransformTSX` 保持兼容调用 background）；ctx 取消返回结构化 `TimeoutError`。
- 错误/诊断不携带被拒绝文件内容；测试临时目录写入 `secret.json` marker 验证未泄漏。

**回归测试**：`compiler/compiler_test.go::TestTransformTSXRejectsLocalFileImports` 覆盖 `../secret.json`、`./secret.json`、绝对 Windows/POSIX 路径、`file:///`、marker 不泄漏、ctx 取消、超限源码与 `host:who` external 正常编译。

## 2. Medium 修复

### M-1 Signal 文本与动态 getter 返回 undefined 恢复默认

- `packages/core/src/index.ts`：`isSignalLike` + `toTextProp` 支持 Signal 文本（`Text`/`Button`/`Badge` children）；`normalizeDescriptor` 支持 Signal 直接作为文本子节点；动态 prop effect 在 getter 返回 `undefined` 时（若初始未设置则跳过）发送 `null` 重置；动态 style 清除为 0；StyleSpec 字段 `undefined` 省略。`packages/core/index.d.ts` 更新 `TextProps/ButtonProps/BadgeProps` 的 `text` 支持 Signal，并补注释。
- `packages/mygoui-tsx/src/utils.ts`：`toTextGetter` Signal；`UIArcButton` Signal text/children 生效；`UIArcButton` dynamic `loading/disabled` 不再卡死。
- `packages/mygoui-tsx/index.d.ts`：`UIArcButtonProps.text` 支持 Signal；`HeadlessPopoverProps.anchor` 支持 Reactive。
- `adapter/mygo/adapter.go::resetProp`：取消 `disabled`/`hidden`/`checked`/`open`/`style`/文本/options/items/columns/rows 等重置到默认（style 0、boolean false、文本空、Slider 等数值 fallback）。
- 动态 getter 初始 `undefined` 时不额外发送重置 op；从有效值变为 `undefined` 时发送 `null` 并恢复默认，不再卡在旧属性。

**回归测试**：`core.test.mjs` Text/Button/Badge Signal children（初值+更新 3 处 setProp）以及 disabled/style 动态清除；Go `TestDynamicDefaultsClearAndStyleFieldGetters` 验证 `disabled` 恢复、动态 style 清除与字段 getter 更新；`components.test.mjs` UIArcButton Signal 文本。

### M-2 Headless/Gallery Reactive items/labels

- `HeadlessAccordion`：`items` 用 `For` 按 `value` key 响应式增删/更新。
- `HeadlessTabs`：tabs 列表与 panels 均用 `For` keyed 响应式更新，样式 props 用 `readReactive`。
- `HeadlessNavigationMenu`：items/group panels/links 用 keyed `For` 响应式更新。
- `HeadlessContextMenu`：`items` 用 `readReactive` + keyed `For`；target/root `disabled`/`hidden` 透传。
- `HeadlessMenu`：`items` 用 `readReactive`；`label` 反应式生成 anchor getter 传给 core `Menu`。
- `HeadlessPopover`：`anchor` 支持 Reactive，回退 `label` 反应式；core/adapter 新增 `anchor` 信号，Popover/PopoverBase 渲染绑定动态 anchor/label。
- `HeadlessProgress`/`HeadlessMeter`：可访问名称 `label` 传 getter 而非构建时求值。
- `adapter/mygo/renderer.go`：Menu 触发按钮使用动态 label（core label/anchor 信号）并可更新；Popover/PopoverBase/Dialog/DialogBase wrapper 绑定 `disabled`/`hidden` signal（M-2 overlay subset）。
- Gallery 的 39 个示例页已可传入 Signal/getter 的 items/labels/options（本次通过 Node 组件测试与既有 Gallery/CLI 构建测试验证，未为 Gallery 每个页面单独复制动态测试）。

**回归测试**：`packages/mygoui-tsx/test/components.test.mjs` 覆盖 Accordion/Tabs/NavigationMenu items Signal 更新、Popover label Signal → `anchor` setProp、Menu label/items Signal 更新、Progress/Meter label Signal 更新；`npm run test:mygoui`、Gallery `go test ./examples/mygoui-tsx-gallery` 全通过。

## 3. 文档与 CI 漂移

- `README.md`：CI 描述改为**仅 `workflow_dispatch` 手动触发**（不随 push/PR 自动运行，日常按本地命令验证，不触发/不等待 CI）；删除/统一旧进度快照：Headless **39/86**（Controls 9/9 + 30 新增页，其余占位）、UIArc **35/121**、Blocks 5/22、Screens 7/12；补充 Signal 文本、StyleSpec 字段 getter、undefined 重置、受控 revision、Host module 权限边界、`compiler` 本地文件限制/大小/ctx 说明；`test:mygoui` 描述含组件行为单测。
- `docs/notes/CURRENT.md`：§5 收敛为唯一权威进度（Headless 39/86、UIArc 35/121 等），删除旧“Controls 9/9 + 77 页占位/UIArc 8/121”矛盾快照；新增修复轮次 1 入口与遗留清单链接；§8 增补 Q1 遗留索引。
- `docs/notes/dogfooding.md`：CI 章节更新为 `workflow_dispatch` 手动触发与当前步骤（含 `test:mygoui`），历史自动触发 run 仅作追溯。
- `docs/AI_COMPONENT_SPEC.md`、`docs/02-architecture.md`：更新 Host module/bridge 按需全局与剩余权限边界、compiler 本地文件禁止/上限/取消。
- `packages/core/index.d.ts`、`packages/mygoui-tsx/index.d.ts`：同步 Signal 文本/Reactive anchor/StyleSpec 注释。
- 全仓库未发现 Tailwind / CSS class / CSS 字符串样式新增；保持原生语义 props + Token。

## 4. 本地验证证据

| 命令 | 结果 |
| --- | --- |
| `npm run build:core` | 通过，同步 `runtime/core_virtual.js`、`runtime/jsx_runtime_virtual.js` |
| `npm run test:core` | `core tests passed`（含 H-1/H-3/M-1 新 Node 回归） |
| `npm run test:mygoui` | `mygoui-tsx theme tests passed` + `mygoui-tsx component tests passed` |
| `npm run typecheck:examples` | 通过（无输出） |
| `npm run build:examples` | 7 个示例产物全部构建成功（gallery 约 394 KB） |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 全部包通过 |
| `CGO_ENABLED=0 go test ./examples/launcher -run TestLauncherHeadlessMultiInstanceInteractions -count=50 -timeout 300s` | **50/50 PASS**（两次本地复跑 14.435s / 13.057s，H-1 稳定性证据） |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | 全部包通过，无 race 报告 |
| `go vet ./...` / `gofmt -l .` | 无输出（通过） |
| Gallery/真实窗口 opt-in | 未设置 `MYGO_TSX_*_WINDOW` 环境变量，真实窗口 smoke 保持默认 skip（未在本地无桌面环境执行 opt-in；gallery 无头测试全通过） |
| GitHub Actions CI | **未运行/未触发/未等待** |

## 5. 遗留未修项（保留在审查报告与 Gap Register）

- High：H-1~H-5 全部已修。
- Medium：M-1/M-2 已修；**未纳入本轮**：M-3（ThemeProvider accent 排序/Release palette 降级）、M-4（OTP 槽位/NumberField 非法回写）、M-5（Stream 背压/payload 共享/Close 移除）、M-6（callback/pending/图片/归档入口资源上限与 batch 回滚）、M-7（动态样式/aux style/Compiler 缓存只增不减）、M-8（Release 错误降级一致性/renderChildren 吞错返回函数）、M-9（Close 后保留 Session 引用与 lastSource 未锁）、M-10 的部分非本轮项（例如 tsconfig/npm 包发布配置见 M-11）、M-11（toolchain core 类型检查/npm 包 dependencies/版本统一）。
- Low：L-1~L-12 除顺手涉及的重置/旧行为清理外基本未动（未扩大范围；Palette 可变缓存、TabsBase Peek、CLI 原子写、Stream payload 共享等仍待后续任务）。
- 性能（审查 §5）：Gallery 内存/主题与页面切换 p95、stress UI 内存、动态缓存上限等未在本轮优化。
