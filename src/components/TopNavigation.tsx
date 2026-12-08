import React from 'react';
import { BookOpen, EyeOff, Pause, Volume2, VolumeX } from 'lucide-react';
import { PerspectiveId } from '../game/types';

interface TopNavigationProps {
  perspective: PerspectiveId;
  journalCount: number;
  muted: boolean;
  hasCoffee: boolean;
  coffeeName?: string;
  showLimiarTab: boolean;
  hudHidden?: boolean;
  canHideHud?: boolean;
  onSelectPerspective: (p: PerspectiveId) => void;
  onOpenJournal: () => void;
  onToggleMute: () => void;
  onToggleHudHidden?: () => void;
  onOpenPause: () => void;
}

const PERSPECTIVES: { id: PerspectiveId; label: string }[] = [
  { id: 'sala', label: 'Sala' },
  { id: 'bancada', label: 'Bancada' },
  { id: 'mesa', label: 'Mesa Viva' },
  { id: 'limiar', label: 'Limiar' },
];

export const TopNavigation: React.FC<TopNavigationProps> = ({
  perspective,
  journalCount,
  muted,
  hasCoffee,
  coffeeName,
  showLimiarTab,
  hudHidden = false,
  canHideHud = true,
  onSelectPerspective,
  onOpenJournal,
  onToggleMute,
  onToggleHudHidden,
  onOpenPause,
}) => {
  if (hudHidden) return null;

  const visiblePerspectives = PERSPECTIVES.filter(
    (item) => item.id !== 'limiar' || showLimiarTab || perspective === 'limiar'
  );

  return (
    <header
      data-testid="top-navigation"
      className="fixed top-0 left-0 right-0 z-30 flex items-center justify-between gap-2 sm:gap-4 px-2.5 sm:px-6 h-14 border-b border-[#c8964e]/25 pointer-events-auto"
      style={{
        background:
          'linear-gradient(180deg, rgba(14, 9, 6, 0.94) 0%, rgba(20, 13, 8, 0.86) 100%)',
      }}
    >
      {/* Left: Quiet World Title + Current Coffee Name */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
        <span className="hidden md:inline font-display text-lg sm:text-xl font-semibold tracking-wide text-[#f0e3ca] whitespace-nowrap">
          Café com o Bode
        </span>
        <span className="md:hidden font-display text-sm font-semibold tracking-wide text-[#f0e3ca] whitespace-nowrap">
          O Bode
        </span>
        {hasCoffee && coffeeName && (
          <span className="hidden xl:inline-block text-xs text-[#cbb899] truncate max-w-[200px]">
            · {coffeeName}
          </span>
        )}
      </div>

      {/* Center: Connected Perspectives of the Café */}
      <nav aria-label="Perspectivas da Cafeteria" className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar">
        {visiblePerspectives.map((item) => {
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
              className={`px-2 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 border ${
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

      {/* Right: Caderno do Porão + Quiet Utility Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenJournal();
          }}
          aria-label="Abrir Caderno do Porão"
          className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm text-[#e8dac1] bg-[#21150d] hover:bg-[#301f13] border border-[#c8964e]/35 rounded-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-4 h-4 text-[#d49b4b]" aria-hidden="true" />
          <span className="hidden sm:inline">Caderno</span>
          {journalCount > 0 && (
            <span className="text-xs text-[#d49b4b] tabular-nums">({journalCount})</span>
          )}
        </button>

        {onToggleHudHidden && canHideHud && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="toggle-hud-free-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleHudHidden();
            }}
            aria-label="Contemplar sem interface (H)"
            title="Contemplar sem HUD [H]"
            className="flex items-center justify-center w-9 h-9 text-[#d6c5aa] bg-[#1a110b] hover:bg-[#2a1b11] border border-[#c8964e]/25 rounded-sm transition-colors duration-150 cursor-pointer shrink-0"
          >
            <EyeOff className="w-4 h-4" />
          </button>
        )}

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
          data-testid="open-pause-btn"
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
