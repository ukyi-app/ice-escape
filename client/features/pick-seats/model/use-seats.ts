import { isSeats, SEATS } from '@core/rules';
import { useState } from 'react';

const STORAGE_KEY = 'ice-escape:seats';

function readSeats(): number {
  const saved = Number(localStorage.getItem(STORAGE_KEY));
  return isSeats(saved) ? saved : SEATS;
}

// 뽑을 인원. 브라우저에 남아 다음에 열 때 그대로 나온다.
export function useSeats() {
  const [seats, setSeats] = useState(readSeats);
  const pick = (next: number) => {
    localStorage.setItem(STORAGE_KEY, String(next));
    setSeats(next);
  };
  return { seats, pick };
}
