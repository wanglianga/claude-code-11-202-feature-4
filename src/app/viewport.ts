import type { Plan, Point } from '../types';

/**
 * 二楼近看导览的纯几何引擎（不依赖 React/DOM，保证同窗口入参得到同摆放结果）。
 *
 * 图纸坐标 640×300；观察窗固定 280×140 图纸单位；标签框 66×14。
 * 路线、出口、定位点、标签全部使用同一个图纸坐标系，渲染端只做一次 viewBox 换算。
 */

export const MAP_SIZE: Point = [640, 300];
export const WINDOW_SIZE: Point = [280, 140];
export const LABEL_SIZE: Point = [66, 14];

/**
 * 四个贴靠位置：标签左上角相对定位点的偏移（图纸单位），来自随题 rehearsal 文件。
 * 0=右上 1=右下 2=左上 3=左下；数组顺序即确定性取舍的优先级。
 */
export const LABEL_OFFSETS: Point[] = [
  [4, -18],
  [4, 4],
  [-70, -18],
  [-70, 4],
];

/** 观察窗 0..6 的左上角（图纸单位）：0 起始；1..4 连续拖动目的地；5 远跳；6 回到 1。 */
export const DOCK_ORIGINS: Point[] = [
  [0, 0],
  [70, 45],
  [105, 65],
  [140, 81],
  [180, 96],
  [360, 140],
  [70, 45],
];

export const DOCK_ACTIONS = ['start', 'drag', 'drag', 'drag', 'drag', 'jump', 'return'] as const;

/** 页面任一时点允许保留的展位名绘图/可交互标签对象上限（隐藏或等候显示的也计）。 */
export const MAX_LABEL_OBJECTS = 26;

/** 每次停止拖动或跳转后，完整窗口必须出现的时限（ms）。 */
export const RENDER_DEADLINE_MS = 150;

export interface ViewportWindow {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AnchorRoom {
  key: string;
  name: string;
  x: number;
  y: number;
}

export interface LabelPlacement {
  key: string;
  name: string;
  /** 定位点坐标（图纸单位）。 */
  x: number;
  y: number;
  /** 使用的贴靠位下标（LABEL_OFFSETS）。 */
  offsetIndex: number;
  /** 标签框左上角（图纸单位）。 */
  rectX: number;
  rectY: number;
}

export function dockWindow(index: number): ViewportWindow {
  const [x, y] = DOCK_ORIGINS[index];
  return { x, y, w: WINDOW_SIZE[0], h: WINDOW_SIZE[1] };
}

/** 把窗口左上角约束在图纸范围内，并取整到图纸单位。 */
export function clampOrigin(x: number, y: number): Point {
  const cx = Math.min(Math.max(0, Math.round(x)), MAP_SIZE[0] - WINDOW_SIZE[0]);
  const cy = Math.min(Math.max(0, Math.round(y)), MAP_SIZE[1] - WINDOW_SIZE[1]);
  return [cx, cy];
}

/**
 * 定位点入窗判定：左、上边缘计入，右、下边缘不计（半开区间）。
 * 只用于定位点；标签框另有“完整位于视窗内”的闭区间判定。
 */
export function pointInside(x: number, y: number, win: ViewportWindow): boolean {
  return x >= win.x && y >= win.y && x < win.x + win.w && y < win.y + win.h;
}

function rectFullyInside(rx: number, ry: number, win: ViewportWindow): boolean {
  return (
    rx >= win.x &&
    ry >= win.y &&
    rx + LABEL_SIZE[0] <= win.x + win.w &&
    ry + LABEL_SIZE[1] <= win.y + win.h
  );
}

interface RowCandidate {
  offsetIndex: number;
  rectX: number;
  upper: boolean;
}

/**
 * 单行（同一 y 的定位点）双轨道排程：
 * 网格行距 47 大于标签高 14，上/下两条轨道都不会触及相邻行，故各行可独立求解；
 * 行内标签宽 66 大于列距 51，同轨道相邻标签需按 x 错开。
 * 用小规模 DFS 求“标签数最多”的方案，数量相同时按贴靠位优先级取字典序最小者，
 * 因而同一行、同一窗口的结果唯一且可重复。
 */
function planRow(row: AnchorRoom[], win: ViewportWindow): Map<string, number> {
  const candidates: RowCandidate[][] = row.map((room) => {
    const list: RowCandidate[] = [];
    LABEL_OFFSETS.forEach(([dx, dy], offsetIndex) => {
      const rectX = room.x + dx;
      const rectY = room.y + dy;
      if (rectFullyInside(rectX, rectY, win)) {
        list.push({ offsetIndex, rectX, upper: offsetIndex === 0 || offsetIndex === 2 });
      }
    });
    return list;
  });

  let bestCount = -1;
  let bestChoices: number[] = [];
  const OMIT = 9;

  const recurse = (
    i: number,
    upperRight: number | null,
    lowerRight: number | null,
    choices: number[],
    count: number,
  ): void => {
    if (i === candidates.length) {
      if (count > bestCount || (count === bestCount && lexSmaller(choices, bestChoices))) {
        bestCount = count;
        bestChoices = choices.slice();
      }
      return;
    }
    for (const cand of candidates[i]) {
      const rightEdge = cand.upper ? upperRight : lowerRight;
      // 同轨道 x 方向不相切重叠即可（首尾相接允许）。
      if (rightEdge === null || cand.rectX >= rightEdge) {
        recurse(
          i + 1,
          cand.upper ? cand.rectX + LABEL_SIZE[0] : upperRight,
          cand.upper ? lowerRight : cand.rectX + LABEL_SIZE[0],
          choices.concat(cand.offsetIndex),
          count + 1,
        );
      }
    }
    recurse(i + 1, upperRight, lowerRight, choices.concat(OMIT), count);
  };

  recurse(0, null, null, [], 0);

  const result = new Map<string, number>();
  row.forEach((room, i) => {
    if (bestChoices[i] !== OMIT) result.set(room.key, bestChoices[i]);
  });
  return result;
}

function lexSmaller(a: number[], b: number[]): boolean {
  for (let i = 0; i < a.length; i += 1) {
    if (i >= b.length) return false;
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return a.length < b.length;
}

function numericKeyOrder(key: string): number {
  const n = Number(key.split('-')[1]);
  return Number.isFinite(n) ? n : 0;
}

/**
 * 计算当前窗口内全部获准定位点与标签摆放。
 * 入参 Plan 来自经发布治理的公开数据：release_lib.public_rooms() 已剔除
 * 未获批准的工作交接点并剥离 internal 字段，构建期还有敏感词自检，
 * 因此这里只做几何，不再内联任何内部字样（避免字样进入发布产物）。
 */
export function layoutWindow(plan: Plan, win: ViewportWindow): {
  anchors: AnchorRoom[];
  labels: LabelPlacement[];
} {
  const anchors: AnchorRoom[] = plan.rooms
    .filter(([, , x, y]) => pointInside(x, y, win))
    .map(([key, name, x, y]) => ({ key, name, x, y }))
    .sort((a, b) => (a.y === b.y ? numericKeyOrder(a.key) - numericKeyOrder(b.key) : a.y - b.y));

  const rows = new Map<number, AnchorRoom[]>();
  for (const room of anchors) {
    const list = rows.get(room.y);
    if (list) list.push(room);
    else rows.set(room.y, [room]);
  }

  const labels: LabelPlacement[] = [];
  const sortedY = [...rows.keys()].sort((a, b) => a - b);
  for (const y of sortedY) {
    const row = rows.get(y)!;
    const chosen = planRow(row, win);
    for (const room of row) {
      const offsetIndex = chosen.get(room.key);
      if (offsetIndex === undefined) continue;
      const [dx, dy] = LABEL_OFFSETS[offsetIndex];
      labels.push({
        key: room.key,
        name: room.name,
        x: room.x,
        y: room.y,
        offsetIndex,
        rectX: room.x + dx,
        rectY: room.y + dy,
      });
    }
  }

  // 硬性对象上限：正常网格下最多十余枚，超限则按确定性顺序截断而不是悄悄超配。
  const capped = labels.slice(0, MAX_LABEL_OBJECTS);
  return { anchors, labels: capped };
}

/** 相邻两次移动间，仍留在窗内的标签里改了贴靠侧（offsetIndex）的数量。 */
export function countSideChanges(prev: LabelPlacement[], next: LabelPlacement[]): {
  stayed: number;
  changed: number;
} {
  const prevById = new Map(prev.map((l) => [l.key, l.offsetIndex]));
  let stayed = 0;
  let changed = 0;
  for (const label of next) {
    const oldOffset = prevById.get(label.key);
    if (oldOffset === undefined) continue;
    stayed += 1;
    if (oldOffset !== label.offsetIndex) changed += 1;
  }
  return { stayed, changed };
}
