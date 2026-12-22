import { useRoom } from '../../client/room.ts';
import { Timer } from '../../ui/Timer.tsx';

export function RoomTimer() {
  const timer = useRoom((room) => room.timer);
  return timer && <Timer key={timer.deadline} {...timer} />;
}
