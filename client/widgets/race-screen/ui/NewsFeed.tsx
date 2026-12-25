import { ActionIcon } from '@/entities/action';
import { cx } from '@/shared/lib/cx';
import { useStore } from '@/shared/lib/store';
import { NEWS_MS } from '../model/commentary';
import type { RaceRun } from '../model/race-run';
import css from './NewsFeed.module.css';

const STAY = { animationDuration: NEWS_MS + 'ms' };

export function NewsFeed({ run }: { run: RaceRun }) {
  const news = useStore(run.commentary.news);
  return (
    <ul className={css.feed}>
      {news.map(({ id, who, text, icon, tone }) => (
        <li key={id} className={cx(css[tone])} style={STAY}>
          {icon && <ActionIcon action={icon} />}
          <b>{who}</b>
          {text}
        </li>
      ))}
    </ul>
  );
}
