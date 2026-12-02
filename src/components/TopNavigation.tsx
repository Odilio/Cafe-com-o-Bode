import React from 'react';
import { BookOpen, Compass, Pause, Volume2, VolumeX } from 'lucide-react';
import { getEpisode, getPortalForEpisode } from '../game/dramaturgia';
import { EpisodeId, PerspectiveId } from '../game/types';

interface TopNavigationProps {
  perspective: PerspectiveId;
  activeEpisodeId: EpisodeId;
  journalCount: number;
  muted: boolean;
  hasCoffee: boolean;
  coffeeName?: string;
  onSelectPerspective: (p: PerspectiveId) => void;
  onOpenPortalMap: () => void;
  onOpenJournal: () => void;
  onToggleMute: () => void;
  onOpenPause: () => void;
}

const PERSPECTIVES: { id: PerspectiveId; label: string; keyHint: string }[] = [
  { id: 'sala', label: 'Sala', keyHint: '1' },
  { id: 'bancada', label: 'Bancada', keyHint: '2' },
  { id: 'mesa', label: 'Mesa Viva', keyHint: '3' },
  { id: 'limiar', label: 'Limiar', keyHint: '4' },
];

export const TopNavigation: React.FC<TopNavigationProps> = ({
  perspective,
  activeEpisodeId,
  journalCount,
  muted,
  hasCoffee,
  coffeeName,
  onSelectPerspective,
  onOpenPortalMap,
  onOpenJournal,
  onToggleMute,
  onOpenPause,
}) => {
  const activeEp = getEpisode(activeEpisodeId);
  const activePortal = getPortalForEpisode(activeEpisodeId);
  const navBadgeLabel =
    activeEp.kind === 'ruptura' ? activeEp.codeLabel : `Portal ${activePortal.roman}`;

  return (
    <header
      className="fixed top-0 left-0 right-0 z-30 flex items-center justify-between gap-4 px-4 sm:px-6 h-14 border-b border-[#c8964e]/25 pointer-events-auto"
      style={{
        background:
          'linear-gradient(180deg, rgba(14, 9, 6, 0.94) 0%, rgba(20, 13, 8, 0.86) 100%)',
      }}
    >
      {/* Left: Discreet World Title + Current Coffee Indicator (plain unboxed text) */}
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        <span className="font-display text-lg sm:text-xl font-semibold tracking-wide text-[#f0e3ca] whitespace-nowrap">
          Café com o Bode
        </span>
        {hasCoffee && coffeeName && (
          <span className="hidden lg:inline-block text-xs text-[#cbb899] truncate max-w-[180px]">
            · {coffeeName}
          </span>
        )}
      </div>

      {/* Center: The 4 Connected Perspectives */}
      <nav aria-label="Perspectivas da Cafeteria" className="flex items-center gap-1 sm:gap-2">
        {PERSPECTIVES.map((item) => {
          const active = perspective === item.id;
          return (
            <button
              key={item.id}
              type="button"
              tabIndex={-1}
              aria-current={active ? 'page' : undefined}
              onClick={(e) => {
                e.currentTarget.blur();
                onSelectPerspective(item.id);
              }}
              className={`px-3 sm:px-4 py-1.5 text-sm font-medium rounded-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 border ${
                active
                  ? 'bg-[#2e1e13] text-[#f5e7cc] border-[#d49b4b]/65'
                  : 'bg-transparent text-[#c2b197] border-transparent hover:text-[#f3e6ce] hover:bg-[#22160e]/70'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Right: Nigredo Dramaturgia + Caderno do Porão + Utility Controls */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenPortalMap();
          }}
          aria-label="Abrir Mapa de Nigredo (Xícaras 001–036 e Rupturas I–II)"
          className="flex items-center gap-2 px-3 py-1.5 text-sm text-[#e8dac1] bg-[#21150d] hover:bg-[#301f13] border border-[#c8964e]/35 rounded-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Compass className="w-4 h-4 text-[#d49b4b]" aria-hidden="true" />
          <span className="hidden sm:inline">{navBadgeLabel}</span>
          {activeEp.kind === 'xicara' && (
            <span className="text-xs text-[#d49b4b] tabular-nums">{activeEp.codeLabel}</span>
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenJournal();
          }}
          aria-label="Abrir Caderno do Porão"
          className="flex items-center gap-2 px-3 py-1.5 text-sm text-[#e8dac1] bg-[#21150d] hover:bg-[#301f13] border border-[#c8964e]/35 rounded-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-4 h-4 text-[#d49b4b]" aria-hidden="true" />
          <span className="hidden sm:inline">Caderno</span>
          {journalCount > 0 && (
            <span className="text-xs text-[#d49b4b] tabular-nums">({journalCount})</span>
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Ativar som ambiente' : 'Silenciar som ambiente'}
          title={muted ? 'Ativar som [M]' : 'Silenciar [M]'}
          className="flex items-center justify-center w-9 h-9 text-[#d6c5aa] bg-[#1a110b] hover:bg-[#2a1b11] border border-[#c8964e]/25 rounded-sm transition-colors duration-150 cursor-pointer shrink-0"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#d49b4b]" />}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenPause();
          }}
          aria-label="Pausa e opções"
          title="Pausa [Esc]"
          className="flex items-center justify-center w-9 h-9 text-[#d6c5aa] bg-[#1a110b] hover:bg-[#2a1b11] border border-[#c8964e]/25 rounded-sm transition-colors duration-150 cursor-pointer shrink-0"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
