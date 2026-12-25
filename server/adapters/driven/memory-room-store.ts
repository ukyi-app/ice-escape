import type { RoomStore } from '../../application/ports/driven';
import type { Room } from '../../domain/room';

export function createMemoryRoomStore(): RoomStore {
  const rooms = new Map<string, Room>();
  return {
    find: (code) => rooms.get(code),
    save: (room) => void rooms.set(room.code, room),
    remove: (code) => void rooms.delete(code),
    all: () => [...rooms.values()],
  };
}
