import { ALL_CARDS, DEFAULT_HERO_DECK_IDS, DEFAULT_VILLAIN_DECK_IDS } from '../data/cards';
import { ALL_LOCATIONS } from '../data/locations';
import {
  BoardCard,
  CardDef,
  FloatingPop,
  GameState,
  LocationDef,
  LocationState,
} from '../types/game';

let uidCounter = 1;
export function nextUid(prefix = 'id'): string {
  uidCounter += 1;
  return `${prefix}_${Date.now()}_${uidCounter}`;
}

export function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildDeckFromIds(ids: string[]): CardDef[] {
  const map = new Map(ALL_CARDS.map((c) => [c.id, c]));
  return ids
    .map((id) => map.get(id))
    .filter((c): c is CardDef => Boolean(c));
}

export function getCardDisplayPower(bc: BoardCard): number {
  return bc.card.power + bc.permanentBonus + bc.ongoingBonus;
}

export function getLanePower(
  loc: LocationState,
  owner: 'player' | 'ai',
  includeUnrevealed = false
): number {
  const list = owner === 'player' ? loc.playerCards : loc.aiCards;
  return list
    .filter((c) => includeUnrevealed || c.revealed)
    .reduce((sum, c) => sum + getCardDisplayPower(c), 0);
}

export function isLaneProtected(loc: LocationState, owner: 'player' | 'ai'): boolean {
  if (loc.revealed && loc.def.id === 'seabed_temple') return true;
  const list = owner === 'player' ? loc.playerCards : loc.aiCards;
  return list.some(
    (c) => c.revealed && c.card.effectId === 'ongoing_protect_lane'
  );
}

export function recomputeOngoing(locations: [LocationState, LocationState, LocationState]): void {
  // Reset ongoing bonuses
  for (const loc of locations) {
    for (const c of loc.playerCards) c.ongoingBonus = 0;
    for (const c of loc.aiCards) c.ongoingBonus = 0;
  }

  // Global ongoing (e.g. Yuno: +1 to all other allied cards)
  const applyGlobalForOwner = (owner: 'player' | 'ai') => {
    let globalBonus = 0;
    for (const loc of locations) {
      const mult = loc.revealed && loc.def.id === 'shadow_palace' ? 2 : 1;
      const cards = owner === 'player' ? loc.playerCards : loc.aiCards;
      for (const c of cards) {
        if (c.revealed && c.card.effectId === 'ongoing_allies_all_1') {
          globalBonus += 1 * mult;
        }
      }
    }
    if (globalBonus > 0) {
      for (const loc of locations) {
        const cards = owner === 'player' ? loc.playerCards : loc.aiCards;
        for (const c of cards) {
          if (c.revealed && c.card.effectId !== 'ongoing_allies_all_1') {
            c.ongoingBonus += globalBonus;
          }
        }
      }
    }
  };

  applyGlobalForOwner('player');
  applyGlobalForOwner('ai');

  // Per-lane ongoing effects
  for (const loc of locations) {
    const mult = loc.revealed && loc.def.id === 'shadow_palace' ? 2 : 1;
    const pCount = loc.playerCards.filter((c) => c.revealed).length;
    const aCount = loc.aiCards.filter((c) => c.revealed).length;

    const applyLane = (owner: 'player' | 'ai') => {
      const allies = owner === 'player' ? loc.playerCards : loc.aiCards;
      const allyCount = owner === 'player' ? pCount : aCount;
      const enemyCount = owner === 'player' ? aCount : pCount;

      for (const c of allies) {
        if (!c.revealed) continue;
        switch (c.card.effectId) {
          case 'ongoing_per_ally_1':
            c.ongoingBonus += Math.max(0, allyCount - 1) * 2 * mult;
            break;
          case 'ongoing_per_enemy_1':
            c.ongoingBonus += enemyCount * 1 * mult;
            break;
          case 'ongoing_double_power':
            c.ongoingBonus += (c.card.power + c.permanentBonus) * mult;
            break;
          default:
            break;
        }
      }

      // Kikka Arena: fill all 4 slots -> +2 Power to each
      if (loc.revealed && loc.def.id === 'kikka_arena' && allyCount === 4) {
        for (const c of allies) {
          if (c.revealed) c.ongoingBonus += 2;
        }
      }
    };

    applyLane('player');
    applyLane('ai');

    // Second pass for ongoing_if_winning_4 (Noelle)
    const pPow = getLanePower(loc, 'player');
    const aPow = getLanePower(loc, 'ai');
    for (const c of loc.playerCards) {
      if (c.revealed && c.card.effectId === 'ongoing_if_winning_4' && pPow > aPow) {
        c.ongoingBonus += 4 * mult;
      }
    }
    for (const c of loc.aiCards) {
      if (c.revealed && c.card.effectId === 'ongoing_if_winning_4' && aPow > pPow) {
        c.ongoingBonus += 4 * mult;
      }
    }
  }
}

export function computePriority(locations: [LocationState, LocationState, LocationState]): 'player' | 'ai' {
  let playerLanes = 0;
  let aiLanes = 0;
  let playerTotal = 0;
  let aiTotal = 0;

  for (const loc of locations) {
    const p = getLanePower(loc, 'player');
    const a = getLanePower(loc, 'ai');
    playerTotal += p;
    aiTotal += a;
    if (p > a) playerLanes += 1;
    else if (a > p) aiLanes += 1;
  }

  if (playerLanes !== aiLanes) return playerLanes > aiLanes ? 'player' : 'ai';
  if (playerTotal !== aiTotal) return playerTotal > aiTotal ? 'player' : 'ai';
  return 'player';
}

export function createInitialGameState(
  playerDeckIds: string[] = DEFAULT_HERO_DECK_IDS,
  aiDeckIds: string[] = DEFAULT_VILLAIN_DECK_IDS
): GameState {
  const playerDeck = shuffle(buildDeckFromIds(playerDeckIds));
  const aiDeck = shuffle(buildDeckFromIds(aiDeckIds));
  const pickedLocs = shuffle(ALL_LOCATIONS).slice(0, 3) as [LocationDef, LocationDef, LocationDef];

  const playerHand = playerDeck.splice(0, 3);
  const aiHand = aiDeck.splice(0, 3);

  const locations: [LocationState, LocationState, LocationState] = [
    { def: pickedLocs[0], revealed: true, playerCards: [], aiCards: [] },
    { def: pickedLocs[1], revealed: false, playerCards: [], aiCards: [] },
    { def: pickedLocs[2], revealed: false, playerCards: [], aiCards: [] },
  ];

  const state: GameState = {
    turn: 1,
    maxTurns: 6,
    phase: 'playing',
    cubes: 1,
    playerSnapped: false,
    aiSnapped: false,
    playerEnergy: 5,
    playerBonusNextTurn: 0,
    aiBonusNextTurn: 0,
    playerHand,
    playerDeck,
    aiHand,
    aiDeck,
    locations,
    priority: 'player',
    winner: null,
    retreatedBy: null,
    logs: ['Turn 1 — Match started! Drag or click a card to play.'],
    playerNextCardBuff: 0,
    aiNextCardBuff: 0,
  };

  // Trigger Turn 1 Location reveal effect
  applyLocationRevealEffect(state, 0);
  // Draw Turn 1 card
  drawCard(state, 'player');
  drawCard(state, 'ai');

  return state;
}

function drawCard(state: GameState, owner: 'player' | 'ai'): void {
  const hand = owner === 'player' ? state.playerHand : state.aiHand;
  const deck = owner === 'player' ? state.playerDeck : state.aiDeck;
  if (hand.length < 7 && deck.length > 0) {
    const next = deck.shift()!;
    hand.push(next);
  }
}

function applyLocationRevealEffect(state: GameState, laneIndex: number): void {
  const loc = state.locations[laneIndex];
  if (!loc.revealed) return;
  switch (loc.def.id) {
    case 'hage_village':
      drawCard(state, 'player');
      drawCard(state, 'ai');
      state.logs.unshift(`📍 ${loc.def.name}: Both players drew 1 card!`);
      break;
    case 'mana_zone':
      state.playerEnergy += 1;
      state.aiBonusNextTurn += 0; // AI gets +1 on its turn calculation
      state.logs.unshift(`📍 ${loc.def.name}: +1 Energy this turn!`);
      break;
    case 'grimoire_tower':
      state.playerHand = state.playerHand.map((c) => ({ ...c, power: c.power + 1 }));
      state.aiHand = state.aiHand.map((c) => ({ ...c, power: c.power + 1 }));
      state.logs.unshift(`📍 ${loc.def.name}: All cards in hand gained +1 Power!`);
      break;
    default:
      state.logs.unshift(`📍 ${loc.def.name} revealed: ${loc.def.description}`);
      break;
  }
}

export function canPlayCardToLane(
  state: GameState,
  owner: 'player' | 'ai',
  card: CardDef,
  laneIndex: number,
  availableEnergy?: number
): boolean {
  if (state.phase !== 'playing') return false;
  const loc = state.locations[laneIndex];
  if (!loc) return false;
  const cards = owner === 'player' ? loc.playerCards : loc.aiCards;
  if (cards.length >= 4) return false;
  if (owner === 'player' && loc.lockedForPlayer) return false;
  if (owner === 'ai' && loc.lockedForAi) return false;
  if (loc.revealed && loc.def.id === 'witches_forest' && state.turn > 4) return false;

  const energy = availableEnergy ?? state.playerEnergy;
  if (card.cost > energy) return false;
  return true;
}

export function stagePlayerCard(
  state: GameState,
  handIndex: number,
  laneIndex: number
): GameState {
  const card = state.playerHand[handIndex];
  if (!card || !canPlayCardToLane(state, 'player', card, laneIndex)) return state;

  const nextHand = [...state.playerHand];
  nextHand.splice(handIndex, 1);

  const nextLocs = state.locations.map((loc, idx) => {
    if (idx !== laneIndex) return loc;
    const newBoardCard: BoardCard = {
      instanceId: nextUid('pc'),
      card,
      owner: 'player',
      revealed: false,
      stagedThisTurn: true,
      permanentBonus: 0,
      ongoingBonus: 0,
    };
    return { ...loc, playerCards: [...loc.playerCards, newBoardCard] };
  }) as [LocationState, LocationState, LocationState];

  return {
    ...state,
    playerEnergy: state.playerEnergy - card.cost,
    playerHand: nextHand,
    locations: nextLocs,
  };
}

export function unstagePlayerCard(
  state: GameState,
  laneIndex: number,
  instanceId: string
): GameState {
  if (state.phase !== 'playing') return state;
  const loc = state.locations[laneIndex];
  const target = loc.playerCards.find((c) => c.instanceId === instanceId && c.stagedThisTurn);
  if (!target) return state;

  const nextLocs = state.locations.map((l, idx) =>
    idx === laneIndex
      ? { ...l, playerCards: l.playerCards.filter((c) => c.instanceId !== instanceId) }
      : l
  ) as [LocationState, LocationState, LocationState];

  return {
    ...state,
    playerEnergy: state.playerEnergy + target.card.cost,
    playerHand: [...state.playerHand, target.card],
    locations: nextLocs,
  };
}

export function stageAiMoves(state: GameState): GameState {
  let aiEnergy = state.turn + 4 + state.aiBonusNextTurn;
  if (state.locations.some((l) => l.revealed && l.def.id === 'mana_zone') && state.turn <= 3) {
    // Only on the turn Mana Zone revealed
    const manaLocIdx = state.locations.findIndex((l) => l.def.id === 'mana_zone');
    if (manaLocIdx === state.turn - 1) aiEnergy += 1;
  }

  let hand = [...state.aiHand];
  const nextLocs = state.locations.map((l) => ({
    ...l,
    aiCards: [...l.aiCards],
  })) as [LocationState, LocationState, LocationState];

  // Greedy smart play: sort playable cards by cost descending (play on curve)
  let placed = true;
  while (placed) {
    placed = false;
    const playable = hand
      .map((card, idx) => ({ card, idx }))
      .filter(({ card }) => card.cost <= aiEnergy)
      .sort((a, b) => b.card.cost - a.card.cost || b.card.power - a.card.power);

    for (const pick of playable) {
      // Score each lane for AI
      const validLanes = [0, 1, 2].filter((laneIdx) => {
        const loc = nextLocs[laneIdx];
        if (loc.aiCards.length >= 4) return false;
        if (loc.lockedForAi) return false;
        if (loc.revealed && loc.def.id === 'witches_forest' && state.turn > 4) return false;
        return true;
      });
      if (validLanes.length === 0) break;

      validLanes.sort((la, lb) => {
        const scoreLane = (li: number) => {
          const loc = nextLocs[li];
          let score = 0;
          const pPow = getLanePower(loc, 'player');
          const aPow = getLanePower(loc, 'ai');
          // Prefer lanes that are close or slightly behind to swing them
          if (aPow <= pPow && pPow - aPow <= 8) score += 4;
          if (loc.revealed && loc.def.id === 'clover_castle') score += 3;
          if (loc.revealed && loc.def.id === 'spade_citadel') score -= 3;
          if (loc.aiCards.length < 3) score += 1;
          return score + Math.random() * 1.5;
        };
        return scoreLane(lb) - scoreLane(la);
      });

      const chosenLane = validLanes[0];
      hand.splice(pick.idx, 1);
      aiEnergy -= pick.card.cost;
      nextLocs[chosenLane].aiCards.push({
        instanceId: nextUid('ai'),
        card: pick.card,
        owner: 'ai',
        revealed: false,
        stagedThisTurn: true,
        permanentBonus: 0,
        ongoingBonus: 0,
      });
      placed = true;
      break;
    }
  }

  // AI Snap logic on Turn 4-5 if winning 2+ lanes
  let aiSnapped = state.aiSnapped;
  let cubes = state.cubes;
  if (!aiSnapped && state.turn >= 4 && state.turn <= 5) {
    let aiLanes = 0;
    for (const loc of nextLocs) {
      if (getLanePower(loc, 'ai', true) > getLanePower(loc, 'player')) aiLanes += 1;
    }
    if (aiLanes >= 2 && Math.random() < 0.35) {
      aiSnapped = true;
      cubes = Math.min(8, cubes * 2);
    }
  }

  return {
    ...state,
    aiHand: hand,
    aiBonusNextTurn: 0,
    aiSnapped,
    cubes,
    locations: nextLocs,
  };
}

function triggerOnReveal(
  state: GameState,
  bc: BoardCard,
  laneIndex: number,
  pops: FloatingPop[]
): void {
  const loc = state.locations[laneIndex];
  const owner = bc.owner;
  const allies = owner === 'player' ? loc.playerCards : loc.aiCards;
  const enemies = owner === 'player' ? loc.aiCards : loc.playerCards;
  const enemyOwner = owner === 'player' ? 'ai' : 'player';

  const addPop = (targetLane: number, targetOwner: 'player' | 'ai', text: string, color: FloatingPop['color']) => {
    pops.push({ id: nextUid('pop'), laneIndex: targetLane, owner: targetOwner, text, color });
  };

  // Next-card buff from previous turn (e.g. Nero / Sally)
  if (owner === 'player' && state.playerNextCardBuff > 0) {
    bc.permanentBonus += state.playerNextCardBuff;
    addPop(laneIndex, owner, `+${state.playerNextCardBuff}`, 'emerald');
    state.playerNextCardBuff = 0;
  } else if (owner === 'ai' && state.aiNextCardBuff > 0) {
    bc.permanentBonus += state.aiNextCardBuff;
    addPop(laneIndex, owner, `+${state.aiNextCardBuff}`, 'emerald');
    state.aiNextCardBuff = 0;
  }

  // Location play bonuses
  if (loc.revealed) {
    if (loc.def.id === 'clover_castle') {
      bc.permanentBonus += 2;
      addPop(laneIndex, owner, '+2 Castle', 'amber');
    } else if (loc.def.id === 'spade_citadel' && !isLaneProtected(loc, owner)) {
      bc.permanentBonus -= 2;
      addPop(laneIndex, owner, '-2 Citadel', 'rose');
    } else if (loc.def.id === 'royal_capital' && bc.card.cost >= 4) {
      bc.permanentBonus += 2;
      addPop(laneIndex, owner, '+2 Capital', 'amber');
    }
  }

  switch (bc.card.effectId) {
    case 'buff_allies_here_1':
    case 'buff_allies_here_2': {
      const amt = bc.card.effectId === 'buff_allies_here_2' ? 2 : 1;
      for (const ally of allies) {
        if (ally.instanceId !== bc.instanceId && ally.revealed) {
          ally.permanentBonus += amt;
        }
      }
      addPop(laneIndex, owner, `+${amt} Allies`, 'emerald');
      break;
    }
    case 'buff_other_lanes_1': {
      const amt = bc.card.id === 'villain_01' ? 2 : 1;
      state.locations.forEach((otherLoc, idx) => {
        if (idx === laneIndex) return;
        const list = owner === 'player' ? otherLoc.playerCards : otherLoc.aiCards;
        for (const ally of list) {
          if (ally.revealed) ally.permanentBonus += amt;
        }
        if (list.some((a) => a.revealed)) addPop(idx, owner, `+${amt} Portal`, 'emerald');
      });
      break;
    }
    case 'buff_self_if_winning': {
      const myPow = getLanePower(loc, owner);
      const enPow = getLanePower(loc, enemyOwner);
      if (myPow < enPow) {
        bc.permanentBonus += 4;
        addPop(laneIndex, owner, '+4 Trap!', 'amber');
      }
      break;
    }
    case 'debuff_enemies_here_1':
    case 'debuff_enemies_here_2': {
      if (isLaneProtected(loc, enemyOwner)) {
        addPop(laneIndex, enemyOwner, 'Protected!', 'sky');
        break;
      }
      const amt = bc.card.effectId === 'debuff_enemies_here_2' ? 2 : 1;
      for (const en of enemies) {
        if (en.revealed) en.permanentBonus -= amt;
      }
      if (enemies.some((e) => e.revealed)) addPop(laneIndex, enemyOwner, `-${amt}`, 'rose');
      break;
    }
    case 'on_reveal_gain_energy_1': {
      if (owner === 'player') state.playerBonusNextTurn += 1;
      else state.aiBonusNextTurn += 1;
      addPop(laneIndex, owner, '+1 Energy', 'sky');
      break;
    }
    case 'on_reveal_draw_1': {
      drawCard(state, owner);
      addPop(laneIndex, owner, 'Draw 1', 'sky');
      break;
    }
    case 'buff_next_card_2': {
      if (owner === 'player') state.playerNextCardBuff += 2;
      else state.aiNextCardBuff += 2;
      addPop(laneIndex, owner, 'Next +2', 'emerald');
      break;
    }
    case 'buff_hand_1': {
      if (owner === 'player') {
        state.playerHand = state.playerHand.map((c) => ({ ...c, power: c.power + 1 }));
      } else {
        state.aiHand = state.aiHand.map((c) => ({ ...c, power: c.power + 1 }));
      }
      addPop(laneIndex, owner, 'Hand +1', 'emerald');
      break;
    }
    case 'on_reveal_summon_clone':
    case 'on_reveal_summon_spirit_2':
    case 'on_reveal_add_demon_token': {
      if (allies.length < 4) {
        const tokenPow = bc.card.effectId === 'on_reveal_summon_clone' ? 3 : 4;
        const tokenName =
          bc.card.effectId === 'on_reveal_summon_spirit_2'
            ? 'Salamander'
            : bc.card.effectId === 'on_reveal_add_demon_token'
            ? 'Shadow Demon'
            : 'Clone';
        allies.push({
          instanceId: nextUid('tok'),
          card: {
            ...bc.card,
            id: `${bc.card.id}_token`,
            name: tokenName,
            title: 'Summon',
            cost: 0,
            power: tokenPow,
            abilityType: 'vanilla',
            effectId: 'none',
            description: 'Summoned token.',
          },
          owner,
          revealed: true,
          stagedThisTurn: false,
          permanentBonus: 0,
          ongoingBonus: 0,
          justRevealed: true,
        });
        addPop(laneIndex, owner, `+${tokenName}`, 'amber');
      }
      break;
    }
    case 'on_reveal_destroy_lowest_enemy': {
      if (isLaneProtected(loc, enemyOwner)) {
        addPop(laneIndex, enemyOwner, 'Protected!', 'sky');
        break;
      }
      const revealedEnemies = enemies.filter((e) => e.revealed);
      if (revealedEnemies.length > 0) {
        revealedEnemies.sort((a, b) => getCardDisplayPower(a) - getCardDisplayPower(b));
        const target = revealedEnemies[0];
        const idx = enemies.findIndex((e) => e.instanceId === target.instanceId);
        if (idx !== -1) {
          enemies.splice(idx, 1);
          addPop(laneIndex, enemyOwner, `Destroyed ${target.card.name}!`, 'rose');
        }
      }
      break;
    }
    case 'on_reveal_destroy_weakest_ally_buff_self': {
      const otherAllies = allies.filter((a) => a.revealed && a.instanceId !== bc.instanceId);
      if (otherAllies.length > 0 && !isLaneProtected(loc, owner)) {
        otherAllies.sort((a, b) => getCardDisplayPower(a) - getCardDisplayPower(b));
        const sac = otherAllies[0];
        const idx = allies.findIndex((a) => a.instanceId === sac.instanceId);
        if (idx !== -1) {
          allies.splice(idx, 1);
          bc.permanentBonus += 4;
          addPop(laneIndex, owner, '+4 Sacrifice', 'amber');
        }
      }
      break;
    }
    case 'on_reveal_buff_self_per_empty_slot': {
      const empty = 4 - allies.length;
      if (empty > 0) {
        bc.permanentBonus += empty * 2;
        addPop(laneIndex, owner, `+${empty * 2} Union!`, 'amber');
      }
      break;
    }
    case 'on_reveal_steal_1_from_enemies': {
      const revealedEnemies = enemies.filter((e) => e.revealed);
      let stolen = 0;
      const protectedEnemy = isLaneProtected(loc, enemyOwner);
      for (const en of revealedEnemies) {
        if (!protectedEnemy) en.permanentBonus -= 1;
        stolen += 1;
      }
      if (stolen > 0) {
        bc.permanentBonus += stolen;
        addPop(laneIndex, owner, `Drain +${stolen}`, 'emerald');
      }
      break;
    }
    case 'on_reveal_lock_lane_next': {
      bc.permanentBonus += 3;
      loc.lockedForPlayer = true;
      loc.lockedForAi = true;
      addPop(laneIndex, owner, 'Lane Locked! +3', 'sky');
      break;
    }
    default:
      break;
  }
}

export function resolveTurnAndAdvance(inputState: GameState): {
  nextState: GameState;
  pops: FloatingPop[];
} {
  // Deep clone mutable parts
  const state: GameState = {
    ...inputState,
    playerHand: [...inputState.playerHand],
    playerDeck: [...inputState.playerDeck],
    aiHand: [...inputState.aiHand],
    aiDeck: [...inputState.aiDeck],
    logs: [...inputState.logs],
    locations: inputState.locations.map((l) => ({
      ...l,
      playerCards: l.playerCards.map((c) => ({ ...c, justRevealed: false })),
      aiCards: l.aiCards.map((c) => ({ ...c, justRevealed: false })),
    })) as [LocationState, LocationState, LocationState],
  };

  const pops: FloatingPop[] = [];

  // Clear previous locks at start of resolution? No, lock lasts for the *next* turn, so we clear locks after Turn advances, or track lockTurn.
  // Actually let's reset locks right before applying new locks, or better: locks set during Turn T prevent plays on Turn T+1, and we clear them at the start of Turn T+1's resolution.
  for (const loc of state.locations) {
    loc.lockedForPlayer = false;
    loc.lockedForAi = false;
  }

  const revealOrder: ('player' | 'ai')[] =
    state.priority === 'player' ? ['player', 'ai'] : ['ai', 'player'];

  for (const owner of revealOrder) {
    for (let laneIdx = 0; laneIdx < 3; laneIdx += 1) {
      const loc = state.locations[laneIdx];
      const list = owner === 'player' ? loc.playerCards : loc.aiCards;
      const staged = list.filter((c) => c.stagedThisTurn);
      for (const bc of staged) {
        bc.revealed = true;
        bc.stagedThisTurn = false;
        bc.justRevealed = true;
        triggerOnReveal(state, bc, laneIdx, pops);
        recomputeOngoing(state.locations);
      }
    }
  }

  // End of Turn effects (cards & Heart Kingdom)
  for (let laneIdx = 0; laneIdx < 3; laneIdx += 1) {
    const loc = state.locations[laneIdx];
    for (const owner of ['player', 'ai'] as const) {
      const list = owner === 'player' ? loc.playerCards : loc.aiCards;
      for (const bc of list) {
        if (!bc.revealed) continue;
        if (bc.card.effectId === 'end_of_turn_grow_1') {
          bc.permanentBonus += 1;
          pops.push({ id: nextUid('pop'), laneIndex: laneIdx, owner, text: '+1', color: 'emerald' });
        } else if (bc.card.effectId === 'end_of_turn_grow_2') {
          bc.permanentBonus += 2;
          pops.push({ id: nextUid('pop'), laneIndex: laneIdx, owner, text: '+2', color: 'emerald' });
        }
      }
      if (loc.revealed && loc.def.id === 'heart_kingdom' && list.length > 0) {
        list[0].permanentBonus += 1;
        pops.push({ id: nextUid('pop'), laneIndex: laneIdx, owner, text: '+1 Heart', color: 'sky' });
      }
    }
  }

  recomputeOngoing(state.locations);

  // Check if Turn 6 just ended
  if (state.turn >= state.maxTurns) {
    // Underworld Gate bonus
    for (let i = 0; i < 3; i += 1) {
      const loc = state.locations[i];
      if (loc.revealed && loc.def.id === 'underworld_gate') {
        const p = getLanePower(loc, 'player');
        const a = getLanePower(loc, 'ai');
        if (p > a && loc.playerCards.length > 0) loc.playerCards[0].permanentBonus += 3;
        else if (a > p && loc.aiCards.length > 0) loc.aiCards[0].permanentBonus += 3;
      }
    }
    recomputeOngoing(state.locations);

    // Final winner check
    let pLanes = 0;
    let aLanes = 0;
    let pTotal = 0;
    let aTotal = 0;
    for (const loc of state.locations) {
      const p = getLanePower(loc, 'player');
      const a = getLanePower(loc, 'ai');
      pTotal += p;
      aTotal += a;
      if (p > a) pLanes += 1;
      else if (a > p) aLanes += 1;
    }

    let winner: 'player' | 'ai' | 'draw' = 'draw';
    if (pLanes > aLanes) winner = 'player';
    else if (aLanes > pLanes) winner = 'ai';
    else if (pTotal > aTotal) winner = 'player';
    else if (aTotal > pTotal) winner = 'ai';

    state.phase = 'ended';
    state.winner = winner;
    state.logs.unshift(
      winner === 'player'
        ? `🏆 Victory! Won ${pLanes}-${aLanes} lanes (${pTotal} vs ${aTotal} Power).`
        : winner === 'ai'
        ? `💀 Defeat! Lost ${pLanes}-${aLanes} lanes (${pTotal} vs ${aTotal} Power).`
        : `⚖️ Draw! Tied ${pLanes}-${aLanes} lanes (${pTotal} Power).`
    );
    return { nextState: state, pops };
  }

  // Advance to next turn
  state.turn += 1;
  state.priority = computePriority(state.locations);

  // Auto-double cubes on Turn 6 (authentic Marvel Snap!)
  if (state.turn === 6 && state.cubes < 2) {
    state.cubes = 2;
    state.logs.unshift('⚡ Final Turn! Stakes doubled to 2 Cubes.');
  }

  // Energy for new turn
  state.playerEnergy = state.turn + state.playerBonusNextTurn;
  state.playerBonusNextTurn = 0;

  // Reveal Location 2 on Turn 2, Location 3 on Turn 3
  if (state.turn === 2 || state.turn === 3) {
    const locIdx = state.turn - 1;
    state.locations[locIdx].revealed = true;
    applyLocationRevealEffect(state, locIdx);
  }

  drawCard(state, 'player');
  drawCard(state, 'ai');
  state.logs.unshift(`Turn ${state.turn} — ${state.playerEnergy} Energy available.`);

  return { nextState: state, pops };
}

