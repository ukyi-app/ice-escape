import { MAX_PLAYERS } from '@core/rules';
import { type ChangeEvent, useId, useRef } from 'react';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import { decodeText, namesFromCsv } from '../lib/csv-names';
import { SAMPLE_SIZES, sampleNames } from '../model/sample-names';
import css from './NamesEditor.module.css';

interface Props {
  text: string;
  count: number;
  onChange: (text: string) => void;
  onNote: (text: string) => void;
}

const EXAMPLE = Array.from({ length: 8 }, (_, i) => '사람' + (i + 1)).join('\n');

export function NamesEditor({ text, count, onChange, onNote }: Props) {
  const area = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const id = useId();
  const hint = useId();

  const change = (next: string) => {
    onChange(next);
    onNote('');
  };
  const clear = () => {
    change('');
    area.current?.focus();
  };
  const load = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    let list: string[];
    try {
      list = namesFromCsv(decodeText(await file.arrayBuffer()));
    } catch (error) {
      console.error(error);
      return onNote('파일을 읽지 못했어요. CSV 파일인지 확인해 주세요.');
    } finally {
      // 같은 파일을 고쳐서 다시 골라도 change 이벤트가 나게 한다.
      input.value = '';
    }
    if (!list.length) return onNote('파일에서 이름을 찾지 못했어요.');
    change(list.slice(0, MAX_PLAYERS).join('\n'));
    if (list.length > MAX_PLAYERS) onNote(`${list.length}명 중 앞의 ${MAX_PLAYERS}명만 넣었어요.`);
  };

  return (
    <>
      <div className={css.head}>
        <label htmlFor={id}>
          참가자 <output>{count}명</output>
        </label>
        <small id={hint}>한 줄에 한 명 · 최대 {MAX_PLAYERS}명</small>
        <div className={css.tools}>
          <button type="button" onClick={() => picker.current?.click()}>
            <Icon kind="upload" />
            CSV 불러오기
          </button>
          <button type="button" onClick={clear}>
            <Icon kind="clear" />
            비우기
          </button>
        </div>
        <input ref={picker} type="file" accept=".csv,.txt,text/csv,text/plain" hidden onChange={(e) => void load(e)} />
      </div>
      <div className={css.field}>
        <textarea
          ref={area}
          id={id}
          aria-describedby={hint}
          spellCheck={false}
          placeholder={EXAMPLE}
          value={text}
          onChange={(e) => change(e.target.value)}
        />
      </div>
      <div className={css.samples}>
        <span>예시</span>
        {SAMPLE_SIZES.map((size) => (
          <Button key={size} look="chip" onClick={() => change(sampleNames(size))}>
            {size}명
          </Button>
        ))}
      </div>
    </>
  );
}
