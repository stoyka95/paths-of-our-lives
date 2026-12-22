import { useEffect, useState } from 'react';
import { Room, type RoomRole } from '../../client/room.ts';

/** Spojení žije stejně dlouho jako obrazovka. */
export function useRoomClient(code: string, role: RoomRole): Room | null {
  const [room, setRoom] = useState<Room | null>(null);
  useEffect(() => {
    const current = new Room();
    current.enter(code, role);
    setRoom(current);
    return () => current.close();
  }, [code, role]);
  return room;
}
