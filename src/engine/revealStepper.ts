import { GameState, FloatingPop, LocationState } from '../types/game';
import {
  computePriority,
  getLanePower,
  isLaneProtected,
  getCardDisplayPower,
  nextUid,
  recomputeOngoing,
} from './gameEngine';

// Export a step-by-step reveal helper so the UI can animate each card flip one by one!
export interface RevealStep {
  laneIndex: number;
  owner: 'player' | 'ai';
  instanceId: string;
}

export function getRevealQueue(state: GameState): RevealStep[] {
  const order: ('player' | 'ai')[] =
    state.priority === 'player' ? ['player', 'ai'] : ['ai', 'player'];
  const queue: RevealStep[] = [];
  for (const owner of order) {
    for (let laneIndex = 0; laneIndex < 3; laneIndex += 1) {
      const loc = state.locations[laneIndex];
      const list = owner === 'player' ? loc.playerCards : loc.aiCards;
      for (const bc of list) {
        if (bc.stagedThisTurn) {
          queue.push({ laneIndex, owner, instanceId: bc.instanceId });
        }
      }
    }
  }
  return queue;
}

export function revealSingleCard(
  inputState: GameState,
  step: RevealStep
): { nextState: GameState; pops: FloatingPop[]; effectKind: 'buff' | 'debuff' | 'normal' } {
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
  let effectKind: 'buff' | 'debuff' | 'normal' = 'normal';

  const loc = state.locations[step.laneIndex];
  const allies = step.owner === 'player' ? loc.playerCards : loc.aiCards;
  const enemies = step.owner === 'player' ? loc.aiCards : loc.playerCards;
  const enemyOwner = step.owner === 'player' ? 'ai' : 'player';

  const bc = allies.find((c) => c.instanceId === step.instanceId);
  if (!bc) return { nextState: state, pops, effectKind };

  bc.revealed = true;
  bc.stagedThisTurn = false;
  bc.justRevealed = true;

  const addPop = (targetLane: number, targetOwner: 'player' | 'ai', text: string, color: FloatingPop['color']) => {
    pops.push({ id: nextUid('pop'), laneIndex: targetLane, owner: targetOwner, text, color });
  };

  // Next-card buff
  if (step.owner === 'player' && state.playerNextCardBuff > 0) {
    bc.permanentBonus += state.playerNextCardBuff;
    addPop(step.laneIndex, step.owner, `+${state.playerNextCardBuff}`, 'emerald');
    state.playerNextCardBuff = 0;
    effectKind = 'buff';
  } else if (step.owner === 'ai' && state.aiNextCardBuff > 0) {
    bc.permanentBonus += state.aiNextCardBuff;
    addPop(step.laneIndex, step.owner, `+${state.aiNextCardBuff}`, 'emerald');
    state.aiNextCardBuff = 0;
    effectKind = 'buff';
  }

  // Location play bonuses
  if (loc.revealed) {
    if (loc.def.id === 'clover_castle') {
      bc.permanentBonus += 2;
      addPop(step.laneIndex, step.owner, '+2 Castle', 'amber');
      effectKind = 'buff';
    } else if (loc.def.id === 'spade_citadel' && !isLaneProtected(loc, step.owner)) {
      bc.permanentBonus -= 2;
      addPop(step.laneIndex, step.owner, '-2 Citadel', 'rose');
      effectKind = 'debuff';
    } else if (loc.def.id === 'royal_capital' && bc.card.cost >= 4) {
      bc.permanentBonus += 2;
      addPop(step.laneIndex, step.owner, '+2 Capital', 'amber');
      effectKind = 'buff';
    }
  }

  switch (bc.card.effectId) {
    case 'buff_allies_here_1':
    case 'buff_allies_here_2': {
      const amt = bc.card.effectId === 'buff_allies_here_2' ? 2 : 1;
      for (const ally of allies) {
        if (ally.instanceId !== bc.instanceId && ally.revealed) ally.permanentBonus += amt;
      }
      addPop(step.laneIndex, step.owner, `+${amt} Allies`, 'emerald');
      effectKind = 'buff';
      break;
    }
    case 'buff_other_lanes_1': {
      const amt = bc.card.id === 'villain_01' ? 2 : 1;
      state.locations.forEach((otherLoc, idx) => {
        if (idx === step.laneIndex) return;
        const list = step.owner === 'player' ? otherLoc.playerCards : otherLoc.aiCards;
        for (const ally of list) {
          if (ally.revealed) ally.permanentBonus += amt;
        }
        if (list.some((a) => a.revealed)) addPop(idx, step.owner, `+${amt} Portal`, 'emerald');
      });
      effectKind = 'buff';
      break;
    }
    case 'buff_self_if_winning': {
      if (getLanePower(loc, step.owner) < getLanePower(loc, enemyOwner)) {
        bc.permanentBonus += 4;
        addPop(step.laneIndex, step.owner, '+4 Trap!', 'amber');
        effectKind = 'buff';
      }
      break;
    }
    case 'debuff_enemies_here_1':
    case 'debuff_enemies_here_2': {
      if (isLaneProtected(loc, enemyOwner)) {
        addPop(step.laneIndex, enemyOwner, 'Protected!', 'sky');
        break;
      }
      const amt = bc.card.effectId === 'debuff_enemies_here_2' ? 2 : 1;
      for (const en of enemies) {
        if (en.revealed) en.permanentBonus -= amt;
      }
      if (enemies.some((e) => e.revealed)) {
        addPop(step.laneIndex, enemyOwner, `-${amt}`, 'rose');
        effectKind = 'debuff';
      }
      break;
    }
    case 'on_reveal_gain_energy_1': {
      if (step.owner === 'player') state.playerBonusNextTurn += 1;
      else state.aiBonusNextTurn += 1;
      addPop(step.laneIndex, step.owner, '+1 Energy', 'sky');
      effectKind = 'buff';
      break;
    }
    case 'on_reveal_draw_1': {
      const hand = step.owner === 'player' ? state.playerHand : state.aiHand;
      const deck = step.owner === 'player' ? state.playerDeck : state.aiDeck;
      if (hand.length < 7 && deck.length > 0) hand.push(deck.shift()!);
      addPop(step.laneIndex, step.owner, 'Draw 1', 'sky');
      break;
    }
    case 'buff_next_card_2': {
      if (step.owner === 'player') state.playerNextCardBuff += 2;
      else state.aiNextCardBuff += 2;
      addPop(step.laneIndex, step.owner, 'Next +2', 'emerald');
      effectKind = 'buff';
      break;
    }
    case 'buff_hand_1': {
      if (step.owner === 'player') {
        state.playerHand = state.playerHand.map((c) => ({ ...c, power: c.power + 1 }));
      } else {
        state.aiHand = state.aiHand.map((c) => ({ ...c, power: c.power + 1 }));
      }
      addPop(step.laneIndex, step.owner, 'Hand +1', 'emerald');
      effectKind = 'buff';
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
          owner: step.owner,
          revealed: true,
          stagedThisTurn: false,
          permanentBonus: 0,
          ongoingBonus: 0,
          justRevealed: true,
        });
        addPop(step.laneIndex, step.owner, `+${tokenName}`, 'amber');
        effectKind = 'buff';
      }
      break;
    }
    case 'on_reveal_destroy_lowest_enemy': {
      if (isLaneProtected(loc, enemyOwner)) {
        addPop(step.laneIndex, enemyOwner, 'Protected!', 'sky');
        break;
      }
      const rev = enemies.filter((e) => e.revealed);
      if (rev.length > 0) {
        rev.sort((a, b) => getCardDisplayPower(a) - getCardDisplayPower(b));
        const target = rev[0];
        const idx = enemies.findIndex((e) => e.instanceId === target.instanceId);
        if (idx !== -1) {
          enemies.splice(idx, 1);
          addPop(step.laneIndex, enemyOwner, `Destroyed!`, 'rose');
          effectKind = 'debuff';
        }
      }
      break;
    }
    case 'on_reveal_destroy_weakest_ally_buff_self': {
      const otherAllies = allies.filter((a) => a.revealed && a.instanceId !== bc.instanceId);
      if (otherAllies.length > 0 && !isLaneProtected(loc, step.owner)) {
        otherAllies.sort((a, b) => getCardDisplayPower(a) - getCardDisplayPower(b));
        const sac = otherAllies[0];
        const idx = allies.findIndex((a) => a.instanceId === sac.instanceId);
        if (idx !== -1) {
          allies.splice(idx, 1);
          bc.permanentBonus += 4;
          addPop(step.laneIndex, step.owner, '+4 Sacrifice', 'amber');
          effectKind = 'buff';
        }
      }
      break;
    }
    case 'on_reveal_buff_self_per_empty_slot': {
      const empty = 4 - allies.length;
      if (empty > 0) {
        bc.permanentBonus += empty * 2;
        addPop(step.laneIndex, step.owner, `+${empty * 2} Union!`, 'amber');
        effectKind = 'buff';
      }
      break;
    }
    case 'on_reveal_steal_1_from_enemies': {
      const rev = enemies.filter((e) => e.revealed);
      let stolen = 0;
      const prot = isLaneProtected(loc, enemyOwner);
      for (const en of rev) {
        if (!prot) en.permanentBonus -= 1;
        stolen += 1;
      }
      if (stolen > 0) {
        bc.permanentBonus += stolen;
        addPop(step.laneIndex, step.owner, `Drain +${stolen}`, 'emerald');
        effectKind = 'buff';
      }
      break;
    }
    case 'on_reveal_lock_lane_next': {
      bc.permanentBonus += 3;
      loc.lockedForPlayer = true;
      loc.lockedForAi = true;
      addPop(step.laneIndex, step.owner, 'Locked! +3', 'sky');
      effectKind = 'buff';
      break;
    }
    default:
      break;
  }

  recomputeOngoing(state.locations);
  return { nextState: state, pops, effectKind };
}

export function finalizeTurnAfterReveals(inputState: GameState): {
  nextState: GameState;
  pops: FloatingPop[];
} {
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

  if (state.turn >= state.maxTurns) {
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
        ? `Victory ${pLanes}-${aLanes} (${pTotal} vs ${aTotal} Power)`
        : winner === 'ai'
        ? `Defeat ${pLanes}-${aLanes} (${pTotal} vs ${aTotal} Power)`
        : `Draw ${pLanes}-${aLanes} (${pTotal} Power)`
    );
    return { nextState: state, pops };
  }

  // Advance turn
  state.turn += 1;
  state.phase = 'playing';
  state.priority = computePriority(state.locations);

  if (state.turn === 6 && state.cubes < 2) {
    state.cubes = 2;
  }

  state.playerEnergy = state.turn + 4 + state.playerBonusNextTurn;
  state.playerBonusNextTurn = 0;

  if (state.turn === 2 || state.turn === 3) {
    const locIdx = state.turn - 1;
    state.locations[locIdx].revealed = true;
    const loc = state.locations[locIdx];
    if (loc.def.id === 'hage_village') {
      if (state.playerHand.length < 7 && state.playerDeck.length > 0) state.playerHand.push(state.playerDeck.shift()!);
      if (state.aiHand.length < 7 && state.aiDeck.length > 0) state.aiHand.push(state.aiDeck.shift()!);
    } else if (loc.def.id === 'mana_zone') {
      state.playerEnergy += 1;
    } else if (loc.def.id === 'grimoire_tower') {
      state.playerHand = state.playerHand.map((c) => ({ ...c, power: c.power + 1 }));
      state.aiHand = state.aiHand.map((c) => ({ ...c, power: c.power + 1 }));
    }
  }

  if (state.playerHand.length < 7 && state.playerDeck.length > 0) state.playerHand.push(state.playerDeck.shift()!);
  if (state.aiHand.length < 7 && state.aiDeck.length > 0) state.aiHand.push(state.aiDeck.shift()!);

  return { nextState: state, pops };
}

