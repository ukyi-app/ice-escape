// 포커스 테두리는 Tab 으로 옮겨 다닐 때만 필요하다. :focus-visible 만으로는 이를 가리지 못한다. Safari 에서는 손가락이나 마우스로
// 연 창의 첫 단추와 창을 닫고 돌아온 단추에도 맞고, 글을 적는 칸은 어느 브라우저에서나 누르기만 해도 맞는다.
// 누른 뒤의 표시(data-pointing)는 global.css 가 읽어 테두리를 감춘다.
export function hideRingWhilePointing(root: HTMLElement) {
  window.addEventListener('pointerdown', () => root.toggleAttribute('data-pointing', true), true);
  window.addEventListener('keydown', ({ key }) => key === 'Tab' && root.removeAttribute('data-pointing'), true);
}
