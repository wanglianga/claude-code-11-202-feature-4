# 场馆公众疏散图 · 公布工具与公众看图页

用随题的 **React 19 + TypeScript + Vite 6** 实现的展览馆三层疏散图发布系统，对应题目场景：

- 展览馆开门前临时封闭二楼一段楼梯；值班员在**值班发布端**确认封闭并签发通告/批次；
- 入口公众屏不重启，观众在**公众看图页**点击「检查最新指引」即可取得当前通告（不刷新整页）；
- 通告到达后 250 ms 内撤去二楼旧路线/箭头/旧东口，改为通告中获准公开的**临时指引**并标注「图纸正在更新」；
- 新二楼改图（主线、出口、本图图例全部符合本批通告）资料到齐后 350 ms 内自动恢复完整图面，无需再次点击；
- 迟到的旧二楼资料（被代理暂缓的旧响应）按批次代次守卫丢弃，不能覆盖临时指引或已恢复的新图；
- 观众可任选两层并排查阅（默认一楼，可并看二/三楼；支持 `?floor=2&side=3` 深链）；
- 一层更正/换版不触发其他楼层大图重传：楼层资源按版本化稳定 URL 组织，会话内内存缓存 + 在途去重，换版只拉二楼新增件。
- **二楼更正版近看导览（202-4）**：公众页二楼 closed 图面下提供固定 280×140 图纸单位的可拖动观察窗，支持连续拖图、远跳东侧、返回围挡与逐站点选；窗内每个获准展位有可点选定位点，66×14 名称标签按随题四个贴靠位确定性摆放、完整在窗内且互不重叠，定位点与标签点击都显示对应公开名称。

成品是**纯静态站点**（`dist/`），可直接发布到任意静态托管；另附仅用 Python 标准库的 `server.py`（静态托管 + 模拟发布 API + 鉴权交接台账）与 Docker/Compose 一键启动。

> 题目复现附件解包在任务环境 `/task-input/fixture.zip`；本工程已把其中 `materials/`（制图交接资料与四个 SVG 底图、两份批次约定）复制到仓库 `materials/`，交班人可仅凭随包源码重建两个发布批次。

---

## 1. 快速开始

### 1.1 本地开发（需要 Node 22 / npm 10；数据构建用 Python 3.10+ 标准库）

```bash
npm install            # 已配置 npmmirror 源也可直接用默认源
npm run dev            # http://127.0.0.1:5173/  公众看图页
                       # http://127.0.0.1:5173/publisher.html  值班发布端
```

### 1.2 构建静态发布件

```bash
npm run build          # 生成 public/data（默认 current=open）并 vite build 到 dist/
npm run preview        # 本地预览 dist（http://127.0.0.1:4173）
```

`npm run build` 会先执行 `python3 scripts/build_data.py`，从 `materials/` 生成**仅含审定公开内容**的 `dist/data/`（Vite 把 `public/` 拷入 `dist/`），随后构建两个 HTML 入口。

### 1.3 一键启动（含值班发布 API，推荐验收/演示）

```bash
npm run server         # 等价于 python3 server.py，默认 http://127.0.0.1:8080
```

- 公众看图页：<http://127.0.0.1:8080/>
- 值班发布端：<http://127.0.0.1:8080/publisher.html>

### 1.4 Docker / Compose（交付要求的一键启动）

```bash
docker compose up --build        # 构建并启动，宿主机 http://localhost:8080
# 或
docker build -t venue-evacuation . && docker run --rm -p 8080:8080 venue-evacuation-publication:1.0.0
```

镜像为两阶段构建：`node:22-bookworm-slim` 内装 `python3` 跑数据生成与 Vite 构建；运行阶段用 `python:3.12-slim` 运行 `server.py`（仅标准库）。Compose 带健康检查。容器内通过发布端「确认二楼封闭 · 签发封闭批次」会改写容器内 `dist/data/current.json`；重启容器回到构建默认的 open 批次。

---

## 2. 测试账号

值班发布端为**模拟站点**登录（无真实场馆账号/外部接口）：

| 账号 | 口令 | 说明 |
| --- | --- | --- |
| `duty` | `Duty@2026` | 值班员；`server.py`/Docker 模式走 `POST /api/login` 换取模拟令牌，`/api/publish` 与 `/api/handover` 需 `Authorization: Bearer venue-duty-sim-token-2026`；纯静态托管下为同口令的本地演示登录 |

公众看图页**无需登录**。

---

## 3. 两个发布批次与数据契约

### 3.1 目录（构建产物 `dist/data/`）

```
data/
  current.json                    # 当前生效指针（构建默认 open；发布端/代理可切换）
  open/
    pointer.json                  # 原批次指针 seq=1
    floors/1.open.json            # 一楼完整自包含图纸（路线/出口/公开地点/标记/本图图例/问路步骤）
    floors/2.open.json            # 二楼原批次
    floors/3.open.json            # 三楼
  closed/
    pointer.json                  # 封闭批次指针 seq=2（F1/F3 仍指向 open/ 同一文件，F2 替换为 closed）
    notice.json                   # 封闭通告（标题 + 普通/无阶临时指引原文，来自 release-closed.json）
    floors/2.closed.json          # 二楼修订完整图（detour 普通路线 + 改走东口@568,110 + backup 无阶路线）
```

指针示例（`current.json`）：

```json
{
  "schema": "venue-release/2", "seq": 2, "batch": "closed",
  "issuedAt": "2026-12-12T09:06:00+08:00",
  "notice": "closed/notice.json",
  "floors": {
    "1": { "rev": "open",  "map": "open/floors/1.open.json" },
    "2": { "rev": "closed","map": "closed/floors/2.closed.json" },
    "3": { "rev": "open",  "map": "open/floors/3.open.json" }
  }
}
```

图纸 JSON 为自包含契约（`schema: venue-map/1`）：`routes`（`walk` 普通通道 / `step-free` 无阶通道，均实画并在末端生成指向当批出口的箭头）、`exits`（出口坐标/名称/颜色/引用图例）、`rooms`（仅 `visible=true` 的公开地点元组 `[key,name,x,y]`，已剥离 `internal` 工作字段）、`marks`（104 个公开标记 `[x,y,legendKey]`）、`legend`（**本图内**图例定义：出口圆形图例 + 该层标记引用的共用线稿编号；两个楼层的同名编号各自只在本图命名空间解释）、`guide`（公布的路线步骤）。

### 3.2 发布治理（零泄露）

`scripts/release_lib.py` 按随题 SVG 的审定标记过滤：

- 仅采纳 `data-approval="public"` 的路线；封闭二楼 SVG 中被改判为 staff 的旧 `main` 路线、`staff-passage` 馆内路线一律剔除；
- `<use>` 出口/标记本身须为 public，且其 `href` 指向的图例定义也必须是 public —— 因此「公开 use 却引用 staff-mark」的 `馆内测绘参考` 标记与 `馆内交班门` 一并剔除；
- 交接单中 `visible=false` 的 8 个「馆内交接点」房间（含封闭批次中改判的 2-5）不进入公开件，所有房间的 `internal`（`馆内值班-*`）字段不落盘；
- 构建后 `scripts/build_data.py` 对 `public/data` 做敏感词自检；`verify/run-acceptance.cjs` 再对整个 `dist/`、全部数据响应体与最终 DOM 做词表扫描。

完整审定/驳回台账生成在仓库 `reports/build-audit.json`（**不在**发布目录）；运行 `server.py` 后，值班端登录还可经鉴权的 `GET /api/handover` 查看逐图纳入/驳回明细（该接口读仓库 `materials/`，匿名返回 401）。

### 3.3 运行时状态机（`src/app/releaseStore.ts`）

`检查最新指引` → 拉 `current.json`（`cache:no-store`）→ 若指针带 `notice`：先取通告，同一轮提交把通告楼层切到 `temporary`（旧 SVG 卸载），并立即并行加载该楼层新全图；新图经**版次/楼层/必填通道/全部图例引用**校验后原子切换为 `map(closed)`。每个楼层有请求代次令牌 + 指针 URL 双重守卫与同 URL 在途去重：被代理暂缓的旧 `2.open.json` 晚到后判为 `stale-token`/`pointer-superseded` 丢弃；面板卸载重挂不会重复发起被延迟的请求。所有数据经会话内 `planCache` 复用，已看楼层换版不重新下载。

---

## 4. 重建两个发布批次（交班流程）

```bash
npm run build-batches
# 生成 release-open/   （完整站点，data/current.json 指向 open，原批次）
# 生成 release-closed/ （完整站点，data/current.json 指向 closed，封闭批次）
```

也可手动分别构建：

```bash
npm run build:open-dir      # = npm run build 后复制 dist -> release-open
npm run build:closed-dir   # = MAPS_RELEASE=closed npm run build 后复制 dist -> release-closed
```

按题目复现说明，可用两个目录 + 任意静态服务器/浏览器测试代理，在**同一地址**先提供 `release-open/`、再切换到 `release-closed/` 来复现发布；本工程的验收代理 `verify/test-proxy.cjs` 直接在同一 `dist` 上虚拟切换 `current.json` 并注入延迟/挂起，等价且更精确。

---

## 5. 验证方式与实测结果

### 5.1 自动化三时序验收（Chromium 1000×740）

```bash
npm run verify
```

脚本会自动启动 `verify/test-proxy.cjs`（127.0.0.1:8099，支持批次切换、按 URL 延迟、挂起/放行、字节与请求记录），用 Playwright Chromium 跑三个空白会话场景，产出：

- `verify/acceptance-results.json`（全部断言与原始计时/网络记录）
- `verify/report.md`（人读记录，含每场景等待资料、公共图例重复获取、出画时点）
- `verify/shots/*.png`（各关键帧截图）

> 本机已预装全局 Playwright 与 Chromium（`~/.cache/ms-playwright/chromium-1255`），脚本会优先用项目内 `playwright`，找不到时回退 `/opt/node-22/lib/node_modules/playwright`。在其他机器上可 `npm i -D playwright && npx playwright install chromium`。

另含发布端/API/问路单验收：

```bash
npm run verify:publisher   # 自启 server.py:8090，19 项断言（登录/鉴权边界/签发/公众页联动/观察窗/五份问路单）
npm run verify:kiosk       # 二楼近看导览 175 项断言（详见 5.3）
```

### 5.2 本次实际执行结果（2026-12-12，容器内普通本地连接，连续多轮稳定）

**`npm run verify`：29/29 断言通过，三场景全部 ✅**（连续两轮）。关键实测：

| 核对项 | 上限 | 实测 | 结论 |
| --- | --- | --- | --- |
| S1 空白会话 一楼→并看二楼，实收 current+F1+F2 数据 | 18 KiB（18432 B） | **13655 B**（268+6689+6698） | ✅ 余量 4777 B |
| S2 二楼紧急新增 notice+2.closed 文件 | 12 KiB（12288 B） | **6930 B**（225+6705，按文件实际字节） | ✅ 余量 5358 B |
| 通告到达→临时指引出画（应用内 performance 计时） | 250 ms | **1.2 ms**（S2/S3 均 ~1–5 ms 量级） | ✅ |
| 最后新资料到达→新版全图可查阅 | 350 ms | **1.9 ms**（S2）/ **8.5 ms**（S3） | ✅ |
| 换版后一楼/三楼已看几何/图例重复下载 | 0 | `refetch13=[]`；`2.closed` 仅请求 1 次 | ✅ |
| S3 迟到旧 `2.open` 放行后覆盖新图 | 不得覆盖 | 仍为 `closed`，旧响应记 `stale-response-discarded` | ✅ |
| dist / 两批次目录 / 运行时数据 / 最终 DOM 敏感内容 | 0 | 词表扫描全部 clean | ✅ |
| 页面 JS 错误 | 0 | 三场景均无 | ✅ |

**`npm run verify:publisher`：19/19 通过**，含五份标准问路单（`2-1 普通`、`2-8 无阶`、`1-1 普通`、`2-36 无阶`、`3-71 无阶`）按 README 规则拼出的接入侧（y<120 展厅侧 / 120≤y<215 服务台侧 / y≥215 休息区侧）与对应楼层公布步骤全部正确；观察窗 0–6 裁切（窗 1=`70,45,290,140`）正确。

### 5.3 二楼近看导览验收（Chromium 1000×740，空缓存，CPU 四倍降速）

```bash
npm run verify:kiosk     # 自启 test-proxy.cjs:8101，175 项断言，两条速度路径 + 触屏 + 开放批次对照
```

脚本 `verify/run-kiosk-acceptance.cjs` 以独立空白上下文（无缓存/无 Cookie）分别执行：

- **路径 A 连续拖动**：从观察窗 0 鼠标连续拖四段（每段约 180 ms，12 个 move 事件，段间不等标签停稳）到窗 1–4，再点界面按钮远跳窗 5（东侧）、返回窗 6（围挡）；
- **路径 B 逐站停稳**：同一路径，每站完整出画并额外停 140 ms 再走下一站；
- 围挡/东侧停下后分别真实点击一个图边内定位点和一个屏上标签（`elementFromPoint` 命中核对），验证选中展位与公开名称；
- 独立触屏上下文用 CDP touch 事件复现手指拖图；另切到 open 批次确认近看导览不挂载。

**本次实测（2026-12-12，4x CPU 降速）：175/175 断言通过，两条路径结果完全一致。**

| 停靠窗 | 左上角（图纸单位） | 窗内定位点 | 可读名称 | 省略 | 相邻移动换位（改侧/仍在窗） |
| --- | --- | ---: | ---: | ---: | --- |
| 1 围挡 | (70,45) | 16 | 12 | 4 | 5/7 |
| 2 | (105,65) | 13 | 10 | 3 | 5/7 |
| 3 | (140,81) | 13 | 10 | 3 | 6/6 |
| 4 | (180,96) | 16 | 14 | 2 | 1/9 |
| 5 东侧 | (360,140) | 14 | 10 | 4 | 2/2 |
| 6 回围挡 | (70,45) | 16 | 12 | 4 | 0/0（与窗 1 摆放完全相同） |

- 所有停靠窗可读名称均 **≥ 8**；停止拖动/跳转后页面内同钟面实测多轮均在 **44 ms 以内**完成完整窗口（时限 150 ms，最近一轮最长 36 ms）；
- 任一时点展位名标签对象峰值 **14 个 ≤ 26**；标签均为 66×14、只用四个给定贴靠位、完整在窗内、零面积重叠；
- 点选实测：围挡定位点 `2-19 阅读区 07`、标签 `2-14 阅读区 02`；东侧定位点 `2-68 临时展位 08`、标签 `2-44 过厅 08`，两条路径选中结果一致；
- 原始数据见 `verify/kiosk-results.json`，人读报告 `verify/kiosk-report.md`，截图 `verify/kiosk-shots/`。

### 5.4 手动复现题目三时序

1. **时序 A**：`npm run server`（或 `npm run preview`），空白 Chromium 1000×740 打开 `http://127.0.0.1:8080/`，确认默认一楼完整图；在「并排楼层」选「2 层 · 二楼」，确认二楼原批次图（main/backup、东口@568,62）。DevTools Network 中 `current.json + 1.open.json + 2.open.json` 合计 13655 B。
2. **时序 B**：另开空白会话，先选并排「3 层」看完一楼+三楼，再改并看「2 层」；在发布端（另一标签 `/publisher.html`，`duty/Duty@2026`）点「确认二楼封闭 · 签发封闭批次」（server 模式即写指针），或用 `verify/test-proxy.cjs` 的 `/__ctrl/delay`（匹配 `closed/floors/2.closed.json`，2000 ms）+ `/__ctrl/switch {mode:'closed'}` 模拟通告先到、新图迟到 2 秒；回到公众页点「检查最新指引」：250 ms 内二楼变为临时指引+「图纸正在更新」，旧 main/箭头/旧东口消失；等待期间切换并看一楼/三楼，图面与缓存不变；约 2 秒后二楼自动出 `closed` 新图（detour→改走东口）。
3. **时序 C**：用代理 `/__ctrl/hold`（匹配 `open/floors/2.open.json`）挂起旧二楼，打开 `/?floor=2` 看到加载态；切 closed 后点检查，先收通告显临时指引、新图正常出画；再 `POST /__ctrl/release` 放行旧响应，确认二楼仍是 closed 新图（旧资料被丢弃）。

更完整的逐帧记录见 [`docs/验收记录.md`](docs/验收记录.md) 与自动生成的 [`verify/report.md`](verify/report.md)（含截图）。

### 5.5 手动复现二楼近看导览

1. `npm run server`（或先 `npm run build` 再 `npm run preview`），用 1000×740 Chromium 空缓存打开 `http://127.0.0.1:8080/?floor=2`；在发布端（`/publisher.html`，`duty/Duty@2026`）签发封闭批次（或用代理 `/__ctrl/switch {mode:'closed'}`），二楼面板出现「二楼近看导览」。
2. 按住导览画面从起始窗向东南连续拖四段到围挡方向，观察拖动中定位点/名称随同一图纸坐标系实时更新、框外展位不出现也不可点；点「5 远跳东侧」窗口瞬时跳到 (360,140)，点「6 返回围挡」回到 (70,45) 且名称/摆放与窗 1 完全相同。
3. 在围挡与东侧分别点一个图边内定位点和一个名称标签，读出框显示对应公开名称；拥挤时部分展位只显示定位点不显示名称（图面名称允许省略）。
4. DevTools Performance 开 4× CPU 降速重复上述操作，每次松手/跳转后完整窗口均在 150 ms 内出现；DOM 中 `.kiosk-label` 节点数始终不超过 26。

---

## 6. 代码结构

```
index.html / publisher.html      两个 Vite 入口（公众页 / 发布端）
src/
  viewer.tsx                     公众看图页（楼层选择、检查最新指引、布局）
  publisher.tsx                  值班发布端（登录、批次签发、生效表、交接台账、重建说明）
  styles.css                     两入口共用样式
  types.ts                       数据契约与控制器接口
  app/releaseStore.ts            发布指针/缓存/状态机/时限里程碑（useSyncExternalStore）
  app/views.ts                   640×300 坐标、观察窗 0-6、接入侧判定
  app/viewport.ts                近看导览纯几何引擎（半开入窗、四贴靠位双轨道确定性排标签、换位统计）
  app/instrument.ts              事件环与 performance 计时
  components/MapFigure.tsx       SVG 实画（路线/箭头/出口/标记/地点，保留 data-* 验收钩子）
  components/MapPanel.tsx        楼层面板（loading/temporary/map 三相位、观察窗、图例）
  components/KioskGuide.tsx      二楼更正版近看导览（拖图/远跳/点选/标签/150ms 出画测量）
  components/TemporaryGuide.tsx  通告临时指引
  components/Wayfinder.tsx      问路指引 + 五份标准问路单
public/kiosk/kiosk-viewport-rehearsal.json  随题固定窗/停靠点/标签框规格（原样发布，构建不清理）
scripts/release_lib.py           审定过滤/数据组装/交接台账（构建与 server 共用）
scripts/build_data.py            生成 public/data + 泄露自检 + 字节核算
scripts/build-batches.sh         重建 release-open / release-closed
server.py                        静态服务 + /api/login|state|publish|handover（标准库）
verify/test-proxy.cjs            时序/延迟/挂起/字节代理
verify/run-acceptance.cjs       三场景 Chromium 验收与报告
verify/run-publisher-flow.cjs   发布端/API/问路单验收
verify/run-kiosk-acceptance.cjs 近看导览两速度路径/触屏/点选/150ms/对象上限验收
materials/                       随题交接原件（plans.json、release-*.json、4 个 SVG）
Dockerfile / docker-compose.yml / .dockerignore
```

## 7. 运行时与边界说明

- 仅使用题目指定的 React/TypeScript/Vite 栈与 Python 标准库构建脚本；不依赖外部地图/字体/接口，所有媒体与数据均为本地合成样本。
- 公众页与发布端均为静态构建；`server.py` 的发布 API 是「模拟站点」的一部分，用于让值班员动作在本机/容器内真实改写当前指针并供验收联动；静态托管（如对象存储 + CDN）下，发布动作由 `npm run build-batches` 产出的批次目录/部署流程完成，发布端会明确给出降级指引。
- 本任务交付的是带业务操作页面的前端/全栈工程，按约束不要求 OpenAPI/Swagger；`server.py` 的四个 JSON 接口已在上方与代码中说明。
