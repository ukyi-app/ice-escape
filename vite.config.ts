import react from '@vitejs/plugin-react';
import { defineConfig, type UserConfig } from 'vite';

// `bun run dev` 에만 쓰는 설정. 화면은 Vite 가 내려주고, 방 요청만 package.json 의 dev:api 가 띄운 서버로 넘긴다.
const dev: UserConfig['server'] = {
  // 같은 네트워크의 폰에서도 열 수 있게 한다.
  host: true,
  port: 5280,
  strictPort: true,
  // Vite 는 모르는 호스트 이름을 막는다. IP 주소는 늘 열리지만 Tailscale 이름은 여기에 적어야 열린다.
  allowedHosts: ['.ts.net'],
  // 파일 시스템 알림이 오지 않는 폴더에서도 저장한 내용이 바로 반영되게 한다.
  watch: { usePolling: true, interval: 300 },
  proxy: { '/api': { target: `http://127.0.0.1:${process.env.API_PORT ?? 5281}`, ws: true } },
};

export default defineConfig(({ command }) => ({
  root: 'client',
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  // three.js 하나가 기본 경고 기준(500kB)을 넘는다. 경기를 시작할 때만 받는 묶음이라 기준을 올린다.
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 800 },
  ...(command === 'serve' && { server: dev }),
}));
