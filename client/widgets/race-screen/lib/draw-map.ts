import type { Sim } from '@core/sim';
import type { RacePlan } from '@/entities/race';
import type { Course } from '@/entities/arctic';

const NAVY = '#0b3357';
const RED = '#ff3b2f';
const START = -14; // 지도에 담는 길의 처음(m)
const STEP = 6; // 길을 잇는 점의 간격(m)
const PAD = { x: 16, y: 15 };
const ROAD = 9; // 지도 위에서 길의 굵기(px)
const DOT = 2.6;

interface Spot {
  x: number;
  y: number;
}

export type MapPainter = ReturnType<typeof createMapPainter>;

// 출발점을 왼쪽, 도착점을 오른쪽에 두고 코스 전체를 한눈에 그린다.
export function createMapPainter(course: Course, racers: RacePlan['racers']) {
  let fitted = { key: '', toMap: (_s: number, _side?: number): Spot => ({ x: 0, y: 0 }) };

  // 길이나 칸의 크기가 바뀌었을 때만 다시 맞춘다.
  function fit(end: number, width: number, height: number) {
    const key = [Math.round(end), width, height].join();
    if (fitted.key === key) return fitted.toMap;
    const [from, to] = [course.sample(START), course.sample(end)];
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    const [ux, uz] = [(to.x - from.x) / far, (to.z - from.z) / far];
    const turn = (x: number, z: number): Spot => ({
      x: (x - from.x) * ux + (z - from.z) * uz,
      y: (z - from.z) * ux - (x - from.x) * uz,
    });
    let [left, right, top, bottom] = [0, far, 0, 0];
    for (let s = START; s <= end; s += STEP) {
      const { x, z } = course.sample(s);
      const at = turn(x, z);
      [left, right] = [Math.min(left, at.x), Math.max(right, at.x)];
      [top, bottom] = [Math.min(top, at.y), Math.max(bottom, at.y)];
    }
    const scale = Math.min((width - PAD.x * 2) / (right - left), (height - PAD.y * 2) / Math.max(1, bottom - top));
    const [ox, oy] = [width / 2 - ((left + right) / 2) * scale, height / 2 - ((top + bottom) / 2) * scale];
    // side: 길 가운데에서 벗어난 정도(px). 실제 폭은 지도에서 보이지 않을 만큼 좁아 따로 벌린다.
    const toMap = (s: number, side = 0): Spot => {
      const { x, z, dx, dz } = course.sample(s);
      const at = turn(x, z);
      const way = turn(from.x + dx, from.z + dz);
      return { x: ox + at.x * scale - way.y * side, y: oy + at.y * scale + way.x * side };
    };
    fitted = { key, toMap };
    return toMap;
  }

  return (canvas: HTMLCanvasElement, sim: Sim, end: number, followed: number) => {
    const pen = canvas.getContext('2d');
    if (!pen) return;
    const { clientWidth: width, clientHeight: height } = canvas;
    const ratio = devicePixelRatio;
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, width, height);
    const toMap = fit(end, width, height);

    const road = (from: number, to: number, color: string, thick: number) => {
      if (to <= from) return;
      pen.beginPath();
      for (let s = from; s < to; s += STEP) {
        const { x, y } = toMap(s);
        pen.lineTo(x, y);
      }
      const last = toMap(to);
      pen.lineTo(last.x, last.y);
      pen.strokeStyle = color;
      pen.lineWidth = thick;
      pen.stroke();
    };
    pen.lineCap = pen.lineJoin = 'round';
    const gone = Math.min(end, Math.max(START, sim.front));
    // 이미 무너진 길은 물빛으로 가라앉아 있다.
    road(START, gone, '#8cc7de', ROAD * 0.5);
    road(gone, end, NAVY, ROAD + 4);
    road(gone, end, '#fff', ROAD);

    if (sim.bellAt < Infinity && Number.isFinite(sim.cut)) {
      const [a, b] = [toMap(sim.cut, -ROAD), toMap(sim.cut, ROAD)];
      pen.beginPath();
      pen.moveTo(a.x, a.y);
      pen.lineTo(b.x, b.y);
      pen.strokeStyle = RED;
      pen.lineWidth = 2.5;
      pen.stroke();
    }

    const dot = ({ x, y }: Spot, r: number, fill: string, line: string, thick: number) => {
      pen.beginPath();
      pen.arc(x, y, r, 0, Math.PI * 2);
      pen.fillStyle = fill;
      pen.fill();
      pen.strokeStyle = line;
      pen.lineWidth = thick;
      pen.stroke();
    };
    const spot = (id: number) => {
      const { s, lat } = sim.runners[id]!;
      return toMap(Math.min(s, end), (lat / sim.road(s)) * (ROAD / 2 - 1));
    };
    for (const { id } of sim.order.toReversed()) dot(spot(id), DOT, racers[id]!.paint, NAVY, 0.8);

    // 도착점의 구조선
    const goal = toMap(end);
    pen.beginPath();
    pen.moveTo(goal.x - 10, goal.y - 1);
    pen.lineTo(goal.x + 10, goal.y - 1);
    pen.lineTo(goal.x + 6, goal.y + 7);
    pen.lineTo(goal.x - 7, goal.y + 7);
    pen.closePath();
    pen.rect(goal.x - 4, goal.y - 8, 8, 7);
    pen.fillStyle = '#ff7b00';
    pen.strokeStyle = NAVY;
    pen.lineWidth = 3;
    pen.stroke();
    pen.fill();

    // 보고 있는 사람, 없으면 1등
    const star = sim.runners[followed] ?? sim.order[0];
    if (star) dot(spot(star.id), 5.5, racers[star.id]!.paint, '#fff', 2.5);
    if (star) dot(spot(star.id), 7.2, 'transparent', NAVY, 1.6);
  };
}
