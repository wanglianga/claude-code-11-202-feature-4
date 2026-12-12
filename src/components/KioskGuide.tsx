import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Plan, Point } from '../types';
import { pointsAttr } from '../app/views';
import {
  DOCK_ACTIONS,
  DOCK_ORIGINS,
  LABEL_OFFSETS,
  LABEL_SIZE,
  MAX_LABEL_OBJECTS,
  RENDER_DEADLINE_MS,
  WINDOW_SIZE,
  clampOrigin,
  countSideChanges,
  layoutWindow,
  type LabelPlacement,
  type ViewportWindow,
} from '../app/viewport';

interface KioskGuideProps {
  plan: Plan;
}

interface DragState {
  pointerId: number;
  startClient: Point;
  startOrigin: Point;
  scale: number;
  moved: boolean;
}

interface SettleRecord {
  t: number;
  paintedAt: number | null;
  origin: Point;
  reason: string;
  labelCount: number;
  anchorCount: number;
}

const OMITTED_LIMIT = MAX_LABEL_OBJECTS;

/**
 * 二楼更正版的入口触屏近看导览：
 * 固定 280×140 图纸单位视窗，可手指/鼠标拖动、远跳、返回；
 * 窗内每个获准展位有可点选定位点，66×14 标签按四个贴靠位确定性摆放且可点。
 */
export function KioskGuide({ plan }: KioskGuideProps) {
  const [origin, setOrigin] = useState<Point>(DOCK_ORIGINS[0]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [activeDock, setActiveDock] = useState<number>(0);
  const [sideChanges, setSideChanges] = useState({ stayed: 0, changed: 0 });
  // 每次提交（含回到相同坐标）都自增，保证出画测量不会因坐标相同而被 React 跳过。
  const [commitSeq, setCommitSeq] = useState(0);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  /** 上一个“停稳窗口”的标签摆放；拖动中间帧不更新，保证换位统计按停靠窗口径。 */
  const settledLabelsRef = useRef<LabelPlacement[]>([]);
  /** commitOrigin 置位：下一次出画属于一次停稳（松手/远跳/返回），需要刷新换位统计。 */
  const pendingSettleRef = useRef(true);
  const settleLogRef = useRef<SettleRecord[]>([]);
  const lastCommitAtRef = useRef<number>(performance.now());
  const lastPaintedAtRef = useRef<number>(performance.now());

  const win: ViewportWindow = useMemo(
    () => ({ x: origin[0], y: origin[1], w: WINDOW_SIZE[0], h: WINDOW_SIZE[1] }),
    [origin],
  );
  const { anchors, labels } = useMemo(() => layoutWindow(plan, win), [plan, win]);

  const labelById = useMemo(() => new Map(labels.map((l) => [l.key, l])), [labels]);
  const selectedAnchor = anchors.find((a) => a.key === selectedKey) ?? null;
  const selectedLabel = selectedKey ? labelById.get(selectedKey) ?? null : null;

  const commitOrigin = useCallback(
    (next: Point, reason: string) => {
      const clamped = clampOrigin(next[0], next[1]);
      lastCommitAtRef.current = performance.now();
      setOrigin(clamped);
      setCommitSeq((seq) => seq + 1);
      pendingSettleRef.current = true;
      const dockIndex = DOCK_ORIGINS.findIndex(([x, y]) => x === clamped[0] && y === clamped[1]);
      setActiveDock(dockIndex);
      settleLogRef.current.push({
        t: lastCommitAtRef.current,
        paintedAt: null,
        origin: clamped,
        reason,
        labelCount: -1,
        anchorCount: -1,
      });
      if (settleLogRef.current.length > 60) settleLogRef.current.shift();
    },
    [],
  );

  // 每次窗口变化后同步测量真实出画耗时，并统计相邻移动的标签换位。
  useLayoutEffect(() => {
    lastPaintedAtRef.current = performance.now();
    const log = settleLogRef.current;
    if (log.length) {
      const last = log[log.length - 1];
      if (last.paintedAt === null && last.origin[0] === origin[0] && last.origin[1] === origin[1]) {
        last.paintedAt = lastPaintedAtRef.current;
        last.labelCount = labels.length;
        last.anchorCount = anchors.length;
      }
    }
    // 换位统计只在停稳窗口之间做：拖动中间帧不参与，避免把最后一帧与自己比较。
    if (pendingSettleRef.current) {
      pendingSettleRef.current = false;
      setSideChanges(countSideChanges(settledLabelsRef.current, labels));
      settledLabelsRef.current = labels;
    }
    // 选中点若已滑出窗外，清除选择，保证框外展位不参与任何公开响应。
    setSelectedKey((prev) => (prev && anchors.some((a) => a.key === prev) ? prev : null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [origin[0], origin[1], commitSeq]);

  const selectRoom = useCallback((key: string) => {
    setSelectedKey(key);
  }, []);

  // ---- 拖动：屏幕位移按当前触屏比例换算回图纸单位，路线/点位/标签共用同一坐标系 ----
  const onPointerDown = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    // 点在定位点或标签上时交给点选，不启动拖图。
    if ((ev.target as Element).closest?.('[data-room]')) return;
    const svg = svgRef.current;
    if (!svg) return;
    const scale = WINDOW_SIZE[0] / svg.getBoundingClientRect().width;
    dragRef.current = {
      pointerId: ev.pointerId,
      startClient: [ev.clientX, ev.clientY],
      startOrigin: origin,
      scale,
      moved: false,
    };
    svg.setPointerCapture(ev.pointerId);
    setDragging(true);
  };

  const onPointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== ev.pointerId) return;
    const dx = (ev.clientX - drag.startClient[0]) * drag.scale;
    const dy = (ev.clientY - drag.startClient[1]) * drag.scale;
    if (Math.abs(ev.clientX - drag.startClient[0]) + Math.abs(ev.clientY - drag.startClient[1]) > 2) {
      drag.moved = true;
    }
    setOrigin(clampOrigin(drag.startOrigin[0] - dx, drag.startOrigin[1] - dy));
  };

  const endDrag = (ev: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== ev.pointerId) return;
    dragRef.current = null;
    svgRef.current?.releasePointerCapture(ev.pointerId);
    setDragging(false);
    if (drag.moved) commitOrigin(origin, 'drag');
  };

  const jumpToDock = (index: number) => {
    const [x, y] = DOCK_ORIGINS[index];
    commitOrigin([x, y], DOCK_ACTIONS[index]);
  };

  // 验收探针：只读当前导览状态与停靠记录，不参与业务逻辑。
  useEffect(() => {
    window.__KIOSK__ = {
      version: 1,
      windowSize: WINDOW_SIZE,
      labelSize: LABEL_SIZE,
      labelOffsets: LABEL_OFFSETS,
      dockOrigins: DOCK_ORIGINS,
      deadlineMs: RENDER_DEADLINE_MS,
      getState: () => ({
        origin: [origin[0], origin[1]],
        window: { ...win },
        dragging,
        activeDock,
        selectedKey,
        selectedName: selectedAnchor?.name ?? null,
        anchorKeys: anchors.map((a) => a.key),
        anchors: anchors.map((a) => ({ key: a.key, name: a.name, x: a.x, y: a.y })),
        labels: labels.map((l) => ({
          key: l.key,
          name: l.name,
          x: l.x,
          y: l.y,
          offsetIndex: l.offsetIndex,
          rect: [l.rectX, l.rectY, LABEL_SIZE[0], LABEL_SIZE[1]],
        })),
        labelObjectCount: labels.length,
        sideChanges,
        lastCommitAt: lastCommitAtRef.current,
        lastPaintedAt: lastPaintedAtRef.current,
        settleLog: settleLogRef.current.map((r) => ({ ...r, origin: [r.origin[0], r.origin[1]] as Point })),
      }),
      jumpTo: (index: number) => jumpToDock(index),
    };
    return () => {
      if (window.__KIOSK__) delete window.__KIOSK__;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [origin, dragging, activeDock, selectedKey, anchors, labels, sideChanges]);

  const interactive = (key: string) => ({
    'data-room': key,
    onClick: (ev: React.MouseEvent) => {
      ev.stopPropagation();
      selectRoom(key);
    },
    onPointerDown: (ev: React.PointerEvent) => ev.stopPropagation(),
  });

  return (
    <section className="kiosk" data-kiosk-floor={plan.floor} data-kiosk-rev={plan.revision}>
      <header className="kiosk-head">
        <div>
          <h3>二楼近看导览 · 入口触屏观察窗</h3>
          <p className="kiosk-sub">
            视窗固定 {WINDOW_SIZE[0]}×{WINDOW_SIZE[1]} 图纸单位，按住画面拖动；按钮 1–4 为沿窗停靠，5 远跳东侧，6 返回围挡。
          </p>
        </div>
        <div className="kiosk-metrics" aria-live="off">
          <span className="kiosk-chip" data-metric="anchors">窗内定位点 <b>{anchors.length}</b></span>
          <span className="kiosk-chip" data-metric="labels">可读名称 <b>{labels.length}</b></span>
          <span className="kiosk-chip" data-metric="side-change">相邻移动换位 <b>{sideChanges.changed}</b>/{sideChanges.stayed}</span>
          <span className="kiosk-chip" data-metric="cap">标签对象上限 <b>{OMITTED_LIMIT}</b></span>
        </div>
      </header>

      <div className={`kiosk-stage${dragging ? ' is-dragging' : ''}`}>
        <svg
          ref={svgRef}
          className="kiosk-svg"
          xmlns="http://www.w3.org/2000/svg"
          viewBox={`${win.x} ${win.y} ${win.w} ${win.h}`}
          preserveAspectRatio="xMidYMid meet"
          role="application"
          aria-label="二楼可拖动近看导览图"
          data-kiosk-window={`${win.x},${win.y},${win.w},${win.h}`}
          data-dragging={dragging ? '1' : '0'}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <rect x={win.x} y={win.y} width={win.w} height={win.h} fill="#fbfcf9" />
          <rect
            x={win.x + 0.5}
            y={win.y + 0.5}
            width={win.w - 1}
            height={win.h - 1}
            fill="none"
            stroke="#c9d4cc"
            strokeWidth={1}
          />

          {/* 公开路线与公共标记：只画不参与点选，viewBox 自动裁掉框外部分 */}
          <g pointerEvents="none">
            {plan.routes.map((r) => (
              <polyline
                key={r.id}
                data-route={r.id}
                data-kind={r.kind}
                points={pointsAttr(r.points)}
                fill="none"
                stroke={r.kind === 'step-free' ? '#2a69b2' : '#178658'}
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.95}
              />
            ))}
            {plan.routes
              .filter((r) => r.arrow !== false)
              .map((r) => {
                const [a, b] = r.points.slice(-2);
                const angle = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
                const color = r.kind === 'step-free' ? '#2a69b2' : '#178658';
                return (
                  <path
                    key={`arrow-${r.id}`}
                    data-arrow={r.id}
                    d="M0 0 -15 -7 -15 7 Z"
                    transform={`translate(${b[0]} ${b[1]}) rotate(${angle})`}
                    fill={color}
                  />
                );
              })}
            {plan.exits.map((e, i) => (
              <g key={`exit-${i}-${e.name}`} data-exit={e.name} transform={`translate(${e.x} ${e.y})`}>
                <circle r={8} fill={e.color} stroke="#ffffff" strokeWidth={1.6} />
                <text
                  x={-12}
                  y={-11}
                  fontSize={11}
                  fontWeight={700}
                  fill="#1f2d2a"
                  stroke="#fbfcf9"
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {e.name}
                </text>
              </g>
            ))}
            {plan.marks.map(([x, y, key], i) => {
              const shape = plan.legend[key];
              if (!Array.isArray(shape)) return null;
              return (
                <polyline
                  key={`mark-${i}`}
                  data-mark={i}
                  points={pointsAttr(shape as Point[])}
                  transform={`translate(${x} ${y})`}
                  fill="none"
                  stroke="#71817b"
                  strokeWidth={1.1}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.8}
                />
              );
            })}
          </g>

          {/* 窗内获准展位定位点：每个都可点选，框外点位不渲染、不可点 */}
          <g className="kiosk-anchors">
            {anchors.map((a) => (
              <g key={`dot-${a.key}`} className="kiosk-anchor" {...interactive(a.key)}
                role="button" aria-label={`定位点 ${a.name}`} tabIndex={0}
                onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selectRoom(a.key); } }}>
                <circle cx={a.x} cy={a.y} r={6} fill="transparent" />
                <circle
                  className={selectedKey === a.key ? 'is-selected' : undefined}
                  cx={a.x}
                  cy={a.y}
                  r={2.6}
                  fill={selectedKey === a.key ? '#b3261e' : '#41394a'}
                  stroke="#fbfcf9"
                  strokeWidth={0.8}
                />
              </g>
            ))}
          </g>

          {/* 名称标签：66×14 完整位于窗内、彼此无面积重叠，同样可点到对应展位 */}
          <g className="kiosk-labels">
            {labels.map((l) => {
              const active = selectedKey === l.key;
              return (
                <g
                  key={`label-${l.key}`}
                  className={`kiosk-label${active ? ' is-selected' : ''}`}
                  transform={`translate(${l.rectX} ${l.rectY})`}
                  data-offset={l.offsetIndex}
                  role="button"
                  aria-label={`名称标签 ${l.name}`}
                  tabIndex={0}
                  {...interactive(l.key)}
                  onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selectRoom(l.key); } }}
                >
                  <rect
                    width={LABEL_SIZE[0]}
                    height={LABEL_SIZE[1]}
                    rx={3}
                    fill={active ? '#b3261e' : '#ffffff'}
                    stroke={active ? '#7f1712' : '#9fb3a6'}
                    strokeWidth={1}
                  />
                  <text
                    x={LABEL_SIZE[0] / 2}
                    y={LABEL_SIZE[1] / 2 + 3.2}
                    fontSize={9}
                    textAnchor="middle"
                    fill={active ? '#ffffff' : '#1f2d2a'}
                  >
                    {l.name}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <div className="kiosk-controls" role="group" aria-label="观察窗停靠与远跳">
        {DOCK_ORIGINS.map(([x, y], i) => (
          <button
            key={i}
            type="button"
            className={activeDock === i ? 'kiosk-btn is-active' : 'kiosk-btn'}
            data-dock={i}
            data-action={DOCK_ACTIONS[i]}
            aria-pressed={activeDock === i}
            title={`观察窗 ${i}（${x}, ${y}）· ${DOCK_ACTIONS[i]}`}
            onClick={() => jumpToDock(i)}
          >
            {i}
          </button>
        ))}
        <button
          type="button"
          className="kiosk-btn kiosk-btn-jump"
          data-jump={5}
          onClick={() => jumpToDock(5)}
        >
          远跳东侧（5）
        </button>
        <button
          type="button"
          className="kiosk-btn kiosk-btn-return"
          data-jump={6}
          onClick={() => jumpToDock(6)}
        >
          返回围挡（6）
        </button>
      </div>

      <output className="kiosk-readout" data-selected-name aria-live="polite">
        {selectedAnchor
          ? `已选中：${selectedAnchor.key} ${selectedAnchor.name}（定位点 ${selectedAnchor.x}, ${selectedAnchor.y}）${
              selectedLabel ? `｜标签贴靠位 ${selectedLabel.offsetIndex}` : '｜当前窗口未安排名称标签'
            }`
          : '点选窗内定位点或名称标签，此处显示对应公开名称。'}
      </output>
    </section>
  );
}
