import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { BoardCard, CardDef, FloatingPop, LocationState } from '../types/game';
import { getCardDisplayPower, getLanePower } from '../engine/gameEngine';
import { CardView } from './CardView';

interface LocationLaneProps {
  index: number;
  loc: LocationState;
  turn: number;
  canDrop: boolean;
  pops: FloatingPop[];
  onDropCard: (laneIndex: number) => void;
  onUnstageCard: (laneIndex: number, instanceId: string) => void;
  onInspectCard: (card: CardDef, displayPower?: number) => void;
}

export const LocationLane: React.FC<LocationLaneProps> = ({
  index,
  loc,
  turn,
  canDrop,
  pops,
  onDropCard,
  onUnstageCard,
  onInspectCard,
}) => {
  const [dragOver, setDragOver] = useState(false);

  const playerPower = getLanePower(loc, 'player');
  const aiPower = getLanePower(loc, 'ai');
  const playerWinning = playerPower > aiPower;
  const aiWinning = aiPower > playerPower;

  const isLocked =
    Boolean(loc.lockedForPlayer) ||
    (loc.revealed && loc.def.id === 'witches_forest' && turn > 4);

  const renderSlotGrid = (cards: BoardCard[], owner: 'player' | 'ai') => {
    const slots = [0, 1, 2, 3];
    return (
      <div className="grid grid-cols-2 gap-1.5 justify-items-center">
        {slots.map((slotIdx) => {
          const bc = cards[slotIdx];
          if (!bc) {
            return (
              <div
                key={slotIdx}
                className="w-[66px] h-[90px] sm:w-[74px] sm:h-[102px] rounded-xl border border-sky-300/20 bg-indigo-950/40 shadow-inner"
              />
            );
          }
          return (
            <CardView
              key={bc.instanceId}
              card={bc.card}
              displayPower={getCardDisplayPower(bc)}
              revealed={bc.revealed}
              staged={bc.stagedThisTurn}
              justRevealed={bc.justRevealed}
              compact
              onClick={(e) => {
                if (owner === 'player' && bc.stagedThisTurn) {
                  e.stopPropagation();
                  onUnstageCard(index, bc.instanceId);
                }
              }}
              onDoubleClick={(e) => {
                if (bc.revealed) {
                  e.stopPropagation();
                  onInspectCard(bc.card, getCardDisplayPower(bc));
                }
              }}
            />
          );
        })}
      </div>
    );
  };

  return (
    <div
      onDragOver={(e) => {
        if (!canDrop || isLocked || loc.playerCards.length >= 4) return;
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (canDrop && !isLocked && loc.playerCards.length < 4) {
          onDropCard(index);
        }
      }}
      onClick={() => {
        if (canDrop && !isLocked && loc.playerCards.length < 4) {
          onDropCard(index);
        }
      }}
      className={`relative flex flex-col items-center justify-between rounded-2xl px-1.5 py-2 transition-all duration-200 ${
        dragOver
          ? 'bg-amber-400/20 ring-2 ring-amber-400 shadow-[0_0_25px_rgba(251,191,36,0.4)]'
          : canDrop && !isLocked && loc.playerCards.length < 4
          ? 'bg-sky-400/10 ring-1 ring-sky-300/60 hover:ring-amber-400 cursor-pointer'
          : 'bg-indigo-950/35 border border-white/10'
      }`}
    >
      {/* Floating Pops */}
      <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-1">
        {pops.map((p) => (
          <div
            key={p.id}
            className={`animate-float-pop px-2.5 py-0.5 rounded-full text-xs font-black shadow-lg border ${
              p.color === 'emerald'
                ? 'bg-emerald-400 text-slate-950 border-emerald-100'
                : p.color === 'rose'
                ? 'bg-rose-600 text-white border-rose-200'
                : p.color === 'sky'
                ? 'bg-sky-400 text-slate-950 border-sky-100'
                : 'bg-amber-400 text-slate-950 border-amber-100'
            }`}
          >
            {p.text}
          </div>
        ))}
      </div>

      {/* AI 2x2 Grid */}
      {renderSlotGrid(loc.aiCards, 'ai')}

      {/* Iconic Marvel Snap Location Plaque with Attached Top/Bottom Power Counters */}
      <div className="relative my-3 w-full">
        {/* AI Power Badge (Top Edge of Plaque) */}
        <div className="flex justify-center -mb-2.5 relative z-10">
          <div
            className={`min-w-[34px] px-2 py-0.5 rounded-full text-xs font-black text-center border-2 transition-all ${
              aiWinning
                ? 'bg-gradient-to-b from-amber-300 to-orange-600 text-slate-950 border-amber-100 shadow-[0_0_14px_rgba(245,158,11,0.8)] scale-110'
                : 'bg-slate-900 text-slate-300 border-slate-600'
            }`}
          >
            {aiPower}
          </div>
        </div>

        {/* Location Plaque */}
        <div
          className={`w-full rounded-xl border-2 px-2 py-3 text-center bg-gradient-to-b shadow-[0_8px_20px_rgba(0,0,0,0.75)] ${
            loc.revealed
              ? loc.def.accent
              : 'from-slate-800/90 to-slate-950 border-slate-600/70'
          }`}
        >
          <div className="flex items-center justify-center gap-1">
            {isLocked && <Lock className="w-3 h-3 text-rose-400 shrink-0" />}
            <span className="font-display font-black text-[10px] sm:text-[11px] uppercase tracking-wide leading-tight text-white drop-shadow">
              {loc.revealed ? loc.def.name : `Turn ${index + 1}`}
            </span>
          </div>
          <p className="mt-0.5 text-[9.5px] sm:text-[10px] leading-tight text-slate-100/90 line-clamp-2 min-h-[26px] flex items-center justify-center">
            {loc.revealed ? loc.def.description : 'Unrevealed Location'}
          </p>
        </div>

        {/* Player Power Badge (Bottom Edge of Plaque) */}
        <div className="flex justify-center -mt-2.5 relative z-10">
          <div
            className={`min-w-[34px] px-2 py-0.5 rounded-full text-xs font-black text-center border-2 transition-all ${
              playerWinning
                ? 'bg-gradient-to-b from-amber-300 to-orange-600 text-slate-950 border-amber-100 shadow-[0_0_14px_rgba(245,158,11,0.8)] scale-110'
                : 'bg-slate-900 text-slate-300 border-slate-600'
            }`}
          >
            {playerPower}
          </div>
        </div>
      </div>

      {/* Player 2x2 Grid */}
      {renderSlotGrid(loc.playerCards, 'player')}
    </div>
  );
};
