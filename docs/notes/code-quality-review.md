# mygo-tsx 全仓库代码质量 / 冗余 / Bug / 性能审查报告

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

> **修复状态（2026-12-29，修复轮次 1）**：High **H-1~H-5**、Medium **M-1/M-2** 与文档/CI 漂移已修复并补回归测试（H-1 launcher `-count=50` 50/50）；逐项方案、测试证据与提交见 [`code-quality-fixes-round1.md`](./code-quality-fixes-round1.md)（代码提交 `acd0b47`、`a91b094`、`cfc98e3`、`6c42ead`）。本报告其余 Medium（M-3~M-11）、Low（L-1~L-12）与性能项未在本轮处理，保留原文作为后续 backlog。
>
> **性能轮次 2（2026-12-29）**：Gallery 完整 Session 边际内存 7.33 → **3.26 MiB**（−55.5%，仍高于 2 MiB，归因与预算见 [`code-quality-performance-round2.md`](./code-quality-performance-round2.md)），主题切换 p95 6.0 → **1.5–2.0 ms**、accent 5.0 → **0.57–1.0 ms**、页面切换 10.5 → **3.1–3.75 ms**（三项延迟均达 NFR-P3 <5 ms）；Launcher 边际 544.5 → 356.2 KiB、stress UI 1.76 → 0.69 MiB、延迟/重载稳定。已落地 adapter 懒信号、原生主题 Token、core 批量桥接与静态绑定裁剪、Gallery 持久页面壳/侧栏 For、Engine 共享 reload 源码等；提交/验证/遗留见该记录（代码提交 `22fb0e0`、`0b3c189`、`4a506c2`、`5e2d3e3`、`fb50471`）。

- 审查日期：2026-12-28
- 审查对象：`D:\mygo-tsx` 当前 `main`（`10a1829`，工作区有用户未提交的 `package.json` 修改，本次未纳入审查/提交）
- 范围：Go 侧 `protocol/ runtime/ reconciler/ adapter/mygo/ registry/ compiler/ archive/ cmd/ mygotsx.go` 及根测试/示例；TS/TSX 侧 `packages/core/ packages/cli/ packages/mygoui-tsx/ examples/* scripts/ 配置/CI`
- 原则：只读生产代码 + 临时目录实验；唯一仓库改动为本报告。

## 1. 总体结论

**Verdict：整体架构分层清晰、Go 核心与归档安全实现扎实，但当前不适合直接作为“高频表单输入 + 不可信插件/AI 运行时 TSX + 重度 Gallery 界面”的发布基线。**

主要依据：

- 发现 **1 个可稳定复现的高影响输入同步竞态**（快速退格会丢字符，launcher 无头测试 `-count=20` 出现 2 次失败；同时受控拒绝写入无法回写）。见 H-1。
- 发现 **多项 TS 类型/文档承诺与运行时实现不一致**：`Reactive<T>` Signal 在 `UIArcButton` 上被当成恒真对象（H-2）；`StyleSpec` 字段级 getter 被静默丢弃（H-3）；`Text/Button/Badge` 的 Signal 子文本为空，动态 getter 返回 `undefined` 无法清除旧属性（M-1）；Headless/Gallery 多个“Reactive items/labels”只在挂载时读一次（M-2）。
- 安全边界存在两个需要明确威胁模型的点：Host module 全局对象在加载期可被任意模块捕获（H-4）；`compiler.TransformTSX` 会按相对路径读取本地文件（H-5）。归档 `.mygopkg` 本身的大小/路径/签名校验经代码审查和测试表现良好，未发现路径穿越或验签绕过。
- 性能：launcher 场景仍满足 NFR-P3/P4（p95 约 0.5 ms，边际内存约 0.53 MiB/实例），但 **完整 Gallery Session 按同口径实测边际内存约 7.28 MiB**、**主题切换 p95≈5.0 ms、页面切换 p95≈10 ms**，超过/逼近 2 MiB、5 ms 目标；stress UI 边际内存从文档的 1.53 MiB 升至 1.76 MiB（+15%），余量仅约 0.24 MiB。
- 文档与 CI 配置漂移明显：`.github/workflows/ci.yml` 仅 `workflow_dispatch`，但 README/交接文档声称 push/PR 自动 CI；`CURRENT.md` 同时保留“Controls 9/9、77 占位、UIArc 8/121”和“39/86、35/121”两套过期/新快照；`tsconfig.json` 未把 `packages/core/src` 纳入类型检查。

未发现 Critical 级别（例如验签绕过、归档路径穿越、任意 JS 执行逃逸）问题；下面的 High 项建议在下一个版本前优先处理。

### 发现数量摘要

| 严重度 | 数量 | 代表项 |
| --- | ---: | --- |
| Critical | 0 | — |
| High | 5 | H-1 受控输入竞态/拒绝回写；H-2 UIArcButton Signal 误判；H-3 StyleSpec getter 丢弃；H-4 Host 全局加载期暴露；H-5 Compiler 本地文件读取 |
| Medium | 12 | 文本 Signal/动态清除；Reactive props 失配；ThemeProvider 顺序/降级；OTP/NumberField；Stream 背压；资源上限；缓存增长；错误处理；Close 后保留引用；文档/CI；工具链/打包；Gallery 性能预算 |
| Low | 12 | 死代码/未使用导入、Table 死信号、无效 `dev` 参数、Archive 次要校验/读取上限、Stream payload 共享、Palette 可变缓存、TabsBase 标签 Peek、CLI 文件监听/写原子性等 |

---

## 2. Bug / 隐患

> 行号以 `main`（`10a1829`）为准；临时实验脚本位于 `C:\Users\admin\AppData\Local\Temp\opencode\*`，未提交。

### High

#### H-1 受控输入存在 late writeback 丢字竞态；且“拒绝变更”无法恢复导航原生值

- 文件/行：
  - `packages/core/src/index.ts:738-745`（`HostNode.setProp` 镜像与 `opSetProp`）
  - `packages/core/src/index.ts:1148-1164`（`change` 回调后删除 `checked/value/selected/index/open` 的 mirror）
  - `packages/core/src/index.ts:1180-1186`（动态 prop effect 在每次 signal 变化后调用 `node.setProp`）
  - `adapter/mygo/renderer.go:444-460`（`TextInput(rec.value)` 直接绑定原生值 Signal）
  - `adapter/mygo/adapter.go:996-1005`（`applyProp("value")` 更新 `lastSelected` 与 `rec.value`）
  - 复现测试：`examples/launcher/launcher_test.go:165-176`
- 实测证据：
  - `CGO_ENABLED=0 go test ./examples/launcher -run TestLauncherHeadlessMultiInstanceInteractions -count=20`：**2/20 失败**，均在 `launcher_test.go:174` 超时，界面停在 `0/5 results · query "docsz"`（应回到 `docs`）。
  - 首次 `CGO_ENABLED=1 go test -race ./...` 也在同一断言失败；同测试 `-race -count=10` 与 `-count=3` 重跑通过，无 race detector 报告（说明是功能性时序竞态而非 Go data race）。
  - 临时 Node 实验：受控 `Input value={() => value.get()} onChange={() => value.set("old")}` 收到 native change `new` 后，`__flushForTests()` **没有任何 `setProp`**（`[]`），模型 `old`、原生 `new` 不一致。
- 复现/推理：
  1. 连续退格时 native 值依次为 `docszz → docsz → docs`，每次 `OnChange` 都异步投递 JS；JS 处理较早事件后，承诺 model `value` 经 `setProp("value", "docszz")` 回流。
  2. 该较旧的 `setProp` 到达 UI 线程时，native 已经被下一次退格改到 `docsz` 或 `docs`，于是 `rec.value.Set(older)` 把原生文本回滚到旧值，且程序化 `Set` 不再触发 `OnChange`，后续按键丢失。最终稳定在 `docsz` 正与“丢最后一次/进一”现象吻合。
  3. 另一面：当受控层拒绝变更并写回**与当前 JS signal 相同**的旧值时，`SignalImpl.set` 因 `Object.is` 相等直接返回；虽然 mirror 被删除，但没有 effect 重跑，因此根本不会发送 `setProp` 纠正原生值。
- 影响：高频输入（连续退格、快速打字、IME/批量输入）会丢字；受控校验拒绝、受控下拉/开关拒绝变更无法恢复 UI；launcher 无头测试在当前配置下已 flaky，CI/本地重复跑会随机失败。
- 建议：
  - 在 core 的 `change` 回调记录 `lastNativeChangeValue`；回调返回后比较受控 getter 当前值与事件值：相同则不再回写（取消无意义 echo），不同则显式发送权威值写回。
  - 或让 adapter 区分“native 引起的信号变化”和“JS setProp 写回”，对同一 native 事件期间到达的旧值做版本/序列淘汰，避免迟到的旧写覆盖新原生状态。
  - 增加回归测试：`-count=50` 的快速三连退格、校验拒绝后回写、受控开关/选择拒绝后保持原值；修复前不要用增加超时掩盖。

#### H-2 `UIArcButton` 把 Signal 型 `loading`/`disabled` 当作真值，按钮永久 loading/disabled

- 文件/行：
  - `packages/mygoui-tsx/src/uiarc/button.tsx:131-141`（只处理 `typeof v === "function"`，否则 `Boolean(v)`）
  - `packages/mygoui-tsx/src/uiarc/button.tsx:205,211-217`（`disabled={() => isDisabled()}` 与 loading Spinner）
  - `packages/mygoui-tsx/index.d.ts:71`（`loading?: Reactive<boolean>`），`packages/core/index.d.ts:32`（`Reactive<T>` 包含 `Signal<T>`）
- 实测证据：临时 esbuild 实验传入 `loading = signal(false), disabled = signal(false)`，挂载产出：
  - `ButtonBase.props = { label: "Go", disabled: true }`
  - 同时创建了 `Spinner`（因为 `Boolean(signal)` 为 `true`）
  - `disabled`/`loading` 都是 Signal 对象，没有 `() => ...` 分支，因此永远显示 loading 且不可点击。
- 影响：文档/类型明确允许的 `Reactive<boolean>`（尤其 Headless 体系普遍支持 Signal）用在最常用的 `UIArcButton` 上直接破坏交互；Gallery 只用 getter 所以现有测试未暴露。
- 建议：统一用 `readReactive`/`isSignalLike` 读取（或直接 `useBoolControl` 风格），补 Signal 版 `loading`/`disabled` 测试，并做全局扫描所有手写 `typeof x === "function" ? x() : x` 读取点。

#### H-3 `StyleSpec` 字段级 getter 被静默丢弃（类型与运行时相反）

- 文件/行：
  - `packages/core/index.d.ts:92-186`（`StyleSpec.w?: LengthValue | (() => LengthValue)`、`gap/opacity/fontSize/...` 等大量字段允许 getter；`docs/02-architecture.md:249,437` 也描述单属性函数绑定）
  - `packages/core/src/index.ts:356-378,1085-1105`（`internStyle` 直接 `stableStringify(spec)`；`bridgeRegisterStyles` 用 `JSON.stringify` 发往 Go，函数属性被 JSON 省略）
- 实测证据：临时 Node 实验 `Column({ style: { w: () => 123, gap: () => 7, bg: "accent" } })` 注册的样式只有 `{"bg":"accent"}`；`w`/`gap` 被无报错丢弃（`registerStyles` 中没有这两个 key）。
- 影响：按 `.d.ts` 写 `style={{ h: () => cond() ? 40 : 20 }}` 的用户不会得到任何错误，但尺寸/间距/字号不生效；DevMode 也无法发现（因为 Go 根本收不到函数）。属于静默错误与契约漂移。
- 建议：二选一并在文档统一：
  1. 真正实现字段级动态：在 `mountHostEntry` 中把 `style` 对象里的函数字段抽成独立动态 prop/样式通道（或 `style` 内层 signal 订阅，避免每次整包 JSON）；
  2. 暂时收紧类型与文档，只允许整体 `style={() => ({...})}`，并对对象内函数在 DevMode 报错，避免静默丢失。

#### H-4 Host module / bridge 全局对象在用户代码加载期可被捕获，删除仅发生在导入模块执行时

- 文件/行：
  - `runtime/script.go:232-260`（先对所有 `BridgeHost`/`Modules` 执行 `SetGlobal`，再 `rt.Load`，加载结束后才覆盖 `Undefined`）
  - `registry/registry.go:158-166,222-228`（全局名固定可预测 `__mygo_host_mod_%d`；`delete globalThis[globalName]` 只写在生成的虚拟模块源码中，只有被 import 时才执行）
- 复现/推理：恶意/不受信模块可以在顶层第一行写 `const host = globalThis.__mygo_host_mod_1;`，即使没有 `import "host:xxx"`，也能在宿主 `rt.Load` 之前/期间把整个 host 函数表保存到闭包或 `globalThis` 变量中，之后继续调用；`__mygo_host` bridge 表同理（若模块不 import `__mygo_bridge`，删除由模块自身执行的假设失效）。Go 侧只在 Load 返回后清理，已经太晚。
- 影响：`RegisterModule` 宣传的“按 Session 注入、虚拟模块捕获并删除全局”的防线可被绕过；如果宿主在同一个 Engine 下给不同插件注册了不同权限模块，任一中低权限模块都可能拿到未导入模块的能力对象（注意：已注册模块的 specifier 也在 Resolver 中对所有模块可见，因此权限最终必须由 HostFunc 自己校验；但加载期全局暴露扩大了攻击面并绕过了“使用才导入”的心智模型）。
- 建议：
  - 不要在所有模块加载前把全部 host 表挂到 `globalThis`；按链接期实际被引用的 specifier 惰性安装，或在生成虚拟模块中只传递被导入模块的闭包引用。
  - 使用每 Session 随机不可预测的 global 名并隐藏枚举；加载前/用户模块执行前由 Go 侧完成捕获，避免用户顶层可读。
  - 至少增加安全测试：模块在顶层扫描 `Object.getOwnPropertyNames(globalThis)` 不能获取任何 host 表；并在 README 明确“同 Engine 的所有模块共享注册表，HostFunc 必须做身份/权限校验”。

#### H-5 `compiler.TransformTSX` 会从磁盘解析相对/绝对 import，未限制文件读取

- 文件/行：
  - `compiler/compiler.go:43-52,76-80`（`ResolveDir = filepath.Dir(absName)`，esbuild 默认启用文件系统解析）
  - `compiler/compiler.go:102-126`（`api.Build` 未禁用磁盘读取，未设置 `Stdin` 之外的导入白名单/大小限制；仅把裸说明符设为 external）
  - `compiler/compiler.go:181-194`（`LoadTSX` 直接把未经信任的源码交给 Transform）
- 复现/推理：`TransformTSX` 的定位是“AI 场景的内存 TSX 编译”。若 AI 生成/用户提交的 TSX 写 `import cfg from "../../secrets/config.json"` 或导入磁盘上的 `.js/.ts/.json` 文件，esbuild 会按 `filename` 所在目录解析并把文件内容打进产物，交给 `Load` 执行。它没有声明文件系统 allowlist，也没有读取字节/目录遍历上限。
- 影响：对“不可信 TSX 字符串”而言是本地文件读取/信息泄露面（可把宿主磁盘上的 JS/JSON/TS 文件内容带入沙箱执行或渲染）；与 `runtime` 的 Resolver 明确“不读文件系统/网络”的边界不一致。若宿主只对可信作者使用则风险可接受，但需明确威胁模型。
- 建议：在 compiler 的 `OnResolve` 中对非内置、非 external 的相对/绝对路径返回错误（或只允许一个显式目录 allowlist）；加 `api.BuildOptions` 的 `Plugins` 拦截 `file` 导入；对源码/导入文件大小设上限并支持 `ctx` 取消。

### Medium

#### M-1 `Text/Button/Badge` 的 Signal 子文本为空；动态 getter 返回 `undefined` 无法清除旧属性

- 文件/行：
  - `packages/core/src/index.ts:383-398`（`toTextProp` 对所有 `typeof value === "object"` 返回空串）
  - `packages/core/src/index.ts:595-599,655-667`（`Badge/Text/Button` 用 `toTextProp(p.children)`）
  - `packages/core/src/index.ts:1173-1186`（动态 style/prop effect：`if (id)` 跳过 0；`if (v === undefined) return`）
  - `README.md:258` 声称“`Signal` 对象也会自动转成 getter”；`packages/core/index.d.ts:10-32` 同。
- 实测证据：
  - 临时实验 `<Text>{labelSignal}</Text>`、`Button` 相同写法：`Text.props.text === ""`、`Button.props.text === ""`；应显示 `a`。
  - 临时实验 `disabled={() => enabled.get() ? true : undefined}`：初始 `disabled:true`，`enabled.set(false)` 后没有任何 `setProp`，原生按钮**永久 disabled**；`style={() => cond.get() ? {w:100} : undefined}` 同样不会清除旧 style（返回 `{}` 会发新 style ID，是少数可清除情况）。
- 影响：README 推荐能力不成立；条件样式/属性无法恢复默认状态，导致 UI 卡在错误状态。
- 建议：为文本 props 接受 Signal/getter（`toTextProp` 检测 `isSignalLike` 并返回 `() => String(sig.get())`）；动态 getter 返回 `undefined` 时明确约定语义：要么发送 `0`/删除/清除指令，要么在 JS 侧存默认值并回写，而不是 `return` 保留旧原生值。需要配套 Node 单测。

#### M-2 大量 `Reactive<T>` props 在 Headless 层/Go adapter 只挂载时读一次或被忽略

这是系统性问题，集中列出证据：

| 位置 | 问题 |
| --- | --- |
| `packages/mygoui-tsx/src/headless/disclosure/accordion.tsx:50,74` | `items()` 只在组件函数体 `.map` 一次；即使传 `signal`，`items.set()` 也不重绘。临时实验 `items.set([{value:"b"...}])` 后 `ops=[]`。 |
| `headless/disclosure/tabs.tsx:47,71,93` | `tabs()` 只在挂载 `.map` 一次；`tabs={signal}` 更新无效（`TabItem` 内容/标签不更新）。 |
| `headless/disclosure/navigation-menu.tsx:64,93,115` | `items()` 挂载时 `.map` 一次；Reactive 类型未兑现。 |
| `headless/overlays/menu.tsx:35-38` | `items` 仅处理 function/raw array，Signal 对象直接得到 `[]`；`label` 在第 34 行 `strOf` 只读一次。 |
| `headless/overlays/context-menu.tsx:59` | 同上，`items` 不识别 Signal、挂载时 `items().map` 一次；`disabled` prop 未应用到 target/menu。 |
| `headless/overlays/popover.tsx:35` | `anchor = props.anchor !== undefined ? ... : strOf(props.label)` 挂载时求值，Reactive label 不更新。 |
| `headless/overlays/toast.tsx:37-38` | `title/description` 在 JSX 求值时 `strOf` 一次；`Reactive<string>` 不更新（G30/Toast 文档也承认 native Toast 静态）。 |
| `headless/display/progress.tsx:50-53` / `meter.tsx:50-53` | `label={label()}` 传的是已求值 string，非 getter；可访问名称不随 label signal 更新（可见文本是 getter）。 |
| `headless/overlays/dialog.tsx:48-56` / `popover.tsx:37-49` | `hidden`/`disabled` 通过 core 传给 Go，但 `adapter/mygo/renderer.go:838-894` 返回的 `ui.Box` 包装层未调用 `common(...)`，`panelCommon` (`renderer.go:336-344`) 也只绑定 style/label/role；因此 **Dialog/DialogBase/Popover/PopoverBase 的 hidden/disabled 实际被忽略**。 |
| `headless/inputs/input.tsx:14-19` + `adapter/mygo/renderer.go:427-457` | `multiline/search/rows/maxLength` 声明为 `Reactive`，但 Go 只在 `buildNode` 读取一次：`multiline` 不会从 TextInput 切换 TextArea；`rows/maxLength` 变更不生效。`password/readOnly` 有 `reactiveBool`，是少数例外。 |
| `headless/display/scroll-area.tsx:25,34-37` + `renderer.go:383-390` | `keepScrollbars?: Reactive<boolean>` 与 `scrollbar?: ...|()=>...` 被 core 转动态 prop，但 Go 只在 build 时 `propBoolAny(rec.props["keepScrollbars"])`/`parseScrollbarStyle` 读取一次。 |
| `adapter/mygo/renderer.go:728-738,1054-1064` | `SliderOptions.Step` 只在 build 时取初始 `step`；`core.d.ts:560-567` 的 `step?: Reactive<number>` 更新不生效（min/max 走 `floatProp` 有响应式，step/orientation 没有）。 |
| `adapter/mygo/adapter.go:948-1082` | `role/orientation/focusGroup/focusable/group/vertical/percent` 等只在 `buildNode`/`applyCommon` 构建时读 `rec.props` 固定，而类型多为 Reactive 或 common prop；运行期 setProp 只改消性/记录，不会重绑原生元素。 |

- 影响：组件库类型看起来完全响应式，但运行时更新会出现“值变了 UI 不变 / 可访问名称陈旧 / 隐藏无效”。Gallery 主要传静态数组，所以测试未暴露。
- 建议：先建立“`Reactive<T>` 承诺清单”，按能力分类：
  1. 能原生绑定的（Signal/属性绑定）真实绑定；
  2. 只能重建的（如 `multiline`、`keepScrollbars`、`items` 结构性变更）在 Go adapter 收到 setProp 时触发对应节点重建/重挂，或在 TS 类型中降级为静态并明确报错；
  3. `hidden/disabled` 给 Overlay wrapper 统一调用 `common()` 或 `panelCommon` 支持。
  4. 给每个列出的组件补一条 Signal 更新测试（不要只测 initial）。

#### M-3 `ThemeProvider` 的 `accent` token 因 props 应用顺序失败；Release 下非法 palette 会跳过整个主题写入

- 文件/行：
  - `adapter/mygo/adapter.go:502-511`（`OpCreateNode` 的 props 按 key 字典序应用：`accent` 在 `theme` 之前）
  - `adapter/mygo/adapter.go:1476-1519`（`accent` 在 `base == nil` 时先 `resolveThemeColor(str, nil)`，之后才回退 LightTheme）
  - `adapter/mygo/adapter.go:1532-1541`（palette 出错 `return fail(...)`；Release 的 `fail` 返回 nil，直接返回且未执行 `rec.theme.Set(result)`）
  - `adapter/mygo/adapter.go:868-873` 的 `fail` 语义（DevMode 返回 error，Release 返回 nil）
- 实测证据：临时 Go 实验经 `compiler.TransformTSX` + DevMode 加载并渲染：
  - `<ThemeProvider theme="dark" accent="accent">` → RenderError `accent: unknown color token "accent"`（尽管 theme 为 dark）；
  - `<ThemeProvider theme="inherit" accent="accent">` 同样失败；
  - `<ThemeProvider accent="#123456">` 成功（hex 不依赖 base）。
  - `<ThemeProvider theme="dark" palette={{ nope: 1 }}>` Release 不报错，但 `recomputeTheme` 提前返回，`rec.theme` 未更新（主题“静默丢失”而非保留 dark/忽略坏 key）。
- 影响：常见语义 token 写 `<ThemeProvider accent="accent">` 在 DevMode 直接错误卡；Release 下无效 palette 使整个 ThemeProvider 不生效且无诊断。
- 建议：先计算 `base`（或根据 mode 决定 light/dark/inherit fallback），再解析 accent/palette；把 ThemeProvider 相关 props 合并成一次原子校验+应用，避免依赖字典序；Release 下只忽略非法项、保留合法 Theme 字段，并通过 `reportError`/诊断计数记录降级。

#### M-4 OTP 有间隙/编辑时字符位置塌缩、粘贴多字符被 `maxLength=1` 截断；NumberField 非法输入不回写

- 文件/行：
  - `packages/mygoui-tsx/src/headless/inputs/otp-field.tsx:46-72,84-95`
  - `packages/mygoui-tsx/src/headless/inputs/number-field.tsx:67-76,95-100`
- 问题与证据：
  - OTP 用连续字符串 `code` 表示槽位，`chars()` 第 50 行按 `code[i]` 取字符；`updateAt` 第 68-71 行截掉空槽后 join。场景：空值点击第 3 格输入 `3` → `next=["","","3"]` → 截掉前导空后 `code="3"`，重新渲染时 `3` 出现在第 1 格；清空较早的格子会把后续数字整体左移。这不是“固定槽位”语义。
  - 注释宣称“多字符输入 fills following slots”，但每个 `<Input maxLength={1}>` 第 88 行限制原生只接受 1 字符，粘贴多字符在进入 `onChange` 前很可能被截断；两条声明矛盾。
  - NumberField `onText` 第 67-73 行遇到 `""`、`"-"`、`"."`、非数字直接 `return`，不调用 `ctrl.sync` 且不设置 `tick`；原生输入已经变成非法/中间文本，但受控 model 仍是旧数值，触发 H-1 同类的 model/native 不同步。`atMin()`/`atMax()` 第 75-76 行计算后从未使用，步进按钮在上下界仍可点击（点击只是被 clamp 成无变化）。
- 影响：OTP 用户无法正确编辑中间/空槽位、粘贴体验差；NumberField 输入非法字符后显示与模型不一致。
- 建议：OTP 用固定长度数组/槽状态（或仅在输入后补位不删除中间空槽），与 `value` 字符串映射明确规则；去掉 `maxLength=1` 或真正支持多字符粘贴分发；NumberField 在 parse 失败时把原生输入恢复为当前格式化值（受控回写），并将 atMin/atMax 绑定到按钮 disabled。

#### M-5 高频 Stream→Widget 投递无背压/合并，UI 队列可被任意增长；`Stream.Push` 共享 slice 与注释不符

- 文件/行：
  - `adapter/mygo/renderer.go:86-106`（每次 `stream.Subscribe` 回调都复制 payload 并 `a.Post(func(){...})` 一个独立闭包）
  - `registry/streams.go:41-65`（一次 `Push` 把同一个 `payload` slice 传给所有 subscriber；注释声称“delivers a copy of data to every current subscriber”）
  - `registry/registry.go:100-119`（`NewStream` 加入 map；`Stream.Close` 不会从 map 移除，长期创建+关闭会保留对象）
- 影响：数据面定位是“高频直通”，但终端输出/日志风暴时每次 push 都产生一个 Go 闭包与拷贝，UI 帧率低或 Context 尚未绑定时队列无界增长，存在内存/延迟雪崩；直接调用 `Subscribe` 的宿主 subscriber 若修改 payload 会影响其他 subscriber。
- 建议：按订阅者做有界 ring/最近值合并（UI 只消费最新完整 chunk 或按帧 drain 上限；满时丢弃并计数/报错），避免每 push 一个闭包；`Push` 为每个 subscriber 复制或明确禁止修改 payload；`Stream.Close` 从 Registry map 删除（或提供 Engine 清理方法）。补高吞吐长稳测试（例如 10k pushes 未 Frame 时队列有界）。

#### M-6 资源上限不完整：回调数、pending/JSON 大小、图像解码、归档输入文件；batch 校验失败缺少回滚

- 文件/行：
  - `protocol/protocol.go:19-28`（只定义 MaxOpsPerBatch=10000、MaxNodes=200k、MaxStyles=50k、MaxValueDepth=64）
  - `reconciler/session.go:474-487`（`OpAddEvent` 没有 MaxCallbacks 限制；恶意/异常 JS 可在 2s 内创建大量 callback）
  - `reconciler/session.go:629-787`（每个 host 调用只 append 到 `pending`，没有 pending 总量/总字节上限；`hostBatchCommit` 只有在 commit 时才按 MaxOpsPerBatch 拆分）
  - `reconciler/session.go:766-785` + `:358-372`（batchCommit 逐条 validate；中途失败时前面已 mutate 的 `styleIDs/nodeIDs/...` 和已 append 的 `pending` 不回滚；例如 registerStyles 循环中第 N 个失败，前 N-1 个 ID 已登记但当前 op 未 append，后续重试会报 duplicate）
  - `adapter/mygo/adapter.go:1659-1705,1248-1281`（Image data URL/SVG 解码没有原始字符串字节数、像素/尺寸上限；在 UI 线程同步解析）
  - `mygotsx.go:171-175,199-206`、`archive/archive.go:389-399,708-710`、`archive/cli.go:88-105`（`FromPackageFile`/`FromFile`/`ReadFile`/CLI pack 对输入文件先 `os.ReadFile` 整体读入，归档的大小限制在读取之后才检查）
- 影响：不可信 JS/归档/图片可绕过 JS MemoryLimit 在 Go 侧消耗大量内存/UI 卡顿；恶意事件表/pending 同样放大。对归档路径本身已有路径/zip 大小限制（`Read` 内 Limits 做得很好），但入口 `os.ReadFile` 仍可被超大文件打到 OOM。
- 建议：增加 `MaxCallbacksPerSession`、pending ops/bytes 预算（超限结构化 BridgeError）并在错误时回滚本次批次已做的 handle 变更；对 Image/SVG 设输入字节和尺寸/像素上限（`ui.DecodeImage` 前先检查 PNG/JPEG 头或使用带限制的 decoder）；文件读取改用 `io.LimitReader`/`os.Stat` 上限检查（`MaxArchiveBytes`/合理 compressed cap）。

#### M-7 动态样式与编译器缓存只增不减；aux style ID 泄漏

- 文件/行：
  - `packages/core/src/index.ts:353-378`（`styleCache`/`nextStyleId` 会话内只增；每次动态 style 值变化都新注册一个样式 ID）
  - `adapter/mygo/adapter.go:204-207,448-470`（`rawStyles/styles/styleCache` 只在 `Cleanup` 清空）
  - `adapter/mygo/adapter.go:1447-1457`（`applyAuxStyle` 每次动态 `anchorStyle`/`backdropStyle` 对象更新都 `auxStyleSeq++` 并写入 `a.styles`，旧 ID 永不删除；aux ID 从 `1<<24` 开始且不受 Session MaxStyles 约束）
  - `runtime/compiler.go:67-75,107-195`（Engine 级 `compiled`/`linked` map 按源码哈希永久缓存，无上限/淘汰；AI 热更新或大量不同源码会让 Engine 常驻内存持续增长）
- 影响：连续动画式动态 style（例如随滑块连续计算的背景/宽度）、反复主题/遮罩样式更新、长时间 dev 热重载，最终触发 `MaxStylesPerSession`/内存增长；aux style map 泄漏对长期运行的浮层尤其明显。
- 建议：样式注册引入引用计数或 LRU/上限 + 过期回收（对动态值避免每帧新 ID，可对高频属性走属性函数绑定）；`applyAuxStyle` 复用/内容哈希缓存并在旧 ID 无引用时删除；Compiler cache 增加容量/字节预算或按版本淘汰，至少给 Engine 提供 `ClearCache`/指标。

#### M-8 错误吞吐与降级语义不一致

- 文件/行：
  - `packages/mygoui-tsx/src/headless/utils.ts:45-70`（`renderChildren`/`renderTriStateChildren` catch 任意异常后 **`return children`**；把 render-prop 函数原样作为 children 返回，core 会把它当文本 getter 再调用/报错，原始错误被吞掉且诊断失真）
  - `adapter/mygo/adapter.go:875-893`（Release 下 style 解析失败会把 `id` 置 0 并 `rec.styleID.Set(0)` 清掉旧样式）
  - `adapter/mygo/adapter.go:1345-1349,448-507`（Release 下非法 shader/preset/fps 等 `fail` 返回 nil 但提前 return，保留旧 `shaderCompiled`/`shaderUniforms`；ThemeProvider 无效 palette 的提前返回见 M-3）
  - `examples/mygoui-tsx-gallery` 的若干 `render*` 异常调试困难（与上述相关）
- 影响：同一类非法输入在 DevMode 报 `RenderError`，Release 有的清空旧值、有的保留旧值、有的跳过整个节点更新；render-prop 抛错变成二次“文本”错误，不利于 AI 修复循环。
- 建议：定义统一 Release 降级策略（推荐：保留上一次合法值 + 记录诊断计数/一次 OnError），`fail` 不应使调用方跳过整个节点更新；`renderChildren` 捕获后应 `reportError`/重新抛出，而不是返回函数自身。

#### M-9 Close 后 Instance 仍通过 `session`/`sessionToken` 保留 Session/Script/Module/Host 闭包；error-card Reload 与 `lastSource` 存在未加锁读取

- 文件/行：
  - `mygotsx.go:698-715`（`Close` 清 `active` 和 `cleanups`，但保留 `ins.session`；`adapter` 的 `sessionToken` 也没清）
  - `mygotsx.go:220-231`（Instance 字段）、`adapter/mygo/adapter.go:263-273,1748-1766`（`BeginSession` 存 token；`Cleanup` 不重置 `sessionToken`）
  - `runtime/script.go:71-74,543-557`（Script 释放 loop/rt，但仍保留 `mod` 和 `opts`，`opts.BridgeHost`/`Modules` 闭包引用 Session）
  - `mygotsx.go:428-436`（error card reload goroutine 调用 `lastSource()`）对比 `:453-479`（`storeLastSource/lastSource` 访问 `lastSrc`/`hasLastSrc` 无锁）；`Reload` 写 `lastSrc` 和 Close/Reload 可在 `lifecycleMu` 外读
- 影响：如果宿主保留已 Close 的 Instance 引用（常见于卡片列表/缓存），被保留的 Session、Script、Module、HostFunc 闭包与最后源码字节都不会随清理释放；`test` 仅验证统计归零，未测“保留已关闭 Instance”的内存。error-card 点击与宿主并发 Reload 存在 Go data race（当前 race 测试未覆盖）。
- 建议：关闭完成后清理 `ins.session`/`adapter.sessionToken`/`lastOpts` 等（Done channel 独立保存），或明确文档“关闭后仍有保留开销”；`lastSource/storeLastSource` 用 `lifecycleMu` 或独立 mutex 保护并加 race 回归测试；`Script.release` 清 `mod`/opts 中可释放引用（若 API 仍可诊断则需权衡）。

#### M-10 文档、交接入口与 CI 配置漂移

- `.github/workflows/ci.yml:3-4` 只有 `on: workflow_dispatch`（手动触发），但 `README.md:38` 描述“CI 在 windows-latest/macos-latest 上执行…”且 `docs/notes/dogfooding.md:17-22` 记录 push/PR 运行；当前 push/PR 不会自动跑测试，徽章/质量门禁失真。
- `docs/notes/CURRENT.md:63-66` 仍写“Controls 9/9、其余 12 组/77 页占位；UIArc 8/121 接入”，而同一文件 `:74` 与 `README.md:44` 已写“Headless 39/86、UIArc 35/121”；`README.md:41` 也保留旧的“Controls 9/9、其余 77 占位”。交接入口内部自相矛盾。
- `packages/compiler` 文档称 TransformTSX 内存编译（H-5）；`README.md:258` Signal 自动转 getter与 H-2/M-1 不一致；G21 (`docs/notes/mygoui-tsx-gaps.md:30`) 称受控 change 镜像修复，但 H-1 的受控拒绝与快速回写仍失败。
- 建议：CI 若确为本仓库只手动触发，则修正 README/徽章并注明本地/发布前手动流程；若需要 push/PR 门禁，恢复 `push`/`pull_request`（不等待本次审查跑 CI）。CURRENT/README 只保留一处权威进度数字，删除旧快照段落。

#### M-11 工具链/类型检查与打包边界

- `tsconfig.json:17-24` `include` 包含示例与 `packages/mygoui-tsx/src`，但 **不包含 `packages/core/src/**/*.ts`**；`tsc` 使用 `paths` 指向 `.d.ts`，而 esbuild 只剥离类型不做类型检查。因此 core 运行时源码的类型错误不会被 `npm run typecheck:examples` 发现（例如 `__flushForTests` 未出现在 `index.d.ts` 也说明声明/实现的漂移检测缺失）。
- `packages/core/package.json:6` 与 `packages/mygoui-tsx/package.json:6` 的 `main` 指向 `./src/index.ts`（TS 源码）；`mygoui-tsx` 源码 import `@mygo-tsx/core`，但自身 package.json 没有 `dependencies/peerDependencies` 声明；`@mygo-tsx/cli` 依赖 esbuild，但运行时按相对路径解析 `../../core/src` 与 `../../mygoui-tsx/src`。在 workspace/本地 CLI 场景可用，但作为公开 npm 包发布不可用。`mygoui-tsx` 版本 `0.1.0` 与 root/core/cli `0.3.0` 不一致。
- 建议：将 `packages/core/src/**/*.ts` 纳入一个 `tsconfig.core.json` 或现有 include；启用 `noUnusedLocals/noUnusedParameters`（现有问题见 §3）；若计划发布 npm 包，补 `exports` 的 `dist` 产物/构建脚本/依赖声明并统一版本。

### Low

| ID | 位置 | 问题/证据 |
| --- | --- | --- |
| L-1 | `adapter/mygo/renderer.go:349-354` 等 | `buildNode` 每次执行 `ui.OnCleanup(func(){cleanupCount.Add(1)})`，用于统计的计数节点随重建增加；仅统计用途但会改变 MyGo cleanup 表内容。 |
| L-2 | `adapter/mygo/adapter.go:84,174,1203-1226` | `tableVersion` 写入后从未读取；`Table.columns` 只在 `renderer.go:632` `Peek`，因此动态 columns 更新不生效，且类型 `TableProps.columns: TableColumnDef[]` 非 Reactive（文档说挂载确定），但 `tableVersion` 是死信号/错误暗示。 |
| L-3 | `mygotsx.go:339-361` | `newSession` 接收 `dev bool` 但未使用（内部固定 `ins.engine.opts.DevMode`）；`Load`/`Reload` 都传值，属签名/死参数。 |
| L-4 | `packages/core/src/index.ts:726` | `HostNode.callbackIds` 只 push、从未读取；与 owner cleanup 管理重复，属死字段。 |
| L-5 | `packages/mygoui-tsx/src/headless/controls/radio-group.tsx:39`、`toggle-group.tsx:42`、`uiarc/toast.tsx:20`、`uiarc/select.tsx:9` 等 | 未使用导入/变量：`npx tsc -p tsconfig.json --noUnusedLocals --noUnusedParameters` 报 24 条，含 `atMin/atMax`、`strOf`、`UIARC_ICONS`、`StyleSpec`、`uiarcMotion`、`headless/overlays/preview-card.tsx:35` 的 `label` 等。G21 文档/结构表明这些多为临时重构遗留。 |
| L-6 | `packages/mygoui-tsx/src/uiarc/styles.ts:50-76` | `uiarcMarkStyle`/`uiarcFocusVisible` 导出但整个 `src/` 无调用方（死代码/未使用的样式 API；`uiarcMarkStyle` 也没有遵循 `focusVisible`）。 |
| L-7 | `registry/streams.go:41-65` | `Push` 只做一次 payload copy 并共享给所有 subscriber，与注释“copy to every subscriber”不符；若某个 subscriber 就地修改切片会串扰其他订阅者（见 M-5）。 |
| L-8 | `packages/mygoui-tsx/src/theme/tokens.ts:592-602` | `Palette` 注释称“returns independent concrete colors”，实际返回 `paletteCache` 共享可变对象；调用方若就地修改会污染全局缓存。 |
| L-9 | `packages/mygoui-tsx/src/headless/inputs/number-field.tsx:75-76` | `atMin/atMax` 计算后未用（步进按钮不在边界禁用，只靠 clamp 无效果）；与 M-4 一起修。 |
| L-10 | `packages/compiler/compiler.go:159-175` | `toDiagnostic` 对 `/mygotsx/` 内置虚拟文件错误使用 `displayName`，行号/列号可能被错误归到用户文件；另外 `TransformTSX` 无 `ctx`/超时参数，不响应取消。 |
| L-11 | `protocol/meta.go:223-243`、`mygotsx.go:302-315`、`archive/archive.go:578-584` | `ModuleSource.Meta`/archive manifest 与源码 header 的 `ModuleID` 不一致不会报错（只比较 ProtocolVersion/MinEngineVersion）；`decodeStrictJSON` 未拒绝重复 JSON key；`Package.Sign` 使用缓存 `manifestRaw`，调用方创建后修改 `Manifest` 会被静默忽略。 |
| L-12 | `examples/mygoui-tsx-gallery/src/App.tsx`、`packages/mygoui-tsx/...` | 若干“Reactive”实现组合/重复：`UIArcDialog`/`UIArcToast` 外层与 `HeadlessDialog`/`HeadlessToast` 各建一层 `useOpenControl`；`UIArcAccordion` 等大量重复 `mergeStyle` boilerplate；`uiarcToaster` 等仅用 `t` 未用；见 §3。 |

---

## 3. 冗余 / 可维护性

1. **Gallery 页面模板重复**：`examples/mygoui-tsx-gallery/src/pages/controls/` 39 个 `.tsx` 共 **2,349 行**（最大 `button.tsx` 132 行、`toolbar.tsx` 101 行），每个都手写 `export const xxxMeta` + `Preview` 骨架 + API/键盘/无障碍/Related 元数据；`gallery_test.go`/`lab_test.go`/`newpages_test.go`/`scroll_test.go`/`smoke_test.go` 合计约 3,500+ 行。建议抽一个 `defineControlPage(meta, Preview)` 工厂或数据驱动注册表，减少复制漂移（也直接缩小 gallery bundle 的元数据体积，但代码串仍占主要部分）。
2. **mygoui-tsx 体量与分层冗余**：`packages/mygoui-tsx/src` 107 个 `.ts/.tsx` 共 **8,709 行**，其中 `uiarc/*.tsx` 38 个文件 **3,291 行**。Headless/UIArc 双层本身是清晰设计，但大量 wrapper 重复 `tokensOf()/mergeStyle()/const { app,t }` 与 panel 样式覆盖（`uiarcPanelFace` 之后每个组件再覆盖 `p/gap/radius/shadow`）；可抽共享的 `variant` 风格构建器，避免颜色/动效策略散落。
3. **死代码/未使用符号**：`npx tsc --noUnusedLocals --noUnusedParameters` 报 24 条（`radio-group.tsx`/`toggle-group.tsx` 的 `t`、`accordion/tabs/navigation-menu/number-field/menubar` 的 `strOf`、`color.ts` 未使用的 import、`uiarc/checkbox.tsx` 的 `t`/`StyleSpec`、`uiarc/form.tsx` 的 `reduce`、`uiarc/preview-card.tsx` 的 `uiarcMotion`、`uiarc/select.tsx` 的 `UIARC_ICONS`、`uiarc/switch.tsx` 的 `StyleSpec`、`uiarc/toast.tsx` 的 `t`、`preview-card.tsx` 的 `label`、`counter/ui.tsx` 的 `Box/ScrollView` 等）。`uiarcMarkStyle`/`uiarcFocusVisible` 完全未使用；`tableVersion`/`HostNode.callbackIds` 为死字段；`newSession(dev bool)` 为死参数。
4. **文档自我重复/过期**：`CURRENT.md` 同一节同时维护两代进度快照（§1 M-10），`README.md` 在 41/44 行重复叙述旧/新切片，`mygoui-tsx-gaps.md`、`phase*` 长记录中多处“最新/本轮”相对时间表述会迅速过期。建议 CURRENT 只保留链接+当前数字，历史细节放 CHANGELOG/验证记录。
5. **生成物边界**：`runtime/core_virtual.js`/`jsx_runtime_virtual.js` 是生成物（`scripts/build-core.mjs` 同步），CI 有 diff 检查；但本地 `tsconfig` 不检查 `packages/core/src`（M-11），且 `packages/core/dist` 被 gitignore 后 packages/core/package.json main 指向 src，存在“实现以 TS 源为准、类型以手写 d.ts 为准”的双源漂移风险。建议把 d.ts 与源类型通过构建/检查串联（例如生成或 at least `tsc` 检查源）。
6. **命名/目录一致性**：UIArc 基础组件在 `components/`（Badge/Kbd/Separator/Spinner/ThemeProvider）而 Button 别名在 `components/button.tsx` 转发到 `uiarc`，其余 UIArc 都在 `uiarc/`；TopBar/Sidebar/Foundations 在 gallery 目录内，打包/类型检查通过相对路径耦合。可接受，但文档应明确“UIArc 全量在 uiarc/，components/ 是历史兼容入口”，减少新增组件放错层。
7. **测试辅助重复**：Go 根测试大量重复 `waitCond/clickAndWait/waitGallery` 实现（`phase2_components_test.go`、`phase2_reload_errors_test.go`、`gallery_test.go`、`lab_test.go`、`scroll_test.go`、`newpages_test.go` 各自定义等待循环）；可以考虑只在测试辅助包中统一，减少超时/轮询策略不一致（可能也影响 launcher flake 诊断）。

---

## 4. 优化空间

1. **批量应用与分配**：`reconciler/session.go:828-853` 的 `applyBatchOnUI` 对 batch 中每个 op 都调用 `s.applier.ApplyBatch([]protocol.Op{op})`，每次构造单元素切片并动态分派；可以一次 `ApplyBatch(batch)` 或让 adapter 批量按序应用（错误位置需记录），在 Gallery 初始 834 ops、长列表更新时有可观减少分配/调用开销。`ApplyOp` 内 `CreateNode` 每次排序 props key（`adapter.go:502-509`），对大量节点/属性可缓存或保持 JS 发送顺序（协议顺序本身固定）。
2. **Gallery 初始树/主题切换成本**：
   - 实测初始 `Nodes=332 / Styles=101 / Callbacks=67 / AppliedOps=834`，而当前只显示一个示例页。`App.tsx:121-159,185-225` 为所有 5 个 section 各挂 `Show`+Sidebar 分支、`Sidebar.tsx:232-310` 为全部 groups/pages 创建 `Show` 和按钮描述符，`App.tsx:205-215` 为 39 个 IMPLEMENTED 页各建 `Show`（虽然只挂载 active 分支，但所有 Show effect 均存在并订阅全局 section/group/page signals）；可将侧栏按 section 惰性挂载、用单个切换节点替代 39 个订阅、或把非活动分组页做成原生 `ui.For`/延迟分支。
   - 主题/accent 切换 p95=5.00 ms：每次切换会重跑所有组件 style getter（`tokensOf()`/`Palette` 读取 `app.dark/app.accent`）并重新 intern→JSON 发 style ID；可对 `(dark,accent,reduceMotion)` 的样式结果做集中 memo/预编译，或把 UIArc 颜色改成 MyGo 语义 Token（`s.Palette` 原生随 Theme 切换，无需 JS 重算全部 hex）。预期主题切换降到接近单次 ThemeProvider palette 更新成本，且显著降低样式 ID 增长（M-7）。
   - 页面切换 p95=10 ms：每次切换卸载/挂载整个 ControlsPage（大量 UIArc 组件与样式）且 `ScrollView` 保留旧状态；若页状态可保留（keep-alive）或只重建内容区，或减少每页 show wrappers，可降低至几 ms。
3. **样式编译/传输**：`stableStringify`（core:356-366）+ `JSON.stringify`（bridge.js registerStyles）对大 style spec 做两次遍历；`styleCacheKey`（adapter style.go:1021-1027）又对每个 raw style 在 Go 重新 `json.Marshal`；可复用 JS 已序列化字符串/发送稳定 JSON，Go 直接 `[]byte` 为 cache key，避免二次编码。对于高频动态属性（Slider 拖动数值、动画）优先单属性绑定/原生动画，而非整 style bundle 重注册（也仍受 H-3 类型问题影响）。
4. **订阅/绑定数量**：Gallery 每个 `Show`、每个动态 prop、每个 style getter 都创建 handler/effect；`For`/`Show` 在 JS 侧维护完整条目树并用 `insertChild` 锚点移动，初始Gallery 332 节点/67 回调（正常路径）但每个组件都有 effect + UI signals。可评估把高频/结构简单的静态子树直接编译成 host 描述符批量创建，或对 `Show` 静态条件做常量折叠（`Show when={false}` 不创建 effect）。对照 P2-11 结论：当前微基准约 9µs 更新仍远低于 NFR，但 Gallery 完整路径 p95 已 5–10ms，说明成本主要在 UI 树规模/样式/布局而非桥接 ops，优先级应是减少节点/样式重算而非过早重写控制流。
5. **测试/构建耗时**：`go test ./...` 本地约 14–15s，`-race` 约 75s（首次含 flake 重跑约 35s+）；`examples/mygoui-tsx-gallery` 5.5s，`compiler` 测试会调用 esbuild/TransformTSX；Go 测试每次临时 `node` CLI 构建（`buildLauncherUI`/gallery helper）导致依赖 Node，可缓存已构建示例到 `t.TempDir` 之外的一次性缓存（测试内 sync.Once/共享构建）减少重复 0.2s/次和抖动。`-cover` 运行中部分包时长异常增大（并发+覆盖率插桩），跑覆盖率/race 时避免与构建并发。
6. **Compiler/Archive**：`runtime/compiler.go:111-114` 在整个 Compile/Link 期间持有全局互斥锁，限制多个 Instance 并发冷加载；可按 entry hash 分片或编译阶段无锁（moejs.Module 编译只读）；增加 cache 预算（M-7）。`archive.Read` 可流式读取 ZIP 而非 `os.ReadFile` 整体读入（M-6）。
7. **前端包工具链**：把 `packages/core/src` 纳入 tsc、开启 noUnused；CLI 的 `buildOnce` 写文件用临时文件+rename（像 manifest 那样）；`build:core` 已经检查同步；CLI 构建时间 200-285ms 对 gallery 390KB 合理，esbuild Go 内存编译 3.0ms 也合理，不是当前瓶颈。

---

## 5. 性能评估（实测）

### 5.1 环境

- Windows 11/10 amd64（PowerShell），Go `1.27.3`，Node `v23.11.1`，npm `10.9.2`，12th Gen Intel i5-12400（12 线程），无显示器/未跑真实窗口 opt-in。
- 无头 Tester = `ui.NewTester` CPU 布局/光栅；Windows `time.Now` 粒度导致 p50 常为 0（短样本被截断），均值/p95 更有参考性；与 `docs/notes/dogfooding.md` 口径一致。

### 5.2 已有基线命令实测（`CGO_ENABLED=0`）

| 指标（当前实测） | 结果 | 历史/目标对比 |
| --- | --- | --- |
| `TestPhase1Metrics` 冷 Load（编译+链接+mount） | **4.688 ms** | Phase1 `~4.0ms`，Phase2 `~4.62ms`，Phase3 `~6.0ms`（同一量级） |
| 缓存编译 Load | **72.396 µs**（50 次均值） | 历史 71–86µs；正常 |
| JS bump `Script.Call`（20-op chunks） | avg **2.816 µs**，p95 **25.785 µs** | 历史 avg 3.5–5.06µs / p95~50µs；优于历史 |
| UI frame apply+layout+paint（纯 Tester fixture） | avg **5.881 µs**，p95 **26.52 µs** | 历史 avg 4.3–5.5µs / p95 26–50µs；持平 |
| JS→UI 完整往返（2000 轮） | avg **8.697 µs/round** | 历史 9.0–10µs；持平 |
| 空闲 Session Go heap（16 实例，GC 后） | **22,880 B/instance**（~22.3 KiB） | Phase2 21.5KB / Phase3 21.8KB；小幅 +~1KB，远低于 2MiB（不含 UI） |
| `TestPhase2ReloadMetrics` | avg **206.38 µs**（10 次缓存重建） | Phase2 ~155µs / Phase3 ~300µs；波动范围内 |
| `TestPhase2CompilerTransformLatency` | avg **3.006 ms**（20 次内存编译） | 历史 2.61–2.76ms；略高 ~9%（缓存/机器波动） |

### 5.3 Launcher 完整 Session 内存/延迟（`MYGO_TSX_LAUNCHER_METRICS=1`）

| 指标 | 当前实测 | 历史文档 | 判定/备注 |
| --- | ---: | ---: | --- |
| 空 Tester 基线 | 1,138,216 B | 1,083,048 B | 基线稍高（环境/字体缓存） |
| launcher UI N=1 delta | 1,815,336 B（1.73 MiB） | 1,740,680 B（1.66 MiB） | 约 +4% |
| launcher UI N=2 delta | 2,449,776 B（2.34 MiB） | 2,339,112 B（2.23 MiB） | — |
| launcher UI N=4 delta | 3,488,040 B（3.33 MiB） | 3,277,512 B（3.13 MiB） | — |
| launcher UI 边际/实例 | **557,568 B（544.5 KiB）** | 512,277 B（500.3 KiB） | +~9%，仍 <2 MiB |
| stress UI（40 For + List40）N=1 | 3,234,040 B（3.08 MiB） | 2,968,864 B（2.83 MiB） | — |
| stress UI N=4 | 8,771,784 B（8.37 MiB） | 7,787,520 B（7.43 MiB） | — |
| stress UI 边际/实例 | **1,845,915 B（1.76 MiB）** | 1,606,219 B（1.53 MiB） | **+~15%，仍 PASS 但仅余 ~0.24 MiB 到 2 MiB** |
| stream push→widget UI（200 样本） | avg 36.074 µs，p50 0，p95 **509.1 µs**，p99 516 µs | p95 506.8 µs | PASS（p95<5ms，约 10× 余量） |
| Input typing→onChange→filter→UI（200 样本） | avg 84.629 µs，p50 0，p95 **519.7 µs**，p99 527.7 µs，max 1.3578ms | p95 596.5 µs | PASS（约 9.6× 余量；略优于历史） |
| 100 次 Reload（单插件重建） | heap 3,621,176→4,524,552 B（**+903,376 B ≈ +0.86 MiB**），goroutines 4→4，avg **1.187 ms**，p95 **2.005 ms** | +0.87 MiB，avg 1.173ms/p95 2.002ms | 与历史一致；句柄 22/11/7、订阅 1/1、清理 100/100 稳定 |
| 50 轮双实例 Load/Close | heap 2,365,512→2,872,544 B（+507,032 B），goroutines 2→2 | +~0.5MiB 后平坦 | 无句柄/订阅/goroutine 泄漏 |

### 5.4 Gallery 完整 UI（新增实测，临时 Go 程序未提交）

| 指标 | 实测 |
| --- | ---: |
| Gallery CLI 产物 | **390,841 B**（约 382 KiB） |
| 冷 Load（编译/链接/mount，不含首帧 UI） | **44.71 ms**（`Nodes=332 Styles=101 Callbacks=67 Batches=1 AppliedOps=834` 于首次渲染后） |
| 温 Load（同 Engine 20 次均值） | **14.03 ms** |
| `ui.NewTester(... ins.Render())` 调用耗时 | **27.80 ms** |
| 完整 UI 内存（同 launcher 口径，减空 Tester 基线） | N=1 delta **11,660,424 B（11.12 MiB）**；N=2 delta **19,291,000 B（18.40 MiB）**；**边际 ≈ 7,630,576 B（7.28 MiB/实例）**；固定 ≈ 4,029,848 B（3.84 MiB） |
| 主题切换（点击 Toggle theme，等待侧栏文本，n=60） | avg 3.51ms，p50 3.01ms，**p95 5.00ms**，p99 5.19ms，max 6.01ms |
| accent 切换（Next accent，n=60） | avg 3.39ms，p50 3.00ms，**p95 5.00ms**，p99 6.00ms，max 6.01ms |
| 页面切换（nav-input/nav-button，等待目标文本，n=40） | avg 7.30ms，p50 7.00ms，**p95 10.00ms**，p99 10.00ms，max 12.00ms |

> 口径说明：Gallery 的内存增量包含无头 Tester 对整棵 332 节点 UI 树（含文本布局/MyGo 节点资源），并非纯 JS Session 内存；但这是与 `dogfooding.md` “完整 Session” 相同的测量口径。相对空 Tester 边际 7.28 MiB 已明显超过 2 MiB 目标，需要 heap profile 区分 MyGo Tester 缓存 vs Session/样式/节点开销。交互延迟包含 `tt.Frame()` 轮询、布局/绘制，不含真实 GPU；Windows 计时粒度导致值多为 ms 级离散。即便口径偏保守，页面切换 p95=10ms 和主题切换 p95=5ms 对 NFR-P3 也是真实回归信号。

### 5.5 产物体积与构建耗时

| 产物/命令 | 大小 / 耗时 |
| --- | ---: |
| `runtime/core_virtual.js` | 31,635 B |
| `runtime/jsx_runtime_virtual.js` | 2,645 B |
| `packages/cli/src/cli.mjs` | 14,025 B |
| examples/counter | 26,761 B |
| examples/workbench | 27,794 B |
| examples/custom-widget | 25,986 B |
| examples/smoke-window | 33,303 B |
| examples/launcher | 31,019 B |
| examples/visuals | 31,568 B |
| examples/mygoui-tsx-gallery | 390,841 B |
| CLI build counter（3 次） | 176–242 ms（mean ~208 ms） |
| CLI build gallery（3 次） | 198–285 ms（mean ~232 ms） |
| `npm run build:core` | ~699 ms（输出 core 30.9kb / jsx 2.6kb） |
| `go build examples/counter` | ~8.63 s，二进制 33,288,704 B（31.75 MiB） |
| `go build examples/visuals` | ~10.49 s，二进制 34,163,200 B（32.58 MiB） |
| 已有 benchmark（仅 `experiments/phase0`，`-benchtime=50x` 噪声较大） | moejs Compile 10.46µs、Link 13.52µs、RuntimeCreateLoad 6.37µs、CallSimple 64ns；mygo TesterSignalFrame 4.88µs、TesterClick 8.62µs；threading JSBridgeRoundTrip 30.22µs |

对比历史体积：phase3 文档记录 counter 26,515 / workbench 27,548 / custom 25,740 / smoke 33,057 / launcher 30,773 / visuals 31,322；当前每个普通示例约 +246 B（core 切片累积），Gallery 新增 382 KiB 主要来自 39 个示例页的代码/元数据字符串，属于可接受但需关注的体积来源。

### 5.6 当前性能热点与优化优先级

| 优先级 | 热点 | 证据 | 预期收益/风险 |
| --- | --- | --- | --- |
| P0 | Gallery 页面/主题切换样式/节点成本 | p95 5–10ms；332 nodes/101 styles/67 callbacks；每个切换重建页面 | 中高风险；减少 Show/effect 数量、主题 token 原生化，目标 p95<5ms |
| P0 | Gallery 内存 7.28 MiB/实例 | N=1/2 线性回归 | 先 pprof 归因；若主要是 MyGo Tester/节点，减少 UI 节点/侧栏 lines；若为 JS 样式/effect，补清理/缓存回收 |
| P1 | 动态样式/aux style 只增不减 | M-7 | 对长稳/动画场景高收益，改动涉及缓存回收/引用语义，中风险 |
| P1 | 高频 stream UI 队列 | M-5 | 有界队列 + 合并，低-中风险；高吞吐场景收益大 |
| P1 | Compiler 全局锁/无限缓存 | runtime/compiler.go | 多实例并发加载/热重载场景收益中；需保证 Module 不可变并发安全 |
| P2 | 批量 apply/单属性序列化重复 | §4 | 收益中小，低风险；可在基准验证后做 |
| P2 | 测试临时构建缓存、CLI dev 监听 | §4/§6 | 降低 CI/本地测试抖动与耗时 |

---

## 6. 测试与静态检查质量

### 6.1 本次实际运行的基线

| 命令/检查 | 结果 |
| --- | --- |
| `gofmt -l .` | 无输出（通过） |
| `go vet ./...` | 无输出（通过） |
| `npm run test:core` | `core tests passed` |
| `npm run test:mygoui` | `mygoui-tsx theme tests passed` |
| `npm run typecheck:examples` | 通过（注意不检查 `packages/core/src`） |
| `npm run build:examples` | 全部 7 个示例构建成功（体积见 §5.5） |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 全部包通过（约 14s wall）；`examples/mygoui-tsx-gallery` 5.74s、根包 3.81s |
| `CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -v` | 通过；`TestComponentLabPages` 30 子测试 1.31s；`TestRealWindowGallery` SKIP（env 未设置） |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | **首次失败**：`examples/launcher::TestLauncherHeadlessMultiInstanceInteractions` 在 `launcher_test.go:174` 超时（log 最终 `query "docsz"`）；其他包通过、无 race report；隔离重跑 3/3、10/10 通过 |
| `CGO_ENABLED=0 go test ./examples/launcher -run TestLauncherHeadless... -count=20` | **2/20 失败**，同一断言/同一 `docsz` 文本，确认非 `-race` 专属的 flaky（根因 H-1） |
| `go test . -run TestPhase1Metrics` | 通过（数值见 §5.2） |
| `go test . -run TestPhase2ReloadMetrics` / `go test ./compiler -run TestPhase2CompilerTransformLatency` | 通过（206µs / 3.006ms） |
| `MYGO_TSX_LAUNCHER_METRICS=1 go test ./examples/launcher -run TestLauncherMetrics` | 3 个指标测试全部通过（数值见 §5.3） |
| 临时 Go/Node 实验（未提交） | 复现 H-2/H-3/M-1/M-2/M-3/H-1 rejection；输出见对应条目 |
| `go test ./... -cover`（单包口径） / `go test . -coverpkg=... -cover` | 根包对 adapter/runtime/reconciler/registry/protocol 联合覆盖 **75.2%**；单包 `adapter/mygo` 16.5% 只是因跨包测试未归因，不能直接解读为真实低覆盖 |
| `staticcheck`/`golangci-lint` | 环境未安装，未临时新增依赖 |

### 6.2 覆盖缺口与 flaky 原因

1. **无真实窗口自动回归**：4 个真实窗口测试默认静态 skip：`examples/smoke-window/smoke_test.go:32,920`（`MYGO_TSX_SMOKE_WINDOW=1`）、`examples/launcher/smoke_test.go:29`、`examples/visuals/smoke_test.go:23`、`examples/mygoui-tsx-gallery/smoke_test.go:23`；`custom-widget` terminal 也默认 skip (`customwidget_test.go:165`)。CI 无头环境永远不覆盖 GPU/真实 IME/缩放窗口/焦点；macOS/Linux 真实窗口与真实 GPU 帧率未验证。
2. **核心响应式边界测试缺失**：没有测试 Signal 作为 `Text/Button/Badge` children（M-1）、StyleSpec 字段 getter（H-3）、动态 getter 返回 `undefined` 清属性、受控拒绝回写、快速连续输入（H-1 仅间接超时暴露）、`UIArcButton` Signal loading/disabled（H-2）、Accordion/Tabs/NavigationMenu items Signal 更新（M-2）、ThemeProvider accent token 与 prop 顺序（M-3）、Dialog/Popover hidden（M-2）、OTP 空槽/中间编辑（M-4）、Stream 背压/共享 payload（M-5）。
3. **Node 单测体量小**：`packages/core/test/core.test.mjs` 约 655 行覆盖 signal/control flow/组件描述符，但没有对隐藏 input 边界/错误降级/异步 flush 失败做单元化；`theme.test.mjs` 约 86 行只测颜色/Token；Headless 组件行为大量依赖 Go e2e（`TestComponentLabPages` 30 子测试），出错定位链较长，且很少验证“更新已挂载控件”的路径（多数只测初始/单次交互）。
4. **测试轮询不统一**：各测试各自实现 4s/5s 超时并轮询 `tt.Frame` + `sleep`，H-1 的间歇性丢字表现为 4s 超时而非即时失败，容易被误判为机器慢；建议使用统一 helper 并捕获“native vs model”差异断言，而不是只等最终文本。`TestCLIDevWatchRebuildNotifyManifest` 的历史磁盘负载 flake（phase3 记录）也未加稳健处理。
5. **覆盖率测量口径**：包级 `-cover` 对 adapter 只有 16.5%，但根包跨包 75.2%；建议仓库内建立 `-coverpkg` 基线或至少按功能模块记录，不要直接用单包覆盖判断“质量差”。JS 侧无覆盖率检查。

---

## 7. 优先级修复建议与后续 Worker 任务清单

### 立即（P0，下个补丁前）

1. **H-1 受控输入竞态**：修复 echo/reject 语义并加快速输入回归测试；这是唯一已在当前基线中确认会让测试稳定失败/丢字符的问题。
2. **H-2 UIArcButton Signal**：与 H-1 一起作为“Reactive 承诺”第一优先，改动小、用户影响大。
3. **H-3 StyleSpec getter**：至少让 DevMode/构建期报错，不能静默丢弃；若实现字段级动态，同步测环境、类型和文档。
4. **安全决策 H-4/H-5**：确认 `compiler.TransformTSX` 与 `RegisterModule` 的威胁模型；若面向 AI/第三方，立即限制文件系统解析并移除加载期可枚举全局，否则在 README 明确“只接受可信 TSX/插件”。

### 随后（P1）

5. M-1/M-2 Reactive 契约对齐（Signal 文本、动态清除、结构性 props 重建/类型收窄、overlay hidden、Input modes）。
6. M-3/M-4 ThemeProvider、OTP、NumberField 修复与测试。
7. M-5/M-6 Stream 背压、资源上限、batch 回滚、文件/图片大小限制。
8. 性能：Gallery 7.28MiB / p95 5–10ms 的 pprof 归因与优化；stress UI 1.76MiB 回归监控；M-7 缓存上限。
9. M-8 错误降级一致性、M-9 Close 保留/数据竞争。

### 暂缓（P2）

10. M-10/M-11 文档同步、CI 触发策略、tsconfig core 检查、npm 包发布配置。
11. 冗余清理：页面工厂、UIArc 样式构建器、未使用导入/死代码、Palette 缓存可变暴露。
12. CLI dev 原子写/重载排序/监听覆盖、测试临时构建缓存、历史文档重排。

### 可交给后续 Worker 的具体任务（建议拆单）

| 任务 | 文件范围 | 验收建议 |
| --- | --- | --- |
| T1 受控输入竞态修复 | `packages/core/src/index.ts`、`adapter/mygo/renderer.go`、`adapter/mygo/adapter.go`、`examples/launcher/launcher_test.go` | 快速三连退格 `-count=50` 零失败；拒绝回写测试；受控 Input/Checkbox/Select/Dialog/Popover 拒绝与接受双路径；现有 core/Go 测试全绿 |
| T2 Reactive 契约（text + style + clearing） | `packages/core/src/index.ts`、`packages/core/index.d.ts`、`packages/mygoui-tsx/src/**`（UIArcButton/Headless/Menu/Popover/Toast/Progress/Meter）、`adapter/mygo` | 新增 Node/Go 回归覆盖 Signal 文本、字段级 style（实现或明确报错）、getter 返回 undefined 清除、UIArcButton Signal loading/disabled；`typecheck` 无构建错误 |
| T3 结构性/隐藏/输入 props 响应式 | `adapter/mygo/{adapter.go,renderer.go}`、`packages/mygoui-tsx/src/headless/{disclosure,pickers,overlays,inputs,display}`、`packages/core/index.d.ts` | Accordion/Tabs/Nav/Menu items Signal 更新、Dialog/Popover hidden、ScrollView keep/scrollbar、Input multiline/rows/maxLength、Slider step 更新；每项至少 1 个行为回归 |
| T4 ThemeProvider / OTP / NumberField | `adapter/mygo/adapter.go`、`headless/inputs/{otp-field,number-field}.tsx`、对应 lab/gallery 测试 | DevMode `<ThemeProvider theme="dark" accent="accent">` 与 inherit 均通过；Release 非法 palette 保留有效主题并可诊断；OTP 中间槽/空槽/粘贴测试；NumberField 非法输入回写测试 |
| T5 安全边界验证 | `runtime/script.go`、`registry/registry.go`、`compiler/compiler.go`、README/架构 | 新增测试：模块顶层枚举/捕获 global 不得得到 host 表；`TransformTSX` 拒绝相对本地 import（或显式 allowlist）；文档明确威胁模型与所有 Engine 模块可见性 |
| T6 稳定上限/生命周期 | `reconciler/session.go`、`protocol/protocol.go`、`adapter/mygo/renderer.go`、`mygotsx.go`、`archive/archive.go`、`registry/streams.go` | 回调数/ pending 字节上限测试；batch 失败回滚；流 10k push 未 Frame 队列有界；超大图片/归档文件有界错误；Close 后保留 Instance 引用内存回归；error-card Reload race 测试 `-race` 通过 |
| T7 性能剖析与 Gallery 优化 | `examples/mygoui-tsx-gallery/src/**`、`packages/mygoui-tsx` theme/uiarc、`adapter/mygo` | 提供 heap profile（区分 MyGo Tester/Session）；减少非活动 Sidebar/页面节点/订阅；主题切换复用 styles；按同脚本复测 gallery 边际内存、主题/页面延迟并记录基线 |
| T8 测试/静态质量与文档 CI | `.github/workflows/ci.yml`、`tsconfig.json`、`README.md`、`docs/notes/CURRENT.md`、测试辅助 | `packages/core/src` 纳入 `tsc --noEmit`；`--noUnusedLocals` 清理清零；修正 CI/README/CURRENT 数字与触发条件；统一等待 helper；在本地稳定复跑 race 与 launcher 测试 |
| T9 CLI dev 健壮性 | `packages/cli/src/cli.mjs`、相关 Go 测试 | 输出文件原子替换、重载命令串行/不重叠、watch error 处理、watch 仓库 workspace 组件源或文档声明范围；快速连续保存/失败再保存测试；产物一致性 |
| T10 冗余清理（低风险） | `packages/mygoui-tsx/src/**`、`packages/core/src/index.ts`、`adapter/mygo` | 删除死代码/未使用导出或加使用说明；页面 meta 工厂化（可选）；不改变公共行为，快照/交互测试全绿 |

---

## 8. 附录

### 8.1 实际运行命令（摘要）

```text
go version                                             -> go1.27.3 windows/amd64
node --version; npm --version                          -> v23.11.1 / 10.9.2
git status --short                                     -> M package.json (用户原有修改，未提交；未纳入审查)
gofmt -l .                                             -> (no output)
go vet ./...                                           -> (no output)
npm run test:core                                      -> core tests passed
npm run test:mygoui                                    -> mygoui-tsx theme tests passed
npm run typecheck:examples                             -> pass
npm run build:examples                                 -> 7 个产物全部构建成功（体积见 §5.5）
CGO_ENABLED=0 go test ./... -count=1 -timeout 300s     -> all packages ok
CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s -> 首次 launcher 测试超时失败；其余通过，无 race report
CGO_ENABLED=1 go test -race ./examples/launcher -run TestLauncherHeadlessMultiInstanceInteractions -count=10 -v -> 10/10 PASS
CGO_ENABLED=0 go test ./examples/launcher -run TestLauncherHeadlessMultiInstanceInteractions -count=20 -> 2/20 FAIL (line 174, query docsz)
CGO_ENABLED=0 go test . -run TestPhase1Metrics -count=1 -v
CGO_ENABLED=0 go test . -run TestPhase2ReloadMetrics -count=1 -v
CGO_ENABLED=0 go test ./compiler -run TestPhase2CompilerTransformLatency -count=1 -v
CGO_ENABLED=0 MYGO_TSX_LAUNCHER_METRICS=1 go test ./examples/launcher -run TestLauncherMetrics -count=1 -v
CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1 -v
CGO_ENABLED=0 go test ./... -cover -count=1 -timeout 300s
CGO_ENABLED=0 go test . -coverpkg=./adapter/mygo,./runtime,./reconciler,./registry,./protocol -cover -count=1
CGO_ENABLED=0 go test ./experiments/phase0/{moejs,mygo,threading} -run '^$' -bench . -benchtime=50x
临时 Go 程序 benchgal.go：Gallery 冷/温 Load、首帧 Stats、内存边际、theme/accent/page 切换延迟
临时 Node esbuild 实验：core Signal text/StyleSpec getter/受控拒绝/dynamic clear；mygoui UIArcButton Signal/Accordion Signal items
临时 Go 程序 theme_exp.go：ThemeProvider accent token/hex/palette DevMode/Release
```

### 8.2 未验证项/边界

- 未运行真实窗口 opt-in：`MYGO_TSX_SMOKE_WINDOW`、`MYGO_TSX_LAUNCHER_WINDOW`、`MYGO_TSX_VISUALS_WINDOW`、`MYGO_TSX_GALLERY_WINDOW` 均未设置；未验证真实 GPU 帧率、系统 IME/焦点/真实窗口缩放；历史 Windows 记录见 `docs/notes/real-window-smoke.md`/`phase3-validation.md`，macOS/Linux 真实窗口与 GPU 帧率未验证。
- 未验证 `examples/custom-widget` 的 terminal 原生库运行期（`MYGO_TSX_TEST_TERMINAL` 未设置）。
- 未运行 GitHub Actions CI（按要求禁止），也未安装 `staticcheck`/`golangci-lint`；仅使用仓库已有 `go vet`、`gofmt`、tests、`tsc`、esbuild。
- 工作区原有未提交修改 `package.json` 的 `packageManager: "pnpm@12.18.0+..."` 被保留且未纳入本次报告结论/提交；它与 `package-lock.json`/npm CI 不一致，若该改动是有意迁移 pnpm，应同步 lockfile/CI/wiki，若为试验改动建议不要与评审提交混合。
- 临时实验脚本/日志/二进制均位于 `C:\Users\admin\AppData\Local\Temp\opencode`，未写入仓库、未提交；仓库仅新增本报告并按要求提交推送。
