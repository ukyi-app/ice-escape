import { isLook, type Look } from '@core/animals';
import { CODE_LENGTH } from '@core/room-protocol';
import { readJson } from '@/shared/lib/read-json';

export interface JoinEntry extends Look {
  nick: string;
}

const CODE = new RegExp(`^[A-Z]{${CODE_LENGTH}}$`);

// 사람이 적은 방 코드를 다듬는다. 방 코드의 모양이 아니면 null
export function roomCodeFrom(text: string): string | null {
  const code = text.trim().toUpperCase();
  return CODE.test(code) ? code : null;
}

export const goHome = () => location.assign(location.pathname);

export function goToRoom(code: string) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('room', code);
  location.assign(url);
}

// 다른 방으로 가면 페이지를 새로 연다. 적어 둔 닉네임과 모습을 다시 고르지 않게 이 탭에 남긴다.
const ENTRY_KEY = 'ice-escape:entry';

export const keepEntry = (entry: JoinEntry) => sessionStorage.setItem(ENTRY_KEY, JSON.stringify(entry));

export function keptEntry(): JoinEntry | null {
  const kept = readJson(sessionStorage, ENTRY_KEY) as JoinEntry | null;
  return typeof kept?.nick === 'string' && isLook(kept) ? kept : null;
}
