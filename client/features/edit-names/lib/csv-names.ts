function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  const endCell = () => {
    rows.at(-1)!.push(cell);
    cell = '';
  };
  const src = text.replace(/^\ufeff/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (src[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === ',' || ch === '\t' || ch === ';') endCell();
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      endCell();
      rows.push([]);
    } else cell += ch;
  }
  endCell();
  return rows.map((row) => row.map((c) => c.trim())).filter((row) => row.some(Boolean));
}

const HEADER = /^(이름|성명|성함|닉네임|참가자|name|nickname)$/i;

// 머리글에 이름 열이 있으면 그 열을, 없으면 첫 열을 쓴다.
export function namesFromCsv(text: string): string[] {
  const rows = parseCsv(text);
  const at = rows[0]?.findIndex((c) => HEADER.test(c)) ?? -1;
  return (at < 0 ? rows : rows.slice(1))
    .map((row) => (row[Math.max(at, 0)] ?? '').replace(/\s+/g, ' '))
    .filter(Boolean);
}

// 한국어 엑셀이 저장한 CSV 는 UTF-8 이 아니라 CP949 인 경우가 많다.
export function decodeText(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return new TextDecoder('euc-kr').decode(buffer);
  }
}
