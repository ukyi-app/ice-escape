import { type Action, ACTIONS } from '@core/rules';

export const ACTION_INFO: Record<Action, { name: string; about: string }> = {
  whale: { name: '고래', about: `고래를 타고 ${ACTIONS.whale.reach}m를 훌쩍 뛰어넘어요` },
  hook: { name: '갈고리', about: '앞사람을 걸어 끌어내리고 나는 튀어 나가요' },
  snowball: { name: '눈덩이', about: '굴러갈수록 커지며 앞사람들을 쓰러뜨려요' },
  blizzard: { name: '눈보라', about: `앞쪽 ${ACTIONS.blizzard.range}m 안의 모두가 잠시 느려져요` },
  wall: { name: '얼음벽', about: '내 뒤에 벽을 세워 쫓아오는 사람을 막아요' },
  ring: { name: '구명튜브', about: '탈락선에 걸려도 한 번 살아나요. 앞으로 튕겨 나가요' },
};
