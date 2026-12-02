import { LocationDef } from '../types/game';

export const ALL_LOCATIONS: LocationDef[] = [
  {
    id: 'clover_castle',
    name: 'Clover Castle',
    description: 'Cards played here gain +2 Power.',
    accent: 'from-amber-500/25 to-yellow-900/20 border-amber-500/40',
  },
  {
    id: 'hage_village',
    name: 'Hage Village',
    description: 'On Reveal: Draw a card when this location reveals.',
    accent: 'from-emerald-500/25 to-teal-900/20 border-emerald-500/40',
  },
  {
    id: 'shadow_palace',
    name: 'Shadow Palace',
    description: 'Ongoing effects are doubled at this location.',
    accent: 'from-purple-500/25 to-indigo-950/30 border-purple-500/40',
  },
  {
    id: 'mana_zone',
    name: 'Mana Zone',
    description: '+1 Energy to both players on the turn this reveals.',
    accent: 'from-sky-500/25 to-blue-950/30 border-sky-500/40',
  },
  {
    id: 'grimoire_tower',
    name: 'Grimoire Tower',
    description: 'All cards in both hands gain +1 Power when revealed.',
    accent: 'from-amber-400/20 to-orange-950/30 border-amber-400/40',
  },
  {
    id: 'witches_forest',
    name: "Witches' Forest",
    description: 'After Turn 4, cards cannot be played here.',
    accent: 'from-rose-500/25 to-fuchsia-950/30 border-rose-500/40',
  },
  {
    id: 'spade_citadel',
    name: 'Spade Citadel',
    description: 'Cards here have -2 Power.',
    accent: 'from-red-600/25 to-zinc-950/40 border-red-500/40',
  },
  {
    id: 'heart_kingdom',
    name: 'Heart Kingdom',
    description: 'End of Turn: Give 1 allied card here +1 Power.',
    accent: 'from-cyan-500/25 to-emerald-950/30 border-cyan-500/40',
  },
  {
    id: 'underworld_gate',
    name: 'Underworld Gate',
    description: 'Whoever is winning here on Turn 6 gets +3 Bonus Power.',
    accent: 'from-violet-600/25 to-black/50 border-violet-500/40',
  },
  {
    id: 'royal_capital',
    name: 'Royal Capital',
    description: 'Cards costing 4 or more gain +2 Power here.',
    accent: 'from-yellow-500/25 to-amber-950/30 border-yellow-500/40',
  },
  {
    id: 'seabed_temple',
    name: 'Seabed Temple',
    description: 'Cards here cannot be destroyed.',
    accent: 'from-blue-500/25 to-cyan-950/30 border-blue-500/40',
  },
  {
    id: 'kikka_arena',
    name: 'Kikka Arena',
    description: 'Fill all 4 slots here to grant all your cards +2 Power.',
    accent: 'from-orange-500/25 to-red-950/30 border-orange-500/40',
  },
];

