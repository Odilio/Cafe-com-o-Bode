import React, { useState } from 'react';
import { TextSpeedMode } from '../game/types';

interface PauseModalProps {
  muted: boolean;
  ambienceVolume: number;
  musicVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  textSfxVolume: number;
  textSfxMuted: boolean;
  textSpeed: TextSpeedMode;
  textAnimationEnabled: boolean;
  largeText: boolean;
  reducedMotion: boolean;
  showCompanionAid: boolean;
  activeEpisodeLabel: string;
  isSandbox: boolean;
  onResume: () => void;
  onToggleMute: () => void;
  onChangeVolumes: (next: {
    ambience?: number;
    music?: number;
    sfx?: number;
    voice?: number;
    textSfx?: number;
  }) => void;
  onToggleTextSfxMuted: () => void;
  onChangeTextSpeed: (speed: TextSpeedMode) => void;
  onToggleTextAnimation: () => void;
  onToggleLargeText: () => void;
  onToggleReducedMotion: () => void;
  onToggleCompanionAid: () => void;
  onOpenPortalMap: () => void;
  onReplayPrologue?: () => void;
  onRestartCurrentScene: () => void;
  onEndNight: () => void;
  onStartNewGame: () => void;
  onExitSandbox?: () => void;
}

const TEXT_SPEED_OPTIONS: readonly { id: TextSpeedMode; label: string }[] = [
  { id: 'slow', label: 'Lenta' },
  { id: 'normal', label: 'Padrão' },
  { id: 'fast', label: 'Rápida' },
  { id: 'instant', label: 'Imediata' },
];

export const PauseModal: React.FC<PauseModalProps> = ({
  muted,
  ambienceVolume,
  musicVolume,
  sfxVolume,
  voiceVolume,
  textSfxVolume,
  textSfxMuted,
  textSpeed,
  textAnimationEnabled,
  largeText,
  reducedMotion,
  showCompanionAid,
  activeEpisodeLabel,
  isSandbox,
  onResume,
  onToggleMute,
  onChangeVolumes,
  onToggleTextSfxMuted,
  onChangeTextSpeed,
  onToggleTextAnimation,
  onToggleLargeText,
  onToggleReducedMotion,
  onToggleCompanionAid,
  onOpenPortalMap,
  onReplayPrologue,
  onRestartCurrentScene,
  onEndNight,
  onStartNewGame,
  onExitSandbox,
}) => {
  const [confirmNewGame, setConfirmNewGame] = useState<boolean>(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pausa da Cafeteria"
      data-testid="pause-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17191E]/86 backdrop-blur-xs"
    >
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto nigredo-scroll bg-[#1b1c21] border border-[#B17D43]/35 rounded-sm p-6 sm:p-7 shadow-[0_28px_70px_rgba(0,0,0,0.92)]">
        <h2 className="font-display text-3xl font-semibold text-[#E0CCAC]">
          Pausa na Noite
        </h2>
        <p className="mt-1.5 text-xs sm:text-sm text-[#a99b88] leading-relaxed">
          {isSandbox
            ? 'Você está em modo de revisita isolada. Sua campanha salva permanece intacta.'
            : 'Sua mesa, o calor do café e o ponto exato da conversa permanecem guardados.'}
        </p>

        {/* Independent 5-Channel Mixer (Ambience / Music / SFX / Voice / Text SFX) + Mute */}
        <div className="mt-5 pt-4 border-t border-[#B17D43]/22 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] tracking-[0.18em] uppercase text-[#a99b88]">
              Paisagem Sonora
            </span>
            <button
              type="button"
              data-testid="pause-mute-btn"
              onClick={onToggleMute}
              className="text-xs text-[#D8B579] hover:text-[#f0d8a8] cursor-pointer"
            >
              {muted ? 'Reativar som' : 'Silenciar tudo'}
            </button>
          </div>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-xs text-[#E0CCAC]/90">
              <span>Ambiente (Chuva e Sala)</span>
              <span className="text-[#a99b88] tabular-nums">{Math.round(ambienceVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(ambienceVolume * 100)}
              onChange={(e) => onChangeVolumes({ ambience: Number(e.target.value) / 100 })}
              aria-label="Volume do som ambiente"
              data-testid="volume-ambience-slider"
              className="w-full accent-[#D8B579] cursor-pointer"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-xs text-[#E0CCAC]/90">
              <span>Música Gótica da Nigredo</span>
              <span className="text-[#a99b88] tabular-nums">{Math.round(musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(musicVolume * 100)}
              onChange={(e) => onChangeVolumes({ music: Number(e.target.value) / 100 })}
              aria-label="Volume da música da cafeteria"
              data-testid="volume-music-slider"
              className="w-full accent-[#D8B579] cursor-pointer"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-xs text-[#E0CCAC]/90">
              <span>Efeitos e Matéria (Xícara, Porta)</span>
              <span className="text-[#a99b88] tabular-nums">{Math.round(sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(sfxVolume * 100)}
              onChange={(e) => onChangeVolumes({ sfx: Number(e.target.value) / 100 })}
              aria-label="Volume dos efeitos sonoros e materiais"
              data-testid="volume-sfx-slider"
              className="w-full accent-[#D8B579] cursor-pointer"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-xs text-[#E0CCAC]/90">
              <span>Vozes e Narração</span>
              <span className="text-[#a99b88] tabular-nums">{Math.round(voiceVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(voiceVolume * 100)}
              onChange={(e) => onChangeVolumes({ voice: Number(e.target.value) / 100 })}
              aria-label="Volume das vozes e narração"
              data-testid="volume-voice-slider"
              className="w-full accent-[#D8B579] cursor-pointer"
            />
          </label>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-[#E0CCAC]/90">
              <span>Sonoridade do Texto</span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  data-testid="pause-text-sfx-mute-btn"
                  onClick={onToggleTextSfxMuted}
                  className="text-[11px] text-[#D8B579] hover:text-[#f0d8a8] cursor-pointer"
                >
                  {textSfxMuted ? 'Silenciado' : 'Ativo'}
                </button>
                <span className="text-[#a99b88] tabular-nums">
                  {textSfxMuted ? '0%' : `${Math.round(textSfxVolume * 100)}%`}
                </span>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(textSfxVolume * 100)}
              onChange={(e) => onChangeVolumes({ textSfx: Number(e.target.value) / 100 })}
              aria-label="Volume da sonoridade do texto"
              data-testid="volume-text-sfx-slider"
              disabled={textSfxMuted}
              className="w-full accent-[#D8B579] cursor-pointer disabled:opacity-40"
            />
          </div>
        </div>

        {/* Reading Rhythm & Accessibility Options */}
        <div className="mt-5 pt-4 border-t border-[#B17D43]/22 space-y-2.5">
          <div className="space-y-1.5">
            <span className="text-[11px] tracking-[0.18em] uppercase text-[#a99b88]">
              Ritmo da Leitura
            </span>
            <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Velocidade do texto">
              {TEXT_SPEED_OPTIONS.map((opt) => {
                const selected = textSpeed === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`text-speed-${opt.id}`}
                    aria-pressed={selected}
                    onClick={() => onChangeTextSpeed(opt.id)}
                    className={`py-1.5 text-[11px] rounded-sm border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#D8B579] text-[#15171C] border-[#E7C992] font-medium'
                        : 'bg-[#22242a] hover:bg-[#2a2d35] text-[#E0CCAC] border-[#B17D43]/22'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            data-testid="pause-text-animation-btn"
            onClick={onToggleTextAnimation}
            className="w-full flex items-center justify-between px-3.5 py-2 text-xs sm:text-sm text-[#E0CCAC] bg-[#22242a] hover:bg-[#2a2d35] border border-[#B17D43]/22 rounded-sm cursor-pointer"
          >
            <span>Animação do Texto</span>
            <span className="text-xs text-[#D8B579]">
              {textAnimationEnabled ? 'Progressiva' : 'Imediata'}
            </span>
          </button>

          <button
            type="button"
            data-testid="pause-large-text-btn"
            onClick={onToggleLargeText}
            className="w-full flex items-center justify-between px-3.5 py-2 text-xs sm:text-sm text-[#E0CCAC] bg-[#22242a] hover:bg-[#2a2d35] border border-[#B17D43]/22 rounded-sm cursor-pointer"
          >
            <span>Tamanho do Texto</span>
            <span className="text-xs text-[#D8B579]">{largeText ? 'Ampliado' : 'Padrão'}</span>
          </button>

          <button
            type="button"
            data-testid="pause-reduced-motion-btn"
            onClick={onToggleReducedMotion}
            className="w-full flex items-center justify-between px-3.5 py-2 text-xs sm:text-sm text-[#E0CCAC] bg-[#22242a] hover:bg-[#2a2d35] border border-[#B17D43]/22 rounded-sm cursor-pointer"
          >
            <span>Movimento Reduzido</span>
            <span className="text-xs text-[#D8B579]">{reducedMotion ? 'Ativo' : 'Suave'}</span>
          </button>
        </div>

        {/* Optional Aid & Revisit Sandbox */}
        <div className="mt-5 pt-4 border-t border-[#B17D43]/22 space-y-2">
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#a99b88]">
            Auxílio Opcional e Revisita (Sandbox)
          </p>
          <button
            type="button"
            data-testid="toggle-companion-aid-btn"
            onClick={onToggleCompanionAid}
            className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-[#E0CCAC]/90 bg-[#202228] hover:bg-[#282b33] border border-[#B17D43]/20 rounded-sm cursor-pointer"
          >
            <span>Auxílio de Cena (Referência)</span>
            <span className="text-[#D8B579]">{showCompanionAid ? 'Visível' : 'Oculto'}</span>
          </button>
          <button
            type="button"
            data-testid="open-test-map-btn"
            onClick={onOpenPortalMap}
            className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-[#E0CCAC]/90 bg-[#202228] hover:bg-[#282b33] border border-[#B17D43]/20 rounded-sm cursor-pointer"
          >
            <span>Revisitar Xícara / Mapa de Testes</span>
            <span className="text-[#D8B579]">Abrir Sandbox</span>
          </button>
          {onReplayPrologue && (
            <button
              type="button"
              data-testid="pause-replay-prologue-btn"
              onClick={onReplayPrologue}
              className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-[#E0CCAC]/90 bg-[#202228] hover:bg-[#282b33] border border-[#B17D43]/20 rounded-sm cursor-pointer"
            >
              <span>Prólogo da Nigredo (O Bode no Deserto)</span>
              <span className="text-[#D8B579]">Rever</span>
            </button>
          )}
          {isSandbox && onExitSandbox && (
            <button
              type="button"
              data-testid="pause-exit-sandbox-btn"
              onClick={onExitSandbox}
              className="w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium text-[#E0CCAC] bg-[#253D48]/60 hover:bg-[#253D48] border border-[#D8B579]/45 rounded-sm cursor-pointer"
            >
              <span>Voltar à Campanha Salva</span>
              <span className="text-[#D8B579]">Restaurar</span>
            </button>
          )}
        </div>

        {/* Clearly Separated Session Controls */}
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            data-testid="pause-resume-btn"
            onClick={onResume}
            className="w-full py-2.5 text-sm font-medium text-[#17191E] bg-[#D8B579] hover:bg-[#e5c68f] rounded-sm cursor-pointer"
          >
            Retomar
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="pause-restart-scene-btn"
              onClick={onRestartCurrentScene}
              className="py-2 px-2 text-xs text-[#E0CCAC] bg-[#22242a] hover:bg-[#2d3038] border border-[#B17D43]/25 rounded-sm cursor-pointer"
              title={`Reinicia apenas ${activeEpisodeLabel} sem apagar sua campanha`}
            >
              Reiniciar Cena Atual
            </button>
            <button
              type="button"
              data-testid="pause-end-night-btn"
              onClick={onEndNight}
              className="py-2 px-2 text-xs text-[#E0CCAC] bg-[#22242a] hover:bg-[#2d3038] border border-[#B17D43]/25 rounded-sm cursor-pointer"
              title="Salva a noite atual e retorna à tela inicial"
            >
              Encerrar Noite
            </button>
          </div>

          <div className="pt-2 border-t border-[#B17D43]/18">
            {!confirmNewGame ? (
              <button
                type="button"
                data-testid="pause-new-game-btn"
                onClick={() => setConfirmNewGame(true)}
                className="w-full py-2 text-xs text-[#a99b88] hover:text-[#E0CCAC] bg-transparent hover:bg-[#543036]/30 border border-[#543036]/45 rounded-sm cursor-pointer transition-colors"
              >
                Começar Novo Jogo…
              </button>
            ) : (
              <div
                data-testid="pause-new-game-confirm"
                className="p-3 bg-[#24181b] border border-[#B17D43]/50 rounded-sm space-y-2.5"
              >
                <p className="text-xs text-[#E0CCAC] leading-relaxed">
                  Isso apaga os vestígios e anotações salvos desta noite e retorna à rua chuvosa da
                  Xícara 001. Deseja prosseguir?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="pause-new-game-confirm-btn"
                    onClick={() => {
                      setConfirmNewGame(false);
                      onStartNewGame();
                    }}
                    className="py-1.5 text-xs font-medium text-[#17191E] bg-[#D8B579] hover:bg-[#e5c68f] rounded-sm cursor-pointer"
                  >
                    Confirmar Novo Jogo
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmNewGame(false)}
                    className="py-1.5 text-xs text-[#E0CCAC] bg-[#1b1c21] hover:bg-[#272930] border border-[#B17D43]/30 rounded-sm cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
