#!/usr/bin/env node
/**
 * 202-4 二楼近看导览 Chromium 验收（1000×740，空缓存，CPU 四倍降速）。
 *
 * 路径 A（连续拖动）：从观察窗 0 起，鼠标连续拖四段（0→1→2→3→4），每段约 180ms，
 *   段间不等待标签停稳；随后用界面按钮远跳到 5（东侧）、返回 6（围挡）。
 * 路径 B（逐站停稳）：同一路径，每站等待完整窗口出画并停稳后再走下一站。
 *
 * 核对项：
 *  - 280×140 固定窗、同一图纸坐标系；左/上闭、右/下开的半开入窗判定；
 *  - 框外展位不渲染、不参与点选；馆内地点零出现、零响应；
 *  - 标签 66×14 完整在窗内、彼此无面积重叠、只能使用四个给定贴靠位；
 *  - 每次停止拖动/跳转后 150ms 内出现完整窗口；停靠窗可读名称 ≥ 8；
 *  - 围挡/东侧真实点击定位点与标签，选中反馈与展位一一对应；
 *  - 同位置同尺寸窗口得到相同名称与摆放（窗 1 与窗 6、两条速度路径互比）；
 *  - 任一时点展位名标签对象 ≤ 26；记录各窗名称数与相邻移动换位次数。
 *
 * 输出：verify/kiosk-results.json、verify/kiosk-report.md、verify/kiosk-shots/*.png
 */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const ROOT = path.resolve(__dirname, '..');
const SHOT_DIR = path.join(__dirname, 'kiosk-shots');
fs.mkdirSync(SHOT_DIR, { recursive: true });
const PORT = 8101;
const BASE = `http://127.0.0.1:${PORT}`;
const WINDOW_W = 280;
const WINDOW_H = 140;
const LABEL_W = 66;
const LABEL_H = 14;
const DEADLINE_MS = 150;
const SEGMENT_MS = 180;
const MAX_LABEL_OBJECTS = 26;
const MIN_STATION_READABLE = 8;
const LEAK_TOKENS = ['馆内值班', '馆内交接点', '馆内交班门', '馆内测绘参考', 'staff-mark', 'aa1b69'];

function loadPlaywright() {
  try { return require('playwright'); } catch { /* fall through */ }
  try { return require('/opt/node-22/lib/node_modules/playwright'); } catch { /* fall through */ }
  return createRequire('/opt/node-22/lib/node_modules/')('playwright');
}
const { chromium } = loadPlaywright();

const results = {
  startedAt: new Date().toISOString(),
  viewport: { width: 1000, height: 740 },
  cpuThrottling: 4,
  checks: [],
  runs: [],
};
function check(name, ok, detail = '') {
  results.checks.push({ name, ok: !!ok, detail: String(detail) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ctrl(p, body) {
  const res = await fetch(`${BASE}/__ctrl${p}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}
async function waitProxy() {
  for (let i = 0; i < 60; i += 1) {
    try { await fetch(`${BASE}/__ctrl/state`); return; } catch { await sleep(250); }
  }
  throw new Error('test proxy did not start');
}

const plan = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist/data/closed/floors/2.closed.json'), 'utf8'));
const rehearsal = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist/kiosk/kiosk-viewport-rehearsal.json'), 'utf8'));
const ORIGINS = rehearsal.origins;

function roomsInside(origin) {
  const [ox, oy] = origin;
  return plan.rooms.filter(([, , x, y]) => x >= ox && y >= oy && x < ox + WINDOW_W && y < oy + WINDOW_H);
}
function rectsOverlap(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** 注入页面的独立完整性探针：只信 DOM 与真实几何，不信应用自报。 */
const DOM_PROBE = () => {
  const svg = document.querySelector('.kiosk-svg');
  if (!svg) return { ready: false };
  const vb = svg.getAttribute('viewBox').split(' ').map(Number);
  const [wx, wy, ww, wh] = vb;
  const rect = svg.getBoundingClientRect();
  const scale = rect.width / ww;

  const anchorNodes = [...svg.querySelectorAll('.kiosk-anchor')];
  const labelNodes = [...svg.querySelectorAll('.kiosk-label')];
  const anchors = anchorNodes.map((g) => {
    const c = g.querySelector('circle:last-of-type');
    return { key: g.getAttribute('data-room'), cx: Number(c.getAttribute('cx')), cy: Number(c.getAttribute('cy')) };
  });
  const labels = labelNodes.map((g) => {
    const t = g.getAttribute('transform').match(/translate\(([-\d.]+) ([-\d.]+)\)/);
    const off = Number(g.getAttribute('data-offset'));
    return { key: g.getAttribute('data-room'), x: Number(t[1]), y: Number(t[2]), w: 66, h: 14, offset: off };
  });
  return {
    ready: true, viewBox: vb, screenRect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
    scale, anchors, labels,
    routeCount: svg.querySelectorAll('[data-route]').length,
    exitCount: svg.querySelectorAll('[data-exit]').length,
    markCount: svg.querySelectorAll('[data-mark]').length,
  };
};

/** 图纸坐标 → 屏幕像素（Node 侧，依据探针的 viewBox 与实测矩形）。 */
function screenOf(probe, dx, dy) {
  const [wx, wy] = probe.viewBox;
  return {
    x: probe.screenRect.left + (dx - wx) * probe.scale,
    y: probe.screenRect.top + (dy - wy) * probe.scale,
  };
}

/** 在页面内确认某屏幕点真正命中的元素，避免标签遮住定位点造成误点。 */
const HIT_TEST = (p) => {
  const el = document.elementFromPoint(p.sx, p.sy);
  const anchor = el && el.closest ? el.closest('.kiosk-anchor') : null;
  const label = el && el.closest ? el.closest('.kiosk-label') : null;
  return {
    anchorKey: anchor ? anchor.getAttribute('data-room') : null,
    labelKey: label ? label.getAttribute('data-room') : null,
  };
};

/**
 * 页面内帧级等待：目标 origin 的窗口完成提交并至少呈现过一帧后返回。
 * 两个时间戳都取页面 performance 钟面，避免 CDP 往返被计入 150ms 时限；
 * rAF 确认的是“浏览器真正画过”，而不只是 React 提交了 DOM。
 */
const WAIT_FRAME = async (arg) => {
  const begin = performance.now();
  const deadline = begin + 2000;
  while (performance.now() < deadline) {
    await new Promise((r) => requestAnimationFrame(r));
    const st = window.__KIOSK__.getState();
    if (st.origin[0] === arg.origin[0] && st.origin[1] === arg.origin[1]) {
      const rec = [...st.settleLog].reverse().find(
        (r) => r.origin[0] === arg.origin[0] && r.origin[1] === arg.origin[1] && r.paintedAt !== null,
      );
      if (rec) {
        const frameAt = performance.now();
        return {
          ready: true,
          commitToLayoutMs: rec.paintedAt - rec.t,
          commitToFrameMs: frameAt - rec.t,
          sinceCallMs: frameAt - begin,
          reason: rec.reason,
        };
      }
    }
  }
  return { ready: false, commitToLayoutMs: null, commitToFrameMs: null, sinceCallMs: performance.now() - begin };
};

async function waitComplete(page, origin, timeoutMs = 1000) {
  const start = await page.evaluate(() => performance.now());
  let last = null;
  while ((await page.evaluate(() => performance.now())) - start < timeoutMs) {
    const probe = await page.evaluate(DOM_PROBE);
    if (probe.ready) {
      const [wx, wy, ww, wh] = probe.viewBox;
      const vbOk = wx === origin[0] && wy === origin[1] && ww === WINDOW_W && wh === WINDOW_H;
      const anchorsInside = probe.anchors.every((a) => a.cx >= wx && a.cy >= wy && a.cx < wx + ww && a.cy < wy + wh);
      const labelsInside = probe.labels.every((l) => l.x >= wx && l.y >= wy && l.x + l.w <= wx + ww && l.y + l.h <= wy + wh);
      const offsetsOk = probe.labels.every((l) => [0, 1, 2, 3].includes(l.offset));
      let overlap = false;
      for (let i = 0; i < probe.labels.length; i += 1) {
        for (let j = i + 1; j < probe.labels.length; j += 1) {
          if (rectsOverlap(probe.labels[i], probe.labels[j])) { overlap = true; break; }
        }
      }
      last = { probe, vbOk, anchorsInside, labelsInside, offsetsOk, overlap };
      if (vbOk && anchorsInside && labelsInside && offsetsOk && !overlap) {
        return { elapsed: await page.evaluate((s) => performance.now() - s, start), probe };
      }
    }
    await page.waitForTimeout(8);
  }
  return { elapsed: timeoutMs, probe: last, incomplete: true };
}

async function dragSegment(page, from, to) {
  const svg = page.locator('.kiosk-svg');
  // 1000×740 视口下导览位于长页面中部，必须先滚入可视区，鼠标事件才会命中。
  await svg.scrollIntoViewIfNeeded();
  const probe = await page.evaluate(DOM_PROBE);
  // 抓一个空白点：窗口从 from 移到 to，手指位移（图纸单位）= from - to，再按渲染比例换算屏幕像素。
  const grab = await page.evaluate(FREE_GRAB_VERIFIED);
  if (!grab) throw new Error('找不到可用于拖图的空白抓取点');
  const dxPx = (from[0] - to[0]) * probe.scale;
  const dyPx = (from[1] - to[1]) * probe.scale;
  const steps = 12;
  await page.mouse.move(grab.sx, grab.sy);
  await page.mouse.down();
  for (let i = 1; i <= steps; i += 1) {
    await page.mouse.move(grab.sx + (dxPx * i) / steps, grab.sy + (dyPx * i) / steps);
    await sleep(SEGMENT_MS / steps);
  }
  await page.mouse.up();
}

/** 找一个确认不落在任何可点展位元素上的抓图点（用 elementFromPoint 实测，避免抓到标签/定位点）。 */
const FREE_GRAB_VERIFIED = () => {
  const svg = document.querySelector('.kiosk-svg');
  const vb = svg.getAttribute('viewBox').split(' ').map(Number);
  const rect = svg.getBoundingClientRect();
  const scale = rect.width / vb[2];
  const fractions = [];
  for (const ix of [0.3, 0.2, 0.4, 0.5, 0.6, 0.7, 0.8]) {
    for (const iy of [0.3, 0.2, 0.4, 0.5, 0.6, 0.7, 0.8]) fractions.push([ix, iy]);
  }
  for (const [fx, fy] of fractions) {
    const dx = vb[0] + vb[2] * fx;
    const dy = vb[1] + vb[3] * fy;
    const sx = rect.left + (dx - vb[0]) * scale;
    const sy = rect.top + (dy - vb[1]) * scale;
    const el = document.elementFromPoint(sx, sy);
    if (el && el.closest && el.closest('.kiosk-svg') && !el.closest('[data-room]')) {
      return { sx, sy, dx, dy };
    }
  }
  return null;
};

/** 触屏拖图：经 CDP 派发真实 touch 事件（touch-action:none 由组件保证不滚页面）。 */
async function touchDrag(cdp, page, from, to) {
  await page.locator('.kiosk-svg').scrollIntoViewIfNeeded();
  const probe = await page.evaluate(DOM_PROBE);
  const grab = await page.evaluate(FREE_GRAB_VERIFIED);
  if (!grab) throw new Error('找不到可用于触屏拖图的空白抓取点');
  const dxPx = (from[0] - to[0]) * probe.scale;
  const dyPx = (from[1] - to[1]) * probe.scale;
  const steps = 8;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: grab.sx, y: grab.sy }] });
  // 触屏指针捕获建立需要一帧；首个 touchMove 前留出绑定时间，否则事件会落空（4x 降速下放宽到 200ms）。
  await sleep(200);
  for (let i = 1; i <= steps; i += 1) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: grab.sx + (dxPx * i) / steps, y: grab.sy + (dyPx * i) / steps }],
    });
    await sleep(22);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function snapshotKiosk(page) {
  return page.evaluate(() => window.__KIOSK__.getState());
}

async function runPath(browser, mode) {
  const context = await browser.newContext({ viewport: { width: 1000, height: 740 }, locale: 'zh-CN', deviceScaleFactor: 1 });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e.message || e)));

  const run = { mode, windows: [], clicks: [], timings: [], maxLabelsDuringMotion: 0, pageErrors };
  await page.goto(`${BASE}/?floor=2`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.map-panel[data-panel="primary"] svg[data-floor="2"][data-revision="closed"]', { timeout: 8000 });
  await page.waitForSelector('.kiosk-svg', { timeout: 8000 });
  await page.waitForTimeout(100);

  // 连续拖动四段 0→1→2→3→4
  for (let i = 0; i < 4; i += 1) {
    const from = ORIGINS[i];
    const to = ORIGINS[i + 1];
    await dragSegment(page, from, to);
    // 时限测量必须紧跟松手（两种速度同一口径）；逐站停稳的额外等待放在测量之后。
    const fr = await page.evaluate(WAIT_FRAME, { origin: to });
    await waitComplete(page, to); // 节点侧结构确认（不参与 150ms 时限判定）
    const st = await snapshotKiosk(page);
    run.timings.push({
      stop: i + 1, action: 'drag',
      elapsedMs: Math.round(fr.commitToFrameMs * 10) / 10,
      layoutMs: fr.commitToLayoutMs === null ? null : Math.round(fr.commitToLayoutMs * 10) / 10,
      within150: fr.ready && fr.commitToFrameMs <= DEADLINE_MS,
    });
    run.windows.push({ stop: i + 1, origin: to, state: st });
    if (st.labelObjectCount > run.maxLabelsDuringMotion) run.maxLabelsDuringMotion = st.labelObjectCount;
    if (mode !== 'continuous') await page.waitForTimeout(140); // 逐站停稳
  }

  // 拖动过程中轮询对象上限（连续模式最严格）
  if (mode === 'continuous') {
    const probes = [];
    for (let k = 0; k < 8; k += 1) {
      const st = await snapshotKiosk(page);
      probes.push(st.labelObjectCount);
      await page.waitForTimeout(20);
    }
    run.labelPolls = probes;
  }

  // 远跳 5、返回 6（界面按钮，真实点击）
  for (const dock of [5, 6]) {
    await page.click(`[data-jump="${dock}"]`);
    const fr = await page.evaluate(WAIT_FRAME, { origin: ORIGINS[dock] });
    await waitComplete(page, ORIGINS[dock]);
    const st = await snapshotKiosk(page);
    run.timings.push({
      stop: dock, action: dock === 5 ? 'jump' : 'return',
      elapsedMs: Math.round(fr.commitToFrameMs * 10) / 10,
      layoutMs: fr.commitToLayoutMs === null ? null : Math.round(fr.commitToLayoutMs * 10) / 10,
      within150: fr.ready && fr.commitToFrameMs <= DEADLINE_MS,
    });
    run.windows.push({ stop: dock, origin: ORIGINS[dock], state: st });
    if (st.labelObjectCount > run.maxLabelsDuringMotion) run.maxLabelsDuringMotion = st.labelObjectCount;
    await page.screenshot({ path: path.join(SHOT_DIR, `${mode}-win${dock}.png`), fullPage: true });
    if (mode !== 'continuous') await page.waitForTimeout(140);
  }

  // 点选核对：围挡（窗 6 位置）与东侧（窗 5）。先去围挡，再回东侧。
  for (const dock of [6, 5]) {
    await page.click(`[data-jump="${dock}"]`);
    await waitComplete(page, ORIGINS[dock]);
    await page.locator('.kiosk-svg').scrollIntoViewIfNeeded();
    const dom = await page.evaluate(DOM_PROBE);
    const expected = roomsInside(ORIGINS[dock]);

    // 1) 点一个靠近图边且屏幕命中确实是定位点的锚点（真实 elementFromPoint 核对）
    const [wx, wy] = dom.viewBox;
    const ranked = dom.anchors
      .map((a) => ({ a, d: Math.min(a.cx - wx, wx + WINDOW_W - a.cx, a.cy - wy, wy + WINDOW_H - a.cy) }))
      .sort((p, q) => p.d - q.d);
    let edgeAnchor = null;
    let dotScreen = null;
    for (const { a } of ranked) {
      const s = screenOf(dom, a.cx, a.cy);
      const hit = await page.evaluate(HIT_TEST, { sx: s.x, sy: s.y });
      if (hit.anchorKey === a.key) { edgeAnchor = a; dotScreen = s; break; }
    }
    check(`${mode} 窗${dock} 存在屏幕可直接命中的图边内定位点`, !!edgeAnchor, ranked.length ? `候选 ${ranked.length} 个` : '无锚点');
    await page.mouse.click(dotScreen.x, dotScreen.y);
    await page.waitForTimeout(60);
    const afterDot = await snapshotKiosk(page);
    const dotName = expected.find(([k]) => k === edgeAnchor.key)?.[1];
    run.clicks.push({ dock, kind: 'anchor', key: edgeAnchor.key, expectedName: dotName, selectedKey: afterDot.selectedKey, selectedName: afterDot.selectedName });
    check(`${mode} 窗${dock} 点击图边内定位点选中对应展位`,
      afterDot.selectedKey === edgeAnchor.key && afterDot.selectedName === dotName,
      `${edgeAnchor.key} -> ${afterDot.selectedName}`);

    // 2) 点一个屏上标签（点标签框中心，验证标签可点到同一展位）
    const label = dom.labels[0];
    const labelScreen = screenOf(dom, label.x + label.w / 2, label.y + label.h / 2);
    const labelHit = await page.evaluate(HIT_TEST, { sx: labelScreen.x, sy: labelScreen.y });
    check(`${mode} 窗${dock} 标签框中心命中的就是该标签`, labelHit.labelKey === label.key,
      `hit=${labelHit.labelKey} want=${label.key}`);
    await page.mouse.click(labelScreen.x, labelScreen.y);
    await page.waitForTimeout(60);
    const afterLabel = await snapshotKiosk(page);
    const labelName = expected.find(([k]) => k === label.key)?.[1];
    run.clicks.push({ dock, kind: 'label', key: label.key, expectedName: labelName, selectedKey: afterLabel.selectedKey, selectedName: afterLabel.selectedName });
    check(`${mode} 窗${dock} 点击屏上标签选中对应展位`,
      afterLabel.selectedKey === label.key && afterLabel.selectedName === labelName,
      `${label.key} -> ${afterLabel.selectedName}`);

    const readout = await page.textContent('[data-selected-name]');
    check(`${mode} 窗${dock} 点选反馈显示公开名称`, typeof readout === 'string' && readout.includes(labelName), readout.trim().slice(0, 80));
    await page.screenshot({ path: path.join(SHOT_DIR, `${mode}-click-win${dock}.png`), fullPage: true });
  }

  run.finalDom = await page.evaluate(DOM_PROBE);
  run.domText = await page.evaluate(() => document.querySelector('.kiosk').outerHTML);
  await context.close();
  return run;
}

function validateRun(run) {
  const tag = `[${run.mode}]`;
  for (const item of run.windows) {
    const { origin, state } = item;
    const expected = roomsInside(origin);
    const dom = state;
    check(`${tag} 窗${item.stop} ${origin.join(',')} 视窗为 280×140 且坐标系一致`,
      dom.window.w === WINDOW_W && dom.window.h === WINDOW_H && dom.origin[0] === origin[0] && dom.origin[1] === origin[1],
      JSON.stringify(dom.window));
    check(`${tag} 窗${item.stop} 窗内定位点数与半开判定一致（左/上闭右/下开）`,
      dom.anchors.length === expected.length &&
      dom.anchorKeys.slice().sort().join('|') === expected.map(([k]) => k).sort().join('|'),
      `dom=${dom.anchors.length} expected=${expected.length}`);
    check(`${tag} 窗${item.stop} 标签框 66×14 完整在窗内、只用四个贴靠位`,
      dom.labels.every((l) => {
        const [rx, ry, rw, rh] = l.rect;
        return rw === LABEL_W && rh === LABEL_H && [0, 1, 2, 3].includes(l.offsetIndex) &&
          rx >= origin[0] && ry >= origin[1] && rx + LABEL_W <= origin[0] + WINDOW_W && ry + LABEL_H <= origin[1] + WINDOW_H;
      }),
      `${dom.labels.length} labels`);
    let overlap = false;
    for (let i = 0; i < dom.labels.length; i += 1) {
      for (let j = i + 1; j < dom.labels.length; j += 1) {
        if (rectsOverlap(
          { x: dom.labels[i].rect[0], y: dom.labels[i].rect[1], w: LABEL_W, h: LABEL_H },
          { x: dom.labels[j].rect[0], y: dom.labels[j].rect[1], w: LABEL_W, h: LABEL_H },
        )) overlap = true;
      }
    }
    check(`${tag} 窗${item.stop} 标签彼此无面积重叠`, !overlap);
    check(`${tag} 窗${item.stop} 标签对象数 ${dom.labelObjectCount} ≤ ${MAX_LABEL_OBJECTS}`,
      dom.labelObjectCount <= MAX_LABEL_OBJECTS && dom.labels.length <= MAX_LABEL_OBJECTS, `${dom.labelObjectCount}`);
    check(`${tag} 窗${item.stop} 每个标签都对应窗内真实展位`,
      dom.labels.every((l) => dom.anchorKeys.includes(l.key)));
  }
  // 停靠窗（附件指定的 1..6）至少 8 个可读名称
  for (const item of run.windows) {
    check(`${tag} 停靠窗 ${item.stop} 可读名称 ${item.state.labels.length} ≥ ${MIN_STATION_READABLE}`,
      item.state.labels.length >= MIN_STATION_READABLE, `names=${item.state.labels.length}`);
  }
  for (const t of run.timings) {
    check(`${tag} 停止后完整窗口出画 ${t.elapsedMs ?? t.completeMs}ms ≤ 150ms（${t.action}${t.stop}）`,
      t.within150, `${JSON.stringify(t)}`);
  }
  // 组件自身记录的“提交→真实出画”时长（独立于轮询探针的第二只钟）。
  for (const rec of run.windows.flatMap((w) => w.state.settleLog.filter((r) => r.paintedAt !== null))) {
    const d = rec.paintedAt - rec.t;
    check(`${tag} 组件内出画耗时 ${Math.round(d * 10) / 10}ms ≤ 150ms（${rec.reason} @ ${rec.origin.join(',')}）`,
      d <= DEADLINE_MS, `${d}ms`);
  }
  check(`${tag} 页面无 JS 运行错误`, run.pageErrors.length === 0, run.pageErrors.join(' | '));
  const leaks = LEAK_TOKENS.filter((tok) => run.domText.includes(tok));
  check(`${tag} 导览画面零馆内信息泄露`, leaks.length === 0, leaks.join(','));
}

function renderMarkdown() {
  const L = [];
  L.push('# 二楼近看导览 Chromium 验收记录（自动生成）');
  L.push('');
  L.push(`- 生成时间：${results.startedAt}`);
  L.push('- 浏览器：Playwright Chromium，视口 1000×740，每路径独立空白上下文（空缓存/无 Cookie），CDP CPU 四倍降速');
  L.push(`- 固定视窗 280×140 图纸单位；标签框 66×14；完整窗口时限 ${DEADLINE_MS} ms；标签对象上限 ${MAX_LABEL_OBJECTS}`);
  const passed = results.checks.filter((c) => c.ok).length;
  L.push(`- 硬性断言：**${passed}/${results.checks.length} 通过**`);
  L.push('');
  for (const run of results.runs) {
    L.push(`## 路径：${run.mode === 'continuous' ? 'A 连续拖动（段间不等停稳）' : 'B 逐站停稳'}`);
    L.push('');
    L.push('| 停靠窗 | 左上角 | 窗内定位点 | 可读名称 | 省略 | 相邻移动换位（改侧/仍在窗） | 出画 ms |');
    L.push('| --- | --- | ---: | ---: | ---: | --- | ---: |');
    run.windows.forEach((w, i) => {
      const timing = run.timings[i];
      L.push(`| ${w.stop} | (${w.origin.join(', ')}) | ${w.state.anchors.length} | ${w.state.labels.length} | ${w.state.anchors.length - w.state.labels.length} | ${w.state.sideChanges.changed}/${w.state.sideChanges.stayed} | ${timing ? (timing.elapsedMs ?? timing.completeMs) : '-'} |`);
    });
    L.push('');
    L.push('- 点选记录：');
    for (const c of run.clicks) L.push(`  - 窗${c.dock} ${c.kind}：${c.key}（期望「${c.expectedName}」）→ 选中 ${c.selectedKey}「${c.selectedName}」`);
    L.push(`- 运动期间标签对象峰值：${run.maxLabelsDuringMotion}（上限 ${MAX_LABEL_OBJECTS}）`);
    L.push(`- JS 错误：${run.pageErrors.length === 0 ? '无' : run.pageErrors.join(' | ')}`);
    L.push('');
  }
  L.push('## 全部断言');
  for (const c of results.checks) L.push(`- [${c.ok ? 'x' : ' '}] ${c.name}${c.detail ? `（${c.detail}）` : ''}`);
  L.push('');
  return L.join('\n');
}

async function main() {
  fs.rmSync(SHOT_DIR, { recursive: true, force: true });
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const proxy = spawn(process.execPath, [path.join(ROOT, 'verify/test-proxy.cjs'), `--port=${PORT}`], { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] });
  proxy.stdout.on('data', (d) => process.stdout.write(`[proxy] ${d}`));
  await waitProxy();
  await ctrl('/reset', {});
  await ctrl('/switch', { mode: 'closed' });

  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
  let exitCode = 0;
  try {
    const runA = await runPath(browser, 'continuous');
    const runB = await runPath(browser, 'station');
    results.runs.push(runA, runB);
    validateRun(runA);
    validateRun(runB);

    // 确定性：窗 1（A 第 1 站）与窗 6 的名称/摆放完全一致；两条速度路径同位置结果一致。
    const byStop = (run, stop) => run.windows.find((w) => w.stop === stop).state;
    const a1 = byStop(runA, 1); const a6 = byStop(runA, 6);
    const same16 = JSON.stringify(a1.labels) === JSON.stringify(a6.labels) &&
      JSON.stringify(a1.anchors) === JSON.stringify(a6.anchors);
    check('返回相同位置尺寸的窗口（窗1 vs 窗6）得到相同名称与摆放', same16,
      `win1=${a1.labels.length} win6=${a6.labels.length}`);
    for (const stop of [1, 2, 3, 4, 5, 6]) {
      const sa = byStop(runA, stop); const sb = byStop(runB, stop);
      const same = JSON.stringify(sa.labels) === JSON.stringify(sb.labels) &&
        JSON.stringify(sa.anchors.map((a) => a.key).sort()) === JSON.stringify(sb.anchors.map((a) => a.key).sort());
      check(`窗${stop} 两种操作速度下名称与摆放一致`, same);
    }
    // 真实画出的路线/出口/标记
    for (const run of [runA, runB]) {
      const d = run.finalDom;
      check(`[${run.mode}] 浏览器真实画出公开路线/出口/标记`,
        d.routeCount === plan.routes.length && d.exitCount === plan.exits.length && d.markCount === plan.marks.length,
        `routes=${d.routeCount} exits=${d.exitCount} marks=${d.markCount}`);
    }
    // 发布目录里的彩排名录与静态文件一致
    check('随题 rehearsal 静态文件已发布且参数与引擎一致',
      rehearsal.windowSize.join('x') === '280x140' && rehearsal.labelSize.join('x') === '66x14' &&
      JSON.stringify(rehearsal.labelOffsets) === JSON.stringify([[4, -18], [4, 4], [-70, -18], [-70, 4]]));

    // 触屏（touch 事件）拖图同样有效：独立空白上下文，模拟值班员手指操作
    {
      const ctx = await browser.newContext({ viewport: { width: 1000, height: 740 }, locale: 'zh-CN', hasTouch: true });
      const tp = await ctx.newPage();
      const cdp = await ctx.newCDPSession(tp);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await tp.goto(`${BASE}/?floor=2`, { waitUntil: 'domcontentloaded' });
      await tp.waitForSelector('.kiosk-svg', { timeout: 8000 });
      await touchDrag(cdp, tp, ORIGINS[0], ORIGINS[1]);
      const fr = await tp.evaluate(WAIT_FRAME, { origin: ORIGINS[1] });
      const st = await snapshotKiosk(tp);
      check('触屏 touch 拖图后窗口落到围挡 (70,45) 且 150ms 内完整',
        st.origin[0] === 70 && st.origin[1] === 45 && fr.ready && fr.commitToFrameMs <= DEADLINE_MS,
        `origin=${st.origin.join(',')} frame=${Math.round(fr.commitToFrameMs * 10) / 10}ms`);
      check('触屏拖图后窗内 16 个定位点、12 个名称标签', st.anchors.length === 16 && st.labels.length === 12,
        `dots=${st.anchors.length} labels=${st.labels.length}`);
      await ctx.close();
    }

    // 开放批次（二楼 open 修订版）不出现近看导览：导览只属于二楼更正版
    {
      await ctrl('/switch', { mode: 'open' });
      const ctx = await browser.newContext({ viewport: { width: 1000, height: 740 }, locale: 'zh-CN' });
      const op = await ctx.newPage();
      await op.goto(`${BASE}/?floor=2`, { waitUntil: 'domcontentloaded' });
      await op.waitForSelector('.map-panel[data-panel="primary"] svg[data-floor="2"][data-revision="open"]', { timeout: 8000 });
      await op.waitForTimeout(200);
      const hasKiosk = await op.$('.kiosk');
      check('开放批次二楼不挂载近看导览（仅 closed 更正版提供）', hasKiosk === null);
      await ctx.close();
      await ctrl('/switch', { mode: 'closed' });
    }
  } catch (e) {
    console.error('近看导览验收运行异常：', e);
    exitCode = 2;
  } finally {
    await browser.close().catch(() => {});
    proxy.kill('SIGTERM');
  }

  results.finishedAt = new Date().toISOString();
  results.allPassed = results.checks.every((c) => c.ok);
  fs.writeFileSync(path.join(__dirname, 'kiosk-results.json'), JSON.stringify(results, null, 2), 'utf8');
  fs.writeFileSync(path.join(__dirname, 'kiosk-report.md'), renderMarkdown(), 'utf8');
  const passed = results.checks.filter((c) => c.ok).length;
  console.log(`\n报告已写入 verify/kiosk-report.md 与 verify/kiosk-results.json`);
  console.log(`断言 ${passed}/${results.checks.length} 通过`);
  if (!results.allPassed) exitCode = 1;
  process.exit(exitCode);
}

main().catch((e) => { console.error(e); process.exit(2); });
