import { useEffect } from 'react';
import { ActionSprite } from '@/entities/action';
import { watchFirstTouch } from '@/features/game-sound';
import { HostPage } from '@/pages/host';
import { PlayerPage } from '@/pages/player';

// QR 코드의 주소에는 방 번호가 붙어 있다. 있으면 참가자 폰, 없으면 진행 화면이다.
const roomCode = new URLSearchParams(location.search).get('room')?.toUpperCase();

export function App() {
  // 여러 폰이 한 방에 모여 있으므로 폰은 소리를 끈 채로 시작한다.
  useEffect(() => watchFirstTouch(roomCode ? 'off' : 'all'), []);
  return (
    <>
      <ActionSprite />
      {roomCode ? <PlayerPage code={roomCode} /> : <HostPage />}
    </>
  );
}
