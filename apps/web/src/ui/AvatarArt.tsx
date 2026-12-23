import type { Avatar, PlayerColor } from '@paths/engine';
import { HAIR_HEX, SKIN_HEX } from './avatars.ts';
import { Layered } from './Layered.tsx';
import { PlayerBadge } from './PlayerBadge.tsx';
import { PLAYER_LOOKS } from './players.ts';

/** Portrét postavy bez pozadí. */
export function AvatarArt({ avatar, className = '' }: { avatar: Avatar; className?: string }) {
  return (
    <Layered
      src={`/portraits/people/${avatar.look}.webp`}
      tints={[SKIN_HEX[avatar.skin], HAIR_HEX[avatar.hair]]}
      className={`aspect-square ${className}`}
    />
  );
}

interface PlayerFaceProps {
  player: { avatar: Avatar; color: PlayerColor; seat: number };
  /** Velikost písma určí velikost celého portrétu. */
  className?: string;
}

/** Hráč na první pohled: postava na jeho barvě a v rohu číslo místa. */
export function PlayerFace({ player, className = '' }: PlayerFaceProps) {
  return (
    <span className={`relative block size-[2.4em] shrink-0 ${className}`}>
      <span
        className="face block size-full overflow-hidden rounded-button"
        style={{ backgroundColor: PLAYER_LOOKS[player.color].color }}
      >
        <AvatarArt avatar={player.avatar} className="size-full" />
      </span>
      <PlayerBadge
        color={player.color}
        seat={player.seat}
        className="absolute -right-[0.22em] -bottom-[0.22em] size-[1.05em]"
      />
    </span>
  );
}
