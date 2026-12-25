import type { ComponentProps } from 'react';
import { cx } from '../../lib/cx';
import css from './Button.module.css';
import raised from './raised.module.css';

const SKINS = { plain: '', calm: '', go: raised.gold, chip: raised.chip };

export interface ButtonProps extends Omit<ComponentProps<'button'>, 'type'> {
  // go: 가장 중요한 한 개, calm: 판 위의 나머지 단추, plain: 3D 화면 위에 바로 놓는 단추, chip: 여럿이 모인 작은 단추
  look?: keyof typeof SKINS;
}

export function Button({ look = 'plain', className, ...rest }: ButtonProps) {
  return <button type="button" className={cx(raised.raised, SKINS[look], css[look], className)} {...rest} />;
}
