import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type * as THREE from 'three';
import { Herd, openStudio, portrait, releaseShapes } from '@/entities/animal';
import { whenIdle } from '@/shared/lib/when-idle';
import { createCheerPlacer } from '../lib/cheer-placer';
import { createStage } from '../lib/stage';
import { createTagPlacer } from '../lib/tag-placer';
import type { RaceRun } from '../model/race-run';
import { FIRST, MAX_DT } from './frame';
import { Stopwatch } from './Stopwatch';

const SHADOW = { host: 2048, phone: 1024 };
const TRIAL = 6; // 그림 뒤에서 알맞은 해상도를 찾을 때 한 번에 재는 프레임 수
const WATCH = 60; // 달리는 동안 한 번에 재는 프레임 수. 잠깐 버벅인 것으로는 낮추지 않는다.
const WAKE = 1.2; // 표지 그림이 걷힌 뒤 멈춰 있던 장면이 제 빠르기로 움직이기까지(초)

interface Props {
  run: RaceRun;
  tags: RefObject<HTMLDivElement | null>;
  cheers: RefObject<HTMLDivElement | null>;
  // 표지 그림이 아직 보이는가. 그동안 기다리는 장면은 그림과 똑같은 모습으로 멈춰서 준비한다.
  covered: boolean;
  // 한 프레임이 걸리는 시간(초)을 알린다. 해상도를 바꿨으니 다시 재라면 true 를 돌려준다.
  onTimed: (time: number) => boolean;
  // 이제 보여 줘도 된다.
  onReady: () => void;
}

// 경기마다 바뀌는 장면과 달리, 3D 화면이 닫힐 때 한 번만 치운다.
export function SharedShapes() {
  useEffect(() => releaseShapes, []);
  return null;
}

export function RaceScene({ run, tags, cheers, covered, onTimed, onReady }: Props) {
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
    openStudio();
  }, [idle, stage, gl, scene, camera]);
  useEffect(() => stage.dispose, [stage]);
  const [prepared, setPrepared] = useState(false);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!idle) {
      onReady();
      return;
    }
    // 기다리는 동안 경기에 쓸 셰이더를 만들어 두면 경기가 바로 열린다.
    let live = true;
    const compiled = gl.compileAsync(scene, camera);
    const stop = whenIdle([
      // 셰이더를 만드는 동안은 프레임이 느리다. 다 만들기 전에 재면 해상도를 괜히 낮춘다.
      () => void compiled.then(() => live && setPrepared(true)),
    ]);
    return () => {
      live = false;
      stop();
    };
  }, [idle, gl, scene, camera, onReady]);
  const still = idle && covered;
  const pace = useRef(still ? 0 : 1);
  const posed = useRef(false);
  useFrame(({ gl: { domElement } }, delta) => {
    const passed = Math.min(delta, MAX_DT);
    pace.current = still ? 0 : Math.min(1, pace.current + passed / WAKE);
    const dt = passed * pace.current;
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
  }, FIRST);
  useFrame(({ size }) => {
    if (tags.current) placeTags(tags.current, camera, size);
    if (cheers.current) placeCheers(cheers.current, camera, size);
  });
  // 해상도를 바꾸는 순간의 멈칫거림이 보이지 않게, 표지 그림 뒤에서 미리 맞춘다.
  const tryOut = (time: number) => {
    if (onTimed(time)) return;
    setTried(true);
    onReady();
  };
  return (
    <>
      <primitive object={stage.group} />
      <primitive object={stage.fog} attach="fog" />
      <Herd racers={run.plan.racers} matrices={stage.matrices} sun={stage.sun} />
      {!still && <Stopwatch key="watch" frames={WATCH} onTimed={onTimed} />}
      {still && prepared && !tried && <Stopwatch key="trial" frames={TRIAL} onTimed={tryOut} />}
    </>
  );
}
