import { useEffect, useState } from 'react';
import { createPlayerSession, JoinForm, WaitingRoom } from '@/features/join-room';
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
  return view === 'join' ? <JoinForm session={session} /> : <WaitingRoom session={session} />;
}
