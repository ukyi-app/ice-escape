import { type ReactNode, useId, useRef } from 'react';
import { Button, ToolButton } from '../button';
import { Icon, type IconKind } from '../icon';
import css from './Sheet.module.css';

interface Props {
  icon: IconKind;
  title: string;
  // tool: 배경 위의 둥근 단추, calm: 판 위의 단추
  look?: 'tool' | 'calm';
  children: ReactNode;
}

// 단추를 누르면 뜨는 창. 단추와 창이 같은 이름을 쓴다.
export function Sheet({ icon, title, look = 'tool', children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const open = () => dialog.current?.showModal();
  return (
    <>
      {look === 'tool' ? (
        <ToolButton wide icon={icon} label={title} onClick={open} />
      ) : (
        <Button look="calm" className={css.open} onClick={open}>
          <Icon kind={icon} />
          {title}
        </Button>
      )}
      <dialog ref={dialog} className={css.sheet} aria-labelledby={heading} closedby="any">
        <header className={css.head}>
          <h2 id={heading}>{title}</h2>
          <Button look="calm" aria-label="닫기" onClick={() => dialog.current?.close()}>
            <Icon kind="close" />
          </Button>
        </header>
        {children}
      </dialog>
    </>
  );
}
