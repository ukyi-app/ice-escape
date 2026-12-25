import { Button } from '@/shared/ui/button';
import { goHome } from '../model/room-code';
import { CodeForm } from './CodeForm';
import { PhoneScreen } from './PhoneScreen';
import css from './RoomLost.module.css';

// 들어갈 방이 없을 때 다른 코드로 가게 한다. missing 이면 잘못 적은 글자만 고칠 수 있게 그 코드를 채워 둔다.
export function RoomLost({ code, view }: { code: string; view: 'missing' | 'closed' }) {
  const missing = view === 'missing';
  return (
    <PhoneScreen>
      <div role="alert" className={css.why}>
        <h2>{missing ? '없는 방이에요' : '방이 닫혔어요'}</h2>
        <p>{missing ? '방 코드를 확인하고 다시 들어가 주세요.' : '다른 방 코드를 적거나 첫 화면으로 돌아가 주세요.'}</p>
      </div>
      <CodeForm code={missing ? code : ''} look="go" />
      <Button look="calm" className={css.home} onClick={goHome}>
        첫 화면으로
      </Button>
    </PhoneScreen>
  );
}
