# P0-3 — 拆分 `packages/core/src/index.ts`（纯重构）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 日期：2026-12-29
- 分支：`836145715/core-split`（从 `main` `5e27e02 fix(types): complete d.ts exports and add export parity check` 新建独立 worktree 分支）
- 范围：仅拆分 `packages/core/src/index.ts`、同步 `packages/core/src/jsx-runtime.ts` 引用关系（该文件保持不变，仍从 `./index` 导出）、更新 `scripts/check-drift.mjs` 中 `__mygo_tsx_meta__` 读取路径、重新生成 `runtime/core_virtual.js` / `runtime/jsx_runtime_virtual.js` 并记录文档；**纯移动/模块化，不改变运行时导出、JSX 约定、signal/effect 调度、样式哈希、桥接协议、组件 props/默认值、DevState 逻辑或错误信息**。未引入新依赖，未修改包外生产文件，未运行/等待/触发 CI。

## 1. 拆分前后文件与行数

拆分前：`packages/core/src/index.ts` 单文件 **1846 行**，混合响应式、桥接、样式、JSX、48 个内建组件、HostNode/挂载、DevState 与入口 hook。

拆分后：`packages/core/src/index.ts` 仅作为统一 barrel（31 行），实现分布在 20 个按职责划分的模块，共 **1976 行**（增加部分为模块注释、import/export 与边界空行，无行为代码重复）：

| 文件 | 行数 | 职责 |
| --- | ---: | --- |
| `src/index.ts` | 31 | 统一 barrel：只 re-export 公开运行时导出集合（含 `export type`），保持 69 个公开导出名与类别 |
| `src/meta.ts` | 8 | `__mygo_tsx_meta__` 协议版本常量、`Fragment` symbol |
| `src/errors.ts` | 18 | `reportError`：经 `__mygo_bridge.reportError` 上报（永不抛出） |
| `src/text.ts` | 27 | `normalizeText` / `isSignalLike` / `toTextProp` 值适配 |
| `src/bridge-ops.ts` | 95 | `__mygo_bridge` op 缓冲（`opsPending`/`bufferedOps`/`nextNodeId`/`queueOp`/`opCreate*`/`opSetProp`/`opInsertChild`/`opRemoveChild`/`opAddEvent`）、`flushOps`/`hasPendingOps`、回调表（注册/注销/查询/取回调） |
| `src/reactive.ts` | 362 | Owner/cleanup、`Signal`/`SignalImpl`、`effect`/`memo`/`batch`、调度器（microtask flush、批量、更新循环保护）、依赖采集（`withCapture`/`captureValue`/`captureText`）、`getCurrentOwner`/`setCurrentOwner` |
| `src/style.ts` | 82 | style spec 解析（getter 字段）、`stableStringify`、缓存/intern、`mergeAnimStyle`、`resolveStyleGetter`、`captureStyle` |
| `src/window.ts` | 65 | `WindowSize` 接口与 `windowSize()` 信号、桥接初始尺寸/订阅回调 |
| `src/jsx.ts` | 45 | `host` 描述符工厂、`jsx`/`jsxs`/`jsxDEV`、`widget`、`Fragment` 分支与 `For` key 合并 |
| `src/components/basic.ts` | 91 | 布局/文本/输入/展示：`Box`/`Column`/`Row`/`ScrollView`/`Grid`/`Split`/`ButtonBase`/`Icon`/`Image`/`Badge`/`Spinner`/`Divider`/`Progress`/`Text`/`Button`/`Input` |
| `src/components/controls.ts` | 89 | 数据/导航/输入/选择控件：`Tabs`/`TabsBase`/`Sidebar`/`List`/`Table`/`Tree`/`Select`/`ComboboxBase`/`Toggle`/`Checkbox`/`Switch`/`CheckboxBase`/`SwitchBase`/`ToggleBase`/`RadioGroup`/`RadioBase`/`Slider` |
| `src/components/overlays.ts` | 30 | 覆盖层/快捷方式：`PopoverBase`/`DialogBase`/`Popover`/`Dialog`/`Menu`/`Toast`/`Shortcut` |
| `src/components/theme.ts` | 6 | `ThemeProvider` |
| `src/components/graphics.ts` | 27 | 图形逃生舱：`Svg`/`Canvas`/`ShaderBox` |
| `src/components/controlflow.ts` | 30 | 控制流描述符：`Show`/`For`/`Dynamic`/`FragmentComponent` |
| `src/components/index.ts` | 7 | 组件 barrel（仅 `export *`） |
| `src/host/entries.ts` | 251 | `Entry`、`CONTROLLED_KEYS`、`HostNode`（id/镜像/动态 create op/`setProp`/`syncChildren`）、`syncNodeChildren`、`CompositeEntry`/`ShowEntry`/`ForEntry` |
| `src/host/mount.ts` | 583 | 描述符规范化/挂载、host/text 挂载、动态 props/style/事件与受控回写 resync、`Show`/`For`/`Dynamic` 挂载 |
| `src/devstate.ts` | 66 | `DevStateProvider`/`defineDevState`/`__mygo_export_dev_state`/`__mygo_restore_dev_state` 与 pending snapshot |
| `src/entry.ts` | 63 | 公开入口 hook：`__mountComponent`/`__dispatchEvent`/`__flushForTests` |

## 2. 模块职责与依赖方向

依赖图（箭头 = import，无循环；仅列内部模块，`__mygo_bridge` 为虚拟模块）：

```text
meta.ts (leaf)
text.ts (leaf)
errors.ts -> __mygo_bridge
bridge-ops.ts -> errors.ts
reactive.ts -> errors.ts, bridge-ops.ts, text.ts
style.ts -> errors.ts, bridge-ops.ts, reactive.ts
window.ts -> __mygo_bridge, errors.ts, reactive.ts, bridge-ops.ts
components/controlflow.ts (leaf)
jsx.ts -> meta.ts, components/controlflow.ts
components/basic.ts -> jsx.ts, text.ts
components/controls.ts -> jsx.ts
components/overlays.ts -> jsx.ts
components/theme.ts -> jsx.ts
components/graphics.ts -> jsx.ts
components/index.ts -> components/*.ts
host/entries.ts -> reactive.ts, bridge-ops.ts
host/mount.ts -> errors.ts, text.ts, reactive.ts, style.ts, bridge-ops.ts, host/entries.ts
devstate.ts -> errors.ts
entry.ts -> errors.ts, reactive.ts, bridge-ops.ts, host/entries.ts, host/mount.ts
index.ts -> barrel re-export: meta/reactive/jsx/components/window/devstate/entry
```

关键设计点（保持原语义）：

- **命名避让**：原计划模块名 `bridge.ts` 与已有 ambient 声明文件 `packages/core/src/bridge.d.ts` 同 basename，TypeScript 7 会将其视为同名 sidecar 而不再载入 `__mygo_bridge` 的 ambient 声明，导致虚拟模块无法类型检查；因此运行期桥接模块命名为 `bridge-ops.ts`，`bridge.d.ts` 路径与 export-parity 配置保持不变。
- **跨模块状态**：ESM import 绑定只读，原模块级可变状态改为模块内聚 API：
  - `currentOwner` 通过 `reactive.ts` 的 `getCurrentOwner`/`setCurrentOwner` 读写，所有 `try/finally` 恢复路径逐处保留。
  - 回调 id/表封装在 `bridge-ops.ts` 的 `registerCallback`/`unregisterCallback`/`hasCallback`/`getCallback`，`windowSize`、host 事件与 `__dispatchEvent` 使用同一 id 序列与删除语义。
  - 响应式调度器需要判断/冲刷 bridge op：`reactive.ts` 依赖 `bridge-ops.ts` 的 `hasPendingOps()` 与 `flushOps()`；`bridge-ops.ts` 不反向依赖 reactive，避免循环依赖。
  - style 的 `captureStyle` 通过 `reactive.ts` 的 `withCapture` 复用同一依赖采集逻辑；`resolveStyleGetter`/`mergeAnimStyle` 归入 `style.ts`。
  - `__flushForTests` 保留原行为：`reactive.ts` 提供无更新循环保护的同步 dirty flush（`flushDirtyEffectsForTests`），`entry.ts` 随后调用 `flushOps()`。
- **meta 路径**：`__mygo_tsx_meta__` 移至 `meta.ts`；`scripts/check-drift.mjs` 的版本一致性检查改为读取 `packages/core/src/meta.ts`（来源标签同步更新），未改变版本值/检查逻辑。
- **组件 import 无环**：`jsx.ts` 仅引用叶子模块 `components/controlflow.ts`（`For` 身份比较），其它组件模块只从 `jsx.ts` 取 `host`；`components/index.ts` 仅做 re-export。

## 3. 导出面与行为一致性证据

- **源 barrel 导出对比**（`scripts/lib/export-parity.mjs` 扫描；对比 `git show HEAD:packages/core/src/index.ts` 与拆分后 `packages/core/src/index.ts`）：
  - `before 69 after 69 missing [] extra [] kindMismatch []`
  - `sorted name:kind identical: true`
  - 3 个 type-only 导出：`Signal`、`WindowSize`、`DevStateProvider`；其余 66 个为运行时值导出。
- **实际生成物 bundle 导出对比**（用 esbuild + `packages/core/test/bridge-stub.mjs` 重新包装 `HEAD` 与新 `runtime/core_virtual.js` 后 `Object.keys(mod)` 排序比较）：
  - `old bundle exports: 66 new bundle exports: 66 identical export names: true`（69 − 3 个 type-only = 66）
  - `runtime/jsx_runtime_virtual.js`：old/new bundle 导出均为 `['Fragment', 'jsx', 'jsxDEV', 'jsxs']`（排序后一致）。
- **export parity 检查**（`npm run check:drift` / `check-package-export-parity`）：
  - `@mygo-tsx/core 69/147`（78 个声明专用类型白名单不变）、`@mygo-tsx/core/jsx-runtime 4/5`、`@mygo-tsx/core bridge 12/12`、`mygoui-tsx 258/258`，0 issues。
- **生成物同步**：`npm run build:core` 重新生成 `runtime/core_virtual.js`（`409+/368-` 行差异，新 1608 行，旧 1567 行）与 `runtime/jsx_runtime_virtual.js`（`27+/15-`，新 134 行，旧 122 行）；生成物未手改，重新运行 `npm run build:core` 后 `git diff --exit-code` 干净。
- **无行为修改的代码调整**：仅模块边界拆分及上述 `get/setCurrentOwner`、callback 封装、`withCapture` 复用、`mergeAnimStyle` 归属、`__flushForTests` helper 提取；所有错误文案、默认值、组件 props 处理后对象、op 字段与顺序、调度时序保持原样。

## 4. 本地验证记录（未运行 CI）

全部在本 worktree 本地执行通过：

| 命令 | 结果 |
| --- | --- |
| `npm ci` | 7 packages，0 vulnerabilities |
| `npm run build:core` | 生成并同步 `runtime/core_virtual.js` / `runtime/jsx_runtime_virtual.js` |
| `npm run test:core` | `core tests passed` |
| `npm run test:mygoui` | theme/component tests passed |
| `npm run typecheck:examples`（`tsc -p tsconfig.json`） | 通过（含所有新模块，`noUnusedLocals`/`strict`） |
| `npm run typecheck:typed-bindings` | 通过 |
| `npm run build:examples` | 全部 9 个示例构建通过 |
| `npm run check:drift` | 6/6 steps PASS（含 core-virtual、export-parity、markdown-links） |
| `npm run test:drift` | 9/9 tests passed |
| `npm run verify`（fast） | 10/10 steps passed（70.98s） |
| `npm run verify:full` | 14/14 steps passed（154.02s，含 `go test ./...`、Gallery 无头、`-race`、`build:examples`） |

## 5. 遗留项

- `src/host/mount.ts` 中的 `mountHostEntry` 仍保持原约 254 行单函数形态（纯移动未改结构）；后续如需拆 props/style/event 子阶段，建议有行为回归测试覆盖后单独重构。
- `packages/core/index.d.ts` 仍为单文件手工声明（147 个导出，含 78 个声明专用 props/style 类型）；源 barrel 已达 69 个导出保持不变，后续可按域拆 `.d.ts` 并继续复用现有 `export-parity` 检查。
- `packages/core/src/meta.ts` 取代 `index.ts` 作为 `__mygo_tsx_meta__` 版本检查来源，`check-drift.mjs` 已同步；历史审查报告中的行号描述保留作历史记录。
- Phase 5 HMR 设计/实验如后续基于 core 模块开发，应使用新模块路径（`reactive.ts`/`style.ts`/`jsx.ts`/`components/*`/`host/*`/`entry.ts`/`devstate.ts`）。
