// index.html 이 #root 에 걸어 둔 장막. 걷히면 화면 부품들이 CSS transition 으로 제자리에 떠오른다.
const VEIL = 'data-veiled';

const settled = Promise.withResolvers<void>();

// 부품들이 다 떠오르면 풀린다. 화면을 멈칫하게 하는 일은 이 뒤로 미룬다.
export const entered = settled.promise;

export async function liftVeil(root: HTMLElement) {
  root.removeAttribute(VEIL);
  // 도중에 사라진 부품의 움직임은 취소로 끝난다. 그래도 기다림은 풀려야 한다.
  await Promise.allSettled(root.getAnimations({ subtree: true }).map((motion) => motion.finished));
  settled.resolve();
}
