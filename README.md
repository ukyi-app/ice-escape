# 빙하 탈출

명단을 넣으면 동물들이 썰매를 타고 무너지는 빙하 위를 달린다. 종이 울릴 때마다 뒤처진 무리가 바다에 빠지고, 끝까지 남은 사람이 구조선에 오른다. 몇 명을 뽑을지는 첫 화면에서 1명부터 5명까지 고른다. [Bun](https://bun.sh) 1.5.0 이상이 필요하다. [mise](https://mise.jdx.dev) 를 쓰면 `mise.toml` 에 적힌 버전이 저절로 잡힌다.

```sh
bun install      # 처음 한 번. 이때만 인터넷이 필요하다
bun run dev      # http://localhost:5280 에 연다. 같은 네트워크의 폰과 Tailscale 에서도 열린다
```

글꼴과 3D 라이브러리가 모두 묶음에 들어 있어, 설치한 뒤에는 인터넷 없이 공유기만으로 돌아간다. 동물, 배경음악, 효과음은 모두 코드로 만들어 내므로 그림이나 음원 파일이 없다.

## 개발

```sh
bun run dev      # 화면(5280)과 API(5281)를 함께 켠다. 저장하면 새로고침 없이 바로 반영된다(HMR)
bun run format   # 코드 모양을 맞춘다(oxfmt)
bun run check    # 타입 검사, 린트, 코드 모양, 테스트
bun run balance  # 규칙을 고친 뒤, 끝까지 긴장되는지와 출발 줄이 공평한지 수백 판을 돌려 잰다
```

- 경기 중에 `core/` 를 고치면 그 경기가 카운트다운부터 다시 시작한다.
- 서버 코드를 고치면 API 가 다시 켜지면서 열려 있던 방이 사라진다.

## 운영

```sh
bun start                    # 빌드하고 이 컴퓨터에서만 열리는 http://127.0.0.1:5280 에 연다
HOST=0.0.0.0 PORT=8080 bun start   # 컨테이너처럼 밖으로 열어야 할 때
```

HMR, 폴링, 네트워크 공개, 내부 IP 안내는 `bun run dev` 에만 있다. 리버스 프록시 뒤에 둘 때는 `/api` 의 WebSocket 을 함께 넘긴다. 방을 메모리에 두므로 인스턴스는 하나만 띄운다. `bun start` 와 `bun run dev` 는 같은 포트를 쓰므로 하나만 켠다.

## 배포

homelab(`ukyi-app/homelab`)의 공유 차트로 띄운다. 배포 설정은 이 저장소가 아니라 homelab 의 `apps/ice-escape/` 에 둔다. 첫 등록은 이미지가 올라간 뒤 `homelab app add ice-escape` 로 한다.

```sh
docker compose up --build    # 배포되는 이미지를 http://127.0.0.1:8080 에 띄워 본다
```

- PR 마다 Dockerfile 의 `test` 단계(`bun run check`)와 이미지 빌드가 돈다. main 에 병합하면 이미지가 `ghcr.io/ukyi-app/ice-escape` 에 올라가고, homelab 에 등록돼 있으면 배포 PR 이 저절로 열리고 병합된다.
- 이미지는 비root uid 65532 로 돌고, 루트 파일시스템은 읽기 전용이라 `/tmp` 에만 쓸 수 있다. `PORT` 로 받은 포트에서 듣고, 준비되면 `GET /healthz` 가 200 을 돌려준다.
- homelab 의 values 에 `strategy: Recreate` 를 적는다. 방이 메모리에 있어, 새 서버와 옛 서버가 함께 떠 있으면 같은 방의 폰이 서로 다른 서버에 붙는다. 배포하면 열려 있던 방은 사라진다.
- Bun 버전은 `mise.toml`, Dockerfile, `@types/bun` 에 함께 적는다. 어긋나면 `scripts/pins.test.ts` 가 실패한다.

## 폰으로 참가하기

- 폰은 진행 컴퓨터와 같은 Wi-Fi 에 있어야 한다. 기기 간 통신을 막는 사내·게스트 Wi-Fi 에서는 접속되지 않는다.
- Tailscale 로 받으려면 진행 화면도 `http://<Tailscale 이름이나 IP>:5280` 으로 연다. QR 코드는 진행 화면을 연 주소를 따르고, `bun run dev` 를 `localhost` 로 열었을 때만 Wi-Fi 주소로 바꿔 넣는다.
- 경기 중에 폰에서 누른 응원은 진행 화면과 누른 폰에만 뜬다. 달리는 사람은 동물 머리 위에, 빠진 사람은 화면 아래에서 이름과 함께 떠오른다. 경기 결과에는 영향을 주지 않는다.
- 진행 화면과 폰 모두 새로고침해도 방, 자리, 진행 중인 경기가 이어진다.
- 방은 서버 메모리에만 있어 서버를 끄면 사라진다. 진행 화면은 그 탭에만 열쇠를 두므로, 탭을 닫으면 방을 다시 만들어야 한다.

## 동물과 다시 보기

- 첫 화면의 "동물·썰매 고르기" 에서 사람마다 동물, 썰매, 색을 정한다. 고르지 않은 사람은 무작위다. 폰으로 들어온 사람은 각자 폰에서 고른다.
- 결과 창의 "이 경기 다시 보기" 는 진행 화면에서만 재생된다. 아래 막대를 끌거나 방향키(5초)로 옮겨 가고, 빨간 눈금은 종이 울린 때다.

## 구조

`core/` 는 화면과 서버가 함께 쓰는 경기 규칙이다. 같은 시드면 어느 기기에서나 같은 결과를 내므로, 서버는 시드와 시작 시각만 보내고 폰이 각자 계산한다. 이 성질을 지키려고 `core/` 에서는 시계와 `Math.random` 을 쓰지 않고, 규칙(`sim.ts`, `road.ts`)에서는 `Math.sin` 처럼 브라우저마다 끝자리가 다를 수 있는 함수도 쓰지 않는다.

`server/` 는 헥사고날이다. 의존은 안쪽으로만 향한다.

- `domain/`: 방의 규칙.
- `application/`: 방을 다루는 기능과, 바깥과 만나는 포트(`ports/driving.ts`, `ports/driven.ts`).
- `adapters/driving/http/`: Elysia. `adapters/driven/`: 메모리 저장소, 시계, 난수, 네트워크 주소.
- `main.ts`: 어떤 어댑터를 꽂을지 정하는 유일한 곳. 저장소를 바꾸려면 어댑터를 새로 만들어 여기서 바꿔 꽂는다.

`client/` 는 FSD 다. 아래 레이어만 가져다 쓰고, 같은 레이어의 다른 조각은 서로 모르며, 조각 밖에서는 그 조각의 `index.ts` 만 쓴다.

- `app/` → `pages/` → `widgets/` → `features/` → `entities/` → `shared/`
- 경기 화면은 `widgets/race-screen/` 이다. 경기 진행은 `model/`, 카메라와 효과는 `lib/`, 순위판과 단추는 `ui/` 에 있다.
- 동물 모양은 `entities/animal/model/shapes.ts` 에 덩어리의 위치와 크기로 적는다. `shared/lib/three/sculpt.ts` 가 이것을 이음매 없는 한 몸으로 빚는다.

이 경계들은 `.oxlintrc.json` 의 레이어별 규칙이 검사한다. 어기면 `bun run lint` 가 실패한다.

경기 장면에서 매 프레임 바뀌는 값은 React 상태에 넣지 않고 `useFrame` 안에서 직접 고친다. 상태에 넣으면 사람이 많을 때 화면이 끊긴다.
