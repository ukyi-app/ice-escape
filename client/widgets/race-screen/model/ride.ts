import type { Runner } from '@core/sim';

// 구조선을 놓치고 바다에 떨어진 사람이 대신 타는 것
export const rideOf = ({ id, place }: Runner): 'ring' | 'whale' => ((id + place) % 2 ? 'ring' : 'whale');
