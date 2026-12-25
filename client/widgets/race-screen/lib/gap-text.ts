// 탈락선까지의 거리. 앞에 있으면 +, 뒤처졌으면 − 를 붙인다.
export function gapText(gap: number) {
  const far = Math.abs(gap).toFixed(1);
  const sign = far === '0.0' ? '' : gap > 0 ? '+' : '−';
  return sign + far + 'm';
}
