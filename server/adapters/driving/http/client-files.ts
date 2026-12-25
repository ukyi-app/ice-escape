import { Elysia } from 'elysia';

// 빌드한 화면을 내려준다. 시작할 때 있던 파일만 경로로 등록하므로 그 밖의 파일은 요청할 수 없다.
export async function clientFiles(dir: string) {
  const app = new Elysia();
  for await (const name of new Bun.Glob('**/*').scan(dir)) {
    const file = Bun.file(`${dir}/${name}`);
    // 빌드가 assets 의 파일 이름에 내용 해시를 붙이므로 오래 저장해도 옛 파일이 남지 않는다.
    const cache = name.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    app.get(
      name === 'index.html' ? '/' : `/${name}`,
      () => new Response(file, { headers: { 'cache-control': cache, 'x-content-type-options': 'nosniff' } }),
    );
  }
  return app;
}
