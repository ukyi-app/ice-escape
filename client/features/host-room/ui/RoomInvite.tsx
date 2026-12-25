import { QrCode } from '@/shared/ui/qr-code';
import type { Invite } from '../model/invite';
import css from './RoomInvite.module.css';

export function RoomInvite({ invite, status }: { invite: Invite | null; status: string }) {
  return (
    <div className={css.frame}>
      <div className={css.invite}>
        <div className={css.qr}>{invite ? <QrCode text={invite.url} label="입장용 QR 코드" /> : status}</div>
        <p className={css.how}>QR 코드를 찍거나 방 코드로 들어오세요</p>
        <strong className={css.code}>{invite?.code}</strong>
        <small className={css.url}>{invite?.text}</small>
      </div>
    </div>
  );
}
