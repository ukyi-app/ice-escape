import { type ReactNode, useId, useRef, useState } from 'react';
import { Button, ToolButton } from '../button';
import { cx } from '../../lib/cx';
import { Icon, type IconKind } from '../icon';
import css from './Sheet.module.css';

interface Props {
  icon: IconKind;
  title: string;
  // tool: 배경 위의 둥근 단추, calm: 판 위의 단추
  look?: 'tool' | 'calm';
  // calm 단추의 모양을 바꿀 때 쓴다.
  className?: string;
  children: ReactNode;
}

// 단추를 누르면 뜨는 창. 단추와 창이 같은 이름을 쓴다.
export function Sheet({ icon, title, look = 'tool', className, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  // 창 안의 동물 사진은 그리는 데 오래 걸린다. 닫힌 채로 그려 두면 첫 화면이 그만큼 늦게 뜬다.
  const [filled, setFilled] = useState(false);
  const open = () => {
    setFilled(true);
    dialog.current?.showModal();
  };
  return (
    <>
      {look === 'tool' ? (
        <ToolButton wide icon={icon} label={title} onClick={open} />
      ) : (
        <Button look="calm" className={cx(css.open, className)} onClick={open}>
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
        {filled && children}
      </dialog>
    </>
  );
}
