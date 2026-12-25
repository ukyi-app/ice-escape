// 탈락선까지의 거리. 앞에 있으면 +, 뒤처졌으면 − 를 붙인다.
export const gapText = (gap: number) => (gap >= 0 ? '+' : '−') + Math.abs(gap).toFixed(1) + 'm';
