import { ICONS, type IconName } from './icons.ts';

interface IconProps {
  name: IconName;
  className?: string;
  /** Bez popisu je ikona ozdoba vedle textu a čtečka ji přeskočí. */
  label?: string;
}

export function Icon({ name, className = 'size-[1em]', label }: IconProps) {
  const look = `shrink-0 fill-current ${className}`;
  const shape = <path fillRule="evenodd" d={ICONS[name]} />;
  if (!label) {
    return (
      <svg viewBox="0 0 24 24" className={look} aria-hidden="true">
        {shape}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={look} role="img" aria-label={label}>
      {shape}
    </svg>
  );
}
