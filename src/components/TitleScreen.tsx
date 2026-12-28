import React, { useEffect, useRef } from 'react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { SaveSlotSummary } from '../game/storage';

interface TitleScreenProps {
  hasSavedSession: boolean;
  latestSaveSummary?: SaveSlotSummary | null;
  saveSlotsCount: number;
  isDepartedWaitingReturn?: boolean;
  reducedMotion?: boolean;
  hasOpenModal?: boolean;
  newGameConfirmOpen: boolean;
  exitFarewellOpen: boolean;
  onContinue: () => void;
  onRequestNewGame: () => void;
  onConfirmNewGame: () => void;
  onCancelNewGame: () => void;
  onOpenLoadGame: () => void;
  onOpenOptions: () => void;
  onOpenCredits: () => void;
  onRequestExitGame: () => void;
  onDismissExitFarewell: () => void;
  onReplayPrologue?: () => void;
  storageNotice?: string | null;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedSession,
  latestSaveSummary,
  saveSlotsCount,
  isDepartedWaitingReturn = false,
  reducedMotion = false,
  hasOpenModal = false,
  newGameConfirmOpen,
  exitFarewellOpen,
  onContinue,
  onRequestNewGame,
  onConfirmNewGame,
  onCancelNewGame,
  onOpenLoadGame,
  onOpenOptions,
  onOpenCredits,
  onRequestExitGame,
  onDismissExitFarewell,
  onReplayPrologue,
  storageNotice = null,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const freezeAmbient = reducedMotion || hasOpenModal || newGameConfirmOpen || exitFarewellOpen;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const drops = Array.from({ length: 75 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 14 + Math.random() * 24,
      speed: 0.35 + Math.random() * 0.45,
      alpha: 0.1 + Math.random() * 0.22,
    }));

    const motes = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.015,
      vy: -0.012 - Math.random() * 0.018,
      phase: Math.random() * Math.PI * 2,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    };
    resize();
    window.addEventListener('resize', resize);

    const drawFrame = (dt: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.lineWidth = 1;
      for (const d of drops) {
        if (!freezeAmbient) {
          d.y += d.speed * dt;
          d.x -= d.speed * dt * 0.09;
          if (d.y > 1.05) {
            d.y = -0.05;
            d.x = Math.random() * 0.45;
          }
          if (d.x < -0.05) d.x = 0.45;
        }
        const px = d.x * w;
        const py = d.y * h;
        ctx.strokeStyle = `rgba(180, 206, 228, ${d.alpha})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - d.len * 0.12, py + d.len);
        ctx.stroke();
      }

      for (const m of motes) {
        if (!freezeAmbient) {
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.phase += dt * 1.4;
          if (m.y < -0.05) {
            m.y = 1.05;
            m.x = 0.25 + Math.random() * 0.7;
          }
        }
        const alpha = 0.16 + 0.18 * (0.5 + 0.5 * Math.sin(m.phase));
        ctx.fillStyle = `rgba(236, 184, 102, ${alpha})`;
        ctx.beginPath();
        ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (freezeAmbient) {
      drawFrame(0);
      return () => window.removeEventListener('resize', resize);
    }

    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      drawFrame(dt);
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [freezeAmbient]);

  // Allow Enter/Space quick start only when no modal/confirmation is active and focus isn't already on a button
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (hasOpenModal || newGameConfirmOpen || exitFarewellOpen) return;
      if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (hasSavedSession) {
          onContinue();
        } else {
          onRequestNewGame();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hasOpenModal,
    newGameConfirmOpen,
    exitFarewellOpen,
    hasSavedSession,
    onContinue,
    onRequestNewGame,
  ]);

  const continueLabel = isDepartedWaitingReturn
    ? 'Continuar a última partida'
    : 'Continuar a última partida';

  return (
    <main
      data-testid="title-screen"
      className="relative h-screen w-screen overflow-hidden bg-[#0c0907] select-none"
    >
      {/* Canonical Title Screen Key-Art Painting (exact Nigredo Bode identity behind the oak counter) */}
      <img
        src={ASSETS.bodeTituloCanonico}
        data-testid="title-canonical-bode-art"
        alt="O Bode, anfitrião da Cafeteria do Limiar, atrás do balcão de carvalho com o bule de cobre e uma xícara fumegante sob a chuva da manhã"
        referrerPolicy="no-referrer"
        className={`absolute inset-0 h-full w-full object-cover object-right ${freezeAmbient ? '' : 'transition-transform duration-1000'}`}
      />

      {/* Measured atmospheric negative-space scrim on the left third + vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(94deg, rgba(10, 8, 6, 0.94) 0%, rgba(12, 10, 8, 0.78) 36%, rgba(12, 10, 8, 0.18) 62%, rgba(10, 8, 6, 0.28) 100%)',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 74% 46%, rgba(216, 181, 121, 0.09) 0%, rgba(10, 8, 6, 0.42) 78%)',
        }}
      />

      {/* Ambient rain & candle motes canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full pointer-events-none"
        aria-hidden="true"
      />

      {/* Left-third negative-space title lockup & Desktop Menu */}
      <div className="relative z-10 flex h-full flex-col justify-between px-8 py-8 sm:px-14 lg:px-20 max-w-2xl">
        <div className="pt-1">
          <p className="text-xs tracking-[0.22em] text-[#c7b18f]/85 font-body">
            Rua da Dúvida · Avenida do Desejo
          </p>
        </div>

        <div className="my-auto flex flex-col items-start">
          {/* Bespoke Alchemical Sun & Crescent SVG Emblem */}
          <svg
            viewBox="0 0 120 72"
            className="w-20 h-12 mb-3.5 text-[#d49b4b]"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="60" cy="24" r="11" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="60" cy="24" r="3.5" fill="currentColor" opacity="0.85" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const x1 = 60 + Math.cos(rad) * 14;
              const y1 = 24 + Math.sin(rad) * 14;
              const x2 = 60 + Math.cos(rad) * 20;
              const y2 = 24 + Math.sin(rad) * 20;
              return (
                <line
                  key={deg}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              );
            })}
            <path
              d="M47 47 C51 56, 69 56, 73 47 C67 52, 53 52, 47 47 Z"
              fill="currentColor"
              opacity="0.82"
            />
            <line
              x1="12"
              y1="62"
              x2="108"
              y2="62"
              stroke="currentColor"
              strokeWidth="0.9"
              opacity="0.45"
            />
            <circle cx="60" cy="62" r="2.2" fill="currentColor" />
          </svg>

          <h1
            className="font-display text-5xl sm:text-6xl font-semibold tracking-[0.04em] text-[#f4ead6] leading-[1.03]"
            style={{
              textShadow: '0 4px 28px rgba(0, 0, 0, 0.85)',
              textWrap: 'balance',
            }}
          >
            Café com o Bode
          </h1>

          <p className="mt-2 font-display italic text-xl sm:text-2xl text-[#d9be92] tracking-wide">
            A Cafeteria do Limiar · Nigredo
          </p>

          <p className="mt-3 text-sm leading-relaxed text-[#cfc2ab]/90 max-w-md">
            O café é a hospitalidade. A mesa é o instrumento. A magia é a relação.
          </p>

          {/* Desktop Classical Vertical Menu */}
          <nav
            aria-label="Menu principal"
            data-testid="desktop-main-menu"
            className="mt-7 w-full max-w-xs flex flex-col gap-2"
          >
            {hasSavedSession && (
              <button
                type="button"
                data-start="true"
                data-testid="title-primary-btn"
                onClick={() => {
                  cafeAudio.playUiTick();
                  onContinue();
                }}
                className="w-full text-left px-5 py-3 text-[#120b07] bg-[#d49b4b] hover:bg-[#e3ae60] active:bg-[#c0883c] border border-[#f2ca87]/65 rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.65)] transition-colors duration-150 cursor-pointer"
              >
                <span className="block font-display text-lg font-semibold leading-tight">
                  {continueLabel}
                </span>
                {latestSaveSummary && (
                  <span className="block mt-0.5 text-[11px] text-[#28190d]/85 truncate">
                    {latestSaveSummary.label} · {latestSaveSummary.episodeLabel}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              data-start={!hasSavedSession ? 'true' : undefined}
              data-testid={!hasSavedSession ? 'title-primary-btn' : 'title-new-night-btn'}
              onClick={() => {
                cafeAudio.playUiTick();
                onRequestNewGame();
              }}
              className={`w-full text-left px-5 py-2.5 rounded-sm transition-colors duration-150 cursor-pointer ${
                !hasSavedSession
                  ? 'font-display text-lg font-semibold text-[#120b07] bg-[#d49b4b] hover:bg-[#e3ae60] border border-[#f2ca87]/65 shadow-[0_10px_28px_rgba(0,0,0,0.65)]'
                  : 'font-display text-[17px] text-[#efe3ce] bg-[#18120e]/86 hover:bg-[#261b13] border-l-2 border-[#B17D43]/55 hover:border-[#D8B579] border-y border-r border-[#B17D43]/22'
              }`}
            >
              Nova partida
            </button>

            <button
              type="button"
              data-testid="title-load-game-btn"
              onClick={() => {
                cafeAudio.playUiTick();
                onOpenLoadGame();
              }}
              className="w-full flex items-center justify-between px-5 py-2.5 font-display text-[17px] text-[#e8dac1] bg-[#18120e]/82 hover:bg-[#261b13] border-l-2 border-[#B17D43]/40 hover:border-[#D8B579] border-y border-r border-[#B17D43]/18 rounded-sm transition-colors duration-150 cursor-pointer"
            >
              <span>Carregar partida</span>
              {saveSlotsCount > 0 && (
                <span className="font-body text-[11px] text-[#cbb899] tabular-nums">
                  {saveSlotsCount} {saveSlotsCount === 1 ? 'caderno' : 'cadernos'}
                </span>
              )}
            </button>

            <button
              type="button"
              data-testid="title-options-btn"
              onClick={() => {
                cafeAudio.playUiTick();
                onOpenOptions();
              }}
              className="w-full text-left px-5 py-2.5 font-display text-[17px] text-[#e8dac1] bg-[#18120e]/82 hover:bg-[#261b13] border-l-2 border-[#B17D43]/40 hover:border-[#D8B579] border-y border-r border-[#B17D43]/18 rounded-sm transition-colors duration-150 cursor-pointer"
            >
              Opções
            </button>

            <button
              type="button"
              data-testid="title-credits-btn"
              onClick={() => {
                cafeAudio.playUiTick();
                onOpenCredits();
              }}
              className="w-full text-left px-5 py-2.5 font-display text-[17px] text-[#d9cab1] bg-[#18120e]/74 hover:bg-[#261b13] border-l-2 border-[#B17D43]/30 hover:border-[#D8B579] border-y border-r border-[#B17D43]/16 rounded-sm transition-colors duration-150 cursor-pointer"
            >
              Créditos
            </button>

            <button
              type="button"
              data-testid="title-exit-btn"
              onClick={() => {
                cafeAudio.playUiTick();
                onRequestExitGame();
              }}
              className="w-full text-left px-5 py-2.5 font-display text-[17px] text-[#c3b39a] hover:text-[#f2e2c8] bg-[#140f0c]/68 hover:bg-[#271718]/85 border-l-2 border-[#7b4a42]/45 hover:border-[#b3675b] border-y border-r border-[#B17D43]/14 rounded-sm transition-colors duration-150 cursor-pointer"
            >
              Sair do jogo
            </button>
          </nav>

          {hasSavedSession && onReplayPrologue && (
            <button
              type="button"
              data-testid="title-replay-prologue-btn"
              onClick={() => {
                cafeAudio.playUiTick();
                onReplayPrologue();
              }}
              className="mt-4 text-xs tracking-[0.14em] uppercase text-[#c7b18f]/80 hover:text-[#f0d8a8] underline-offset-4 hover:underline transition-colors cursor-pointer"
            >
              Rever o Prólogo
            </button>
          )}

          {storageNotice && (
            <div
              role="status"
              data-testid="title-storage-notice"
              className="mt-4 max-w-md px-3.5 py-2.5 bg-[#18130f]/92 border-l-2 border-[#D8B579]/70 border-y border-r border-[#B17D43]/28 text-xs text-[#E8D8BC] leading-relaxed rounded-sm"
            >
              {storageNotice}
            </div>
          )}
        </div>

        {/* Clean single flat borderless control hint */}
        <footer className="pb-1">
          <p className="text-xs text-[#b7a68d]/85 tracking-wide whitespace-nowrap">
            Arrastar: Mover · Roda ou Q/E: Orientar · Clique: Ativar · J: Caderno · Esc: Pausa
          </p>
        </footer>
      </div>

      {/* Non-Destructive New Game Confirmation Modal (NEVER silently erases existing saves!) */}
      {newGameConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Iniciar nova partida"
          data-testid="new-game-confirm-modal"
          className="fixed inset-0 z-[55] flex items-center justify-center p-4 bg-[#0B0C10]/88"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCancelNewGame();
          }}
        >
          <div className="w-full max-w-md bg-[#15161B] border border-[#B17D43]/42 rounded-[3px] p-6 shadow-[0_28px_72px_rgba(0,0,0,0.95)] space-y-4">
            <p className="text-[10.5px] tracking-[0.2em] uppercase text-[#B9A487]">
              Proteção de Progresso
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4E7CF]">
              Iniciar uma nova partida?
            </h2>
            <p className="text-xs sm:text-sm text-[#D8CAB3] leading-relaxed">
              Sua partida anterior permanecerá conservada em{' '}
              <span className="text-[#E7C992]">Carregar partida</span>. A nova travessia será
              aberta em um caderno próprio, sem apagar seus escritos nem seus vestígios anteriores.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                data-testid="new-game-cancel-btn"
                onClick={() => {
                  cafeAudio.playUiTick();
                  onCancelNewGame();
                }}
                className="px-4 py-2 text-xs sm:text-sm text-[#D6C7AF] bg-[#1F2129] hover:bg-[#2A2D37] border border-[#B17D43]/28 rounded-sm cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                data-testid="new-game-confirm-btn"
                onClick={() => {
                  cafeAudio.playPaperRustle();
                  onConfirmNewGame();
                }}
                className="px-5 py-2 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm cursor-pointer"
              >
                Começar em novo caderno
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Graceful Browser Exit Farewell Plate (when desktop native quit is unavailable) */}
      {exitFarewellOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Encerrar sessão"
          data-testid="exit-farewell-modal"
          className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-[#090A0D]/92"
        >
          <div className="w-full max-w-md bg-[#14151A] border border-[#B17D43]/40 rounded-[3px] p-7 text-center shadow-[0_30px_84px_rgba(0,0,0,0.96)] space-y-4">
            <p className="text-[10.5px] tracking-[0.22em] uppercase text-[#B9A487]">
              A Porta Permanece Encostada
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#F4E7CF]">
              Até a próxima manhã
            </h2>
            <p className="text-xs sm:text-sm text-[#D5C6AE] leading-relaxed">
              Suas partidas, escritos pessoais e preferências foram conservados com segurança. No
              navegador, você já pode fechar esta aba ou janela quando desejar.
            </p>
            <div className="pt-2">
              <button
                type="button"
                data-testid="exit-farewell-return-btn"
                onClick={() => {
                  cafeAudio.playUiTick();
                  onDismissExitFarewell();
                }}
                className="px-6 py-2.5 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm cursor-pointer"
              >
                Retornar ao menu principal
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
