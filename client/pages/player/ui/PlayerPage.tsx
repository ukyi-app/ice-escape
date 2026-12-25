import { useEffect, useState } from 'react';
import { createPlayerSession, JoinForm, RoomLost, WaitingRoom } from '@/features/join-room';
import { useStore } from '@/shared/lib/store';
import { RaceScreen } from '@/widgets/race-screen';

export function PlayerPage({ code }: { code: string }) {
  const [session] = useState(() => createPlayerSession(code));
  const { view, plan } = useStore(session.state);
  useEffect(() => {
    session.resume();
    return session.detach;
  }, [session]);

  if (plan) return <RaceScreen plan={plan} onBack={() => session.dropRace('')} onFail={session.dropRace} />;
  switch (view) {
    case 'join':
      return <JoinForm session={session} />;
    case 'wait':
      return <WaitingRoom session={session} />;
    default:
      return <RoomLost code={code} view={view} />;
  }
}
