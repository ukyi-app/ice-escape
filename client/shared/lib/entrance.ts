// index.html 이 #root 에 걸어 둔 장막. 걷히면 화면 부품들이 CSS transition 으로 제자리에 떠오른다.
const VEIL = 'data-veiled';

const settled = Promise.withResolvers<void>();

// 부품들이 다 떠오르면 풀린다. 화면을 멈칫하게 하는 일은 이 뒤로 미룬다.
export const entered = settled.promise;

// 안에 있는 것들이 움직임을 마칠 때까지 기다린다. 도중에 사라진 것의 움직임은 취소로 끝나지만, 그래도 기다림은 풀려야 한다.
export const stillness = (box: Element) =>
  Promise.allSettled(box.getAnimations({ subtree: true }).map((motion) => motion.finished));

export async function liftVeil(root: HTMLElement) {
  root.removeAttribute(VEIL);
  await stillness(root);
  settled.resolve();
}
