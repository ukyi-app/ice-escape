// 저장된 값이 없거나 깨졌으면 null 을 돌려준다. 모양은 부르는 쪽이 확인한다.
export function readJson(storage: Storage, key: string): unknown {
  const text = storage.getItem(key);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return null;
  }
}
