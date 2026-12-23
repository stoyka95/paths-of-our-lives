import type { HouseRules } from '@paths/engine';

export interface LobbyRules {
  teams: boolean;
  houseRules: HouseRules;
}

export const NO_RULES: LobbyRules = {
  teams: false,
  houseRules: { hardEconomy: false, chaos: false, teasing: false },
};
