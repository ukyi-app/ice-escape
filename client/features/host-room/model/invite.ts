export interface Invite {
  code: string;
  url: string;
  // 화면에 적어 보여 줄 짧은 주소
  text: string;
}

const LOOPBACK = ['localhost', '127.0.0.1', '[::1]'];

// localhost 주소는 폰에서 열 수 없으므로 같은 네트워크에서 보이는 주소로 바꾼다. 그런 주소가 없으면 reachable 이 거짓이다.
export function inviteTo(code: string, lan: readonly string[]): { invite: Invite; reachable: boolean } {
  const url = new URL(location.pathname, location.origin);
  const onlyHere = LOOPBACK.includes(location.hostname);
  if (onlyHere && lan[0]) url.hostname = lan[0];
  url.searchParams.set('room', code);
  return {
    invite: { code, url: url.href, text: url.host + url.pathname + url.search },
    reachable: !onlyHere || lan.length > 0,
  };
}
