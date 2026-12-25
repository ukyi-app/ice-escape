import { useState } from 'react';
import { parseNames } from './parse-names';
import { sampleNames } from './sample-names';

const STORAGE_KEY = 'ice-escape:names';

// 적은 명단은 브라우저에 남아 다음에 열 때 그대로 나온다. 처음 열면 예시 명단이 들어 있다.
export function useNames() {
  const [text, setText] = useState(() => localStorage.getItem(STORAGE_KEY) ?? sampleNames(24));
  const change = (next: string) => {
    localStorage.setItem(STORAGE_KEY, next);
    setText(next);
  };
  return { text, change, names: parseNames(text) };
}
