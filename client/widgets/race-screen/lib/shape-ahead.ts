import { shapeJobs } from '@/entities/animal';
import { whenIdle } from '@/shared/lib/when-idle';

// 첫 화면의 단추들이 떠오르는 사이에 동물과 썰매를 빚어 둔다. 그 움직임은 브라우저가 따로 그려서 끊기지 않는다.
// 돌려준 함수를 부르면 그만둔다. 남은 것은 쓸 때 빚는다.
export const shapeAhead = () => whenIdle([...shapeJobs('fine'), ...shapeJobs('light')]);
