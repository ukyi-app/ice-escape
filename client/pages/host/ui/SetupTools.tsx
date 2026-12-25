import { ActionGuide } from '@/entities/action';
import { SoundButton } from '@/features/game-sound';
import { FullscreenButton } from '@/features/toggle-fullscreen';
import { WhenTight } from '@/shared/ui/ice-screen';
import { Sheet } from '@/shared/ui/sheet';

export function SetupTools() {
  return (
    <>
      <WhenTight>
        <Sheet icon="guide" title="액션 도감">
          <ActionGuide />
        </Sheet>
      </WhenTight>
      <SoundButton compact />
      <FullscreenButton compact />
    </>
  );
}
