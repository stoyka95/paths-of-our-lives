import type { GameEvent, SeatInput } from '@paths/engine';
import {
  type ClientPayload,
  type Decided,
  type ErrorCode,
  type LobbyBot,
  type LobbyState,
  MAX_PLAYERS,
  type Presence,
  type Reply,
  type RoomConfig,
  type ServerEvents,
} from '@paths/protocol';
import type { Clock } from './clock.ts';
import { Game, type GameHost } from './game.ts';
import { LIMITS } from './limits.ts';
import type { RoomSnapshot, SnapshotStore } from './snapshots.ts';
import { hashToken, matchesToken, newToken } from './tokens.ts';

/** Co se o hráči ukládá do zálohy. */
export interface SeatData {
  playerId: string;
  name: string;
  color: LobbyBot['color'];
  vehicle: LobbyBot['vehicle'];
  avatar: LobbyBot['avatar'];
  isReady: boolean;
  tokenHash: string;
  /** Hraje-li se bez televize, je hostitelem zakládající hráč. */
  isHost: boolean;
}

interface Seat extends SeatData {
  presence: Presence;
  cancelTakeover: () => void;
}

/** Jedno připojené zařízení. Může být hostitel, hráč, obojí, nebo jen divák. */
export interface Connection {
  readonly emit: <K extends keyof ServerEvents>(
    event: K,
    ...payload: Parameters<ServerEvents[K]>
  ) => void;
  readonly disconnect: () => void;
  room: Room | null;
  seat: Seat | null;
  isHost: boolean;
  /** Jen po dobu spojení; do místnosti a na disk jde pouze otisk. */
  hostToken: string | null;
}

export interface RoomDeps {
  clock: Clock;
  snapshots: SnapshotStore;
  /** Odešlo poslední zařízení, nebo se první vrátilo. */
  onOccupied: (room: Room, isOccupied: boolean) => void;
}

type Failure = ErrorCode | null;

export class Room {
  readonly code: string;
  lastUsedAt: number;
  private readonly deps: RoomDeps;
  private readonly hostTokenHash: string;
  private readonly connections = new Set<Connection>();
  private config: RoomConfig;
  /** V pořadí, v jakém hráči přišli. */
  private seats: Seat[] = [];
  private bots: LobbyBot[] = [];
  private game: Game | null = null;
  private isPaused = false;
  /** Partie začala s televizí a bez ní hráči nevidí mapu. */
  private needsScreen = false;
  private isScreenLost = false;
  private cancelScreenLost = () => {};
  private isClosed = false;

  constructor(code: string, hostTokenHash: string, config: RoomConfig, deps: RoomDeps) {
    this.code = code;
    this.hostTokenHash = hostTokenHash;
    this.config = config;
    this.deps = deps;
    this.lastUsedAt = deps.clock.now();
  }

  static restore(snapshot: RoomSnapshot, deps: RoomDeps): Room {
    const room = new Room(snapshot.code, snapshot.hostTokenHash, snapshot.config, deps);
    const { bots, seats, game, needsScreen, isPaused } = snapshot;
    room.bots = bots;
    room.isPaused = isPaused;
    room.needsScreen = needsScreen;
    room.isScreenLost = needsScreen;
    if (game) room.game = Game.restore(game, room.gameHost());
    room.seats = seats.map((seat) => ({ ...seat, presence: 'AWAY', cancelTakeover: () => {} }));
    for (const seat of room.seats) {
      const player = game?.state.players.find((candidate) => candidate.id === seat.playerId);
      if (player?.control === 'BOT') seat.presence = 'BOT';
      else room.expectReturn(seat);
    }
    return room;
  }

  get isRunning(): boolean {
    return this.game !== null && !this.game.isFinished;
  }

  get hasGame(): boolean {
    return this.game !== null;
  }

  // ---- Vstup a odchod ----

  watch(connection: Connection, hostToken: string | undefined): Failure {
    const isHost = hostToken !== undefined && matchesToken(hostToken, this.hostTokenHash);
    if (hostToken !== undefined && !isHost) return 'BAD_TOKEN';
    if (!this.hasSpaceFor(connection)) return 'ROOM_FULL';
    this.attach(connection);
    if (hostToken !== undefined) this.makeHost(connection, hostToken);
    this.greet(connection);
    return null;
  }

  join(
    connection: Connection,
    { name, color, vehicle, avatar }: ClientPayload<'room:join'>,
  ): Reply<'room:join'> {
    if (this.game) return { ok: false, code: 'GAME_RUNNING' };
    // Jedno zařízení nesmí obsadit víc míst.
    if (connection.room === this && connection.seat) return { ok: false, code: 'BAD_MESSAGE' };
    if (this.seats.length + this.bots.length >= MAX_PLAYERS || !this.hasSpaceFor(connection)) {
      return { ok: false, code: 'ROOM_FULL' };
    }
    if (this.isColorTaken(color)) return { ok: false, code: 'COLOR_TAKEN' };

    const playerToken = newToken();
    const seat: Seat = {
      playerId: this.freeId(),
      name,
      color,
      vehicle,
      avatar,
      isReady: false,
      tokenHash: hashToken(playerToken),
      isHost: false,
      presence: 'ONLINE',
      cancelTakeover: () => {},
    };
    this.seats.push(seat);
    this.attach(connection);
    this.sit(connection, seat);
    this.sendLobby();
    const { hostToken } = connection;
    return { ok: true, playerId: seat.playerId, playerToken, ...(hostToken ? { hostToken } : {}) };
  }

  resume(connection: Connection, playerToken: string): Reply<'room:resume'> {
    const seat = this.seats.find((candidate) => matchesToken(playerToken, candidate.tokenHash));
    if (!seat) return { ok: false, code: 'BAD_TOKEN' };
    for (const other of [...this.connections]) {
      if (other === connection || other.seat !== seat) continue;
      this.close(other, 'REPLACED');
      other.disconnect();
    }
    this.attach(connection);
    this.sit(connection, seat);
    this.takeBack(seat);
    this.greet(connection);
    return { ok: true, playerId: seat.playerId };
  }

  /** Zařízení odešlo samo, nebo mu vypadla síť; zvenku to nejde rozlišit. */
  leave(connection: Connection): void {
    const { seat } = connection;
    const wasScreen = isScreen(connection);
    this.detach(connection);
    if (this.isClosed) return;
    if (seat) {
      this.setPresence(seat, 'AWAY');
      this.expectReturn(seat);
    }
    if (wasScreen && this.isRunning && this.needsScreen && !this.hasScreen()) {
      this.cancelScreenLost();
      this.cancelScreenLost = this.deps.clock.after(LIMITS.screenLostMs, () => {
        this.isScreenLost = true;
        this.updateFrozen();
      });
    }
    this.updateFrozen();
  }

  // ---- Lobby ----

  updateSeat(
    { seat }: Connection,
    { name, color, vehicle, avatar, ready }: ClientPayload<'lobby:update'>,
  ): Failure {
    if (!seat) return 'NOT_PLAYER';
    if (this.game) return 'GAME_RUNNING';
    if (color !== undefined && color !== seat.color && this.isColorTaken(color)) {
      return 'COLOR_TAKEN';
    }
    seat.name = name ?? seat.name;
    seat.color = color ?? seat.color;
    seat.vehicle = vehicle ?? seat.vehicle;
    seat.avatar = avatar ?? seat.avatar;
    seat.isReady = ready ?? seat.isReady;
    this.sendLobby();
    return null;
  }

  configure(
    { isHost }: Connection,
    { config = this.config, bots = this.bots }: ClientPayload<'lobby:configure'>,
  ): Failure {
    if (!isHost) return 'NOT_HOST';
    if (this.game) return 'GAME_RUNNING';
    if (this.seats.length + bots.length > MAX_PLAYERS) return 'ROOM_FULL';
    const colors = [...this.seats, ...bots].map((player) => player.color);
    if (new Set(colors).size < colors.length) return 'COLOR_TAKEN';
    this.config = config;
    this.bots = bots;
    this.sendLobby();
    return null;
  }

  kick({ isHost }: Connection, playerId: string): Failure {
    if (!isHost) return 'NOT_HOST';
    if (this.game) return 'GAME_RUNNING';
    const seat = this.seats.find((candidate) => candidate.playerId === playerId);
    if (!seat) return 'NOT_PLAYER';
    seat.cancelTakeover();
    this.seats = this.seats.filter((candidate) => candidate !== seat);
    for (const connection of [...this.connections]) {
      if (connection.seat === seat) this.close(connection, 'KICKED');
    }
    this.sendLobby();
    return null;
  }

  // ---- Hra ----

  start({ isHost }: Connection): Failure {
    if (!isHost) return 'NOT_HOST';
    if (this.game) return 'GAME_RUNNING';
    const count = this.seats.length + this.bots.length;
    // Dvojice potřebují sudý počet a aspoň dva týmy (RULES.md kap. 15).
    const isTeamable = count >= 4 && count % 2 === 0;
    if (this.seats.length === 0 || count < 2 || (this.config.teams && !isTeamable)) {
      return 'NOT_ENOUGH_PLAYERS';
    }
    this.cancelScreenLost();
    this.needsScreen = this.hasScreen();
    this.isScreenLost = false;
    this.isPaused = false;
    // Engine čísluje místa bez mezer; po vyhozeném hráči by jinak id neseděla.
    this.seats.forEach((seat, i) => {
      seat.playerId = `p${i}`;
    });
    const seats: SeatInput[] = [
      ...this.seats.map(({ name, color, vehicle, avatar }) => ({
        name,
        color,
        vehicle,
        avatar,
        control: 'HUMAN' as const,
      })),
      ...this.bots.map(({ level, ...bot }) => ({
        ...bot,
        control: 'BOT' as const,
        botLevel: level,
      })),
    ];
    this.game = Game.create(this.config, seats, this.gameHost());
    this.sendLobby();
    this.game.begin();
    this.save();
    for (const seat of this.seats) if (seat.presence === 'AWAY') this.expectReturn(seat);
    return null;
  }

  decide({ seat }: Connection, decisionId: string, optionId: string): Failure {
    if (!seat) return 'NOT_PLAYER';
    if (!this.game) return 'STALE_DECISION';
    this.takeBack(seat);
    const error = this.game.decide(seat.playerId, decisionId, optionId);
    if (error === null) return null;
    return error === 'ILLEGAL_OPTION' ? error : 'STALE_DECISION';
  }

  pause({ isHost }: Connection, isPaused: boolean): Failure {
    if (!isHost) return 'NOT_HOST';
    if (!this.isRunning) return null;
    this.isPaused = isPaused;
    this.updateFrozen();
    return null;
  }

  /** Od diváků se jen přejde: není to chyba, ale tempo určuje hlavní obrazovka. */
  settled({ isHost }: Connection, seq: number): void {
    if (isHost) this.game?.settled(seq);
  }

  sync(connection: Connection): void {
    if (connection.seat) this.takeBack(connection.seat);
    if (this.game) this.sendGame(connection);
    else connection.emit('lobby:state', this.lobbyFor(connection));
  }

  again({ isHost }: Connection): Failure {
    if (!isHost) return 'NOT_HOST';
    if (this.isRunning) return 'GAME_RUNNING';
    if (!this.game) return null;
    this.game.stop();
    this.game = null;
    for (const seat of this.seats) {
      seat.cancelTakeover();
      seat.isReady = false;
      if (seat.presence === 'BOT') seat.presence = 'AWAY';
    }
    this.deps.snapshots.remove(this.code);
    this.sendLobby();
    return null;
  }

  // ---- Životnost ----

  save(): void {
    const { code, hostTokenHash, config, bots, needsScreen, isPaused } = this;
    this.deps.snapshots.save({
      version: 2,
      code,
      hostTokenHash,
      config,
      bots,
      needsScreen,
      isPaused,
      seats: this.seats.map(({ presence, cancelTakeover, ...seat }) => seat),
      game: this.game?.data ?? null,
    });
  }

  dispose(): void {
    this.isClosed = true;
    this.game?.stop();
    this.cancelScreenLost();
    for (const seat of this.seats) seat.cancelTakeover();
  }

  /** Rozloučí se se všemi, kdo tu ještě jsou. */
  expire(): void {
    this.dispose();
    for (const connection of [...this.connections]) this.close(connection, 'EXPIRED');
  }

  // ---- Uvnitř ----

  private hasSpaceFor(connection: Connection): boolean {
    return this.connections.has(connection) || this.connections.size < LIMITS.socketsPerRoom;
  }

  private hasScreen(): boolean {
    return [...this.connections].some(isScreen);
  }

  private isColorTaken(color: LobbyBot['color']): boolean {
    return [...this.seats, ...this.bots].some((player) => player.color === color);
  }

  private freeId(): string {
    const taken = new Set(this.seats.map((seat) => seat.playerId));
    const slot = Array.from({ length: MAX_PLAYERS }, (_, i) => `p${i}`).find(
      (id) => !taken.has(id),
    );
    if (slot === undefined) throw new Error('V místnosti není volné místo.');
    return slot;
  }

  private attach(connection: Connection): void {
    this.lastUsedAt = this.deps.clock.now();
    if (connection.room === this) return;
    connection.room?.leave(connection);
    connection.room = this;
    this.connections.add(connection);
    if (this.connections.size === 1) this.deps.onOccupied(this, true);
    this.updateFrozen();
  }

  private detach(connection: Connection): void {
    this.connections.delete(connection);
    connection.room = null;
    connection.seat = null;
    connection.isHost = false;
    connection.hostToken = null;
    if (this.connections.size === 0 && !this.isClosed) this.deps.onOccupied(this, false);
  }

  private makeHost(connection: Connection, hostToken: string): void {
    connection.isHost = true;
    connection.hostToken = hostToken;
    if (connection.seat) connection.seat.isHost = true;
    if (!isScreen(connection)) return;
    this.cancelScreenLost();
    this.isScreenLost = false;
    this.updateFrozen();
  }

  private sit(connection: Connection, seat: Seat): void {
    const previous = connection.seat;
    connection.seat = seat;
    if (previous && previous !== seat) {
      this.setPresence(previous, 'AWAY');
      this.expectReturn(previous);
    }
    if (connection.isHost) seat.isHost = true;
    connection.isHost = seat.isHost;
  }

  private close(connection: Connection, reason: 'EXPIRED' | 'KICKED' | 'REPLACED'): void {
    this.detach(connection);
    connection.emit('room:closed', { reason });
  }

  private greet(connection: Connection): void {
    connection.emit('lobby:state', this.lobbyFor(connection));
    if (this.game) this.sendGame(connection);
  }

  private expectReturn(seat: Seat): void {
    seat.cancelTakeover();
    if (!this.isRunning) return;
    seat.cancelTakeover = this.deps.clock.after(LIMITS.takeoverMs, () => {
      if (!this.isRunning) return;
      this.setPresence(seat, 'BOT');
      this.game?.setControl(seat.playerId, 'BOT');
    });
  }

  private takeBack(seat: Seat): void {
    const wasBot = seat.presence === 'BOT';
    seat.cancelTakeover();
    this.setPresence(seat, 'ONLINE');
    if (wasBot) this.game?.setControl(seat.playerId, 'HUMAN');
  }

  private setPresence(seat: Seat, status: Presence): void {
    if (seat.presence === status) return;
    seat.presence = status;
    this.broadcast('presence', { playerId: seat.playerId, status });
  }

  /** Bez diváků hra stojí, jinak by ji po výpadku sítě dohráli boti sami. */
  private updateFrozen(): void {
    const isFrozen = this.isPaused || this.isScreenLost || this.connections.size === 0;
    if (this.game?.setFrozen(isFrozen)) this.sendTimer();
  }

  private gameHost(): GameHost {
    return {
      clock: this.deps.clock,
      hasScreen: () => this.hasScreen(),
      onUpdate: (events, decided) => this.publish(events, decided),
      onTimer: () => this.sendTimer(),
    };
  }

  private publish(events: GameEvent[], decided: Decided | undefined): void {
    this.lastUsedAt = this.deps.clock.now();
    for (const connection of this.connections) this.sendGame(connection, { events, decided });
    const isMilestone = events.some(
      (event) => event.type === 'ROUND_STARTED' || event.type === 'GAME_FINISHED',
    );
    if (isMilestone) this.save();
    if (this.game?.isFinished) this.sendLobby();
  }

  private sendGame(
    connection: Connection,
    change?: { events: GameEvent[]; decided: Decided | undefined },
  ): void {
    if (!this.game) return;
    const viewer = connection.seat?.playerId ?? 'TABLE';
    connection.emit('game:update', {
      ...this.game.updateFor(viewer, change),
      isPaused: this.isHalted(),
    });
  }

  private sendTimer(): void {
    for (const connection of this.connections) {
      const timer = this.game?.timerFor(connection.seat?.playerId ?? 'TABLE') ?? null;
      connection.emit('game:timer', { timer, isPaused: this.isHalted() });
    }
  }

  private isHalted(): boolean {
    return this.isPaused || this.isScreenLost;
  }

  private sendLobby(): void {
    this.lastUsedAt = this.deps.clock.now();
    for (const connection of this.connections) {
      connection.emit('lobby:state', this.lobbyFor(connection));
    }
  }

  private lobbyFor({ seat }: Connection): LobbyState {
    return {
      code: this.code,
      phase: this.game === null ? 'LOBBY' : this.game.isFinished ? 'FINISHED' : 'PLAYING',
      config: this.config,
      players: this.seats.map(({ playerId, name, color, vehicle, avatar, isReady, presence }) => ({
        playerId,
        name,
        color,
        vehicle,
        avatar,
        isReady,
        presence,
      })),
      bots: this.bots,
      ...(seat ? { you: seat.playerId } : {}),
    };
  }

  private broadcast<K extends keyof ServerEvents>(
    event: K,
    ...payload: Parameters<ServerEvents[K]>
  ): void {
    for (const connection of this.connections) connection.emit(event, ...payload);
  }
}

/** Hlavní obrazovka je hostitel, který sám nehraje (televize). */
function isScreen(connection: Connection): boolean {
  return connection.isHost && connection.seat === null;
}
