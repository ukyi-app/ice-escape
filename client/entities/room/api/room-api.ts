import type { Look } from '@core/animals';
import { api } from '@/shared/api';
import { troubleFrom } from '../model/room-error';

type Reply<T> = { data: T; error: null } | { data: null; error: { value: unknown } };

// 실패하면 이유를 담은 RoomError 를 던진다.
async function ask<T extends object>(request: Promise<Reply<T>>): Promise<T> {
  const { data, error } = await request;
  if (error) throw troubleFrom(error.value);
  // 다른 서버가 이 주소를 쓰고 있으면 성공 응답이어도 JSON 이 아니다.
  if (!data || typeof data !== 'object') throw troubleFrom(data);
  return data;
}

const room = (code: string) => api.rooms({ code });

export const createRoom = () => ask(api.rooms.post({}));
export const resumeRoom = (code: string, key: string) => ask(room(code).resume.post({ key }));
export const closeRoom = (code: string, key: string) => ask(room(code).close.post({ key }));
export const joinRoom = (code: string, entry: Look & { nick: string }) => ask(room(code).join.post(entry));
export const leaveRoom = (code: string, token: string) => ask(room(code).leave.post({ token }));
export const kickPlayer = (code: string, key: string, id: number) => ask(room(code).kick.post({ key, id }));
export const startRoomRace = (code: string, key: string, race: { seed: number; seats: number }) =>
  ask(room(code).race.post({ key, ...race }));
export const backToLobby = (code: string, key: string) => ask(room(code).lobby.post({ key }));
