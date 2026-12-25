// index.html 이 #root 에 걸어 둔 장막. 걷히면 화면 부품들이 CSS transition 으로 제자리에 떠오른다.
const VEIL = 'data-veiled';
// 갈수록 느려지는 움직임이라, 시간이 이만큼 지나면 눈으로는 다 온 것과 구별되지 않는다.
const NEARLY = 0.5;

const settled = Promise.withResolvers<void>();

// 부품들이 거의 다 떠오르면 풀린다. 화면을 멈칫하게 하는 일은 이 뒤로 미룬다.
export const entered = settled.promise;

export function liftVeil(root: HTMLElement) {
  root.removeAttribute(VEIL);
  const ends = root.getAnimations({ subtree: true }).map(({ effect }) => {
    const { delay = 0, duration } = effect!.getTiming();
    return delay + Number(duration) * NEARLY;
  });
  setTimeout(settled.resolve, Math.max(0, ...ends));
}
