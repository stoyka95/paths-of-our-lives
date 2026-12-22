import type { HouseRules } from '@paths/engine';

export interface LobbyRules {
  teams: boolean;
  houseRules: HouseRules;
}

export const NO_RULES: LobbyRules = {
  teams: false,
  houseRules: { turbo: false, hardEconomy: false, chaos: false, teasing: false },
};
