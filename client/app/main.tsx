import '@fontsource/black-han-sans/korean-400.css';
import '@fontsource/black-han-sans/latin-400.css';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './styles/global.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { liftVeil } from '@/shared/lib/entrance';
import { App } from './App';

const LONGEST_WAIT = 1000; // 글꼴과 그림이 이보다 늦으면 기다리지 않고 보여 준다(ms).

const root = document.getElementById('root')!;
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// index.html 이 감춰 둔 화면을 연다. 화면 부품은 이때 제자리로 떠오른다. 브라우저는 글자를 배치한 뒤에야 필요한 글꼴을 받기 시작하므로,
// 한 번 그려진 다음에 기다려야 다른 글꼴로 그렸다가 바뀌는 모습이 보이지 않는다.
const shown = Promise.withResolvers<void>();
setTimeout(shown.resolve, LONGEST_WAIT);
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    const pictures = [...document.images].map((picture) => picture.decode());
    void Promise.allSettled([document.fonts.ready, ...pictures]).then(() => shown.resolve());
  }),
);
await shown.promise;
void liftVeil(root);
