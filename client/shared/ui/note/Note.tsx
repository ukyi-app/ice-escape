import { cx } from '../../lib/cx';
import css from './Note.module.css';

// 문구가 바뀌면 화면 낭독기가 읽도록, 내용이 없을 때도 자리는 남겨 둔다.
export function Note({ text, className }: { text: string; className?: string }) {
  return (
    <p className={cx(css.note, className)} role="alert">
      {text}
    </p>
  );
}
