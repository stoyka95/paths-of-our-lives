import { useId, useState } from 'react';
import { keyOf, useText } from '../../i18n/index.ts';
import { Icon } from '../../ui/Icon.tsx';
import { canPlayInTeams } from '../local/setup.ts';
import type { LobbyRules } from './noRules.ts';

const HOUSE_RULES = ['turbo', 'hardEconomy', 'chaos', 'teasing'] as const;

interface RulesProps {
  seats: number;
  rules: LobbyRules;
  onRules: (rules: LobbyRules) => void;
}

/** Domácí pravidla schovaná pod jeden řádek; ten vždy říká, co je zapnuté. */
export function Rules({ seats, rules, onRules }: RulesProps) {
  const text = useText();
  const [isOpen, setOpen] = useState(false);
  const { teams, houseRules } = rules;
  const inTeams = teams && canPlayInTeams(seats);
  const active = [...HOUSE_RULES.filter((rule) => houseRules[rule]), ...(inTeams ? ['teams'] : [])];
  return (
    <details open={isOpen} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="flex cursor-pointer items-center gap-3 font-semibold text-body">
        <Icon name="gear" className="size-[1.2em] text-sign-blue" />
        <span className="min-w-0 flex-1 pt-[0.1em]">
          {text('lobby.rules')}
          {active.length > 0 &&
            `: ${active.map((rule) => text(keyOf('rule', rule)).toLowerCase()).join(', ')}`}
        </span>
        <Icon
          name="chevron"
          className={`size-[0.9em] text-ink-soft transition-transform ${isOpen ? '-rotate-90' : 'rotate-90'}`}
        />
      </summary>
      <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3">
        {HOUSE_RULES.map((rule) => (
          <Toggle
            key={rule}
            name={text(keyOf('rule', rule))}
            how={text(keyOf('rule', rule, 'how'))}
            isOn={houseRules[rule]}
            onChange={(isOn) => onRules({ ...rules, houseRules: { ...houseRules, [rule]: isOn } })}
          />
        ))}
        <Toggle
          name={text('rule.teams')}
          how={text('rule.teams.how')}
          isOn={inTeams}
          isDisabled={!canPlayInTeams(seats)}
          onChange={(isOn) => onRules({ ...rules, teams: isOn })}
        />
      </div>
    </details>
  );
}

interface ToggleProps {
  name: string;
  how: string;
  isOn: boolean;
  isDisabled?: boolean;
  onChange: (isOn: boolean) => void;
}

function Toggle({ name, how, isOn, isDisabled = false, onChange }: ToggleProps) {
  const id = useId();
  return (
    <label className="flex min-h-touch cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        checked={isOn}
        disabled={isDisabled}
        aria-labelledby={`${id}-name`}
        aria-describedby={`${id}-how`}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 size-7 shrink-0 cursor-pointer accent-sign-blue"
      />
      <span className="text-detail leading-snug">
        <span id={`${id}-name`} className="block font-semibold">
          {name}
        </span>
        <span id={`${id}-how`} className="text-ink-soft">
          {how}
        </span>
      </span>
    </label>
  );
}
