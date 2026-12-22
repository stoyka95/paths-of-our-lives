import type { RoomConfig } from '@paths/protocol';
import type { Clock } from './clock.ts';
import { LIMITS } from './limits.ts';
import { Room, type RoomDeps } from './room.ts';
import type { SnapshotStore } from './snapshots.ts';
import { hashToken, newCode, newToken } from './tokens.ts';

/** Všechny místnosti serveru. Ze zálohy se místnost načte, až když se do ní někdo vrátí. */
export class Rooms {
  private readonly rooms = new Map<string, Room>();
  private readonly expiries = new Map<Room, () => void>();
  private readonly clock: Clock;
  private readonly snapshots: SnapshotStore;
  private cancelSweep = () => {};

  constructor(clock: Clock, snapshots: SnapshotStore) {
    this.clock = clock;
    this.snapshots = snapshots;
    this.sweep();
  }

  create(config: RoomConfig): { room: Room; hostToken: string } | null {
    if (this.rooms.size >= LIMITS.rooms) return null;
    let code = newCode();
    while (this.rooms.has(code) || this.snapshots.load(code)) code = newCode();
    const hostToken = newToken();
    const room = new Room(code, hashToken(hostToken), config, this.deps());
    this.add(room);
    return { room, hostToken };
  }

  find(code: string): Room | null {
    const known = this.rooms.get(code);
    if (known) return known;
    const snapshot = this.rooms.size < LIMITS.rooms ? this.snapshots.load(code) : null;
    if (!snapshot) return null;
    const room = Room.restore(snapshot, this.deps());
    this.add(room);
    return room;
  }

  close(): void {
    this.cancelSweep();
    for (const cancel of this.expiries.values()) cancel();
    for (const room of this.rooms.values()) {
      room.save();
      room.dispose();
    }
    this.rooms.clear();
  }

  private deps(): RoomDeps {
    return {
      clock: this.clock,
      snapshots: this.snapshots,
      onOccupied: (room, isOccupied) => {
        this.expiries.get(room)?.();
        this.expiries.delete(room);
        if (!isOccupied) this.expectReturn(room);
      },
    };
  }

  private add(room: Room): void {
    this.rooms.set(room.code, room);
    // Dokud se nikdo nepřipojí, je místnost prázdná.
    this.expectReturn(room);
  }

  /** Rozehraná partie zůstane na disku, lobby bez lidí nemá cenu držet. */
  private expectReturn(room: Room): void {
    this.expiries.set(
      room,
      this.clock.after(LIMITS.emptyRoomMs, () => {
        if (room.hasGame) room.save();
        else this.snapshots.remove(room.code);
        this.drop(room);
      }),
    );
  }

  private drop(room: Room): void {
    this.expiries.get(room)?.();
    this.expiries.delete(room);
    this.rooms.delete(room.code);
    room.expire();
  }

  private sweep(): void {
    this.snapshots.sweep(LIMITS.staleRoomMs);
    const limit = this.clock.now() - LIMITS.staleRoomMs;
    for (const room of [...this.rooms.values()]) if (room.lastUsedAt < limit) this.drop(room);
    this.cancelSweep = this.clock.after(LIMITS.sweepMs, () => this.sweep());
  }
}
