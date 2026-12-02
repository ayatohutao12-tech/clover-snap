import React from 'react';
import { CardDef } from '../types/game';

interface CardViewProps {
  card: CardDef;
  displayPower?: number;
  revealed?: boolean;
  staged?: boolean;
  justRevealed?: boolean;
  playable?: boolean;
  selected?: boolean;
  compact?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  onDoubleClick?: (e: React.MouseEvent) => void;
  onMouseEnter?: () => void;
  onDragStart?: (e: React.DragEvent) => void;
}

export const CardView: React.FC<CardViewProps> = ({
  card,
  displayPower,
  revealed = true,
  staged = false,
  justRevealed = false,
  playable = false,
  selected = false,
  compact = false,
  onClick,
  onDoubleClick,
  onMouseEnter,
  onDragStart,
}) => {
  const power = displayPower ?? card.power;
  const isBuffed = power > card.power;
  const isDebuffed = power < card.power;

  if (!revealed) {
    return (
      <div
        onClick={onClick}
        className={`relative rounded-xl overflow-hidden border-2 transition-all duration-200 flex items-center justify-center bg-gradient-to-br from-[#171c36] via-[#0c0f1f] to-[#1a102b] shadow-[0_6px_14px_rgba(0,0,0,0.7)] ${
          compact ? 'w-[66px] h-[90px] sm:w-[74px] sm:h-[102px]' : 'w-20 h-28'
        } ${
          staged
            ? 'border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.55)] cursor-pointer hover:scale-105'
            : 'border-indigo-500/40'
        }`}
        title={staged ? 'Tap to return to hand' : 'Hidden Card'}
      >
        <div className="absolute inset-1 rounded-lg border border-amber-400/25 flex flex-col items-center justify-center bg-[radial-gradient(circle,rgba(251,191,36,0.12)_0%,transparent_70%)]">
          <div className="w-7 h-7 rounded-full border-2 border-amber-400/60 bg-amber-500/15 flex items-center justify-center text-amber-300 text-sm font-display font-black shadow-inner">
            ♣
          </div>
          {staged && (
            <span className="mt-1 text-[8px] font-black uppercase tracking-widest text-amber-300">
              Undo
            </span>
          )}
        </div>
      </div>
    );
  }

  const sizeClass = compact
    ? 'w-[66px] h-[90px] sm:w-[74px] sm:h-[102px]'
    : 'w-[76px] h-[106px] sm:w-[86px] sm:h-[120px]';

  const frameColor =
    card.faction === 'hero'
      ? 'border-amber-400/80 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.25),0_6px_16px_rgba(0,0,0,0.75)]'
      : 'border-rose-500/80 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2),0_6px_16px_rgba(0,0,0,0.75)]';

  return (
    <div
      draggable={Boolean(onDragStart)}
      onDragStart={onDragStart}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onMouseEnter={onMouseEnter}
      className={`group relative rounded-xl overflow-visible select-none transition-all duration-200 ${sizeClass} ${
        justRevealed ? 'animate-card-reveal' : ''
      } ${
        selected
          ? '-translate-y-4 scale-110 z-30 drop-shadow-[0_0_20px_rgba(251,191,36,0.9)]'
          : playable
          ? 'hover:-translate-y-3 hover:scale-105 cursor-grab active:cursor-grabbing drop-shadow-[0_0_10px_rgba(56,189,248,0.45)]'
          : 'cursor-pointer hover:scale-105'
      }`}
    >
      {/* Inner Clipped Card Art & Frame */}
      <div className={`w-full h-full rounded-xl overflow-hidden border-2 bg-slate-900 relative ${frameColor}`}>
        <img
          src={card.image}
          alt={card.name}
          loading="lazy"
          className="w-full h-full object-cover object-top pointer-events-none"
        />
        <div className="absolute inset-0 card-shine opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black via-black/60 to-transparent pointer-events-none" />

        {/* Stylized Nameplate */}
        <div className="absolute inset-x-0 bottom-0 px-1 pb-1 text-center pointer-events-none">
          <div
            className={`font-display font-black uppercase tracking-tight leading-none text-white drop-shadow-[0_2px_3px_rgba(0,0,0,1)] truncate ${
              compact ? 'text-[8.5px]' : 'text-[9.5px]'
            }`}
          >
            {card.name}
          </div>
        </div>
      </div>

      {/* Marvel Snap Hexagonal Energy Cost (Top-Left) */}
      <div
        style={{ clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)' }}
        className={`absolute -top-1.5 -left-1.5 z-10 flex items-center justify-center font-black bg-gradient-to-b from-sky-300 via-sky-500 to-blue-800 text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
          compact ? 'w-5 h-5 text-[10px]' : 'w-6 h-6 text-xs'
        }`}
      >
        {card.cost}
      </div>

      {/* Marvel Snap Power Badge (Top-Right) */}
      <div
        style={{ clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)' }}
        className={`absolute -top-1.5 -right-1.5 z-10 flex items-center justify-center font-black drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
          compact ? 'w-5 h-5 text-[10px]' : 'w-6 h-6 text-xs'
        } ${
          isBuffed
            ? 'bg-gradient-to-b from-emerald-300 via-emerald-500 to-green-800 text-slate-950'
            : isDebuffed
            ? 'bg-gradient-to-b from-rose-400 via-rose-600 to-red-900 text-white'
            : 'bg-gradient-to-b from-amber-300 via-orange-500 to-orange-700 text-slate-950'
        }`}
      >
        {power}
      </div>
    </div>
  );
};
