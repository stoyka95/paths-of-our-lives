interface SegmentedProps<T extends string> {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Výběr jedné z několika krátkých možností. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedProps<T>) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold text-body">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={option.id === value}
            onClick={() => onChange(option.id)}
            className="min-h-12 cursor-pointer rounded-button border-4 border-sky bg-sky px-4 pt-0.5 font-semibold text-body hover:border-sign-yellow aria-pressed:border-sign-yellow aria-pressed:bg-paper"
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
