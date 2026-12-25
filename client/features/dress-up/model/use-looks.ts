import { isLook, type Look } from '@core/animals';
import { useState } from 'react';
import type { Looks } from '@/entities/race';
import { readJson } from '@/shared/lib/read-json';

const STORAGE_KEY = 'ice-escape:looks';

function readLooks(): Looks {
  const saved = readJson(localStorage, STORAGE_KEY);
  if (typeof saved !== 'object' || saved === null) return {};
  return Object.fromEntries(Object.entries(saved).filter(([, look]) => look && isLook(look as Look))) as Looks;
}

// 이름마다 골라 둔 모습. 브라우저에 남아, 명단에서 지웠다가 다시 적어도 그대로 나온다.
export function useLooks() {
  const [looks, setLooks] = useState(readLooks);
  // look 이 null 이면 고르지 않은 것으로 되돌린다.
  const dress = (name: string, look: Look | null) => {
    const { [name]: _, ...rest } = looks;
    const next = look ? { ...rest, [name]: look } : rest;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setLooks(next);
  };
  return { looks, dress };
}
