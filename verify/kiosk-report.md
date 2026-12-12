# 二楼近看导览 Chromium 验收记录（自动生成）

- 生成时间：2026-12-12T10:45:44.850Z
- 浏览器：Playwright Chromium，视口 1000×740，每路径独立空白上下文（空缓存/无 Cookie），CDP CPU 四倍降速
- 固定视窗 280×140 图纸单位；标签框 66×14；完整窗口时限 150 ms；标签对象上限 26
- 硬性断言：**175/175 通过**

## 路径：A 连续拖动（段间不等停稳）

| 停靠窗 | 左上角 | 窗内定位点 | 可读名称 | 省略 | 相邻移动换位（改侧/仍在窗） | 出画 ms |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| 1 | (70, 45) | 16 | 12 | 4 | 5/7 | 23.1 |
| 2 | (105, 65) | 13 | 10 | 3 | 5/7 | 21 |
| 3 | (140, 81) | 13 | 10 | 3 | 6/6 | 20.9 |
| 4 | (180, 96) | 16 | 14 | 2 | 1/9 | 24.4 |
| 5 | (360, 140) | 14 | 10 | 4 | 2/2 | 30.1 |
| 6 | (70, 45) | 16 | 12 | 4 | 0/0 | 35.8 |

- 点选记录：
  - 窗6 anchor：2-19（期望「阅读区 07」）→ 选中 2-19「阅读区 07」
  - 窗6 label：2-14（期望「阅读区 02」）→ 选中 2-14「阅读区 02」
  - 窗5 anchor：2-68（期望「临时展位 08」）→ 选中 2-68「临时展位 08」
  - 窗5 label：2-44（期望「过厅 08」）→ 选中 2-44「过厅 08」
- 运动期间标签对象峰值：14（上限 26）
- JS 错误：无

## 路径：B 逐站停稳

| 停靠窗 | 左上角 | 窗内定位点 | 可读名称 | 省略 | 相邻移动换位（改侧/仍在窗） | 出画 ms |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| 1 | (70, 45) | 16 | 12 | 4 | 5/7 | 25.9 |
| 2 | (105, 65) | 13 | 10 | 3 | 5/7 | 25.7 |
| 3 | (140, 81) | 13 | 10 | 3 | 6/6 | 23.7 |
| 4 | (180, 96) | 16 | 14 | 2 | 1/9 | 22.9 |
| 5 | (360, 140) | 14 | 10 | 4 | 2/2 | 36 |
| 6 | (70, 45) | 16 | 12 | 4 | 0/0 | 23.6 |

- 点选记录：
  - 窗6 anchor：2-19（期望「阅读区 07」）→ 选中 2-19「阅读区 07」
  - 窗6 label：2-14（期望「阅读区 02」）→ 选中 2-14「阅读区 02」
  - 窗5 anchor：2-68（期望「临时展位 08」）→ 选中 2-68「临时展位 08」
  - 窗5 label：2-44（期望「过厅 08」）→ 选中 2-44「过厅 08」
- 运动期间标签对象峰值：14（上限 26）
- JS 错误：无

## 全部断言
- [x] continuous 窗6 存在屏幕可直接命中的图边内定位点（候选 16 个）
- [x] continuous 窗6 点击图边内定位点选中对应展位（2-19 -> 阅读区 07）
- [x] continuous 窗6 标签框中心命中的就是该标签（hit=2-14 want=2-14）
- [x] continuous 窗6 点击屏上标签选中对应展位（2-14 -> 阅读区 02）
- [x] continuous 窗6 点选反馈显示公开名称（已选中：2-14 阅读区 02（定位点 87, 75）｜标签贴靠位 0）
- [x] continuous 窗5 存在屏幕可直接命中的图边内定位点（候选 14 个）
- [x] continuous 窗5 点击图边内定位点选中对应展位（2-68 -> 临时展位 08）
- [x] continuous 窗5 标签框中心命中的就是该标签（hit=2-44 want=2-44）
- [x] continuous 窗5 点击屏上标签选中对应展位（2-44 -> 过厅 08）
- [x] continuous 窗5 点选反馈显示公开名称（已选中：2-44 过厅 08（定位点 393, 169）｜标签贴靠位 0）
- [x] station 窗6 存在屏幕可直接命中的图边内定位点（候选 16 个）
- [x] station 窗6 点击图边内定位点选中对应展位（2-19 -> 阅读区 07）
- [x] station 窗6 标签框中心命中的就是该标签（hit=2-14 want=2-14）
- [x] station 窗6 点击屏上标签选中对应展位（2-14 -> 阅读区 02）
- [x] station 窗6 点选反馈显示公开名称（已选中：2-14 阅读区 02（定位点 87, 75）｜标签贴靠位 0）
- [x] station 窗5 存在屏幕可直接命中的图边内定位点（候选 14 个）
- [x] station 窗5 点击图边内定位点选中对应展位（2-68 -> 临时展位 08）
- [x] station 窗5 标签框中心命中的就是该标签（hit=2-44 want=2-44）
- [x] station 窗5 点击屏上标签选中对应展位（2-44 -> 过厅 08）
- [x] station 窗5 点选反馈显示公开名称（已选中：2-44 过厅 08（定位点 393, 169）｜标签贴靠位 0）
- [x] [continuous] 窗1 70,45 视窗为 280×140 且坐标系一致（{"x":70,"y":45,"w":280,"h":140}）
- [x] [continuous] 窗1 窗内定位点数与半开判定一致（左/上闭右/下开）（dom=16 expected=16）
- [x] [continuous] 窗1 标签框 66×14 完整在窗内、只用四个贴靠位（12 labels）
- [x] [continuous] 窗1 标签彼此无面积重叠
- [x] [continuous] 窗1 标签对象数 12 ≤ 26（12）
- [x] [continuous] 窗1 每个标签都对应窗内真实展位
- [x] [continuous] 窗2 105,65 视窗为 280×140 且坐标系一致（{"x":105,"y":65,"w":280,"h":140}）
- [x] [continuous] 窗2 窗内定位点数与半开判定一致（左/上闭右/下开）（dom=13 expected=13）
- [x] [continuous] 窗2 标签框 66×14 完整在窗内、只用四个贴靠位（10 labels）
- [x] [continuous] 窗2 标签彼此无面积重叠
- [x] [continuous] 窗2 标签对象数 10 ≤ 26（10）
- [x] [continuous] 窗2 每个标签都对应窗内真实展位
- [x] [continuous] 窗3 140,81 视窗为 280×140 且坐标系一致（{"x":140,"y":81,"w":280,"h":140}）
- [x] [continuous] 窗3 窗内定位点数与半开判定一致（左/上闭右/下开）（dom=13 expected=13）
- [x] [continuous] 窗3 标签框 66×14 完整在窗内、只用四个贴靠位（10 labels）
- [x] [continuous] 窗3 标签彼此无面积重叠
- [x] [continuous] 窗3 标签对象数 10 ≤ 26（10）
- [x] [continuous] 窗3 每个标签都对应窗内真实展位
- [x] [continuous] 窗4 180,96 视窗为 280×140 且坐标系一致（{"x":180,"y":96,"w":280,"h":140}）
- [x] [continuous] 窗4 窗内定位点数与半开判定一致（左/上闭右/下开）（dom=16 expected=16）
- [x] [continuous] 窗4 标签框 66×14 完整在窗内、只用四个贴靠位（14 labels）
- [x] [continuous] 窗4 标签彼此无面积重叠
- [x] [continuous] 窗4 标签对象数 14 ≤ 26（14）
- [x] [continuous] 窗4 每个标签都对应窗内真实展位
- [x] [continuous] 窗5 360,140 视窗为 280×140 且坐标系一致（{"x":360,"y":140,"w":280,"h":140}）
- [x] [continuous] 窗5 窗内定位点数与半开判定一致（左/上闭右/下开）（dom=14 expected=14）
- [x] [continuous] 窗5 标签框 66×14 完整在窗内、只用四个贴靠位（10 labels）
- [x] [continuous] 窗5 标签彼此无面积重叠
- [x] [continuous] 窗5 标签对象数 10 ≤ 26（10）
- [x] [continuous] 窗5 每个标签都对应窗内真实展位
- [x] [continuous] 窗6 70,45 视窗为 280×140 且坐标系一致（{"x":70,"y":45,"w":280,"h":140}）
- [x] [continuous] 窗6 窗内定位点数与半开判定一致（左/上闭右/下开）（dom=16 expected=16）
- [x] [continuous] 窗6 标签框 66×14 完整在窗内、只用四个贴靠位（12 labels）
- [x] [continuous] 窗6 标签彼此无面积重叠
- [x] [continuous] 窗6 标签对象数 12 ≤ 26（12）
- [x] [continuous] 窗6 每个标签都对应窗内真实展位
- [x] [continuous] 停靠窗 1 可读名称 12 ≥ 8（names=12）
- [x] [continuous] 停靠窗 2 可读名称 10 ≥ 8（names=10）
- [x] [continuous] 停靠窗 3 可读名称 10 ≥ 8（names=10）
- [x] [continuous] 停靠窗 4 可读名称 14 ≥ 8（names=14）
- [x] [continuous] 停靠窗 5 可读名称 10 ≥ 8（names=10）
- [x] [continuous] 停靠窗 6 可读名称 12 ≥ 8（names=12）
- [x] [continuous] 停止后完整窗口出画 23.1ms ≤ 150ms（drag1）（{"stop":1,"action":"drag","elapsedMs":23.1,"layoutMs":3.8,"within150":true}）
- [x] [continuous] 停止后完整窗口出画 21ms ≤ 150ms（drag2）（{"stop":2,"action":"drag","elapsedMs":21,"layoutMs":3.2,"within150":true}）
- [x] [continuous] 停止后完整窗口出画 20.9ms ≤ 150ms（drag3）（{"stop":3,"action":"drag","elapsedMs":20.9,"layoutMs":3.1,"within150":true}）
- [x] [continuous] 停止后完整窗口出画 24.4ms ≤ 150ms（drag4）（{"stop":4,"action":"drag","elapsedMs":24.4,"layoutMs":3.3,"within150":true}）
- [x] [continuous] 停止后完整窗口出画 30.1ms ≤ 150ms（jump5）（{"stop":5,"action":"jump","elapsedMs":30.1,"layoutMs":6.3,"within150":true}）
- [x] [continuous] 停止后完整窗口出画 35.8ms ≤ 150ms（return6）（{"stop":6,"action":"return","elapsedMs":35.8,"layoutMs":5,"within150":true}）
- [x] [continuous] 组件内出画耗时 3.8ms ≤ 150ms（drag @ 70,45）（3.800000011920929ms）
- [x] [continuous] 组件内出画耗时 3.8ms ≤ 150ms（drag @ 70,45）（3.800000011920929ms）
- [x] [continuous] 组件内出画耗时 3.2ms ≤ 150ms（drag @ 105,65）（3.199999988079071ms）
- [x] [continuous] 组件内出画耗时 3.8ms ≤ 150ms（drag @ 70,45）（3.800000011920929ms）
- [x] [continuous] 组件内出画耗时 3.2ms ≤ 150ms（drag @ 105,65）（3.199999988079071ms）
- [x] [continuous] 组件内出画耗时 3.1ms ≤ 150ms（drag @ 140,81）（3.0999999940395355ms）
- [x] [continuous] 组件内出画耗时 3.8ms ≤ 150ms（drag @ 70,45）（3.800000011920929ms）
- [x] [continuous] 组件内出画耗时 3.2ms ≤ 150ms（drag @ 105,65）（3.199999988079071ms）
- [x] [continuous] 组件内出画耗时 3.1ms ≤ 150ms（drag @ 140,81）（3.0999999940395355ms）
- [x] [continuous] 组件内出画耗时 3.3ms ≤ 150ms（drag @ 180,96）（3.300000011920929ms）
- [x] [continuous] 组件内出画耗时 3.8ms ≤ 150ms（drag @ 70,45）（3.800000011920929ms）
- [x] [continuous] 组件内出画耗时 3.2ms ≤ 150ms（drag @ 105,65）（3.199999988079071ms）
- [x] [continuous] 组件内出画耗时 3.1ms ≤ 150ms（drag @ 140,81）（3.0999999940395355ms）
- [x] [continuous] 组件内出画耗时 3.3ms ≤ 150ms（drag @ 180,96）（3.300000011920929ms）
- [x] [continuous] 组件内出画耗时 6.3ms ≤ 150ms（jump @ 360,140）（6.299999997019768ms）
- [x] [continuous] 组件内出画耗时 3.8ms ≤ 150ms（drag @ 70,45）（3.800000011920929ms）
- [x] [continuous] 组件内出画耗时 3.2ms ≤ 150ms（drag @ 105,65）（3.199999988079071ms）
- [x] [continuous] 组件内出画耗时 3.1ms ≤ 150ms（drag @ 140,81）（3.0999999940395355ms）
- [x] [continuous] 组件内出画耗时 3.3ms ≤ 150ms（drag @ 180,96）（3.300000011920929ms）
- [x] [continuous] 组件内出画耗时 6.3ms ≤ 150ms（jump @ 360,140）（6.299999997019768ms）
- [x] [continuous] 组件内出画耗时 5ms ≤ 150ms（return @ 70,45）（5ms）
- [x] [continuous] 页面无 JS 运行错误
- [x] [continuous] 导览画面零馆内信息泄露
- [x] [station] 窗1 70,45 视窗为 280×140 且坐标系一致（{"x":70,"y":45,"w":280,"h":140}）
- [x] [station] 窗1 窗内定位点数与半开判定一致（左/上闭右/下开）（dom=16 expected=16）
- [x] [station] 窗1 标签框 66×14 完整在窗内、只用四个贴靠位（12 labels）
- [x] [station] 窗1 标签彼此无面积重叠
- [x] [station] 窗1 标签对象数 12 ≤ 26（12）
- [x] [station] 窗1 每个标签都对应窗内真实展位
- [x] [station] 窗2 105,65 视窗为 280×140 且坐标系一致（{"x":105,"y":65,"w":280,"h":140}）
- [x] [station] 窗2 窗内定位点数与半开判定一致（左/上闭右/下开）（dom=13 expected=13）
- [x] [station] 窗2 标签框 66×14 完整在窗内、只用四个贴靠位（10 labels）
- [x] [station] 窗2 标签彼此无面积重叠
- [x] [station] 窗2 标签对象数 10 ≤ 26（10）
- [x] [station] 窗2 每个标签都对应窗内真实展位
- [x] [station] 窗3 140,81 视窗为 280×140 且坐标系一致（{"x":140,"y":81,"w":280,"h":140}）
- [x] [station] 窗3 窗内定位点数与半开判定一致（左/上闭右/下开）（dom=13 expected=13）
- [x] [station] 窗3 标签框 66×14 完整在窗内、只用四个贴靠位（10 labels）
- [x] [station] 窗3 标签彼此无面积重叠
- [x] [station] 窗3 标签对象数 10 ≤ 26（10）
- [x] [station] 窗3 每个标签都对应窗内真实展位
- [x] [station] 窗4 180,96 视窗为 280×140 且坐标系一致（{"x":180,"y":96,"w":280,"h":140}）
- [x] [station] 窗4 窗内定位点数与半开判定一致（左/上闭右/下开）（dom=16 expected=16）
- [x] [station] 窗4 标签框 66×14 完整在窗内、只用四个贴靠位（14 labels）
- [x] [station] 窗4 标签彼此无面积重叠
- [x] [station] 窗4 标签对象数 14 ≤ 26（14）
- [x] [station] 窗4 每个标签都对应窗内真实展位
- [x] [station] 窗5 360,140 视窗为 280×140 且坐标系一致（{"x":360,"y":140,"w":280,"h":140}）
- [x] [station] 窗5 窗内定位点数与半开判定一致（左/上闭右/下开）（dom=14 expected=14）
- [x] [station] 窗5 标签框 66×14 完整在窗内、只用四个贴靠位（10 labels）
- [x] [station] 窗5 标签彼此无面积重叠
- [x] [station] 窗5 标签对象数 10 ≤ 26（10）
- [x] [station] 窗5 每个标签都对应窗内真实展位
- [x] [station] 窗6 70,45 视窗为 280×140 且坐标系一致（{"x":70,"y":45,"w":280,"h":140}）
- [x] [station] 窗6 窗内定位点数与半开判定一致（左/上闭右/下开）（dom=16 expected=16）
- [x] [station] 窗6 标签框 66×14 完整在窗内、只用四个贴靠位（12 labels）
- [x] [station] 窗6 标签彼此无面积重叠
- [x] [station] 窗6 标签对象数 12 ≤ 26（12）
- [x] [station] 窗6 每个标签都对应窗内真实展位
- [x] [station] 停靠窗 1 可读名称 12 ≥ 8（names=12）
- [x] [station] 停靠窗 2 可读名称 10 ≥ 8（names=10）
- [x] [station] 停靠窗 3 可读名称 10 ≥ 8（names=10）
- [x] [station] 停靠窗 4 可读名称 14 ≥ 8（names=14）
- [x] [station] 停靠窗 5 可读名称 10 ≥ 8（names=10）
- [x] [station] 停靠窗 6 可读名称 12 ≥ 8（names=12）
- [x] [station] 停止后完整窗口出画 25.9ms ≤ 150ms（drag1）（{"stop":1,"action":"drag","elapsedMs":25.9,"layoutMs":2.7,"within150":true}）
- [x] [station] 停止后完整窗口出画 25.7ms ≤ 150ms（drag2）（{"stop":2,"action":"drag","elapsedMs":25.7,"layoutMs":3.3,"within150":true}）
- [x] [station] 停止后完整窗口出画 23.7ms ≤ 150ms（drag3）（{"stop":3,"action":"drag","elapsedMs":23.7,"layoutMs":3.1,"within150":true}）
- [x] [station] 停止后完整窗口出画 22.9ms ≤ 150ms（drag4）（{"stop":4,"action":"drag","elapsedMs":22.9,"layoutMs":3.2,"within150":true}）
- [x] [station] 停止后完整窗口出画 36ms ≤ 150ms（jump5）（{"stop":5,"action":"jump","elapsedMs":36,"layoutMs":7.7,"within150":true}）
- [x] [station] 停止后完整窗口出画 23.6ms ≤ 150ms（return6）（{"stop":6,"action":"return","elapsedMs":23.6,"layoutMs":4.9,"within150":true}）
- [x] [station] 组件内出画耗时 2.7ms ≤ 150ms（drag @ 70,45）（2.7000000029802322ms）
- [x] [station] 组件内出画耗时 2.7ms ≤ 150ms（drag @ 70,45）（2.7000000029802322ms）
- [x] [station] 组件内出画耗时 3.3ms ≤ 150ms（drag @ 105,65）（3.2999999970197678ms）
- [x] [station] 组件内出画耗时 2.7ms ≤ 150ms（drag @ 70,45）（2.7000000029802322ms）
- [x] [station] 组件内出画耗时 3.3ms ≤ 150ms（drag @ 105,65）（3.2999999970197678ms）
- [x] [station] 组件内出画耗时 3.1ms ≤ 150ms（drag @ 140,81）（3.0999999940395355ms）
- [x] [station] 组件内出画耗时 2.7ms ≤ 150ms（drag @ 70,45）（2.7000000029802322ms）
- [x] [station] 组件内出画耗时 3.3ms ≤ 150ms（drag @ 105,65）（3.2999999970197678ms）
- [x] [station] 组件内出画耗时 3.1ms ≤ 150ms（drag @ 140,81）（3.0999999940395355ms）
- [x] [station] 组件内出画耗时 3.2ms ≤ 150ms（drag @ 180,96）（3.2000000029802322ms）
- [x] [station] 组件内出画耗时 2.7ms ≤ 150ms（drag @ 70,45）（2.7000000029802322ms）
- [x] [station] 组件内出画耗时 3.3ms ≤ 150ms（drag @ 105,65）（3.2999999970197678ms）
- [x] [station] 组件内出画耗时 3.1ms ≤ 150ms（drag @ 140,81）（3.0999999940395355ms）
- [x] [station] 组件内出画耗时 3.2ms ≤ 150ms（drag @ 180,96）（3.2000000029802322ms）
- [x] [station] 组件内出画耗时 7.7ms ≤ 150ms（jump @ 360,140）（7.700000002980232ms）
- [x] [station] 组件内出画耗时 2.7ms ≤ 150ms（drag @ 70,45）（2.7000000029802322ms）
- [x] [station] 组件内出画耗时 3.3ms ≤ 150ms（drag @ 105,65）（3.2999999970197678ms）
- [x] [station] 组件内出画耗时 3.1ms ≤ 150ms（drag @ 140,81）（3.0999999940395355ms）
- [x] [station] 组件内出画耗时 3.2ms ≤ 150ms（drag @ 180,96）（3.2000000029802322ms）
- [x] [station] 组件内出画耗时 7.7ms ≤ 150ms（jump @ 360,140）（7.700000002980232ms）
- [x] [station] 组件内出画耗时 4.9ms ≤ 150ms（return @ 70,45）（4.9000000059604645ms）
- [x] [station] 页面无 JS 运行错误
- [x] [station] 导览画面零馆内信息泄露
- [x] 返回相同位置尺寸的窗口（窗1 vs 窗6）得到相同名称与摆放（win1=12 win6=12）
- [x] 窗1 两种操作速度下名称与摆放一致
- [x] 窗2 两种操作速度下名称与摆放一致
- [x] 窗3 两种操作速度下名称与摆放一致
- [x] 窗4 两种操作速度下名称与摆放一致
- [x] 窗5 两种操作速度下名称与摆放一致
- [x] 窗6 两种操作速度下名称与摆放一致
- [x] [continuous] 浏览器真实画出公开路线/出口/标记（routes=2 exits=3 marks=104）
- [x] [station] 浏览器真实画出公开路线/出口/标记（routes=2 exits=3 marks=104）
- [x] 随题 rehearsal 静态文件已发布且参数与引擎一致
- [x] 触屏 touch 拖图后窗口落到围挡 (70,45) 且 150ms 内完整（origin=70,45 frame=24.4ms）
- [x] 触屏拖图后窗内 16 个定位点、12 个名称标签（dots=16 labels=12）
- [x] 开放批次二楼不挂载近看导览（仅 closed 更正版提供）
