// 화면이 한가할 때 일을 하나씩 나눠 한다. 한꺼번에 하면 그 프레임이 멈칫한다. 돌려준 함수를 부르면 남은 일을 그만둔다.
// 일이 true 를 돌려주면 아직 남은 것으로 보고 다음 틈에 이어서 부른다.
export function whenIdle(jobs: readonly (() => boolean | void)[]): () => void {
  const left = [...jobs];
  let handle = 0;
  // Safari 에는 requestIdleCallback 이 없다.
  const idle = 'requestIdleCallback' in globalThis;
  const next = () => {
    if (left.length) handle = idle ? requestIdleCallback(run, { timeout: 1500 }) : window.setTimeout(run, 60);
  };
  const run = () => {
    if (!left[0]!()) left.shift();
    next();
  };
  next();
  return () => (idle ? cancelIdleCallback(handle) : clearTimeout(handle));
}
