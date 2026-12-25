import type { RacePlan } from '@/entities/race';

const RED = '#ff3b2f';
const NAVY = '#0b3357';
const NAMED = 42; // 칸이 이만큼 넓어지면 이름도 적는다(px).

interface Strip {
  racers: RacePlan['racers'];
  // 앞선 순서대로 살아 있는 사람과, 그중 다음 종에 살아남는 인원
  order: readonly number[];
  keep: number;
  // 띠를 몇 칸으로 나누는지. 방금 빠진 사람의 자리가 메워지는 동안에는 order 보다 많다.
  slots: number;
}

// 살아 있는 사람을 순위대로 늘어놓은 띠. 탈락선 뒤는 아래가 붉다.
export function drawStrip(canvas: HTMLCanvasElement, { racers, order, keep, slots }: Strip) {
  const pen = canvas.getContext('2d');
  if (!pen) return;
  const { clientWidth: width, clientHeight: height } = canvas;
  const ratio = devicePixelRatio;
  const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  pen.clearRect(0, 0, width, height);
  const step = width / slots;
  const gap = step > 12 ? 2 : step > 4 ? 1 : step * 0.2;
  const foot = Math.round(height * 0.24);
  order.forEach((id, i) => {
    const { paint } = racers[id]!;
    pen.fillStyle = paint;
    pen.fillRect(i * step, 0, step - gap, height);
    if (i < keep) return;
    pen.fillStyle = RED;
    pen.fillRect(i * step, height - foot, step - gap, foot);
  });
  if (step >= NAMED) {
    const size = Math.min(17, height * 0.52);
    pen.font = `800 ${size}px ${getComputedStyle(canvas).getPropertyValue('--body')}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    pen.lineWidth = 4;
    pen.strokeStyle = NAVY;
    pen.fillStyle = '#fff';
    order.forEach((id, i) => {
      const name = fit(pen, racers[id]!.name, step - gap - 8);
      const at = [i * step + (step - gap) / 2, (height - (i < keep ? 0 : foot)) / 2 + 1] as const;
      pen.strokeText(name, ...at);
      pen.fillText(name, ...at);
    });
  }
  if (keep === order.length) return;
  pen.fillStyle = '#fff';
  pen.fillRect(keep * step - gap / 2 - 3.5, 0, 7, height);
  pen.fillStyle = RED;
  pen.fillRect(keep * step - gap / 2 - 2, 0, 4, height);
}

function fit(pen: CanvasRenderingContext2D, text: string, width: number): string {
  if (pen.measureText(text).width <= width) return text;
  const letters = [...text];
  while (letters.length > 1 && pen.measureText(letters.join('') + '…').width > width) letters.pop();
  return letters.join('') + '…';
}
