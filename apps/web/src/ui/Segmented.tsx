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
      <div className="segments flex w-fit flex-wrap">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={option.id === value}
            onClick={() => onChange(option.id)}
            className="min-h-12 px-5 font-semibold text-body"
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
