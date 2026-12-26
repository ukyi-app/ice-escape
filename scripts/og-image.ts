const PAGE = new URL('../client/index.html', import.meta.url).pathname;
const PUBLIC = new URL('../client/public', import.meta.url).pathname;

// index.html 이 링크 미리보기에 쓰라고 알려 주는 그림. 주소의 경로는 client/public 의 파일과 같다.
export async function ogImage() {
  const tags = new Map<string, string>();
  const rewriter = new HTMLRewriter().on('meta[property]', {
    element(meta) {
      tags.set(meta.getAttribute('property')!, meta.getAttribute('content') ?? '');
    },
  });
  await rewriter.transform(new Response(Bun.file(PAGE))).text();
  const read = (name: string) => {
    const value = tags.get(name);
    if (!value) throw new Error(`index.html 에 ${name} 이 없다`);
    return value;
  };
  return {
    file: PUBLIC + new URL(read('og:image')).pathname,
    width: Number(read('og:image:width')),
    height: Number(read('og:image:height')),
  };
}
