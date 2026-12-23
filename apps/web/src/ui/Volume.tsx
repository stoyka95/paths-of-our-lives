import { useId } from 'react';

interface VolumeProps {
  label: string;
  /** 0 až 1. */
  value: number;
  onChange: (value: number) => void;
}

const STEP = 5;

export function Volume({ label, value, onChange }: VolumeProps) {
  const id = useId();
  const percent = Math.round(value * 100);
  return (
    <div>
      <label htmlFor={id} className="mb-1 flex justify-between font-semibold text-body">
        {label}
        <span className="text-ink-soft tabular-nums">{percent}&nbsp;%</span>
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={STEP}
        value={percent}
        onChange={(event) => onChange(Number(event.target.value) / 100)}
        className="h-12 w-full cursor-pointer accent-brass-deep"
      />
    </div>
  );
}
