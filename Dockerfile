# 앱 이미지 계약(homelab 공유 차트와 app-build 가 기대하는 것):
# - amd64 단일 빌드. app-build 가 --platform linux/amd64 로 부른다.
# - test 단계가 있어야 한다. app-build 가 --target test 로 돌린다.
# - 비root uid 65532(공유 차트의 runAsUser 와 같다). 루트 파일시스템은 읽기 전용이고 쓰기는 /tmp 만 된다.
# 기반 이미지는 digest 로 고정하고 Renovate 가 올린다.
FROM oven/bun:1.5.0-slim@sha256:87bb0c95059d336a4f0eeb75385e4035a6027e7323ac0d91587c2fa83e44123d AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

FROM deps AS source
RUN bun install --frozen-lockfile
COPY . .

FROM source AS test
RUN bun run check

FROM source AS build
RUN bun run build

FROM oven/bun:1.5.0-distroless@sha256:68cb4fac8a13b70a8f4921ef471fef7978959debf5b7381210665a873b354df2
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
# 서버가 쓰는 @core 별칭은 Bun 이 실행할 때 tsconfig.json 에서 읽는다.
COPY package.json tsconfig.json ./
COPY core ./core
COPY server ./server
COPY --from=build /app/dist ./dist
USER 65532:65532
ENV HOST=0.0.0.0 PORT=8080
EXPOSE 8080
CMD ["server/main.ts"]
