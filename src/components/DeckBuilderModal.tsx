import React, { useState } from 'react';
import { X, Check, Sparkles, Swords, Shield, Shuffle } from 'lucide-react';
import { ALL_CARDS, DEFAULT_HERO_DECK_IDS, DEFAULT_VILLAIN_DECK_IDS, generateRandomMixedDeckIds } from '../data/cards';
import { CardDef, Faction } from '../types/game';
import { CardView } from './CardView';

interface DeckBuilderModalProps {
  currentDeckIds: string[];
  onSaveDeck: (ids: string[]) => void;
  onClose: () => void;
}

export const DeckBuilderModal: React.FC<DeckBuilderModalProps> = ({
  currentDeckIds,
  onSaveDeck,
  onClose,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(currentDeckIds);
  const [filter, setFilter] = useState<'all' | Faction>('all');
  const [inspected, setInspected] = useState<CardDef>(ALL_CARDS[0]);

  const toggleCard = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((x) => x !== id));
    } else if (selectedIds.length < 12) {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const filtered = ALL_CARDS.filter((c) => filter === 'all' || c.faction === filter);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl max-h-[90vh] bg-slate-950 border border-amber-500/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10 bg-slate-900/70">
          <div>
            <h2 className="font-display font-bold text-lg text-amber-300 flex items-center gap-2">
              <Sparkles className="w-5 h-5" /> Card Inventory & Deck (50 Cards)
            </h2>
            <p className="text-xs text-slate-400">
              Mix Heroes & Villains in 1 team! Selected: {selectedIds.length}/12
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setSelectedIds(generateRandomMixedDeckIds(12))}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/40 hover:bg-amber-500/30 flex items-center gap-1 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" /> Random Mix
            </button>
            <button
              onClick={() => setSelectedIds(DEFAULT_HERO_DECK_IDS)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-500/20 text-sky-300 border border-sky-400/30 hover:bg-sky-500/30 flex items-center gap-1 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" /> Heroes
            </button>
            <button
              onClick={() => setSelectedIds(DEFAULT_VILLAIN_DECK_IDS)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-400/30 hover:bg-rose-500/30 flex items-center gap-1 cursor-pointer"
            >
              <Swords className="w-3.5 h-3.5" /> Villains
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-white/5 bg-slate-900/40">
          {(['all', 'hero', 'villain'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider transition ${
                filter === f
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {f === 'all' ? 'All (50)' : f === 'hero' ? 'Clover Heroes (25)' : 'Devils & Villains (25)'}
            </button>
          ))}
        </div>

        {/* Main Body */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* Grid */}
          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3 justify-items-center">
            {filtered.map((card) => {
              const inDeck = selectedIds.includes(card.id);
              return (
                <div key={card.id} className="relative">
                  <CardView
                    card={card}
                    selected={inDeck}
                    onClick={() => {
                      setInspected(card);
                      toggleCard(card.id);
                    }}
                    onMouseEnter={() => setInspected(card)}
                  />
                  {inDeck && (
                    <div className="absolute -top-1.5 -right-1.5 z-30 w-6 h-6 rounded-full bg-emerald-500 border-2 border-slate-950 flex items-center justify-center text-slate-950 shadow">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Inspector */}
          <div className="w-full md:w-72 border-t md:border-t-0 md:border-l border-white/10 bg-slate-900/60 p-4 flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <img
                src={inspected.image}
                alt={inspected.name}
                className="w-20 h-28 rounded-xl object-cover object-top border border-amber-400/40"
              />
              <div>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    inspected.faction === 'hero'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {inspected.faction === 'hero' ? 'Clover Kingdom' : 'Spade / Devil'}
                </span>
                <h3 className="font-display font-bold text-base text-white mt-1">
                  {inspected.name}
                </h3>
                <p className="text-xs text-slate-400">{inspected.title}</p>
                <div className="mt-1.5 flex items-center gap-2 text-xs font-bold">
                  <span className="text-sky-400">Cost {inspected.cost}</span>
                  <span className="text-slate-600">•</span>
                  <span className="text-amber-400">Power {inspected.power}</span>
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-200 bg-black/30 rounded-xl p-3 border border-white/5">
              {inspected.description}
            </p>
            <div className="mt-auto pt-2 flex flex-col gap-2">
              <button
                disabled={selectedIds.length !== 12}
                onClick={() => {
                  onSaveDeck(selectedIds);
                  onClose();
                }}
                className={`w-full py-2.5 rounded-xl font-bold text-sm transition ${
                  selectedIds.length === 12
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 hover:brightness-110 shadow-lg'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {selectedIds.length === 12
                  ? 'Save Deck & Start New Match'
                  : `Pick ${12 - selectedIds.length} more card(s)`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

