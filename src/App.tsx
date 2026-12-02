import React, { useRef, useState } from 'react';
import {
  Flag,
  Layers,
  RotateCcw,
  Shuffle,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { generateRandomMixedDeckIds } from './data/cards';
import {
  createInitialGameState,
  stageAiMoves,
  stagePlayerCard,
  unstagePlayerCard,
} from './engine/gameEngine';
import {
  finalizeTurnAfterReveals,
  getRevealQueue,
  revealSingleCard,
} from './engine/revealStepper';
import { CardDef, FloatingPop, GameState } from './types/game';
import { CardView } from './components/CardView';
import { LocationLane } from './components/LocationLane';
import { DeckBuilderModal } from './components/DeckBuilderModal';
import { sfx } from './utils/sfx';

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

export function App() {
  const [playerDeckIds, setPlayerDeckIds] = useState<string[]>(() => generateRandomMixedDeckIds(12));
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState(playerDeckIds, generateRandomMixedDeckIds(12))
  );
  const [selectedHandIdx, setSelectedHandIdx] = useState<number | null>(null);
  const [draggedHandIdx, setDraggedHandIdx] = useState<number | null>(null);
  const [pops, setPops] = useState<FloatingPop[]>([]);
  const [zoomedCard, setZoomedCard] = useState<{ card: CardDef; power?: number } | null>(null);
  const [showDeckModal, setShowDeckModal] = useState(false);
  const [snapBanner, setSnapBanner] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const matchTokenRef = useRef(0);

  const toggleMute = () => {
    sfx.muted = !muted;
    setMuted(!muted);
  };

  const triggerSnapBanner = (text: string) => {
    setSnapBanner(text);
    setTimeout(() => setSnapBanner(null), 1300);
  };

  const startNewMatch = (customDeckIds?: string[], randomize = false) => {
    matchTokenRef.current += 1;
    const deck = randomize ? generateRandomMixedDeckIds(12) : (customDeckIds ?? playerDeckIds);
    if (randomize) setPlayerDeckIds(deck);
    setGameState(createInitialGameState(deck, generateRandomMixedDeckIds(12)));
    setSelectedHandIdx(null);
    setDraggedHandIdx(null);
    setPops([]);
    setZoomedCard(null);
  };

  const handlePlaceToLane = (laneIndex: number) => {
    const idx = draggedHandIdx ?? selectedHandIdx;
    if (idx === null) return;
    sfx.playPlace();
    setGameState((prev) => stagePlayerCard(prev, idx, laneIndex));
    setSelectedHandIdx(null);
    setDraggedHandIdx(null);
  };

  const handleUnstage = (laneIndex: number, instanceId: string) => {
    sfx.playPick();
    setGameState((prev) => unstagePlayerCard(prev, laneIndex, instanceId));
  };

  const handleEndTurn = async () => {
    if (gameState.phase !== 'playing') return;
    const token = matchTokenRef.current;
    sfx.playEndTurn();
    setSelectedHandIdx(null);
    setDraggedHandIdx(null);

    let current: GameState = { ...stageAiMoves(gameState), phase: 'revealing' };
    if (current.aiSnapped && !gameState.aiSnapped) {
      sfx.playSnap();
      triggerSnapBanner('OPPONENT SNAPPED!');
    }
    setGameState(current);

    const queue = getRevealQueue(current);
    if (queue.length > 0) {
      await sleep(280);
    }

    for (const step of queue) {
      if (matchTokenRef.current !== token) return;
      const { nextState, pops: newPops, effectKind } = revealSingleCard(current, step);
      current = nextState;
      setGameState(current);
      sfx.playFlip();
      if (effectKind === 'buff') setTimeout(() => sfx.playBuff(), 90);
      else if (effectKind === 'debuff') setTimeout(() => sfx.playDebuff(), 90);

      if (newPops.length > 0) {
        setPops((prev) => [...prev, ...newPops]);
        setTimeout(() => {
          setPops((prev) => prev.filter((p) => !newPops.some((np) => np.id === p.id)));
        }, 1150);
      }
      await sleep(430);
    }

    if (matchTokenRef.current !== token) return;
    const { nextState: finalized, pops: eotPops } = finalizeTurnAfterReveals(current);
    setGameState(finalized);
    if (eotPops.length > 0) {
      setPops((prev) => [...prev, ...eotPops]);
      setTimeout(() => {
        setPops((prev) => prev.filter((p) => !eotPops.some((ep) => ep.id === p.id)));
      }, 1150);
    }
    if (finalized.phase === 'ended') {
      if (finalized.winner === 'player') sfx.playVictory();
      else if (finalized.winner === 'ai') sfx.playDefeat();
    }
  };

  const handleSnap = () => {
    if (gameState.phase !== 'playing' || gameState.playerSnapped) return;
    sfx.playSnap();
    triggerSnapBanner('SNAP!');
    setGameState((prev) => ({
      ...prev,
      playerSnapped: true,
      cubes: Math.min(8, prev.cubes * 2),
    }));
  };

  const handleRetreat = () => {
    if (gameState.phase !== 'playing') return;
    sfx.playDefeat();
    setGameState((prev) => ({
      ...prev,
      phase: 'ended',
      winner: 'ai',
      retreatedBy: 'player',
    }));
  };

  const activeHandIdx = draggedHandIdx ?? selectedHandIdx;
  const activeHandCard = activeHandIdx !== null ? gameState.playerHand[activeHandIdx] : null;
  const canDropAnywhere =
    Boolean(activeHandCard) &&
    gameState.phase === 'playing' &&
    (activeHandCard?.cost ?? 99) <= gameState.playerEnergy;

  return (
    <div className="min-h-screen w-full bg-[radial-gradient(ellipse_at_50%_20%,#26337a_0%,#121738_50%,#090c1e_100%)] text-white flex justify-center overflow-hidden">
      {/* Centered Marvel Snap Vertical Arena */}
      <div className="w-full max-w-[560px] min-h-screen flex flex-col justify-between px-2.5 sm:px-4 py-2.5 relative bg-[radial-gradient(circle_at_50%_45%,rgba(99,102,241,0.18)_0%,rgba(56,189,248,0.08)_45%,transparent_75%)] border-x border-sky-300/15 shadow-[0_0_90px_rgba(30,58,138,0.45)]">
        {/* Dramatic SNAP! Flash Banner */}
        {snapBanner && (
          <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
            <div className="px-10 py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-300 to-orange-500 text-slate-950 font-display font-black text-4xl sm:text-5xl tracking-widest shadow-[0_0_60px_rgba(245,158,11,0.95)] animate-bounce border-4 border-white">
              {snapBanner}
            </div>
          </div>
        )}

        {/* TOP HUD: Opponent | Cosmic Cube | Player & Tools */}
        <header className="flex items-center justify-between gap-2 pt-0.5 pb-1">
          {/* Opponent Nameplate + Fanned Mini Hand */}
          <div className="flex items-center gap-2">
            <div
              className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 border transition-all ${
                gameState.priority === 'ai'
                  ? 'bg-indigo-950/90 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.45)]'
                  : 'bg-indigo-950/70 border-sky-300/20'
              }`}
              title={gameState.priority === 'ai' ? 'Opponent reveals first' : 'Opponent'}
            >
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-rose-500 to-purple-950 flex items-center justify-center text-xs font-black border border-rose-300/40">
                😈
              </div>
              <div className="leading-tight">
                <div className="text-[11px] font-bold text-rose-200">Dark Triad</div>
                <div className="text-[9px] text-sky-200/75">Deck {gameState.aiDeck.length}</div>
              </div>
            </div>

            {/* Opponent Fanned Card-Backs */}
            <div className="hidden xs:flex sm:flex items-center -space-x-2">
              {gameState.aiHand.map((_, i) => (
                <div
                  key={i}
                  className="w-4 h-6 rounded-[4px] border border-amber-400/50 bg-gradient-to-br from-indigo-800 to-purple-950 shadow-md"
                />
              ))}
            </div>
          </div>

          {/* Floating Cosmic Cube (SNAP Button) */}
          <button
            onClick={handleSnap}
            disabled={gameState.playerSnapped || gameState.phase !== 'playing'}
            className={`group relative flex flex-col items-center justify-center w-16 h-14 rounded-2xl border-2 transition-all cursor-pointer ${
              gameState.playerSnapped
                ? 'bg-amber-500/20 border-amber-400 animate-snap-pulse cursor-default'
                : 'bg-gradient-to-b from-sky-500/30 to-indigo-950/90 border-sky-300/70 hover:scale-110 hover:border-amber-300 shadow-[0_0_24px_rgba(56,189,248,0.45)]'
            }`}
            title="Click to SNAP (Double Cubes!)"
          >
            <span className="text-lg font-display font-black leading-none text-amber-300 drop-shadow">
              {gameState.cubes}
            </span>
            <span className="text-[8px] font-black uppercase tracking-widest text-sky-200 mt-0.5">
              {gameState.playerSnapped ? 'SNAPPED' : 'SNAP!'}
            </span>
          </button>

          {/* Player Nameplate + Quick Buttons */}
          <div className="flex items-center gap-1.5">
            <div
              className={`hidden sm:flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 border transition-all ${
                gameState.priority === 'player'
                  ? 'bg-slate-900/90 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.45)]'
                  : 'bg-slate-900/70 border-white/10'
              }`}
              title={gameState.priority === 'player' ? 'You reveal first!' : 'You'}
            >
              <span className="text-[11px] font-bold text-sky-200">You</span>
            </div>

            <button
              onClick={() => setShowDeckModal(true)}
              className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-sky-300 transition cursor-pointer"
              title="Card Inventory & Deck (50)"
            >
              <Layers className="w-4 h-4" />
            </button>
            <button
              onClick={() => startNewMatch(undefined, true)}
              className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-amber-300 transition cursor-pointer"
              title="New Match + Random Mix Deck (Hero & Villain)"
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button
              onClick={toggleMute}
              className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-slate-300 transition cursor-pointer"
              title={muted ? 'Unmute SFX' : 'Mute SFX'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={() => startNewMatch()}
              className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-slate-300 transition cursor-pointer"
              title="Restart Match (Same Deck)"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* CENTER: 3 LOCATION LANES */}
        <main className="flex-1 flex flex-col justify-center py-1">
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
            {gameState.locations.map((loc, idx) => (
              <LocationLane
                key={loc.def.id + idx}
                index={idx}
                loc={loc}
                turn={gameState.turn}
                canDrop={canDropAnywhere}
                pops={pops.filter((p) => p.laneIndex === idx)}
                onDropCard={handlePlaceToLane}
                onUnstageCard={handleUnstage}
                onInspectCard={(card, power) => setZoomedCard({ card, power })}
              />
            ))}
          </div>
        </main>

        {/* BOTTOM HUD: Hand + Energy Orb + Retreat / End Turn */}
        <footer className="flex flex-col gap-2 pt-1 pb-1">
          {/* Fanned Hand */}
          <div className="flex items-center justify-center -space-x-2 sm:-space-x-1.5 px-2 py-1 overflow-x-auto min-h-[126px]">
            {gameState.playerHand.map((card, idx) => {
              const playable =
                gameState.phase === 'playing' && card.cost <= gameState.playerEnergy;
              const isSelected = selectedHandIdx === idx;
              return (
                <CardView
                  key={`${card.id}_${idx}`}
                  card={card}
                  playable={playable}
                  selected={isSelected}
                  onClick={() => {
                    if (!playable) return;
                    sfx.playPick();
                    setSelectedHandIdx(isSelected ? null : idx);
                  }}
                  onDoubleClick={() => {
                    setZoomedCard({ card });
                  }}
                  onDragStart={(e) => {
                    if (!playable) {
                      e.preventDefault();
                      return;
                    }
                    sfx.playPick();
                    setDraggedHandIdx(idx);
                    setSelectedHandIdx(idx);
                  }}
                />
              );
            })}
            {gameState.playerHand.length === 0 && (
              <span className="text-xs text-slate-500 italic">No cards in hand</span>
            )}
          </div>

          {/* Action Dock: Retreat | Energy Orb | End Turn */}
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              onClick={handleRetreat}
              disabled={gameState.phase !== 'playing'}
              className="px-3.5 py-2.5 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/40 text-rose-200 text-xs font-black tracking-wide flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40"
            >
              <Flag className="w-3.5 h-3.5" />
              Retreat
            </button>

            {/* Glowing Blue Energy Orb */}
            <div className="w-14 h-14 -mt-3 rounded-full bg-gradient-to-b from-sky-300 via-sky-500 to-blue-800 border-2 border-sky-100 shadow-[0_0_24px_rgba(56,189,248,0.8)] flex flex-col items-center justify-center">
              <span className="text-2xl font-black leading-none drop-shadow">
                {gameState.playerEnergy}
              </span>
            </div>

            <button
              onClick={handleEndTurn}
              disabled={gameState.phase !== 'playing'}
              className="px-5 py-2.5 rounded-xl font-display font-black text-xs sm:text-sm tracking-wider bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 text-slate-950 border-2 border-white/70 shadow-[0_0_20px_rgba(56,189,248,0.55)] hover:brightness-110 active:scale-95 transition cursor-pointer disabled:opacity-40"
            >
              {gameState.phase === 'revealing'
                ? 'REVEALING...'
                : `END TURN ${gameState.turn}/${gameState.maxTurns}`}
            </button>
          </div>
        </footer>
      </div>

      {/* CARD ZOOM INSPECTOR MODAL */}
      {zoomedCard && (
        <div
          onClick={() => setZoomedCard(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-3xl bg-slate-950 border-2 border-amber-400/60 overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.9)]"
          >
            <div className="relative h-80 bg-slate-900">
              <img
                src={zoomedCard.card.image}
                alt={zoomedCard.card.name}
                className="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950 to-transparent" />
              <button
                onClick={() => setZoomedCard(null)}
                className="absolute top-3 right-3 p-1.5 rounded-full bg-black/60 text-white hover:bg-black"
              >
                <X className="w-4 h-4" />
              </button>
              <div
                style={{ clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)' }}
                className="absolute top-3 left-3 w-9 h-9 flex items-center justify-center font-black text-base bg-gradient-to-b from-sky-300 to-blue-800 text-white"
              >
                {zoomedCard.card.cost}
              </div>
              <div
                style={{ clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)' }}
                className="absolute top-3 right-12 w-9 h-9 flex items-center justify-center font-black text-base bg-gradient-to-b from-amber-300 to-orange-600 text-slate-950"
              >
                {zoomedCard.power ?? zoomedCard.card.power}
              </div>
            </div>
            <div className="p-4 text-center">
              <h3 className="font-display font-black text-xl text-white">
                {zoomedCard.card.name}
              </h3>
              <p className="text-xs text-amber-300 font-semibold">{zoomedCard.card.title}</p>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-200 bg-white/5 rounded-xl p-3 border border-white/10">
                {zoomedCard.card.description}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* MATCH RESULT OVERLAY */}
      {gameState.phase === 'ended' && (
        <div className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-slate-950 border-2 border-amber-400/50 p-6 text-center shadow-2xl">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center mb-3">
              <Trophy
                className={`w-9 h-9 ${
                  gameState.winner === 'player'
                    ? 'text-amber-400'
                    : gameState.winner === 'ai'
                    ? 'text-rose-400'
                    : 'text-sky-400'
                }`}
              />
            </div>
            <h2 className="font-display font-black text-3xl tracking-wider">
              {gameState.winner === 'player'
                ? 'VICTORY!'
                : gameState.winner === 'ai'
                ? gameState.retreatedBy === 'player'
                  ? 'ESCAPED!'
                  : 'DEFEAT'
                : 'TIE!'}
            </h2>
            <p className="mt-1 text-xs text-slate-300">{gameState.logs[0]}</p>
            <div className="mt-4 inline-flex items-center gap-2 px-5 py-2 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 font-black text-base">
              {gameState.winner === 'player'
                ? `+${gameState.cubes} CUBES`
                : gameState.winner === 'ai'
                ? `-${gameState.retreatedBy ? Math.max(1, Math.floor(gameState.cubes / 2)) : gameState.cubes} CUBES`
                : '0 CUBES'}
            </div>

            <div className="mt-6 flex items-center gap-2">
              <button
                onClick={() => setShowDeckModal(true)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition cursor-pointer"
              >
                Inventory
              </button>
              <button
                onClick={() => startNewMatch(undefined, true)}
                className="flex-1 py-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-bold text-sky-200 transition cursor-pointer"
              >
                🎲 Random
              </button>
              <button
                onClick={() => startNewMatch()}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-black hover:brightness-110 transition cursor-pointer"
              >
                Play Again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DECK BUILDER MODAL */}
      {showDeckModal && (
        <DeckBuilderModal
          currentDeckIds={playerDeckIds}
          onSaveDeck={(ids) => {
            setPlayerDeckIds(ids);
            startNewMatch(ids);
          }}
          onClose={() => setShowDeckModal(false)}
        />
      )}
    </div>
  );
}

export default App;
