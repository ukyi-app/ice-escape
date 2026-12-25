import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type * as THREE from 'three';
import { Herd, openStudio, portrait, releaseShapes, shapeJobs } from '@/entities/animal';
import { whenIdle } from '@/shared/lib/when-idle';
import { createCheerPlacer } from '../lib/cheer-placer';
import { createStage } from '../lib/stage';
import { createTagPlacer } from '../lib/tag-placer';
import type { RaceRun } from '../model/race-run';
import { FIRST, MAX_DT } from './frame';
import { SlowGuard } from './SlowGuard';

const SHADOW = { host: 2048, phone: 1024 };

interface Props {
  run: RaceRun;
  tags: RefObject<HTMLDivElement | null>;
  cheers: RefObject<HTMLDivElement | null>;
  onSlow: () => void;
}

// 경기마다 바뀌는 장면과 달리, 3D 화면이 닫힐 때 한 번만 치운다.
export function SharedShapes() {
  useEffect(() => releaseShapes, []);
  return null;
}

export function RaceScene({ run, tags, cheers, onSlow }: Props) {
  const { phone } = run.plan;
  const stage = useMemo(() => createStage(run, phone ? SHADOW.phone : SHADOW.host), [run, phone]);
  const placeTags = useMemo(() => createTagPlacer(run, stage), [run, stage]);
  const placeCheers = useMemo(() => createCheerPlacer(run, stage), [run, stage]);
  const { gl, scene, camera } = useThree();
  useLayoutEffect(
    () => stage.warmUp(camera as THREE.PerspectiveCamera, () => gl.render(scene, camera)),
    [stage, gl, scene, camera],
  );
  useEffect(() => stage.dispose, [stage]);
  const idle = run.phase() === 'idle';
  const [settled, setSettled] = useState(false);
  // 한 가지만 해도 한두 프레임이 밀리므로, 첫 장면이 다 펼쳐진 뒤에 시작한다.
  useEffect(() => {
    if (settled) return whenIdle([() => void openStudio(), ...(idle ? shapeJobs() : [])]);
  }, [settled, idle]);
  const posed = useRef(false);
  useFrame(({ gl: { domElement } }, delta) => {
    const dt = Math.min(delta, MAX_DT);
    run.tick(dt);
    if (!posed.current && run.sim.finish < Infinity) {
      // 남은 사람이 곧 시상대에 오를 사람이다. 결과 창이 뜰 때 한꺼번에 찍지 않도록 달리는 동안 한 장씩 찍어 둔다.
      posed.current = true;
      whenIdle(
        run.sim.order.map(
          ({ id }) =>
            () =>
              void portrait(run.plan.racers[id]!),
        ),
      );
    }
    stage.frame(camera as THREE.PerspectiveCamera, dt, domElement.height);
    if (!settled && stage.settled()) setSettled(true);
  }, FIRST);
  useFrame(({ size }) => {
    if (tags.current) placeTags(tags.current, camera, size);
    if (cheers.current) placeCheers(cheers.current, camera, size);
  });
  return (
    <>
      <primitive object={stage.group} />
      <primitive object={stage.fog} attach="fog" />
      <Herd racers={run.plan.racers} matrices={stage.matrices} light={phone} />
      <SlowGuard onSlow={onSlow} />
    </>
  );
}
