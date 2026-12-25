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
  const idle = run.phase() === 'idle';
  useLayoutEffect(() => {
    // 기다리는 장면에는 구조선도 효과도 나오지 않는다. 여기서 준비하면 그만큼 첫 그림만 늦어진다.
    if (idle) return;
    stage.warmUp(camera as THREE.PerspectiveCamera, () => gl.render(scene, camera));
    // 결과 화면의 사진기를 켜는 동안에도 멈칫한다. 장면이 바뀌는 순간에 함께 해 두면 보이지 않는다.
    void openStudio();
  }, [idle, stage, gl, scene, camera]);
  useEffect(() => stage.dispose, [stage]);
  const [settled, setSettled] = useState(false);
  // 한 가지만 해도 한두 프레임이 밀리므로, 첫 장면이 다 펼쳐진 뒤에 시작한다.
  useEffect(() => {
    // 기다리는 동안 경기에 쓸 셰이더와 도형을 만들어 두면 경기가 바로 열린다.
    if (idle && settled) return whenIdle([() => void gl.compile(scene, camera), ...shapeJobs('light')]);
  }, [settled, idle, gl, scene, camera]);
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
