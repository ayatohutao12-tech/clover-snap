export type Faction = 'hero' | 'villain';

export type AbilityType = 'on_reveal' | 'ongoing' | 'vanilla' | 'end_of_turn';

export type AbilityEffectId =
  | 'none'
  | 'buff_self_if_winning'
  | 'buff_allies_here_1'
  | 'buff_allies_here_2'
  | 'buff_other_lanes_1'
  | 'buff_next_card_2'
  | 'buff_hand_1'
  | 'debuff_enemies_here_1'
  | 'debuff_enemies_here_2'
  | 'ongoing_per_ally_1'
  | 'ongoing_per_enemy_1'
  | 'ongoing_if_winning_4'
  | 'ongoing_double_power'
  | 'ongoing_protect_lane'
  | 'ongoing_allies_all_1'
  | 'on_reveal_gain_energy_1'
  | 'on_reveal_draw_1'
  | 'on_reveal_summon_clone'
  | 'on_reveal_summon_spirit_2'
  | 'on_reveal_destroy_lowest_enemy'
  | 'on_reveal_destroy_weakest_ally_buff_self'
  | 'on_reveal_buff_self_per_empty_slot'
  | 'on_reveal_steal_1_from_enemies'
  | 'on_reveal_move_allies_boost'
  | 'on_reveal_lock_lane_next'
  | 'end_of_turn_grow_1'
  | 'end_of_turn_grow_2'
  | 'on_reveal_add_demon_token';

export interface CardDef {
  id: string;
  name: string;
  title: string;
  faction: Faction;
  cost: number;
  power: number;
  abilityType: AbilityType;
  effectId: AbilityEffectId;
  description: string;
  image: string;
}

export interface BoardCard {
  instanceId: string;
  card: CardDef;
  owner: 'player' | 'ai';
  revealed: boolean;
  stagedThisTurn: boolean;
  permanentBonus: number;
  ongoingBonus: number;
  justRevealed?: boolean;
}

export type LocationEffectId =
  | 'clover_castle'
  | 'hage_village'
  | 'shadow_palace'
  | 'mana_zone'
  | 'grimoire_tower'
  | 'witches_forest'
  | 'spade_citadel'
  | 'heart_kingdom'
  | 'underworld_gate'
  | 'royal_capital'
  | 'seabed_temple'
  | 'kikka_arena';

export interface LocationDef {
  id: LocationEffectId;
  name: string;
  description: string;
  accent: string;
}

export interface LocationState {
  def: LocationDef;
  revealed: boolean;
  playerCards: BoardCard[];
  aiCards: BoardCard[];
  lockedForPlayer?: boolean;
  lockedForAi?: boolean;
}

export type GamePhase = 'playing' | 'revealing' | 'ended';

export interface FloatingPop {
  id: string;
  laneIndex: number;
  owner: 'player' | 'ai';
  text: string;
  color: 'emerald' | 'rose' | 'amber' | 'sky';
}

export interface GameState {
  turn: number;
  maxTurns: number;
  phase: GamePhase;
  cubes: number;
  playerSnapped: boolean;
  aiSnapped: boolean;
  playerEnergy: number;
  playerBonusNextTurn: number;
  aiBonusNextTurn: number;
  playerHand: CardDef[];
  playerDeck: CardDef[];
  aiHand: CardDef[];
  aiDeck: CardDef[];
  locations: [LocationState, LocationState, LocationState];
  priority: 'player' | 'ai';
  winner: 'player' | 'ai' | 'draw' | null;
  retreatedBy: 'player' | 'ai' | null;
  logs: string[];
  playerNextCardBuff: number;
  aiNextCardBuff: number;
}

